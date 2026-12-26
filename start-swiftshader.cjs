'use strict';

const path = require('node:path');
const fs = require('node:fs');
const { spawn } = require('node:child_process');
const { mediaPaths, audioPaths } = require('./app/assets.mjs');

const [, , mode] = process.argv;
if (process.argv.length > 3 || ![undefined, '--media', '--live'].includes(mode)) {
    console.error('Use npm start, npm run live or npm run media.');
    process.exit(1);
}

function available(relative) {
    try {
        const item = fs.statSync(path.join(__dirname, relative));
        return item.isFile() && item.size > 0;
    } catch { return false; }
}

const visuals = mediaPaths.filter(file => !audioPaths.includes(file));
const missing = visuals.filter(file => !available(file));
if (mode === '--media' || missing.length) {
    for (const file of missing) console.error('Missing visual', file);
    console.log('Visuals:', visuals.length - missing.length, 'of', visuals.length);
    for (const [folder, label] of [['music', 'Score'], ['sfx', 'Optional effects']]) {
        const files = audioPaths.filter(file => file.startsWith('assets/audio/' + folder + '/'));
        const absent = files.filter(file => !available(file));
        console.log(label + ':', files.length - absent.length, 'of', files.length);
        for (const file of absent) console.log('Skipped', file);
    }
    process.exitCode = missing.length ? 1 : 0;
} else if (process.platform !== 'win32' || process.arch !== 'x64') {
    console.error('This launcher targets Windows x64.');
    process.exitCode = 1;
} else if (mode === '--live' && !available('app/dist/input.mjs')) {
    console.error('Run npm run build before using SmartSpectra.');
    process.exitCode = 1;
} else {
    try {
        // Resolve the installed runtime without invoking an installer on a missing binary.
        const dist = path.join(path.dirname(require.resolve('electron/package.json')), 'dist');
        const icd = path.join(dist, 'vk_swiftshader_icd.json');
        const exe = path.join(dist, 'electron.exe');
        for (const file of [exe, icd, path.join(dist, 'vk_swiftshader.dll')]) fs.accessSync(file);
        if (available('app/dist/input.mjs')) {
            require.resolve('@smartspectra/node-sdk/main');
            require.resolve('@smartspectra/node-sdk/preload');
        }
        const env = { ...process.env, VK_DRIVER_FILES: icd, VK_ICD_FILENAMES: icd };
        for (const flag of ['VK_ADD_DRIVER_FILES', 'VK_LOADER_DRIVERS_SELECT', 'VK_LOADER_DRIVERS_DISABLE',
            'SMARTSPECTRA_DIAGNOSTICS', 'ELECTRON_RUN_AS_NODE', 'NODE_OPTIONS', 'ELECTRON_ENABLE_LOGGING']) {
            delete env[flag];
        }
        const args = mode === '--live' ? [__dirname, mode] : [__dirname];
        const game = spawn(exe, args, { cwd: __dirname, env, stdio: 'ignore' });
        game.on('exit', code => { process.exitCode = code ?? 1; });
        game.on('error', () => {
            console.error('Electron could not start.');
            process.exitCode = 1;
        });
    } catch {
        console.error('Check the installed packages and run npm run runtime to provision Electron with SwiftShader.');
        process.exitCode = 1;
    }
}
