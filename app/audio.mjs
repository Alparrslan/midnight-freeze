import { asset } from './assets.mjs';

const cues = {
    opening: ['S01_ACE_Opening', .55], freeze: ['S01_ACE_Freeze', .48],
    loop: ['S01_ACE_Gameplay_Loop', .44], finale: ['S01_ACE_Finale', .54],
    tick: ['S02_Clock_Tick', .8], stop: ['S03_Time_Freeze', .56],
    yes: ['S04_Blink_Success', .76], no: ['S05_Blink_Failure', .53],
    ice: ['S06_Ice_Break', .51], fireworks: ['S07_Fireworks', .39],
    bell: ['S08_Midnight_Bell', .54], crowd: ['S09_Crowd_Celebration', .4],
};

// Complementary equal-power gains, with zero slope at the two ends of the transition.
function blend(level, incoming) {
    return Float32Array.from({ length: 65 }, (_, i) => {
        const t = i / 64;
        const angle = (t * t * (3 - 2 * t)) * Math.PI / 2;
        return level * (incoming ? Math.sin(angle) : Math.cos(angle));
    });
}

export class Score {
    buffers = new Map();
    muted = false;
    voices = new Set();

    async prepare() {
        const files = window.freezeHost.audioFiles;
        if (!files.length) return;
        if (!this.ctx) {
            this.ctx = new AudioContext({ latencyHint: 'interactive', sampleRate: 48000 });
            const limit = this.ctx.createDynamicsCompressor();
            limit.threshold.value = -6;
            limit.ratio.value = 14;
            limit.knee.value = 4;
            limit.attack.value = .002;
            limit.release.value = .18;
            this.master = this.ctx.createGain();
            this.master.gain.value = this.muted ? 0 : .74;
            limit.connect(this.master).connect(this.ctx.destination);
            this.bus = limit;
        }
        await this.ctx.resume();
        await Promise.all(Object.entries(cues).map(async ([name, [id]]) => {
            if (this.buffers.has(name)) return;
            const media = asset(id);
            if (!files.includes(media.path)) return;
            try {
                const response = await fetch(media.url);
                if (!response.ok) return;
                this.buffers.set(name, await this.ctx.decodeAudioData(await response.arrayBuffer()));
            } catch {
                // A missing or unreadable cue must never interrupt the film or the next turn.
            }
        }));
    }

    toggle() {
        this.muted = !this.muted;
        if (this.master) this.master.gain.setTargetAtTime(this.muted ? 0 : .74, this.ctx.currentTime, .016);
        return this.muted;
    }

    cue(name, { delay = 0, loop = false, fade = .004, replace } = {}) {
        if (!this.buffers.has(name)) {
            replace?.stop(fade);
            return;
        }
        const ctx = this.ctx;
        const src = ctx.createBufferSource();
        const gain = ctx.createGain();
        const level = cues[name][1];
        const start = ctx.currentTime + delay;
        src.buffer = this.buffers.get(name);
        src.loop = loop;
        src.connect(gain).connect(this.bus);
        if (replace) {
            replace.crossOut(start, fade);
            gain.gain.setValueCurveAtTime(blend(level, true), start, fade);
        } else {
            gain.gain.setValueAtTime(0, start);
            gain.gain.linearRampToValueAtTime(level, start + fade);
        }
        src.start(start);
        const voice = {
            crossOut: (when, duration) => {
                gain.gain.setValueCurveAtTime(blend(level, false), when, duration);
                src.stop(when + duration);
            },
            stop: (duration = .12) => {
                const now = ctx.currentTime;
                gain.gain.cancelAndHoldAtTime(now);
                gain.gain.linearRampToValueAtTime(0, now + duration);
                src.stop(now + duration);
                this.voices.delete(voice);
            },
        };
        this.voices.add(voice);
        src.onended = () => {
            this.voices.delete(voice);
            src.disconnect();
            gain.disconnect();
        };
        return voice;
    }

    gameplay() {
        // The approved file already has a continuous loop boundary. Loop in the audio clock.
        this.bed = this.cue('loop', { loop: true, fade: .24 });
        this.ticks = this.cue('tick', { loop: true });
    }

    thaw() {
        this.ticks?.stop();
        this.cue('ice');
    }

    lastTurn() {
        this.ticks = this.cue('tick', { loop: true });
    }

    midnight() {
        this.ticks?.stop();
        // The same loop runs through A08 and the entire fifth turn. Let the full
        // 14-second finale resolve over the victory artwork, without seeking or re-cueing.
        this.cue('finale', { replace: this.bed, fade: 1.2 });
        this.cue('bell', { delay: .8 });
    }

    clear() {
        for (const voice of this.voices) voice.stop();
    }
}
