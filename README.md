# שובר קירות

Brick breaker in Hebrew: 4 worlds (desert fortress, army base, steel factory, snow outpost), 40 hand-made levels, explosive chains, 8 power-ups, fire ball, lasers.

- Play in the browser: https://israelb014.github.io/shover-kirot/
- Downloads (Windows, Linux, Android): https://israelb014.github.io/shover-kirot/download/

## Controls
Mouse or touch drag moves the paddle; click/tap launches. Keyboard: arrows or A/D, space to launch, Esc to pause. Gamepad (Xbox/DualSense): stick or d-pad, A/✕ to launch, Start to pause.

## Build
```
npm ci
npm run dev        # dev server on :4352
npm run build      # assets + type check + web build into dist/
npm test           # unit tests (physics, bricks, power-ups) + build checks
node scripts/playall.mjs http://127.0.0.1:4352/   # bot plays first + last level of each world
node scripts/shots.mjs http://127.0.0.1:4352/ docs/polish/tmp   # screenshot tour
npm run dist:linux / dist:win
```
Android: `npm run build && npx cap sync android && cd android && ./gradlew assembleRelease` (needs the keystore env vars).

Release: bump `version` in package.json, push tag `v<version>`; the workflow builds all four platforms, creates the GitHub Release and deploys Pages. Desktop updates through electron-updater, Android checks the latest release APK.

Debug URL flags: `?level=1..40`, `?unlock=N`, `?bot`, `?god`, `?power=<id>`, `?quality=low|medium|high`, `?speed=N`, `?seed=N`, `?noupdate`.

Comparison against the mockups: `docs/polish/gap-list.md`, final screenshots in `docs/polish/after/`.

See CREDITS.md for art, font and audio sources.
