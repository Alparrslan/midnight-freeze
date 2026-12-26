import { asset } from './assets.mjs';

const scene = document.getElementById('scene');
const weather = document.getElementById('weather');
const warmth = document.getElementById('warmth');
const city = document.getElementById('city');
const posters = {
    A01_City_Approach: 'G01_Main_City',
    A02_Crowd_Animation: 'G03_Crowd_Scene',
    A03_Time_Freeze: 'G01_Main_City',
    A05_Street_Lights_Restoration: 'G04_Frozen_City',
    A07_Buildings_Restoration: 'G06_Partially_Restored_City',
    A08_Ice_Break: 'G05_Frozen_Clock_Tower',
    A09_Midnight_Clock_Transition: 'G02_Clock_Tower',
    A11_Grand_2027_Finale: 'G07_Fireworks_Celebration',
};

export const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

function dispose(el) {
    if (!el || el === city) return;
    el.remove();
    if (el.tagName === 'VIDEO') {
        el.pause();
        el.removeAttribute('src');
        el.removeAttribute('poster');
        el.load();
    }
}

// Keep the previous frame underneath until the replacement is decoded and opaque.
export class Cinema {
    front = city;
    loaded = new Map();
    clips = [];
    constructor(signal) {
        this.signal = signal;
        signal.addEventListener('abort', () => this.clear(), { once: true });
    }

    prepare(id) {
        this.signal.throwIfAborted();
        if (this.loaded.has(id)) return this.loaded.get(id);
        const info = asset(id);
        const movie = info.format !== 'png';
        const el = document.createElement(movie ? 'video' : 'img');
        el.dataset.asset = id;
        if (movie) {
            el.muted = true;
            el.playsInline = true;
            el.preload = 'auto';
            if (posters[id]) el.poster = asset(posters[id]).url;
        } else {
            el.alt = '';
            el.decoding = 'async';
        }
        const ready = new Promise((resolve, reject) => {
            el.addEventListener(movie ? 'loadeddata' : 'load', resolve, { once: true });
            el.addEventListener('error', () => reject(new Error(id)), { once: true });
        });
        ready.catch(() => {}); // A prefetched file is reported when its scene is requested.
        this.loaded.set(id, { el, ready });
        el.src = info.url;
        return { el, ready };
    }

    async take(id) {
        const { el, ready } = this.prepare(id);
        await ready;
        if (el.tagName === 'IMG') await el.decode();
        this.signal.throwIfAborted();
        this.loaded.delete(id);
        return el;
    }

    reveal(el, duration) {
        const old = this.front;
        this.front = el;
        scene.append(el);
        const fade = el.animate([{ opacity:0 }, { opacity:1 }], { duration, easing:'ease-in-out' });
        fade.onfinish = () => dispose(old);
    }

    async still(id, duration = 360) {
        this.reveal(await this.take(id), duration);
        await wait(duration);
        this.signal.throwIfAborted();
    }

    async movie(id, { start, next, fade = 200, snow = false } = {}) {
        const video = await this.take(id);
        const done = new Promise((resolve, reject) => {
            video.onended = resolve;
            video.onerror = () => reject(new Error(id));
            this.signal.addEventListener('abort', () => resolve(), { once: true });
        });
        done.catch(() => {});
        if (snow) weather.append(video);
        else this.reveal(video, fade);
        await video.play();
        this.signal.throwIfAborted();
        start?.();
        if (next) this.prepare(next);
        await done;
        this.signal.throwIfAborted();
        const stats = video.getVideoPlaybackQuality();
        this.clips.push({ id:id.slice(0,3), frames:stats.totalVideoFrames, dropped:stats.droppedVideoFrames });
        video.onended = video.onerror = null;
    }

    async snowfall() {
        await this.movie('A06_Snowfall_Activation', { snow:true, next:'A06_Snowfall_Loop' });
        const loop = await this.take('A06_Snowfall_Loop');
        loop.loop = true;
        const last = weather.firstElementChild;
        weather.append(loop);
        await loop.play();
        this.signal.throwIfAborted();
        dispose(last);
    }

    light(level) {
        warmth.style.opacity = level;
    }

    stopSnow() {
        const snow = weather.firstElementChild;
        if (!snow) return;
        const fade = snow.animate([{ opacity:1 }, { opacity:0 }], { duration:480, fill:'forwards' });
        fade.onfinish = () => dispose(snow);
    }

    clear() {
        for (const { el } of this.loaded.values()) dispose(el);
        this.loaded.clear();
        for (const el of [...scene.children, ...weather.children]) dispose(el);
        this.light(0);
        city.classList.remove('wide');
    }
}
