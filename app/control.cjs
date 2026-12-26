'use strict';

const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('freezeHost', {
    audioFiles: ipcRenderer.sendSync('freeze:audio-files'),
    live: process.argv.includes('--mf-live'),
    screen: () => ipcRenderer.invoke('freeze:screen'),
    input: mode => ipcRenderer.invoke('freeze:input', mode),
});
