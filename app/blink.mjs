import { SmartSpectraSDK, MetricType, ProcessingStatus, ValidationCode } from '@smartspectra/node-sdk/renderer';
import { decodeMetrics } from '@smartspectra/node-sdk/messages';

// A local file contributes pixels only. A missing or invalid source ends the run.
async function fileVideo(file, lifetime, failed) {
    const still = /\.(png|jpe?g|webp)$/i.test(file.name);
    const source = document.createElement(still ? 'img' : 'video');
    const url = URL.createObjectURL(file);
    const surface = document.createElement('canvas');
    surface.width = 640;
    surface.height = 480;
    const ctx = surface.getContext('2d', { alpha: false });
    let timer;
    lifetime.addEventListener('abort', () => {
        clearInterval(timer);
        source.onerror = null;
        if (!still) source.pause();
        source.removeAttribute('src');
        if (!still) source.load();
        URL.revokeObjectURL(url);
    }, { once: true });
    source.onerror = failed;
    if (still) {
        source.src = url;
        await source.decode();
    } else {
        source.loop = true;
        source.muted = true;
        source.playsInline = true;
        source.src = url;
        await source.play();
    }
    lifetime.throwIfAborted();
    const width = still ? source.naturalWidth : source.videoWidth;
    const height = still ? source.naturalHeight : source.videoHeight;
    if (!width || !height) throw new Error('No video frames');
    const scale = Math.min(surface.width / width, surface.height / height);
    const w = width * scale, h = height * scale;
    const draw = () => ctx.drawImage(source, (640 - w) / 2, (480 - h) / 2, w, h);
    draw();
    const trackStream = surface.captureStream(30);
    timer = setInterval(draw, 1000 / 30);
    return trackStream;
}

export async function startBlink({ apiKey, file, stream, signal, onBlink, onStatus, onValidation, onError }) {
    signal.throwIfAborted();
    if (!apiKey?.trim() || Boolean(file) === Boolean(stream)) throw new Error('Select one input');
    const lifetime = new AbortController();
    const active = lifetime.signal;
    let sdk, closing;
    function stop() {
        if (closing) return closing;
        closing = Promise.resolve().then(async () => {
            if (!sdk) return;
            try { await sdk.stop(); } finally { sdk.destroy(); }
        }).catch(() => {});
        signal.removeEventListener('abort', stop);
        window.removeEventListener('pagehide', stop);
        lifetime.abort();
        stream?.getTracks().forEach(track => track.stop());
        return closing;
    }
    function failed() {
        if (active.aborted) return;
        stop();
        onError();
    }
    signal.addEventListener('abort', stop, { once: true });
    window.addEventListener('pagehide', stop, { once: true });
    try {
        if (file) stream = await fileVideo(file, active, failed);
        active.throwIfAborted();
        const tracks = stream.getTracks();
        if (tracks.length !== 1 || tracks[0].kind !== 'video' || tracks[0].readyState !== 'live') {
            throw new Error('A video-only stream is required');
        }
        tracks[0].addEventListener('ended', failed, { signal: active });
        sdk = new SmartSpectraSDK({
            apiKey, requestedMetrics: [MetricType.BLINKING],
            enableTelemetry: false, enableAccumulatedOutput: false,
        });
        apiKey = '';
        sdk.useMediaStream(stream);
        sdk.on('error', failed);
        sdk.on('processingStatus', code => {
            if (active.aborted) return;
            if (code === ProcessingStatus.kError) failed();
            else onStatus(code === ProcessingStatus.kRunning);
        });
        sdk.on('validationStatus', code => {
            if (!active.aborted) onValidation(code === ValidationCode.kOk);
        });
        let lastSample = 0, closed = false;
        sdk.on('metrics', bytes => {
            if (active.aborted) return;
            const received = performance.now();
            try {
                const samples = decodeMetrics(bytes).face?.blinking ?? [];
                for (const sample of samples) {
                    const time = Number(sample.timestamp);
                    if (time > 0 && Number.isFinite(time)) {
                        if (time <= lastSample) continue;
                        lastSample = time;
                    }
                    const rising = !closed && sample.detected === true;
                    closed = sample.detected === true;
                    if (rising) onBlink(received);
                }
            } catch { failed(); }
        });
        await sdk.start();
        active.throwIfAborted();
        return { stop };
    } catch {
        await stop();
        throw new Error('Blink input could not start');
    }
}
