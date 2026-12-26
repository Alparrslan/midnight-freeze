'use strict';

const { app, BrowserWindow, ipcMain, session } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { existsSync, statSync } = require('node:fs');

const liveLaunch = process.argv.includes('--live');
const hasAdapter = existsSync(path.join(__dirname, 'dist', 'input.mjs'));
const entry = path.join(__dirname, 'index.html');
const localPage = pathToFileURL(entry).href;

app.commandLine.appendSwitch('disable-background-networking');
app.commandLine.appendSwitch('disable-component-update');

async function openGame() {
    const { audioPaths } = await import('./assets.mjs');
    const audioFiles = audioPaths.filter(file => {
        try {
            const stat = statSync(path.join(__dirname, '..', file));
            return stat.isFile() && stat.size > 0;
        } catch { return false; }
    });
    const browser = session.defaultSession;
    if (hasAdapter) {
        browser.registerPreloadScript({
            type: 'frame', filePath: require.resolve('@smartspectra/node-sdk/preload'),
        });
    }
    const window = new BrowserWindow({
        width: 1280, height: 720, minWidth: 760, minHeight: 460,
        useContentSize: true, backgroundColor: '#061226', show: false,
        webPreferences: {
            sandbox: true, contextIsolation: true, nodeIntegration: false, devTools: false,
            preload: path.join(__dirname, 'control.cjs'),
            additionalArguments: liveLaunch ? ['--mf-live'] : [],
        },
    });
    window.removeMenu();
    const view = window.webContents;
    const fromGame = event => event.sender === view && event.senderFrame === view.mainFrame
        && view.getURL() === localPage;

    let connected = false;
    let camera = false;
    function allowVideo(sender, kind) {
        return camera && sender === view && kind === 'media' && view.getURL() === localPage;
    }
    browser.setPermissionCheckHandler((sender, kind, origin, details) =>
        allowVideo(sender, kind) && details.mediaType === 'video');
    browser.setPermissionRequestHandler((sender, kind, reply, details) => {
        const types = details.mediaTypes;
        reply(allowVideo(sender, kind) && types?.length === 1 && types[0] === 'video');
    });
    browser.setDisplayMediaRequestHandler((_request, reply) => reply({}));
    browser.webRequest.onBeforeRequest(
        { urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] },
        (_request, reply) => reply({ cancel: true }),
    );
    view.setWindowOpenHandler(() => ({ action: 'deny' }));
    view.on('will-navigate', event => event.preventDefault());
    view.on('did-start-navigation', () => { camera = false; });
    ipcMain.on('freeze:audio-files', event => {
        event.returnValue = fromGame(event) ? audioFiles : [];
    });
    ipcMain.handle('freeze:screen', event => {
        if (fromGame(event)) window.setFullScreen(!window.isFullScreen());
    });
    ipcMain.handle('freeze:input', (event, mode) => {
        if (!fromGame(event)) return false;
        camera = false;
        if (mode === 'off') return true;
        if (mode !== 'file' && !(liveLaunch && mode === 'live')) return false;
        if (!hasAdapter) return false;
        if (!connected) {
            const { bindSmartSpectraIpc } = require('@smartspectra/node-sdk/main');
            bindSmartSpectraIpc(window, { logger: () => {} });
            connected = true;
        }
        camera = mode === 'live';
        return true;
    });
    await window.loadFile(entry);
    window.show();
}

app.whenReady().then(openGame).catch(() => app.exit(1));
app.on('window-all-closed', () => app.quit());
