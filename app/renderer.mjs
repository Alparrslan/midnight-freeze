import { asset } from './assets.mjs';
import { Cinema, wait } from './cinema.mjs';
import { Score } from './audio.mjs';
import { Dial } from './dial.mjs';
import { bindInputs, connect } from './input.mjs';

const get = id => document.getElementById(id);
const stage = get('stage');
const city = get('city');
const score = new Score();
const frozen = 'G05_Frozen_Clock_Tower';
const restores = ['A05_Street_Lights_Restoration', 'A06_Snowfall_Activation',
    'A07_Buildings_Restoration', 'A08_Ice_Break', 'A09_Midnight_Clock_Transition'];
const inputHints = { sim:'Simulation · Space or tap', file:'SmartSpectra · Virtual file', live:'SmartSpectra · Live' };
let run;
city.src = asset('G01_Main_City').url;

for (let n = 0; n < 32; n++) {
    const star = document.createElement('i');
    const size = .08 + Math.random() * .14 + 'cqw';
    Object.assign(star.style, {
        left:Math.random() * 100 + '%', top:Math.random() * 110 + '%', width:size, height:size,
        animationDuration:8 + Math.random() * 10 + 's', animationDelay:-Math.random() * 18 + 's',
    });
    get('motes').append(star);
}

function phase(name) {
    stage.dataset.phase = name;
    for (const id of ['title','victory']) {
        const screen = get(id);
        const leaving = screen.classList.contains('active') && id !== name;
        screen.classList.toggle('active', id === name);
        screen.inert = id !== name;
        if (leaving) {
            screen.classList.add('leaving');
            setTimeout(() => screen.classList.remove('leaving'), 560);
        }
        if (id === name) screen.classList.remove('leaving');
    }
}

class Game {
    controller = new AbortController();
    signal = this.controller.signal;
    cinema = new Cinema(this.signal);
    dial = new Dial();
    valid = true;

    constructor(options) {
        this.options = options;
        this.mode = options.mode;
        this.running = options.mode === 'sim';
    }

    async start() {
        phase('film');
        city.classList.add('wide');
        this.cinema.prepare('A01_City_Approach');
        await Promise.all([score.prepare(), wait(760)]);
        this.signal.throwIfAborted();
        await this.cinema.movie('A01_City_Approach', {
            start:() => score.cue('opening'), next:'A02_Crowd_Animation', fade:320,
        });
        await this.cinema.movie('A02_Crowd_Animation', {
            start:() => score.cue('tick', { delay:2 }), next:'A03_Time_Freeze', fade:320,
        });
        await this.cinema.movie('A03_Time_Freeze', {
            start:() => {
                get('frozenTime').classList.add('show');
                score.cue('freeze');
                score.cue('stop');
                if (this.mode !== 'sim') this.attach();
            },
            next:'G04_Frozen_City',
        });
        score.gameplay();
        await this.cinema.still('G04_Frozen_City', 140);
        get('frozenTime').classList.remove('show');
        await this.cinema.still(frozen, 540);
        this.turn();
    }

    async attach() {
        try {
            this.disconnect = await connect(this.options, this.signal, {
                onBlink:time => this.blink(time),
                onStatus:running => {
                    if (this.inputEnded || this.signal.aborted) return;
                    this.running = running;
                    if (stage.dataset.phase === 'waiting' && running) this.turn();
                    else if (!running && this.dial.accepting) {
                        this.dial.hide();
                        this.turn();
                    }
                },
                onValidation:ok => {
                    this.valid = ok;
                    if (this.dial.accepting) this.hint();
                },
                onError:() => { if (!this.inputEnded) this.fail('input'); },
            });
            if (this.inputEnded) await this.disconnect();
        } catch { if (!this.inputEnded) this.fail('input'); }
    }

    hint() {
        get('hint').textContent = !this.running ? 'Waiting for SmartSpectra' :
            this.valid ? inputHints[this.mode] : 'Keep your face in view';
    }

    turn() {
        this.signal.throwIfAborted();
        this.dial.progress();
        this.hint();
        get('hud').classList.add('show');
        phase(this.running ? 'playing' : 'waiting');
        if (this.running) this.dial.start();
        this.cinema.prepare(restores[this.dial.level]);
    }

