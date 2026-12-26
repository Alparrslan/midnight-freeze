import { alignment, asset } from './assets.mjs';

const map = alignment.A04;
const [x, y] = map.center_3840x2160;
const [left, right] = map.sector_clockwise_degrees_from_12;
const [pivot] = map.ring_pivot;
const clock = asset('G05_Frozen_Clock_Tower');
const turnMs = [7200, 6400, 5600, 4800, 4000];
const stages = ['Street lights', 'Snowfall', 'City lights', 'Break the ice', 'Midnight'];
const get = id => document.getElementById(id);
const dial = get('dial');
const orbit = get('orbit');
const steps = [...get('steps').children];
const burst = get('burst');

dial.style.left = x / clock.width * 100 + '%';
dial.style.top = y / clock.height * 100 + '%';
dial.style.width = 2 * pivot / clock.width * 100 + '%';
get('orb').style.top = (pivot - map.radius_3840x2160) / (2 * pivot) * 100 + '%';
get('orb').style.width = 144 / (2 * pivot) * 100 + '%';
get('ring').src = asset('A04_Energy_Ring').url;
get('arc').src = asset('A04_Target_Arc').url;
get('orb').src = asset('A04_Moving_Orb').url;
const bursts = ['A04_Failure_Burst', 'A04_Success_Burst'].map(id => {
    const image = new Image();
    image.src = asset(id).url;
    return image;
});

export class Dial {
    level = 0;
    accepting = false;
    last = -Infinity;
    frames = 0;
    elapsed = 0;
    longest = 0;
    raf = 0;

    progress() {
        steps.forEach((node, i) => {
            node.classList.toggle('done', i < this.level);
            node.classList.toggle('current', i === this.level);
        });
        get('steps').setAttribute('aria-label', this.level + ' of 5 restored');
        get('objective').textContent = stages[this.level] ?? 'Time restored';
    }

    start() {
        this.progress();
        const start = performance.now();
        let prev = start;
        this.accepting = true;
        this.open = false;
        dial.classList.add('show');
        const draw = now => {
            if (!this.accepting) return;
            if (prev !== start) {
                this.frames++;
                this.elapsed += now - prev;
                this.longest = Math.max(this.longest, now - prev);
            }
            prev = now;
            const angle = (294 + (now - start) * 360 / turnMs[this.level]) % 360;
            orbit.style.transform = 'rotate(' + angle + 'deg)';
            this.open = angle >= left && angle <= right;
            dial.classList.toggle('green', this.open);
            this.raf = requestAnimationFrame(draw);
        };
        draw(start);
    }

    blink(time) {
        if (!this.accepting || time - this.last < 480) return;
        this.last = time;
        const success = this.open;
        if (success) {
            this.accepting = false;
            cancelAnimationFrame(this.raf);
            this.level++;
            this.progress();
            get('objective').textContent = this.level + ' / 5';
        }
        burst.src = bursts[Number(success)].src;
        burst.getAnimations().forEach(anim => anim.cancel());
        burst.animate([
            { opacity:0, transform:'scale(.73)' },
            { opacity:success ? 1 : .58, offset:.22 },
            { opacity:0, transform:'scale(1.16)' },
        ], { duration:success ? 530 : 360, easing:'ease-out' });
        return success;
    }

    hide() {
        this.accepting = false;
        cancelAnimationFrame(this.raf);
        dial.classList.remove('show', 'green');
        get('hud').classList.remove('show');
    }
}
