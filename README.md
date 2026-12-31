# Echo Heist

[![version](https://img.shields.io/github/v/release/D2ubleAA/echo-heist.svg?style=flat&label=version&color=2563eb)](https://github.com/D2ubleAA/echo-heist/releases/latest) [![downloads](https://img.shields.io/github/downloads/D2ubleAA/echo-heist/total.svg?style=flat&label=downloads&color=0f766e)](https://github.com/D2ubleAA/echo-heist/releases) [![tests](https://img.shields.io/github/actions/workflow/status/D2ubleAA/echo-heist/test.yml?branch=main&style=flat&label=tests)](https://github.com/D2ubleAA/echo-heist/actions/workflows/test.yml) [![license](https://img.shields.io/github/license/D2ubleAA/echo-heist.svg?style=flat&label=license&color=6554c0)](https://github.com/D2ubleAA/echo-heist/blob/main/LICENSE)

**Five moves to record the crime. Five more to pull it off with your past self.**

<p align="center">
  <a href="https://d2ubleaa.github.io/echo-heist/"><img src=".github/play.svg" width="760" alt="Play Echo Heist in your browser"></a>
</p>

Every clock in the city has stopped at midnight. Help Kit steal the missing seconds by recording one side of a break-in and playing the other.

**[Play now](https://d2ubleaa.github.io/echo-heist/) · [Player guide](GUIDE.md) · [Download the offline edition](https://github.com/D2ubleAA/echo-heist/releases/latest)**

## Your first heist

Start in the left room. Swipe up or tap the glowing arrow. Step on the triangle on beat **2**, then the diamond on beat **5**. Your recording will play back as you move on the right. Match both locks and pocket two coins for a perfect job.

| Mode | What to try |
| --- | --- |
| Campaign | Crack 30 vaults, time the laser shutters and steal back the missing hour. |
| Daily | Replay the UTC challenge and share your best result. |
| Random | Generate two rooms that can be cleared with both coins. |
| Skins | Collect up to 90 stars to unlock all eight looks. |

A **◆ Ghost job** means you opened the vault with both coins in one take, without hints or rewinds. **Retry vault** keeps your recording for another shot at a coin. For the medal, restart both rooms and put the whole plan together.

Swipe, tap a lit tile or use the arrows. **W** waits when available. **Z** undoes a beat and **H** shows a hint. **R** restarts and **M** toggles sound. The game also supports reduced motion.

## Play offline

Extract the ZIP from [Releases](https://github.com/D2ubleAA/echo-heist/releases/latest) and open `index.html`. In a checkout, open [docs/index.html](docs/index.html). Keep the files together. There’s no build step, sign-in or runtime dependency.

Progress and settings live in browser storage when available. If you have two tabs open, changing sound in one keeps the stars and medals you earned in the other. Restarting clears the current checkpoint.

The downloads badge counts GitHub release assets, including offline ZIPs. It does not measure plays.

## Run the checks

Use the Node version in [.nvmrc](.nvmrc). Playwright is a development dependency.

```sh
npm ci --ignore-scripts
npx --no-install playwright install chromium firefox webkit
npm test
```

The solver checks both rooms together, including switch timing, waits and both coins. The campaign test earns all 90 stars in Chromium. Browser checks cover touch at 320 pixels and keyboard and mouse at 1024 pixels in Chromium, Firefox and WebKit. Regression tests cover rotation, older saves and vault retries after a reload.

CI extracts the offline ZIP and runs the full suite again with the browser offline, including the campaign and two-tab save tests. You can point the suite at your own extracted copy by setting `GAME_URL` to the file URL of its `index.html`. The release job checks the ZIP’s SHA-256 against the tested file before uploading it.

## License

[ISC](LICENSE) covers the original code and artwork.