    blink(time) {
        if (this.signal.aborted || stage.dataset.phase !== 'playing') return;
        const hit = this.dial.blink(time);
        if (hit === undefined) return;
        score.cue(hit ? 'yes' : 'no');
        if (hit) {
            phase('film');
            const level = this.dial.level;
            if (level === 5) this.stopInput();
            this.restore(level).catch(() => this.fail('film'));
        }
    }

    async restore(level) {
        await wait(390);
        this.signal.throwIfAborted();
        this.dial.hide();
        const film = this.cinema;
        const id = restores[level - 1];
        switch (level) {
            case 1:
                await film.movie(id, { next:frozen, fade:340 });
                film.light(.48);
                await film.still(frozen);
                break;
            case 2:
                await film.still('G06_Partially_Restored_City');
                await film.snowfall();
                await film.still(frozen);
                break;
            case 3:
                await film.movie(id, { next:frozen, fade:320 });
                film.light(1);
                await wait(320);
                this.signal.throwIfAborted();
                await film.still(frozen);
                break;
            case 4:
                await film.movie(id, {
                    start:() => score.thaw(), next:'G02_Clock_Tower', fade:130,
                });
                score.lastTurn();
                await film.still('G02_Clock_Tower', 180);
                break;
            case 5:
                film.stopSnow();
                await film.movie(id, {
                    start:() => score.midnight(), next:'A10_Fireworks_Celebration', fade:100,
                });
                film.light(0);
                await film.movie('A10_Fireworks_Celebration', {
                    start:() => { score.cue('fireworks'); score.cue('crowd'); },
                    next:'A11_Grand_2027_Finale', fade:340,
                });
                await film.movie('A11_Grand_2027_Finale', { next:'G08_Grand_2027_Finale', fade:120 });
                await film.still('G08_Grand_2027_Finale', 420);
                phase('victory');
                return;
        }
        this.turn();
    }

    stopInput() {
        if (this.inputEnded) return;
        this.inputEnded = true;
        this.options.apiKey = '';
        this.options.file = null;
        if (this.disconnect) {
            this.disconnect().catch(() => {});
            this.disconnect = null;
        } else if (this.mode !== 'sim') window.freezeHost.input('off').catch(() => {});
    }

    close() {
        this.dial.hide();
        this.stopInput();
        this.controller.abort();
        get('frozenTime').classList.remove('show');
        score.clear();
    }

    fail(kind) {
        if (this.signal.aborted) return;
        home();
        get('message').textContent = kind === 'input'
            ? 'SmartSpectra could not start or lost its input. Check your selected source and access, or choose Simulation.'
            : 'The local media could not play. Check the asset files and try again.';
        get('notice').showModal();
    }
}

function home() {
    run?.close();
    run = null;
    phase('title');
}

function play(options) {
    if (!['title','victory'].includes(stage.dataset.phase)) return;
    run?.close();
    const game = run = new Game(options);
    game.start().catch(() => game.fail('film'));
}

function simulate() {
    if (run?.mode === 'sim') run.blink(performance.now());
}

function volume() {
    const muted = score.toggle();
    get('volume').querySelector('use').setAttribute('href', muted ? '#mute' : '#sound');
    get('volume').setAttribute('aria-label', muted ? 'Unmute' : 'Mute');
}

bindInputs(play);
phase('title');
get('return').onclick = () => get('notice').close();
get('volume').onclick = volume;
get('home').onclick = home;
get('screen').onclick = () => window.freezeHost.screen();
stage.addEventListener('pointerdown', event => {
    if (event.button === 0 && !event.target.closest('button,dialog')) simulate();
});
window.addEventListener('keydown', event => {
    if (event.repeat || document.querySelector('dialog[open]')) return;
    if (event.code === 'Space' && stage.dataset.phase !== 'title' && stage.dataset.phase !== 'victory') {
        event.preventDefault();
        simulate();
    } else if (event.code === 'Escape') home();
    else if (event.code === 'KeyM') volume();
    else if (event.code === 'KeyF') window.freezeHost.screen();
    else if (event.code === 'Enter' && !event.target.closest('button')) {
        if (stage.dataset.phase === 'title') get('play').click();
        else if (stage.dataset.phase === 'victory') get('replay').click();
    }
});
