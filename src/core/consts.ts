// Layout and world definitions. Logical resolution 1920x1080, scaled with FIT.
export const W = 1920;
export const H = 1080;

// Play area: ~55% of the screen width, centred (matches the mockups).
export const COLS = 7;
export const MAX_ROWS = 8;
export const CELL_W = 151;
export const CELL_H = 76;
export const BRICK_W = 149; // collision box
export const BRICK_H = 74;
export const BRICK_ART_W = 160; // drawn a little larger: the art has transparent margins
export const BRICK_ART_H = 84;
export const PLAY_W = COLS * CELL_W; // 1057
export const PLAY_L = Math.round((W - PLAY_W) / 2); // 432
export const PLAY_R = PLAY_L + PLAY_W; // 1489
export const PLAY_T = 142; // ceiling (under the HUD)
export const GRID_T = 205; // top of the first brick row
export const PADDLE_Y = 950; // paddle centre
export const DEATH_Y = H + 40;

export const BALL_R = 26;
export const PADDLE_W = 280; // normal paddle collision width
export const PADDLE_H = 34; // collision thickness (top surface matters)

export const LIVES = 3;
export const MAX_LIVES = 5;
export const POWER_TIME = 12; // seconds
export const FIRE_TIME = 8;

export type WorldId = 'desert' | 'military' | 'factory' | 'snow';
export const WORLD_IDS: WorldId[] = ['desert', 'military', 'factory', 'snow'];
export const LEVELS_PER_WORLD = 10;
export const TOTAL_LEVELS = WORLD_IDS.length * LEVELS_PER_WORLD;

export interface WorldDef {
  id: WorldId;
  name: string;
  short: string;
  baseSpeed: number; // px/s
  hudTint: number; // multiplies the stone button art
  hudPanelTint: number;
  hudText: string;
  hudStroke: string;
  scoreColor: string;
  accent: number; // ring / glow colour
  dust: number[]; // particle colours when bricks break
  spark: number;
  panels: boolean; // separate inner panels (military/factory/snow) or a single bar with dividers (desert)
  hudAlpha: number;
  ringTrack: number;
}

export const WORLDS: Record<WorldId, WorldDef> = {
  desert: {
    id: 'desert', name: 'מבצר המדבר', short: 'מדבר', baseSpeed: 600,
    hudTint: 0xfff4e2, hudPanelTint: 0xfff4e2, hudText: '#3a2a1a', hudStroke: '#fff7ea', scoreColor: '#3a2a1a',
    accent: 0xf2a33a, dust: [0xe8c48a, 0xd9a866, 0xf3dcb0], spark: 0xffc46b, panels: false, hudAlpha: 1, ringTrack: 0xe6d5b8,
  },
  military: {
    id: 'military', name: 'בסיס צבאי', short: 'צבאי', baseSpeed: 650,
    hudTint: 0x7f8f6c, hudPanelTint: 0x55604a, hudText: '#f3f1e4', hudStroke: '#1b2016', scoreColor: '#f3f1e4',
    accent: 0xf3c33f, dust: [0xb9b9b0, 0x8e8f86, 0xd8d6cc], spark: 0xffe08a, panels: true, hudAlpha: 1, ringTrack: 0x2d3326,
  },
  factory: {
    id: 'factory', name: 'מפעל הפלדה', short: 'מפעל', baseSpeed: 700,
    hudTint: 0x8d8a87, hudPanelTint: 0x4a4744, hudText: '#ffffff', hudStroke: '#141210', scoreColor: '#ffb24a',
    accent: 0xff8a26, dust: [0x8a8682, 0x5c5854, 0xff9a3c], spark: 0xffa236, panels: true, hudAlpha: 1, ringTrack: 0x2a2725,
  },
  snow: {
    id: 'snow', name: 'מוצב השלג', short: 'שלג', baseSpeed: 750,
    hudTint: 0xd4f0ff, hudPanelTint: 0xb5e2fa, hudText: '#ffffff', hudStroke: '#1d3c5c', scoreColor: '#ffffff',
    accent: 0x58d0ff, dust: [0xe8f8ff, 0xbfe8ff, 0xffffff], spark: 0xbff0ff, panels: true, hudAlpha: 0.82, ringTrack: 0x284766,
  },
};

export const levelIndex = (world: number, level: number) => world * LEVELS_PER_WORLD + level; // 0-based
export const levelLabel = (idx: number) => String(idx + 1).padStart(2, '0');
