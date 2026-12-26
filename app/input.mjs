const host = window.freezeHost;
const get = id => document.getElementById(id);
const settings = get('settings');
const key = get('credential');
const consent = get('consent');
const source = get('source');
const descriptions = {
    sim: 'Press Space or tap the scene to simulate a blink. No SDK, camera or credits.',
    file: 'SmartSpectra reads blinks from a looping local file. Uses SDK credits. Your camera and microphone stay off.',
    live: host.live
        ? 'SmartSpectra will use your camera for blink detection during play. Uses SDK credits. Microphone and telemetry stay off.'
        : 'Live camera is disabled in this session. Launch with --live to enable the consent option. No device is active.',
};
const labels = { sim:'Simulation · Space', file:'SmartSpectra · File', live:'SmartSpectra · Live' };
let selected = host.live ? 'live' : 'sim';
let pending;

function select(mode) {
    pending = mode;
    const blocked = mode === 'live' && !host.live;
    for (const btn of get('modes').children) btn.setAttribute('aria-pressed', btn.dataset.mode === mode);
    get('description').textContent = descriptions[mode];
    get('sourceRow').hidden = mode !== 'file';
    get('keyRow').hidden = mode === 'sim' || blocked;
    get('consentRow').hidden = mode !== 'live' || blocked;
    source.required = mode === 'file';
    key.required = mode !== 'sim' && !blocked;
    consent.checked = false;
    consent.required = mode === 'live' && !blocked;
    get('confirm').disabled = blocked;
    get('confirm').textContent = mode === 'live' ? 'Allow & play' : 'Play';
    key.value = '';
}

export function bindInputs(play) {
    function open() {
        select(selected);
        settings.showModal();
    }
    get('modeName').textContent = labels[selected];
    get('input').onclick = open;
    get('play').onclick = get('replay').onclick = () => selected === 'sim' ? play({ mode:'sim' }) : open();
    get('close').onclick = () => settings.close();
    settings.onclose = () => {
        key.value = '';
        consent.checked = false;
    };
    for (const btn of get('modes').children) btn.onclick = () => select(btn.dataset.mode);
    get('options').onsubmit = event => {
        event.preventDefault();
        if (pending === 'live' && (!host.live || !consent.checked)) return;
        if (pending !== 'sim' && !key.value.trim()) return;
        selected = pending;
        get('modeName').textContent = labels[selected];
        const options = { mode:selected, file:selected === 'file' ? source.files[0] : null, apiKey:key.value.trim() };
        key.value = '';
        settings.close();
        play(options);
    };
}

export async function connect(options, signal, handlers) {
    const { mode, file } = options;
    let stream;
    try {
        if (signal.aborted || !await host.input(mode)) throw new Error('Unavailable');
        const { startBlink } = await import('./dist/input.mjs');
        signal.throwIfAborted();
        if (mode === 'live' && host.live) {
            // Only reachable from the live launch AND the single-run consent form.
            stream = await navigator.mediaDevices.getUserMedia({
                video: { width:{ ideal:640 }, height:{ ideal:480 }, frameRate:{ ideal:30 } },
                audio:false,
            });
        }
        signal.throwIfAborted();
        const session = await startBlink({ file, stream, apiKey:options.apiKey, signal, ...handlers });
        return async () => {
            stream?.getTracks().forEach(track => track.stop());
            await host.input('off');
            await session.stop().catch(() => {});
        };
    } catch {
        stream?.getTracks().forEach(track => track.stop());
        await host.input('off').catch(() => {});
        throw new Error('Input unavailable');
    } finally {
        options.apiKey = '';
    }
}
