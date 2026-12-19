import Phaser from 'phaser';
import './fonts/rubik.css';
import { W, H } from './core/consts';
import { BootScene } from './scenes/Boot';
import { MenuScene } from './scenes/Menu';
import { WorldSelectScene } from './scenes/WorldSelect';
import { GameScene } from './scenes/Game';
import { PauseScene, CompleteScene, GameOverScene } from './scenes/Overlays';
import { SettingsScene } from './scenes/Settings';
import { platform, registerServiceWorker, checkForUpdate } from './core/platform';
import { unlockAudio, initAudio } from './core/audio';
import { input } from './core/input';
import { showUpdateDialog } from './ui/update';

const game = new Phaser.Game({
  type: Phaser.WEBGL,
  parent: 'game',
  width: W,
  height: H,
  backgroundColor: '#140e09',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  render: { antialias: true, roundPixels: false, maxTextures: platform() === 'android' ? 8 : -1, powerPreference: 'high-performance' },
  input: { gamepad: false, activePointers: 3 },
  fps: { target: 60, smoothStep: true },
  disableContextMenu: true,
  scene: [BootScene, MenuScene, WorldSelectScene, GameScene, PauseScene, CompleteScene, GameOverScene, SettingsScene],
});
(window as any).__game = game;
initAudio(game);
// one input frame per game step: poll pads before the scenes update, clear edges after all of them
game.events.on(Phaser.Core.Events.PRE_STEP, () => input.pollPad());
game.events.on(Phaser.Core.Events.POST_STEP, () => input.endFrame());

const unlock = () => unlockAudio();
window.addEventListener('pointerdown', unlock, { capture: true });
window.addEventListener('keydown', unlock, { capture: true });

registerServiceWorker();
setTimeout(() => checkForUpdate(showUpdateDialog), 2500);

// Android: keep the game paused in the background, back button pauses (handled by input)
if (platform() === 'android') {
  const app = window.Capacitor?.Plugins?.App;
  app?.addListener?.('pause', () => game.loop.sleep());
  app?.addListener?.('resume', () => game.loop.wake());
}
// lock to landscape where the browser allows it (installed PWA / fullscreen)
try { (screen.orientation as any)?.lock?.('landscape').catch(() => {}); } catch { /* not supported */ }
