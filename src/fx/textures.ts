// Procedural textures for effects only (particles, glows, light cones, vignette). No game art is drawn here.
import Phaser from 'phaser';

function canvas(scene: Phaser.Scene, key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  if (scene.textures.exists(key)) return;
  const t = scene.textures.createCanvas(key, w, h)!;
  draw(t.getContext());
  t.refresh();
}

export function makeFxTextures(scene: Phaser.Scene) {
  const radial = (key: string, size: number, stops: [number, string][]) =>
    canvas(scene, key, size, size, (c) => {
      const g = c.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
      for (const [o, col] of stops) g.addColorStop(o, col);
      c.fillStyle = g; c.fillRect(0, 0, size, size);
    });
  radial('fx_dot', 32, [[0, 'rgba(255,255,255,1)'], [0.45, 'rgba(255,255,255,0.8)'], [1, 'rgba(255,255,255,0)']]);
  radial('fx_glow', 128, [[0, 'rgba(255,255,255,0.9)'], [0.35, 'rgba(255,255,255,0.35)'], [1, 'rgba(255,255,255,0)']]);
  radial('fx_smoke', 128, [[0, 'rgba(255,255,255,0.55)'], [0.5, 'rgba(255,255,255,0.22)'], [1, 'rgba(255,255,255,0)']]);
  // centre darkening so the bricks stand out against the busy backgrounds
  canvas(scene, 'fx_vignette', 512, 288, (c) => {
    const g = c.createRadialGradient(256, 130, 20, 256, 144, 300);
    g.addColorStop(0, 'rgba(0,0,0,0.42)');
    g.addColorStop(0.55, 'rgba(0,0,0,0.26)');
    g.addColorStop(1, 'rgba(0,0,0,0.0)');
    c.fillStyle = g; c.fillRect(0, 0, 512, 288);
  });
  canvas(scene, 'fx_edge', 512, 288, (c) => {
    const g = c.createRadialGradient(256, 144, 120, 256, 144, 330);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.55)');
    c.fillStyle = g; c.fillRect(0, 0, 512, 288);
  });
  canvas(scene, 'fx_spark', 48, 8, (c) => {
    const g = c.createLinearGradient(0, 0, 48, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.7, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,1)');
    c.fillStyle = g; c.beginPath(); c.ellipse(24, 4, 24, 3, 0, 0, Math.PI * 2); c.fill();
  });
  canvas(scene, 'fx_rain', 4, 64, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 64);
    g.addColorStop(0, 'rgba(200,220,255,0)'); g.addColorStop(1, 'rgba(220,235,255,0.75)');
    c.fillStyle = g; c.fillRect(1, 0, 2, 64);
  });
  canvas(scene, 'fx_square', 12, 8, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 12, 8); });
  canvas(scene, 'fx_ring', 256, 256, (c) => {
    c.strokeStyle = 'rgba(255,255,255,1)'; c.lineWidth = 14; c.shadowColor = '#fff'; c.shadowBlur = 18;
    c.beginPath(); c.arc(128, 128, 104, 0, Math.PI * 2); c.stroke();
  });
  // spotlight cone (apex at the top centre)
  canvas(scene, 'fx_cone', 256, 1024, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 1024);
    g.addColorStop(0, 'rgba(255,255,240,0.75)'); g.addColorStop(0.5, 'rgba(255,255,235,0.25)'); g.addColorStop(1, 'rgba(255,255,230,0)');
    c.fillStyle = g;
    c.beginPath(); c.moveTo(118, 0); c.lineTo(138, 0); c.lineTo(256, 1024); c.lineTo(0, 1024); c.closePath(); c.fill();
    // soften the sides
    c.globalCompositeOperation = 'destination-in';
    const s = c.createLinearGradient(0, 0, 256, 0);
    s.addColorStop(0, 'rgba(0,0,0,0)'); s.addColorStop(0.3, 'rgba(0,0,0,1)'); s.addColorStop(0.7, 'rgba(0,0,0,1)'); s.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = s; c.fillRect(0, 0, 256, 1024);
  });
  // laser beam (vertical)
  canvas(scene, 'fx_beam', 32, 128, (c) => {
    const g = c.createLinearGradient(0, 0, 32, 0);
    g.addColorStop(0, 'rgba(255,60,30,0)'); g.addColorStop(0.35, 'rgba(255,90,40,0.8)'); g.addColorStop(0.5, 'rgba(255,255,230,1)');
    g.addColorStop(0.65, 'rgba(255,90,40,0.8)'); g.addColorStop(1, 'rgba(255,60,30,0)');
    c.fillStyle = g; c.fillRect(0, 0, 32, 128);
  });
  // aurora band
  // aurora curtain: soft vertical rays along a gentle wave, faded on every side
  canvas(scene, 'fx_aurora', 512, 256, (c) => {
    for (let x = 0; x < 512; x += 2) {
      const edge = Math.sin((x / 512) * Math.PI); // fade left/right
      const ray = 0.55 + 0.45 * Math.sin(x / 9) * Math.sin(x / 23 + 1);
      const top = 70 + Math.sin(x / 70) * 34;
      const g = c.createLinearGradient(0, top, 0, top + 150);
      const a = 0.5 * edge * edge * ray;
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.3, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(x, top, 2, 150);
    }
  });
  // ice pillar glow strip (vertical light, used around the ice-brick pillars)
  canvas(scene, 'fx_strip', 64, 256, (c) => {
    const g = c.createLinearGradient(0, 0, 64, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, 64, 256);
  });
}
