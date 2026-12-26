import { Graphics } from 'pixi.js';

/**
 * Draws crisp vector headwear centered horizontally around (0, 0),
 * with the bottom resting neatly at y = 0 (top of crewmate's head).
 * Supports all 23 wardrobe hats including the 5 Christmas hats.
 */
export function drawHat(g: Graphics, hatId: string | null | undefined): void {
  g.clear();
  if (!hatId || hatId === 'none') return;

  switch (hatId) {
    case 'crown':
      g.poly([-11, 0, -12.5, -10, -5.5, -5.5, 0, -13, 5.5, -5.5, 12.5, -10, 11, 0])
        .fill(0xfacc15)
        .stroke({ color: 0x78350f, width: 1.6, join: 'round' });
      g.circle(0, -3.5, 1.7).fill(0xef4444);
      g.circle(-5.5, -3, 1.25).fill(0x38bdf8);
      g.circle(5.5, -3, 1.25).fill(0x38bdf8);
      break;

    case 'tophat':
      g.roundRect(-8, -15, 16, 13, 2.5)
        .fill(0x1e293b)
        .stroke({ color: 0x0f172a, width: 1.5 });
      g.rect(-8, -6, 16, 3).fill(0xef4444);
      g.roundRect(-12, -3, 24, 3.6, 1.8)
        .fill(0x1e293b)
        .stroke({ color: 0x0f172a, width: 1.5 });
      break;

    case 'cap':
      g.moveTo(-10, -1)
        .bezierCurveTo(-10, -7.5, -5.5, -11, 0.5, -11)
        .bezierCurveTo(6.5, -11, 10, -7.5, 10, -1)
        .closePath()
        .fill(0x2563eb)
        .stroke({ color: 0x1e3a8a, width: 1.5 });
      g.moveTo(1, -2)
        .lineTo(14, -2)
        .bezierCurveTo(14.5, -2, 14.5, 1, 12, 1)
        .lineTo(0.5, 1)
        .closePath()
        .fill(0x1d4ed8)
        .stroke({ color: 0x1e3a8a, width: 1.4, join: 'round' });
      g.circle(0.5, -11, 1.6).fill(0xfacc15);
      break;

    case 'bow':
      g.moveTo(0, -5)
        .lineTo(-10, -10)
        .bezierCurveTo(-12, -7.5, -12, -2, -10, 0)
        .closePath()
        .fill(0xf43f5e)
        .stroke({ color: 0x881337, width: 1.4, join: 'round' });
      g.moveTo(0, -5)
        .lineTo(10, -10)
        .bezierCurveTo(12, -7.5, 12, -2, 10, 0)
        .closePath()
        .fill(0xf43f5e)
        .stroke({ color: 0x881337, width: 1.4, join: 'round' });
      g.circle(0, -5, 3)
        .fill(0xfda4af)
        .stroke({ color: 0x881337, width: 1.4 });
      break;

    case 'cat_ears':
      g.poly([-12, 1, -9, -11, -2, -1.5])
        .fill(0x334155)
        .stroke({ color: 0x0f172a, width: 1.5, join: 'round' });
      g.poly([-9.5, -1, -8, -7.5, -4.5, -2.5]).fill(0xfda4af);
      g.poly([12, 1, 9, -11, 2, -1.5])
        .fill(0x334155)
        .stroke({ color: 0x0f172a, width: 1.5, join: 'round' });
      g.poly([9.5, -1, 8, -7.5, 4.5, -2.5]).fill(0xfda4af);
      break;

    case 'bunny_ears':
      g.ellipse(-5, -8, 3.6, 9.5)
        .fill(0xffffff)
        .stroke({ color: 0x475569, width: 1.5 });
      g.ellipse(-5, -7.5, 1.6, 6).fill(0xfda4af);
      g.ellipse(5, -8, 3.6, 9.5)
        .fill(0xffffff)
        .stroke({ color: 0x475569, width: 1.5 });
      g.ellipse(5, -7.5, 1.6, 6).fill(0xfda4af);
      break;

    case 'sprout':
      g.moveTo(0, 1)
        .lineTo(0, -7)
        .stroke({ color: 0x15803d, width: 2.1, cap: 'round' });
      g.moveTo(0, -6)
        .bezierCurveTo(0, -10.5, -5.5, -13, -9, -10.5)
        .bezierCurveTo(-8, -6, -4, -4.5, 0, -6)
        .closePath()
        .fill(0x4ade80)
        .stroke({ color: 0x15803d, width: 1.4, join: 'round' });
      g.moveTo(0, -6)
        .bezierCurveTo(0, -10.5, 5.5, -13, 9, -10.5)
        .bezierCurveTo(8, -6, 4, -4.5, 0, -6)
        .closePath()
        .fill(0x22c55e)
        .stroke({ color: 0x15803d, width: 1.4, join: 'round' });
      break;

    case 'headphones':
      g.moveTo(-13, 4)
        .bezierCurveTo(-13, -7, -7, -11, 0, -11)
        .bezierCurveTo(7, -11, 13, -7, 13, 4)
        .stroke({ color: 0x1e293b, width: 3, cap: 'round' });
      g.roundRect(-16, 1, 6, 9.5, 2.5)
        .fill(0xa855f7)
        .stroke({ color: 0x1e293b, width: 1.5 });
      g.roundRect(10, 1, 6, 9.5, 2.5)
        .fill(0xa855f7)
        .stroke({ color: 0x1e293b, width: 1.5 });
      break;

    case 'grad_cap':
      g.roundRect(-8, -5, 16, 6, 1.5)
        .fill(0x1e293b)
        .stroke({ color: 0x0f172a, width: 1.3 });
      g.poly([0, -12, 14, -7, 0, -2, -14, -7])
        .fill(0x334155)
        .stroke({ color: 0x0f172a, width: 1.4, join: 'round' });
      g.moveTo(10, -5.5)
        .lineTo(11, 2)
        .stroke({ color: 0xfacc15, width: 1.5, cap: 'round' });
      g.circle(11, 2.5, 1.6).fill(0xfacc15);
      break;

    case 'cowboy':
      g.moveTo(-8, -2)
        .bezierCurveTo(-7.5, -11, -3, -12, 0, -9.5)
        .bezierCurveTo(3, -12, 7.5, -11, 8, -2)
        .closePath()
        .fill(0x92400e)
        .stroke({ color: 0x451a03, width: 1.4, join: 'round' });
      g.rect(-7.5, -4, 15, 2.4).fill(0xd97706);
      g.moveTo(-15, -3)
        .bezierCurveTo(-12, 1.5, 12, 1.5, 15, -3)
        .bezierCurveTo(13, 0, -13, 0, -15, -3)
        .closePath()
        .fill(0x78350f)
        .stroke({ color: 0x451a03, width: 1.4, join: 'round' });
      break;

    case 'wizard':
      g.poly([-9, -1, 0, -17, 7.5, -1])
        .fill(0x6d28d9)
        .stroke({ color: 0x3b0764, width: 1.5, join: 'round' });
      g.ellipse(0, -1, 13, 3.2)
        .fill(0x7c3aed)
        .stroke({ color: 0x3b0764, width: 1.4 });
      g.circle(-1, -8.5, 1.4).fill(0xfacc15);
      g.circle(2.5, -5, 1.1).fill(0xfde047);
      break;

    case 'halo':
      g.ellipse(0, -9, 10.5, 3.4).stroke({ color: 0xfacc15, width: 3 });
      g.ellipse(0, -9, 10.5, 3.4).stroke({ color: 0xfef08a, width: 1.1 });
      break;

    case 'devil_horns':
      g.moveTo(-3, 0)
        .bezierCurveTo(-7, -0.5, -10, -4, -10.5, -10.5)
        .bezierCurveTo(-7.5, -8.5, -4.5, -6.5, -2, -2.5)
        .closePath()
        .fill(0xdc2626)
        .stroke({ color: 0x7f1d1d, width: 1.4, join: 'round' });
      g.moveTo(3, 0)
        .bezierCurveTo(7, -0.5, 10, -4, 10.5, -10.5)
        .bezierCurveTo(7.5, -8.5, 4.5, -6.5, 2, -2.5)
        .closePath()
        .fill(0xdc2626)
        .stroke({ color: 0x7f1d1d, width: 1.4, join: 'round' });
      break;

    case 'party_hat':
      g.poly([-8, 0, 0, -16, 8, 0])
        .fill(0xec4899)
        .stroke({ color: 0x831843, width: 1.5, join: 'round' });
      g.moveTo(-3.5, -9).lineTo(3.5, -9).stroke({ color: 0xfacc15, width: 2 });
      g.moveTo(-5.5, -4.5).lineTo(5.5, -4.5).stroke({ color: 0x38bdf8, width: 2 });
      g.circle(0, -16.5, 2.3).fill(0xfacc15);
      break;

    case 'chef':
      g.moveTo(-8, -3)
        .bezierCurveTo(-11, -4, -11.5, -8, -8.5, -9.5)
        .bezierCurveTo(-7.5, -13, -4, -14, 0, -13)
        .bezierCurveTo(4, -14, 7.5, -13, 8.5, -9.5)
        .bezierCurveTo(11.5, -8, 11, -4, 8, -3)
        .lineTo(8, 1)
        .lineTo(-8, 1)
        .closePath()
        .fill(0xffffff)
        .stroke({ color: 0x64748b, width: 1.5, join: 'round' });
      g.moveTo(-7, -2).lineTo(7, -2).stroke({ color: 0xcbd5e1, width: 1.3 });
      break;

    case 'flower':
      g.circle(0, -9, 3.3).fill(0xf9a8d4).stroke({ color: 0xbe185d, width: 1.1 });
      g.circle(-4.2, -6, 3.3).fill(0xf9a8d4).stroke({ color: 0xbe185d, width: 1.1 });
      g.circle(4.2, -6, 3.3).fill(0xf9a8d4).stroke({ color: 0xbe185d, width: 1.1 });
      g.circle(-2.5, -2.5, 3.3).fill(0xf9a8d4).stroke({ color: 0xbe185d, width: 1.1 });
      g.circle(2.5, -2.5, 3.3).fill(0xf9a8d4).stroke({ color: 0xbe185d, width: 1.1 });
      g.circle(0, -5.5, 2.7).fill(0xfacc15).stroke({ color: 0xb45309, width: 1 });
      break;

    case 'beret':
      g.moveTo(-11, -1)
        .bezierCurveTo(-11, -6.5, -6, -9, 1, -8.5)
        .bezierCurveTo(7.5, -8, 11.5, -5.5, 11, -1.5)
        .bezierCurveTo(10.5, 1, 5, 0.5, 0, 0.5)
        .bezierCurveTo(-6, 0.5, -11, 1.5, -11, -1)
        .closePath()
        .fill(0xe11d48)
        .stroke({ color: 0x881337, width: 1.5 });
      g.moveTo(0, -8.5)
        .lineTo(1.5, -11.5)
        .stroke({ color: 0x881337, width: 1.8, cap: 'round' });
      break;

    case 'pirate':
      g.moveTo(-14, -1)
        .bezierCurveTo(-10, -10, -3, -12, 0, -9)
        .bezierCurveTo(3, -12, 10, -10, 14, -1)
        .bezierCurveTo(8, 2, -8, 2, -14, -1)
        .closePath()
        .fill(0x18181b)
        .stroke({ color: 0x09090b, width: 1.5, join: 'round' });
      g.circle(0, -4.5, 2.2).fill(0xf8fafc);
      g.rect(-1.2, -2.8, 2.4, 1.6).fill(0xf8fafc);
      g.moveTo(-4, -2).lineTo(4, -6).stroke({ color: 0xf8fafc, width: 1 });
      g.moveTo(-4, -6).lineTo(4, -2).stroke({ color: 0xf8fafc, width: 1 });
      break;

    // ========== 5 Christmas Hats ==========
    case 'santa_hat':
      g.moveTo(-11, -1)
        .bezierCurveTo(-11, -8, -5.5, -14.5, 2, -14.5)
        .bezierCurveTo(7.5, -14.5, 10.5, -10.5, 12, -6)
        .lineTo(8.5, -4.5)
        .bezierCurveTo(7, -8, 4.5, -9.5, 1.5, -9)
        .bezierCurveTo(-0.5, -8.5, 2.5, -5, 5, -1)
        .closePath()
        .fill(0xdc2626)
        .stroke({ color: 0x7f1d1d, width: 1.4, join: 'round' });
      g.roundRect(-12, -3.5, 20, 5.2, 2.6)
        .fill(0xffffff)
        .stroke({ color: 0x94a3b8, width: 1.3 });
      g.circle(11.5, -5.5, 3.1)
        .fill(0xffffff)
        .stroke({ color: 0x94a3b8, width: 1.3 });
      break;

    case 'reindeer_antlers':
      // Left antler
      g.moveTo(-7, 1)
        .lineTo(-10.5, -6.5)
        .lineTo(-14, -10.5)
        .moveTo(-10.5, -6.5)
        .lineTo(-7.5, -11.5)
        .moveTo(-11.8, -8.2)
        .lineTo(-13.5, -6)
        .stroke({ color: 0x78350f, width: 2.5, cap: 'round', join: 'round' });
      // Right antler
      g.moveTo(7, 1)
        .lineTo(10.5, -6.5)
        .lineTo(14, -10.5)
        .moveTo(10.5, -6.5)
        .lineTo(7.5, -11.5)
        .moveTo(11.8, -8.2)
        .lineTo(13.5, -6)
        .stroke({ color: 0x78350f, width: 2.5, cap: 'round', join: 'round' });
      // Holly leaves & berry
      g.ellipse(-3.5, -1, 3.2, 1.7)
        .fill(0x16a34a)
        .stroke({ color: 0x14532d, width: 0.9 });
      g.ellipse(3.5, -1, 3.2, 1.7)
        .fill(0x16a34a)
        .stroke({ color: 0x14532d, width: 0.9 });
      g.circle(0, -1.3, 1.8)
        .fill(0xdc2626)
        .stroke({ color: 0x7f1d1d, width: 0.8 });
      break;

    case 'elf_hat':
      g.moveTo(-10, -1)
        .bezierCurveTo(-9, -7.5, -4.5, -13.5, 3, -15)
        .bezierCurveTo(6.5, -15.5, 9, -13.5, 10.5, -10)
        .bezierCurveTo(8, -11, 5.5, -10, 4.5, -7.5)
        .lineTo(7, -1)
        .closePath()
        .fill(0x16a34a)
        .stroke({ color: 0x14532d, width: 1.4, join: 'round' });
      g.poly([-11, 0, -7.5, -4.8, -4.5, 0, -1.5, -4.8, 1.5, 0, 4.5, -4.8, 8, 0])
        .fill(0xdc2626)
        .stroke({ color: 0x7f1d1d, width: 1.1, join: 'round' });
      g.circle(11, -9.5, 2.7)
        .fill(0xfacc15)
        .stroke({ color: 0x92400e, width: 1.2 });
      g.circle(10.3, -10.2, 0.75).fill(0xfef08a);
      break;

    case 'xmas_tree_hat':
      // Tree tiers
      g.poly([-9, 1, 0, -10, 9, 1])
        .fill(0x15803d)
        .stroke({ color: 0x14532d, width: 1.3, join: 'round' });
      g.poly([-6.8, -6, 0, -14.5, 6.8, -6])
        .fill(0x16a34a)
        .stroke({ color: 0x14532d, width: 1.3, join: 'round' });
      // Star
      g.poly([0, -20.5, 1.2, -17.5, 4.2, -17.3, 1.9, -15.4, 2.6, -12.6, 0, -14.2, -2.6, -12.6, -1.9, -15.4, -4.2, -17.3, -1.2, -17.5])
        .fill(0xfacc15)
        .stroke({ color: 0xb45309, width: 0.9, join: 'round' });
      // Ornaments
      g.circle(-2.5, -8, 1.3).fill(0xef4444);
      g.circle(2.2, -9, 1.2).fill(0xfacc15);
      g.circle(-4.2, -2, 1.35).fill(0x38bdf8);
      g.circle(0.5, -3, 1.25).fill(0xf43f5e);
      g.circle(4.5, -2, 1.25).fill(0xfde047);
      break;

    case 'snowman_hat':
      g.roundRect(-8, -15, 16, 13.5, 2)
        .fill(0x1e293b)
        .stroke({ color: 0x0f172a, width: 1.4 });
      g.moveTo(-8, -12.5)
        .bezierCurveTo(-8, -14.5, -6.5, -15.5, -5, -15.5)
        .lineTo(5, -15.5)
        .bezierCurveTo(6.5, -15.5, 8, -14.5, 8, -12.5)
        .bezierCurveTo(5.5, -10.8, 3, -13, 1, -11.4)
        .bezierCurveTo(-1.5, -10, -4, -12.8, -8, -12.5)
        .closePath()
        .fill(0xffffff)
        .stroke({ color: 0xcbd5e1, width: 1 });
      g.rect(-8, -6, 16, 3.2).fill(0xdc2626);
      g.ellipse(0, -1, 12.5, 2.8)
        .fill(0x1e293b)
        .stroke({ color: 0x0f172a, width: 1.4 });
      g.circle(4.5, -4.4, 1.3)
        .fill(0xfacc15)
        .stroke({ color: 0x92400e, width: 0.7 });
      break;

    // ========== 4 New Year Hats ==========
    case 'glasses_2027':
      // Sparkling gold 2027 party glasses sitting cleanly atop head
      g.roundRect(-14, -10.5, 11, 8.5, 3)
        .fill(0x1e1b4b)
        .stroke({ color: 0xfacc15, width: 2 });
      g.roundRect(3, -10.5, 11, 8.5, 3)
        .fill(0x1e1b4b)
        .stroke({ color: 0xfacc15, width: 2 });
      g.rect(-3, -7.2, 6, 2.2).fill(0xfacc15);
      // Glint bars inside lenses
      g.moveTo(-11, -4).lineTo(-7, -8.5).stroke({ color: 0xfef08a, width: 1.4, cap: 'round' });
      g.moveTo(6, -4).lineTo(10, -8.5).stroke({ color: 0xfef08a, width: 1.4, cap: 'round' });
      // Star burst badge
      g.circle(0, -13, 2.3).fill(0xf43f5e).stroke({ color: 0xfef08a, width: 1 });
      break;

    case 'ingot_hat':
      // Golden Yuanbao ingot hat
      g.moveTo(-14, -4)
        .bezierCurveTo(-13, 1.5, 13, 1.5, 14, -4)
        .bezierCurveTo(11, -8, 6, -5, 5, -9)
        .bezierCurveTo(3, -13, -3, -13, -5, -9)
        .bezierCurveTo(-6, -5, -11, -8, -14, -4)
        .closePath()
        .fill(0xfacc15)
        .stroke({ color: 0xb45309, width: 1.5, join: 'round' });
      g.ellipse(0, -8.2, 4.6, 2.4).fill(0xfef08a).stroke({ color: 0xd97706, width: 0.9 });
      g.circle(0, -2.5, 1.8).fill(0xdc2626);
      break;

    case 'gold_tiara':
      // Starry New Year headband tiara
      g.moveTo(-11, 0)
        .bezierCurveTo(-9, -6, 9, -6, 11, 0)
        .stroke({ color: 0xfacc15, width: 2.3, cap: 'round' });
      g.moveTo(-6, -4).lineTo(-8, -12).stroke({ color: 0xfde047, width: 1.5 });
      g.moveTo(0, -5).lineTo(0, -15).stroke({ color: 0xfde047, width: 1.6 });
      g.moveTo(6, -4).lineTo(8, -12).stroke({ color: 0xfde047, width: 1.5 });
      g.circle(-8, -12.5, 2.4).fill(0xf43f5e).stroke({ color: 0xfef08a, width: 0.9 });
      g.circle(0, -15.5, 3).fill(0xfacc15).stroke({ color: 0xffffff, width: 1 });
      g.circle(8, -12.5, 2.4).fill(0x38bdf8).stroke({ color: 0xfef08a, width: 0.9 });
      break;

    case 'lantern_band':
      // Festive red lantern boppers headband
      g.moveTo(-10, 0)
        .bezierCurveTo(-8, -5.5, 8, -5.5, 10, 0)
        .stroke({ color: 0x991b1b, width: 2.4, cap: 'round' });
      g.moveTo(-5.5, -3.5).lineTo(-8.5, -10).stroke({ color: 0xfacc15, width: 1.5 });
      g.moveTo(5.5, -3.5).lineTo(8.5, -10).stroke({ color: 0xfacc15, width: 1.5 });
      g.ellipse(-8.5, -12, 3.8, 4.4).fill(0xef4444).stroke({ color: 0xfacc15, width: 1.1 });
      g.ellipse(8.5, -12, 3.8, 4.4).fill(0xef4444).stroke({ color: 0xfacc15, width: 1.1 });
      g.rect(-10.3, -16.8, 3.6, 1.4).fill(0xfacc15);
      g.rect(6.7, -16.8, 3.6, 1.4).fill(0xfacc15);
      break;
  }
}
