# Midnight Freeze

*One blink can change everything.*

A city freezes at 23:59 on New Year's Eve. Blink both eyes when the orb enters the green zone. Each successful blink restores part of the city. Five unlock the 2027 finale. A miss keeps your progress.

**Windows x64.** This checkout contains all eight stills, 16 animation files and four sections of the ACE-Step v1.5 XL score. Play all five stages in Simulation after installing the runtime. No additional media, camera or SDK key is required for Simulation. The eight optional sound effects are omitted.

## Set up

Use 64-bit Node.js 24 with npm on Windows. Run the following commands in the folder containing `package.json`.

1. Check the bundled files with Node alone.

   ```powershell
   node start-swiftshader.cjs --media
   ```

   A fresh checkout should report **24 of 24 visuals**, **4 of 4 score files** and **0 of 8 optional effects**, with exit code 0. The check tests file presence and nonzero size. Missing visuals block startup. The game skips missing or undecodable audio cues and continues playing. All media paths are relative to this checkout.

2. Review the [Presage terms](https://physiology.presagetech.com/tos) and [privacy policy](https://api.physiology.presagetech.com/privacypolicy) before installing or using SmartSpectra. In a fresh checkout, install the locked packages, provision Electron, then build the local SDK adapter.

   ```powershell
   npm ci --include=dev --registry=https://registry.npmjs.org/ --no-audit --no-fund
   npm run runtime
   npm run build
   ```

   The lockfile pins official npm registry URLs and integrity hashes for [SmartSpectra Node SDK 3.5.0](https://www.npmjs.com/package/@smartspectra/node-sdk/v/3.5.0), its Windows native package, [Electron 43.8.1](https://www.npmjs.com/package/electron/v/43.8.1), [esbuild 0.25.12](https://www.npmjs.com/package/esbuild/v/0.25.12) and dependencies. The `runtime` command invokes Electron's own installer for its [versioned release](https://github.com/electron/electron/releases/tag/v43.8.1). Use the default upstream sources without mirror overrides. Installation requires network access. The launcher selects the bundled SwiftShader Vulkan driver for this process. Keep installed binaries and `app/dist/` local.

3. Start the game.

   ```powershell
   npm start
   ```

   Simulation can run before the SDK adapter is built. Both SmartSpectra modes require the build step. Restart after building.

## Optional sound effects

Permission to redistribute the eight finished effects separately has not been verified. The original clock recording was traced to [Pixabay](https://pixabay.com/) using “Clock Ticking” and 83775 from its filename. Confirm the recording and its terms before use. The other mixes reference third-party samples, including Microsoft resources. The game never downloads recordings or extracts samples from installed software.

To add effects locally, create `assets/audio/sfx/` in this checkout. Place any individually authorized WAVs there using the exact names below. You can supply the finished effects with permission or your own compatible sounds. Use stereo 48 kHz, 24-bit PCM WAV for a match to the original mix.

| Local filename | Playback |
| --- | --- |
| `S02_Clock_Tick.wav` | Seamless tick loop during the approach and gameplay |
| `S03_Time_Freeze.wav` | Freeze at 23:59 |
| `S04_Blink_Success.wav` | Successful blink |
| `S05_Blink_Failure.wav` | Missed target |
| `S06_Ice_Break.wav` | Clock ice breaks |
| `S07_Fireworks.wav` | Fireworks |
| `S08_Midnight_Bell.wav` | Midnight bell |
| `S09_Crowd_Celebration.wav` | Crowd celebration |

Run `npm run media` to check the files, then restart the app. Any subset works. The effects folder is excluded from Git. Keep third-party recordings out of commits.

## Play and input

| Mode | How to start | Device and account use |
| --- | --- | --- |
| Simulation | Select **Play** on a normal launch. Press **Space** or click the scene in the green zone. | No SDK session, credits, camera or microphone. |
| Virtual file | Open the input menu, choose **Virtual file**, select a permitted local video with visible blinks, enter your own key and choose **Play**. | Real SDK processing. A muted looping video supplies a 640 × 480 canvas stream targeting 30 fps. No camera or microphone. |
| Live camera | Start separately with `npm run live`. Select **Live camera**, enter your key, check the camera consent box for this run and select **Allow & play**. | Real SDK processing with video only. The launch option alone grants no access. Windows must also allow camera access. |

**Esc** returns to the title during play. **M** toggles sound and **F** toggles fullscreen. Choose **Play again** after the finale. Only the active dial accepts blinks. Duplicate detections and blinks during transitions do not advance the game.

## Privacy and credentials

- Use only footage and faces you have permission to process. Virtual input never falls back to a physical camera. The app denies microphone and screen capture requests. Camera access requires a separate live launch and fresh in-game consent for each run.
- During the freeze sequence, SDK modes provide a video-only stream to SmartSpectra and request only `BLINKING`. The game uses blink events for timing and SDK status for feedback. It stops input at the fifth success, on return to the title or on exit. The game does not intentionally save recordings or measurement histories.
- The SDK processes blinks on the device. Both SDK modes require [online authentication](https://presagetech.com/docs/smartspectra-sdk/headless-testing-in-ci.md) and can consume credits. The game disables [SDK telemetry](https://presagetech.com/docs/smartspectra-sdk/telemetry-and-privacy) and accumulated output. It does not request AI Insights. Use Simulation to avoid opening a session.
- Enter your own API key only in the masked field for the current run. The game clears the field and passes the key to the SDK in memory. Never put keys in source files, commands, screenshots, commits or issue reports.
- The Git allowlist excludes new files by default. Keep optional effects, dependencies, build output and recordings outside version control. Review staged changes for secrets before sharing. Ignore rules do not protect edits to tracked files or forced additions.

## Validation scope

**This package, Simulation.** The game ran on Windows x64 with Electron 43.8.1 and SwiftShader using only bundled media, with all eight optional effects absent. Five simulated Space inputs restored the city. The four score sections started in order. The snow loop, final artwork, replay and return to the title were verified. No SDK session or device capture was used. The portable SDK adapter has been build-checked only.

**Original build, real SDK and virtual video.** A controlled run on Windows x64 used SmartSpectra 3.5.0 with Electron 43.8.1 and SwiftShader. The video playhead was positioned at 1.40 seconds for the first turn. The dial speed and target stayed unchanged. A real `BLINKING` event reached the dial at 46.8° inside the 22.5°–67.5° target. The street lights came on and Snowfall opened at 1/5. The test stopped there. It used no simulated input, physical camera or microphone. The remaining four stages and live camera operation were outside this SDK test.

**Original build, live camera.** In a separate, consented test using a built-in laptop camera, one SmartSpectra 3.5.0 `BLINKING` event triggered a hit at 43.70° inside the 22.5°–67.5° target. The street lights came on and Snowfall opened at 1/5. The test ended there. The player confirmed blinking both eyes together. The SDK reports a single blink flag without separate left and right eye readings. The test used no virtual video, simulated input or microphone. The recording shows only the game and event data.

**Original build, Simulation.** A separate SDK-free playthrough checked a miss, duplicate and transition handling, all five stages, the finale and replay.

## Rights and distribution

No open-source license has been selected for the game code. SmartSpectra is proprietary and subject to the provider's terms. Installing dependencies separately grants no permission from this project to redistribute third-party software.

The project owner authorized inclusion of the G01–G08 images, A01–A11 animations and overlays, and the four S01 music sections produced with ACE-Step v1.5 XL. No general reuse license is granted here. The optional S02–S09 recordings are outside the repository.
