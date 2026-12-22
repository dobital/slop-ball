// Simple player for self-tests and the simulation (without Phaser): flips when a ball rolls onto the outer part
// of a flipper or falls towards it, launches with a random strength and otherwise waits. Near the pivot it
// leaves the ball alone, so it rolls towards the tip instead of lying in the cradle.
export function createBot(rng = Math.random) {
  const hold = new Map(); // flipper → seconds still held (positive) or still resting (negative)
  let pull = 0;
  let target = 0.8;
  return (table, dt) => {
    for (const f of table.flippers) {
      let left = (hold.get(f) ?? 0) - dt;
      if (left > 0) {
        hold.set(f, left);
        table.flip(f.side, true);
        continue;
      }
      table.flip(f.side, false);
      if (left > -0.12) {
        hold.set(f, left);
        continue;
      }
      const tipX = f.x + Math.cos(f.rest) * f.len;
      const tipY = f.y + Math.sin(f.rest) * f.len;
      const dx = tipX - f.x;
      const dy = tipY - f.y;
      const near = table.world.balls.some((b) => {
        if (b.captured) return false;
        // where along the resting flipper the ball is, and how far from it
        const t = ((b.x - f.x) * dx + (b.y - f.y) * dy) / (dx * dx + dy * dy);
        if (t < 0.3 || t > 1.1) return false;
        const k = Math.max(0, Math.min(1, t));
        const d = Math.hypot(b.x - (f.x + dx * k), b.y - (f.y + dy * k));
        return d < 32 + Math.max(0, b.vy) * 0.025 && b.vy > -200;
      });
      hold.set(f, near ? 0.15 + rng() * 0.1 : left);
      if (near) table.flip(f.side, true);
    }
    if (table.waiting) {
      if (pull === 0) target = 0.65 + rng() * 0.35;
      pull += dt;
      table.plunge(true);
      if (pull >= target * 0.9) {
        table.plunge(false);
        pull = 0;
      }
    }
  };
}
