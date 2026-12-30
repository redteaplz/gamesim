import type { Graphics } from 'pixi.js';

function drawFittedTunicPath(g: Graphics, topY: number, inset = 0): Graphics {
  const hw = 14.5 - inset;
  const sideBottomY = -19.0;
  const bottomY = -5.5 - inset * 0.7;
  const ctrlY = -5.5 - inset * 0.65;
  return g
    .moveTo(-hw, topY)
    .lineTo(hw, topY)
    .lineTo(hw, sideBottomY)
    .bezierCurveTo(hw, ctrlY + 0.1, 8.2 - inset * 0.5, bottomY, 0, bottomY)
    .bezierCurveTo(-8.2 + inset * 0.5, bottomY, -hw, ctrlY + 0.1, -hw, sideBottomY)
    .closePath();
}

/**
 * Canon-faithful PixiJS v8 renderer for all 10 anime collaboration outfits.
 * Mirrors OutfitGraphic.tsx across two layers:
 * - `backG`: hair silhouettes, twin-tails, capes, weapons, staff, shoulder pylons, scrolls
 * - `frontG`: uniforms, capelets, collars, belts, emblems, bangs, straw hat, headband, earrings
 */
export function drawAnimeOutfitPixi(
  backG: Graphics,
  frontG: Graphics,
  outfitId: string | null
): { visible: boolean } {
  backG.clear();
  frontG.clear();
  if (!outfitId) {
    return { visible: false };
  }

  const topY = -20.8;

  switch (outfitId) {
    case 'ani_frieren_mage': {
      // Back: crimson-orb gold crescent staff + silver twin-tails w/ black ribbons + elf ears + skirt flare
      backG.moveTo(-18.5, -41.5).lineTo(14.5, -1.5).stroke({ color: 0x92400e, width: 2.9, cap: 'round' });
      backG.moveTo(-18.5, -41.5).lineTo(14.5, -1.5).stroke({ color: 0xfbbf24, width: 1.25, cap: 'round' });
      backG.beginPath().arc(-17.8, -40.2, 5.1, Math.PI * 0.85, Math.PI * 2.15).stroke({ color: 0xd97706, width: 2.5, cap: 'round' });
      backG.beginPath().arc(-17.8, -40.2, 5.1, Math.PI * 0.85, Math.PI * 2.15).stroke({ color: 0xfde047, width: 1.15, cap: 'round' });
      backG.circle(-18.4, -40.8, 2.75).fill(0xdc2626).stroke({ color: 0xfbbf24, width: 0.9 });
      backG.circle(-19.2, -41.6, 0.85).fill(0xfecaca);

      // Twin-tails
      backG
        .moveTo(-12, -33)
        .quadraticCurveTo(-22, -28, -22, -14)
        .quadraticCurveTo(-20, -9, -17, -10)
        .quadraticCurveTo(-17, -22, -11, -28)
        .closePath()
        .fill(0xf1f5f9)
        .stroke({ color: 0x64748b, width: 1.1, join: 'round' });
      backG
        .moveTo(12, -33)
        .quadraticCurveTo(22, -28, 22, -14)
        .quadraticCurveTo(20, -9, 17, -10)
        .quadraticCurveTo(17, -22, 11, -28)
        .closePath()
        .fill(0xe2e8f0)
        .stroke({ color: 0x64748b, width: 1.1, join: 'round' });
      backG.poly([-14.5, -29, -18.8, -26.5, -17.5, -31.5]).fill(0x18181b);
      backG.poly([14.5, -29, 18.8, -26.5, 17.5, -31.5]).fill(0x18181b);
      // Pointed elf ears
      backG.poly([-13.5, -27, -21.5, -29.2, -13.8, -23.6]).fill(0xfde2c4).stroke({ color: 0x78350f, width: 1, join: 'round' });
      backG.poly([13.5, -27, 21.5, -29.2, 13.8, -23.6]).fill(0xfde2c4).stroke({ color: 0x78350f, width: 1, join: 'round' });
      // White skirt flare
      backG
        .moveTo(-14, -15)
        .lineTo(-17.5, -5.5)
        .quadraticCurveTo(0, -2.5, 17.5, -5.5)
        .lineTo(14, -15)
        .closePath()
        .fill(0xfafaf9)
        .stroke({ color: 0x1c1917, width: 1.2, join: 'round' });
      backG.moveTo(-16.8, -6.8).quadraticCurveTo(0, -3.8, 16.8, -6.8).stroke({ color: 0xeab308, width: 1.8 });

      // Front: bangs + red gem earrings + white gold-trimmed dress + brown belt + signature capelet
      frontG
        .moveTo(-13.5, -32.5)
        .quadraticCurveTo(-13.2, -38.2, 0, -38.2)
        .quadraticCurveTo(13.2, -38.2, 13.5, -32.5)
        .quadraticCurveTo(8.5, -34.8, 4.5, -33.4)
        .quadraticCurveTo(0, -35.8, -4.5, -33.4)
        .quadraticCurveTo(-9, -35.2, -13.5, -32.5)
        .closePath()
        .fill(0xf8fafc)
        .stroke({ color: 0x64748b, width: 1.0, join: 'round' });
      frontG.circle(-15.4, -21.8, 1.45).fill(0xdc2626).stroke({ color: 0xfbbf24, width: 0.65 });
      frontG.circle(15.4, -21.8, 1.45).fill(0xdc2626).stroke({ color: 0xfbbf24, width: 0.65 });

      drawFittedTunicPath(frontG, topY, -0.2)
        .fill(0xfafaf9)
        .stroke({ color: 0x1c1917, width: 2.0, join: 'round' });
      frontG.rect(-4.4, -20.4, 8.8, 10.2).fill(0x1e293b);
      frontG
        .moveTo(-14.2, -12)
        .lineTo(14.2, -12)
        .lineTo(13.4, -6.2)
        .quadraticCurveTo(0, -3.4, -13.4, -6.2)
        .closePath()
        .fill(0xfafaf9)
        .stroke({ color: 0x1c1917, width: 1.3, join: 'round' });
      frontG.moveTo(-6, -11.5).lineTo(-6.5, -5.2).moveTo(0, -11.5).lineTo(0, -4.7).moveTo(6, -11.5).lineTo(6.5, -5.2).stroke({ color: 0xcbd5e1, width: 0.9 });
      frontG.moveTo(-13.2, -7.6).quadraticCurveTo(0, -4.6, 13.2, -7.6).stroke({ color: 0xeab308, width: 2.1, cap: 'round' });
      frontG
        .moveTo(-14.2, -12.5)
        .quadraticCurveTo(0, -9.6, 14.2, -12.5)
        .lineTo(13.9, -10.2)
        .quadraticCurveTo(0, -7.3, -13.9, -10.2)
        .closePath()
        .fill(0x5c2d16)
        .stroke({ color: 0x292524, width: 0.85 });
      frontG.roundRect(-2.1, -11, 4.2, 2.8, 0.6).fill(0xfacc15).stroke({ color: 0x854d0e, width: 0.7 });
      frontG
        .moveTo(-14.7, -20.8)
        .quadraticCurveTo(0, -17.8, 14.7, -20.8)
        .lineTo(15.2, -14.4)
        .quadraticCurveTo(0, -11, -15.2, -14.4)
        .closePath()
        .fill(0xffffff)
        .stroke({ color: 0x1c1917, width: 1.3, join: 'round' });
      frontG.moveTo(-14.9, -15.6).quadraticCurveTo(0, -12.4, 14.9, -15.6).stroke({ color: 0xeab308, width: 1.9 });
      frontG.moveTo(-14.5, -19.8).quadraticCurveTo(0, -16.8, 14.5, -19.8).stroke({ color: 0xeab308, width: 1.5 });
      frontG.moveTo(0, -18.6).lineTo(0, -12.6).stroke({ color: 0xeab308, width: 1.3 });
      frontG.poly([0, -19.2, 2.2, -17, 0, -14.8, -2.2, -17]).fill(0xfbbf24).stroke({ color: 0x92400e, width: 0.8 });
      frontG.circle(0, -17, 0.8).fill(0xfef08a);
      return { visible: true };
    }

    case 'ani_jujutsu_sorcerer': {
      // Back: Itadori coral-pink spiky hair + dark brown undercut + puffy red hoodie back
      backG
        .poly([
          -14.8, -29, -18.2, -35.5, -12.5, -36.5, -13.5, -43.2, -6.2, -38.8, -2, -44.8,
          2.5, -39, 8.2, -44, 9.5, -38, 15.8, -40, 13.8, -33.8, 17.5, -30.5, 12.5, -28,
        ])
        .fill(0xf4978e)
        .stroke({ color: 0x7f1d1d, width: 1.25, join: 'round' });
      backG
        .moveTo(-14.5, -28)
        .quadraticCurveTo(-16.5, -25, -14.2, -22)
        .lineTo(14.2, -22)
        .quadraticCurveTo(16.5, -25, 14.5, -28)
        .closePath()
        .fill(0x3b2322);
      backG
        .moveTo(-14.5, -22)
        .quadraticCurveTo(-18.5, -20, -17.8, -14)
        .quadraticCurveTo(-12, -14, -8, -17)
        .lineTo(8, -17)
        .quadraticCurveTo(12, -14, 17.8, -14)
        .quadraticCurveTo(18.5, -20, 14.5, -22)
        .closePath()
        .fill(0xb91c1c)
        .stroke({ color: 0x450a0a, width: 1.3, join: 'round' });

      // Front: bangs + deep indigo uniform + red hoodie collar + drawstrings + gold swirl button
      frontG
        .moveTo(-13.6, -33)
        .quadraticCurveTo(-12.5, -38.2, 0, -38.2)
        .quadraticCurveTo(12.5, -38.2, 13.6, -33)
        .quadraticCurveTo(9.5, -35, 6.8, -32.8)
        .quadraticCurveTo(3.5, -36, 0.2, -33.2)
        .quadraticCurveTo(-3.2, -36.2, -6.5, -32.8)
        .quadraticCurveTo(-9.8, -35.5, -13.6, -33)
        .closePath()
        .fill(0xf4978e)
        .stroke({ color: 0x7f1d1d, width: 1.0, join: 'round' });
      drawFittedTunicPath(frontG, topY, -0.2)
        .fill(0x1e253f)
        .stroke({ color: 0x090d16, width: 2.0, join: 'round' });
      frontG
        .moveTo(5.6, topY + 0.6)
        .lineTo(13.8, topY + 0.6)
        .lineTo(13.8, -18.8)
        .bezierCurveTo(13.8, -9.8, 9.6, -6.7, 3.8, -6.2)
        .bezierCurveTo(7.4, -10.5, 7.2, -15.5, 5.6, topY + 0.6)
        .closePath()
        .fill({ color: 0x13182b, alpha: 0.56 });
      frontG
        .moveTo(-14.6, topY)
        .quadraticCurveTo(0, -16.8, 14.6, topY)
        .lineTo(14.1, -15.8)
        .quadraticCurveTo(0, -11.8, -14.1, -15.8)
        .closePath()
        .fill(0xdc2626)
        .stroke({ color: 0x7f1d1d, width: 1.15, join: 'round' });
      frontG.moveTo(-12.6, -18.4).quadraticCurveTo(0, -14.8, 12.6, -18.4).stroke({ color: 0xfca5a5, width: 0.9, alpha: 0.5 });
      frontG.moveTo(-3.5, -15.2).quadraticCurveTo(-4, -11.8, -3, -10.5).stroke({ color: 0xf8fafc, width: 1.0, cap: 'round' });
      frontG.moveTo(3.5, -15.2).quadraticCurveTo(4, -11.8, 3, -10.5).stroke({ color: 0xf8fafc, width: 1.0, cap: 'round' });
      frontG.moveTo(0, -13.6).lineTo(0, -5.6).stroke({ color: 0x090d16, width: 1.35 });
      frontG.circle(-2.6, -11.4, 1.8).fill(0xfbbf24).stroke({ color: 0x92400e, width: 0.8 });
      frontG.circle(-2.6, -8.2, 1.5).fill(0xfbbf24).stroke({ color: 0x92400e, width: 0.7 });
      return { visible: true };
    }

    case 'ani_eva_plugsuit': {
      // Back: EVA-01 tall purple/lime shoulder pylons + horn fin
      backG
        .poly([-12.5, -17, -20.5, -19.5, -22.5, -39.5, -16.2, -40.5, -13.2, -23])
        .fill(0x5f3587)
        .stroke({ color: 0x1e1b4b, width: 1.35, join: 'round' });
      backG.poly([-21.1, -37.2, -17.9, -37.5, -16.6, -22.5, -19.8, -22.2]).fill(0x18181b);
      backG.poly([-20.3, -36.0, -18.9, -36.2, -17.9, -24.8, -19.3, -24.6]).fill(0xa3e635);
      backG.moveTo(-21.4, -26.5).lineTo(-15.4, -26).stroke({ color: 0xf97316, width: 1.8 });

      backG
        .poly([12.5, -17, 20.5, -19.5, 22.5, -39.5, 16.2, -40.5, 13.2, -23])
        .fill(0x5f3587)
        .stroke({ color: 0x1e1b4b, width: 1.35, join: 'round' });
      backG.poly([21.1, -37.2, 17.9, -37.5, 16.6, -22.5, 19.8, -22.2]).fill(0x18181b);
      backG.poly([20.3, -36.0, 18.9, -36.2, 17.9, -24.8, 19.3, -24.6]).fill(0xa3e635);
      backG.moveTo(21.4, -26.5).lineTo(15.4, -26).stroke({ color: 0xf97316, width: 1.8 });
      backG.moveTo(-19.4, -22.2).lineTo(-16.4, -22.2).moveTo(16.4, -22.2).lineTo(19.4, -22.2).stroke({ color: 0xf8fafc, width: 1.1, cap: 'round' });
      backG.poly([-2.8, -36, 0, -45.2, 2.8, -36]).fill(0x5f3587).stroke({ color: 0x1e1b4b, width: 1.2, join: 'round' });
      backG.poly([-1.1, -36.8, 0, -42.5, 1.1, -36.8]).fill(0xa3e635);

      // Front: helmet brow + Unit-01 purple chest + gunmetal core + lime ribs + orange collar
      frontG
        .moveTo(-13.8, -32.8)
        .quadraticCurveTo(-12.5, -38.2, 0, -38.2)
        .quadraticCurveTo(12.5, -38.2, 13.8, -32.8)
        .lineTo(11.5, -34)
        .lineTo(0, -35.6)
        .lineTo(-11.5, -34)
        .closePath()
        .fill(0x5f3587)
        .stroke({ color: 0x1e1b4b, width: 1.15, join: 'round' });
      frontG.poly([-2.4, -37.8, 2.4, -37.8, 1.4, -34.4, -1.4, -34.4]).fill(0xa3e635);
      frontG.circle(0, -35.8, 0.9).fill(0xef4444);

      drawFittedTunicPath(frontG, topY, -0.2)
        .fill(0x5f3587)
        .stroke({ color: 0x1e1b4b, width: 2.0, join: 'round' });
      frontG.poly([-5.6, -20.2, 5.6, -20.2, 4.2, -6.5, -4.2, -6.5]).fill(0x27272a).stroke({ color: 0x18181b, width: 0.9 });
      frontG.poly([-14.2, -20.6, 14.2, -20.6, 12.5, -17.8, -12.5, -17.8]).fill(0xf97316).stroke({ color: 0x7c2d12, width: 0.9 });
      frontG.moveTo(-12.6, -16.8).lineTo(-5.2, -15).lineTo(-4.8, -9.2).stroke({ color: 0xa3e635, width: 2.3, cap: 'round', join: 'round' });
      frontG.moveTo(12.6, -16.8).lineTo(5.2, -15).lineTo(4.8, -9.2).stroke({ color: 0xa3e635, width: 2.3, cap: 'round', join: 'round' });
      frontG.moveTo(-11.6, -12.2).lineTo(-5.8, -11.2).moveTo(11.6, -12.2).lineTo(5.8, -11.2).stroke({ color: 0xa3e635, width: 1.6, cap: 'round' });
      frontG.poly([0, -16.8, 3.2, -14.4, -3.2, -14.4]).fill(0xa3e635);
      frontG.roundRect(-2.2, -12.2, 4.4, 1.8, 0.6).fill(0xf97316);
      frontG.roundRect(-2.2, -9.4, 4.4, 1.8, 0.6).fill(0xa3e635);
      return { visible: true };
    }

    case 'ani_demon_check': {
      // Back: Nichirin black katana + burgundy spiky hair + wide boxy Ichimatsu sleeves
      backG.moveTo(-16.5, -39.5).lineTo(14.5, -2.5).stroke({ color: 0x18181b, width: 3.7, cap: 'round' });
      backG.moveTo(-16.5, -39.5).lineTo(-11.5, -33.5).stroke({ color: 0xdc2626, width: 2.8, cap: 'round' });
      backG.circle(-11.2, -33.2, 2.7).fill(0x18181b).stroke({ color: 0xfbbf24, width: 0.9 });
      backG
        .poly([
          -15, -29.5, -18, -34.5, -13.2, -35.5, -14.5, -41.5, -7.5, -38, -3, -43.2,
          2, -38.5, 7.5, -42.8, 9, -37.5, 15, -39, 13.5, -33.5, 17, -30.5,
        ])
        .fill(0x5c1d24)
        .stroke({ color: 0x270a0d, width: 1.25, join: 'round' });
      backG.poly([-13, -20.5, -21.5, -17.5, -21, -4.8, -12, -6.8]).fill(0x1ea87c).stroke({ color: 0x09090b, width: 1.3, join: 'round' });
      backG.rect(-20.8, -17.1, 4.4, 4.8).fill(0x121514);
      backG.rect(-16.4, -12.3, 4.4, 4.8).fill(0x121514);
      backG.poly([13, -20.5, 21.5, -17.5, 21, -4.8, 12, -6.8]).fill(0x121514).stroke({ color: 0x09090b, width: 1.3, join: 'round' });
      backG.rect(16.4, -17.1, 4.4, 4.8).fill(0x1ea87c);
      backG.rect(12.4, -12.3, 4.4, 4.8).fill(0x1ea87c);

      // Front: bangs + Hanafuda earrings + plum-black Corps uniform + exact teal/black Ichimatsu haori + white belt
      frontG
        .moveTo(-13.5, -32.6)
        .quadraticCurveTo(-12, -38, 0, -38)
        .quadraticCurveTo(12, -38, 13.5, -32.6)
        .quadraticCurveTo(9, -34.8, 5, -33)
        .quadraticCurveTo(0, -35.6, -5, -33)
        .quadraticCurveTo(-9.5, -34.8, -13.5, -32.6)
        .closePath()
        .fill(0x5c1d24)
        .stroke({ color: 0x270a0d, width: 1.0, join: 'round' });
      for (const sx of [-15.5, 15.5]) {
        frontG.roundRect(sx - 2, -24.5, 4, 6.6, 0.5).fill(0xffffff).stroke({ color: 0x18181b, width: 0.85 });
        frontG.circle(sx, -21.9, 1.2).fill(0xdc2626);
        frontG.moveTo(sx - 1.4, -19.3).lineTo(sx + 1.4, -19.3).stroke({ color: 0x18181b, width: 0.7 });
      }
      drawFittedTunicPath(frontG, topY, -0.2).fill(0x1f1717);
      const tile = 4.4;
      const drawGrid = (xs: number[], invert: boolean) => {
        xs.forEach((x, xi) => {
          [-20.2, -15.8, -11.4].forEach((y, yi) => {
            if (y === -11.4 && Math.abs(x) > 10.5) return;
            const teal = (xi + yi + (invert ? 1 : 0)) % 2 === 0;
            frontG.rect(x, y, tile - 0.1, tile - 0.1).fill(teal ? 0x1ea87c : 0x121514);
          });
        });
      };
      drawGrid([-13.2, -8.8], false);
      drawGrid([4.2, 8.6], true);
      frontG.rect(-3.8, -20.6, 7.6, 14.8).fill(0x1f1717);
      drawFittedTunicPath(frontG, topY, -0.2).stroke({ color: 0x09090b, width: 2.0, join: 'round' });
      frontG.rect(-4.6, -20.6, 9.2, 1.5).fill(0xf8fafc);
      frontG.circle(0, -16.9, 0.95).fill(0xfbbf24);
      frontG.circle(0, -13.6, 0.95).fill(0xfbbf24);
      frontG
        .moveTo(-12.5, -9.8)
        .quadraticCurveTo(0, -6.6, 12.5, -9.8)
        .lineTo(12, -7.6)
        .quadraticCurveTo(0, -4.6, -12, -7.6)
        .closePath()
        .fill(0xf4f4f0)
        .stroke({ color: 0x44403c, width: 0.7 });
      frontG.roundRect(-1.8, -8.8, 3.6, 2.4, 0.4).fill(0xcbd5e1).stroke({ color: 0x334155, width: 0.6 });
      return { visible: true };
    }

    case 'ani_survey_cape': {
      // Back: twin silver ODM blade sheaths + muted forest-green Scout cape
      backG.poly([-14, -16, -22.5, -11.5, -20.5, -3.2, -12, -7.5]).fill(0x94a3b8).stroke({ color: 0x1e293b, width: 1.15, join: 'round' });
      backG.moveTo(-20.8, -9.5).lineTo(-13.6, -13.2).stroke({ color: 0xe2e8f0, width: 1.0 });
      backG.poly([14, -16, 22.5, -11.5, 20.5, -3.2, 12, -7.5]).fill(0x94a3b8).stroke({ color: 0x1e293b, width: 1.15, join: 'round' });
      backG.moveTo(20.8, -9.5).lineTo(13.6, -13.2).stroke({ color: 0xe2e8f0, width: 1.0 });
      backG
        .moveTo(-13.5, -22)
        .quadraticCurveTo(-21.5, -15.5, -21, -0.8)
        .quadraticCurveTo(-11, -3.2, -5, -4.8)
        .lineTo(5, -4.8)
        .quadraticCurveTo(11, -3.2, 21, -0.8)
        .quadraticCurveTo(21.5, -15.5, 13.5, -22)
        .closePath()
        .fill(0x2f5d3a)
        .stroke({ color: 0x132a1a, width: 1.4, join: 'round' });
      backG.moveTo(-16, -12).lineTo(-17.5, -2.5).moveTo(16, -12).lineTo(17.5, -2.5).stroke({ color: 0x1d3b24, width: 1.2, cap: 'round' });

      // Front: white trousers + brown leather hip flap + khaki cropped jacket + ODM harness + Wings of Freedom
      drawFittedTunicPath(frontG, topY, -0.2).fill(0xf4f4f0).stroke({ color: 0x1c1917, width: 2.0, join: 'round' });
      frontG
        .moveTo(-13.5, -11.4)
        .quadraticCurveTo(0, -8.4, 13.5, -11.4)
        .lineTo(11.5, -5.8)
        .quadraticCurveTo(0, -3.8, -11.5, -5.8)
        .closePath()
        .fill(0x5c3822)
        .stroke({ color: 0x29180d, width: 0.9 });
      frontG
        .poly([-14.4, -20.6, 14.4, -20.6, 14.1, -12.8, 5.2, -12.6, 4.6, -13.4, -4.6, -13.4, -5.2, -12.6, -14.1, -12.8])
        .fill(0xc29a62)
        .stroke({ color: 0x3f2712, width: 1.05, join: 'round' });
      frontG.poly([-4.6, -20.6, 4.6, -20.6, 0, -13.2]).fill(0xf8fafc);
      frontG.poly([-1.8, -19.8, 1.8, -19.8, 1.4, -16, 0, -14.8, -1.4, -16]).fill(0xe2e8f0).stroke({ color: 0x94a3b8, width: 0.5 });
      frontG.roundRect(-11.4, -17.5, 4.8, 3.2, 0.6).fill(0xa8804a).stroke({ color: 0x5c3822, width: 0.7 });
      frontG.roundRect(6.6, -17.5, 4.8, 3.2, 0.6).fill(0xa8804a).stroke({ color: 0x5c3822, width: 0.7 });
      frontG.moveTo(-10.2, -19.8).lineTo(-8.4, -9.5).moveTo(10.2, -19.8).lineTo(8.4, -9.5).stroke({ color: 0x4a2815, width: 1.8, cap: 'round' });
      frontG.moveTo(-13.8, -11.6).quadraticCurveTo(0, -8.6, 13.8, -11.6).stroke({ color: 0x3b1f10, width: 2.3, cap: 'round' });
      frontG.moveTo(-10.5, -15.4).lineTo(10.5, -10.2).moveTo(10.5, -15.4).lineTo(-10.5, -10.2).stroke({ color: 0x5c321b, width: 1.35, cap: 'round' });
      frontG.roundRect(-1.9, -11.2, 3.8, 2.4, 0.4).fill(0xcbd5e1).stroke({ color: 0x334155, width: 0.6 });
      frontG
        .moveTo(-14.5, -20.8)
        .quadraticCurveTo(0, -17.8, 14.5, -20.8)
        .lineTo(14.2, -17.4)
        .quadraticCurveTo(0, -14.6, -14.2, -17.4)
        .closePath()
        .fill(0x2f5d3a)
        .stroke({ color: 0x132a1a, width: 1.1 });
      frontG.poly([0, -17.0, 2.7, -15.5, 2.2, -12.5, 0, -11.0, -2.2, -12.5, -2.7, -15.5]).fill(0x1d4ed8).stroke({ color: 0xf8fafc, width: 0.75 });
      frontG.poly([-0.2, -16.2, -1.7, -15.0, -0.3, -12.9]).fill(0xffffff);
      frontG.poly([0.2, -16.2, 1.7, -15.0, 0.3, -12.9]).fill(0x38bdf8);
      return { visible: true };
    }

    case 'ani_straw_captain': {
      // Back: straw hat rear brim + black hair peeking + red sleeves
      backG.ellipse(0, -34.2, 22.8, 4.6).fill(0xca8a04).stroke({ color: 0x713f12, width: 1.3 });
      backG.poly([-14.2, -33, -16.8, -29.2, -13.2, -29.5, -15, -26, -12, -27]).fill(0x18181b);
      backG.poly([14.2, -33, 16.8, -29.2, 13.2, -29.5, 15, -26, 12, -27]).fill(0x18181b);
      backG.poly([-13.2, -20, -19.5, -15, -17.5, -8.5, -12.5, -11]).fill(0xdc2626).stroke({ color: 0x7f1d1d, width: 1.1, join: 'round' });
      backG.poly([13.2, -20, 19.5, -15, 17.5, -8.5, 12.5, -11]).fill(0xdc2626).stroke({ color: 0x7f1d1d, width: 1.1, join: 'round' });

      // Front: iconic yellow Straw Hat w/ red band + open red shirt w/ X scar + yellow sash + blue shorts w/ white fur cuffs
      frontG
        .moveTo(-13.2, -34.4)
        .bezierCurveTo(-13.2, -42.8, 13.2, -42.8, 13.2, -34.4)
        .closePath()
        .fill(0xfacc15)
        .stroke({ color: 0x854d0e, width: 1.35, join: 'round' });
      frontG.moveTo(-9, -38.8).quadraticCurveTo(0, -40.6, 9, -38.8).stroke({ color: 0xeab308, width: 0.9 });
      frontG
        .moveTo(-13.2, -35.6)
        .quadraticCurveTo(0, -33.8, 13.2, -35.6)
        .lineTo(13.2, -33.2)
        .quadraticCurveTo(0, -31.4, -13.2, -33.2)
        .closePath()
        .fill(0xdc2626)
        .stroke({ color: 0x7f1d1d, width: 0.9 });
      frontG
        .moveTo(-22.8, -34.2)
        .quadraticCurveTo(0, -30.0, 22.8, -34.2)
        .quadraticCurveTo(0, -32.6, -22.8, -34.2)
        .closePath()
        .fill(0xfde047)
        .stroke({ color: 0x854d0e, width: 1.2 });

      drawFittedTunicPath(frontG, topY, -0.2).fill(0x2563eb).stroke({ color: 0x1c1917, width: 2.0, join: 'round' });
      frontG.moveTo(-12.5, -8.4).quadraticCurveTo(-6.5, -5.8, -0.8, -7.2).stroke({ color: 0xf8fafc, width: 2.8, cap: 'round' });
      frontG.moveTo(0.8, -7.2).quadraticCurveTo(6.5, -5.8, 12.5, -8.4).stroke({ color: 0xf8fafc, width: 2.8, cap: 'round' });
      frontG.poly([-5.6, -20.6, 5.6, -20.6, 5.0, -11.2, -5.0, -11.2]).fill(0xf6c79c);
      frontG.moveTo(-2.8, -18.0).lineTo(2.8, -13.8).moveTo(2.8, -18.0).lineTo(-2.8, -13.8).stroke({ color: 0x9b3b2c, width: 1.6, cap: 'round' });
      frontG.poly([-14.5, -20.6, -5.2, -20.6, -4.8, -11.2, -14.0, -11.2]).fill(0xdc2626).stroke({ color: 0x7f1d1d, width: 1.0 });
      frontG.poly([14.5, -20.6, 5.2, -20.6, 4.8, -11.2, 14.0, -11.2]).fill(0xb91c1c).stroke({ color: 0x7f1d1d, width: 1.0 });
      frontG.circle(-7.2, -17.6, 1.35).fill(0xfacc15).stroke({ color: 0x854d0e, width: 0.7 });
      frontG.circle(-7.2, -14.4, 1.35).fill(0xfacc15).stroke({ color: 0x854d0e, width: 0.7 });
      frontG
        .moveTo(-14.3, -12.6)
        .quadraticCurveTo(0, -9.2, 14.3, -12.6)
        .lineTo(13.5, -8.8)
        .quadraticCurveTo(0, -5.4, -13.5, -8.8)
        .closePath()
        .fill(0xf5b700)
        .stroke({ color: 0x854d0e, width: 1.0, join: 'round' });
      frontG.poly([-1.4, -8.2, -3.8, -3.5, -1.2, -4.2, 0, -8.2]).fill(0xeab308).stroke({ color: 0x854d0e, width: 0.6 });
      return { visible: true };
    }

    case 'ani_turtle_martial': {
      // Back: iconic Goku spiky black hair + blue wristbands
      backG
        .poly([
          -14.5, -28.5, -23.5, -27, -17, -32.5, -24.2, -37.5, -14.8, -37.2, -16.5, -44.5,
          -7.8, -39.5, -2.5, -45.2, 2.5, -39.5, 9.5, -44.2, 8.8, -37.5, 20.5, -39.2,
          14.5, -33.2, 23.5, -31, 14.5, -27.2,
        ])
        .fill(0x111827)
        .stroke({ color: 0x020617, width: 1.25, join: 'round' });
      backG.roundRect(-18.2, -13.8, 4.4, 5.6, 1.8).fill(0x1d4ed8).stroke({ color: 0x1e3a8a, width: 1 });
      backG.roundRect(13.8, -13.8, 4.4, 5.6, 1.8).fill(0x1d4ed8).stroke({ color: 0x1e3a8a, width: 1 });

      // Front: vermilion gi + royal blue undershirt + knotted belt w/ tails + vector Turtle badge
      drawFittedTunicPath(frontG, topY, -0.2).fill(0xf26519).stroke({ color: 0x1c1917, width: 2.0, join: 'round' });
      frontG
        .moveTo(5.6, topY + 0.6)
        .lineTo(13.8, topY + 0.6)
        .lineTo(13.8, -18.8)
        .bezierCurveTo(13.8, -9.8, 9.6, -6.7, 3.8, -6.2)
        .bezierCurveTo(7.4, -10.5, 7.2, -15.5, 5.6, topY + 0.6)
        .closePath()
        .fill({ color: 0xc4420e, alpha: 0.45 });
      frontG.poly([-6.2, -20.6, 6.2, -20.6, 0, -13.4]).fill(0x1d4ed8).stroke({ color: 0x1e3a8a, width: 0.9 });
      frontG.moveTo(-6.6, -20.6).lineTo(1.5, -12.2).moveTo(6.6, -20.6).lineTo(-0.4, -14.0).stroke({ color: 0x7c2d12, width: 1.4, cap: 'round' });
      frontG
        .moveTo(-14.2, -12.6)
        .quadraticCurveTo(0, -9.4, 14.2, -12.6)
        .lineTo(13.6, -9.3)
        .quadraticCurveTo(0, -6.2, -13.6, -9.3)
        .closePath()
        .fill(0x1e40af)
        .stroke({ color: 0x172554, width: 0.95 });
      frontG.poly([-1.5, -8.6, -4.5, -2.6, -1.8, -3.4, 0, -8.4]).fill(0x1d4ed8).stroke({ color: 0x172554, width: 0.7 });
      frontG.poly([1.5, -8.6, 4.2, -2.9, 1.6, -3.5, 0, -8.4]).fill(0x2563eb).stroke({ color: 0x172554, width: 0.7 });
      frontG.roundRect(-2.4, -10.8, 4.8, 3.2, 1).fill(0x2563eb).stroke({ color: 0x172554, width: 0.85 });
      frontG.circle(6.2, -16.2, 3.4).fill(0xffffff).stroke({ color: 0x1c1917, width: 1.0 });
      frontG.moveTo(4.6, -17.8).lineTo(7.8, -17.8).moveTo(4.8, -16.7).lineTo(7.6, -16.7).lineTo(7.6, -15.1).lineTo(4.8, -15.1).closePath().moveTo(6.2, -18.0).lineTo(6.2, -14.3).moveTo(4.4, -15.9).lineTo(8.0, -15.9).moveTo(4.6, -14.5).lineTo(7.8, -14.5).stroke({ color: 0x1c1917, width: 0.65, cap: 'round' });
      return { visible: true };
    }

    case 'ani_leaf_shinobi': {
      // Back: red/cream ninja scroll + silver spiky Jonin hair + fluttering headband tails
      backG.poly([-21.5, -10.2, -6.2, -14.5, -4.8, -9.5, -20.1, -5.2]).fill(0xf5f5f4).stroke({ color: 0x44403c, width: 1.15, join: 'round' });
      backG.poly([-21.5, -10.2, -18.2, -11.1, -16.8, -6.1, -20.1, -5.2]).fill(0xdc2626);
      backG.poly([-9.5, -13.6, -6.2, -14.5, -4.8, -9.5, -8.1, -8.6]).fill(0xdc2626);
      backG
        .poly([-12, -36, -14.5, -42, -7, -39.5, -4, -45, 2.5, -39.8, 8.5, -45.2, 9.5, -39, 15.5, -41.5, 12.5, -35.5])
        .fill(0xe2e8f0)
        .stroke({ color: 0x64748b, width: 1.2, join: 'round' });
      backG.poly([-14.5, -33.5, -22, -31, -21, -28.2, -13.5, -31.8]).fill(0x1e293b).stroke({ color: 0x0f172a, width: 1, join: 'round' });
      backG.poly([-14.5, -32.5, -20.5, -26.5, -17.8, -25.4, -13, -31]).fill(0x1e293b).stroke({ color: 0x0f172a, width: 1, join: 'round' });

      // Front: Konoha forehead protector + navy bodysuit + olive-sage Jonin flak vest + pockets + red swirl
      frontG
        .moveTo(-14.2, -35.8)
        .quadraticCurveTo(0, -33.4, 14.2, -35.8)
        .lineTo(13.8, -32.6)
        .quadraticCurveTo(0, -30.4, -13.8, -32.6)
        .closePath()
        .fill(0x1e293b)
        .stroke({ color: 0x0f172a, width: 1.0 });
      frontG.roundRect(-6.4, -35.6, 12.8, 4.2, 0.9).fill(0xe2e8f0).stroke({ color: 0x334155, width: 0.9 });
      frontG.circle(-4.8, -33.5, 0.55).fill(0x475569);
      frontG.circle(4.8, -33.5, 0.55).fill(0x475569);
      frontG.beginPath().arc(-0.2, -33.4, 1.15, 0.2, Math.PI * 1.9).stroke({ color: 0x1e293b, width: 0.65, cap: 'round' });
      frontG.moveTo(-0.2, -34.6).lineTo(1.9, -34.8).stroke({ color: 0x1e293b, width: 0.65, cap: 'round' });

      drawFittedTunicPath(frontG, topY, -0.2).fill(0x1f2a44).stroke({ color: 0x0f172a, width: 2.0, join: 'round' });
      frontG
        .moveTo(-14.4, -20.6)
        .lineTo(14.4, -20.6)
        .lineTo(13.8, -9.8)
        .quadraticCurveTo(0, -6.4, -13.8, -9.8)
        .closePath()
        .fill(0x536b43)
        .stroke({ color: 0x1f2b18, width: 1.2, join: 'round' });
      frontG
        .moveTo(-13.5, -20.6)
        .quadraticCurveTo(0, -17.0, 13.5, -20.6)
        .lineTo(13.0, -18.2)
        .quadraticCurveTo(0, -14.8, -13.0, -18.2)
        .closePath()
        .fill(0x627d4e)
        .stroke({ color: 0x1f2b18, width: 0.9 });
      frontG.moveTo(0, -17.8).lineTo(0, -7.8).stroke({ color: 0x1f2b18, width: 1.3 });
      frontG.roundRect(-11.4, -16.2, 8.0, 5.4, 0.8).fill(0x465b38).stroke({ color: 0x1f2b18, width: 0.9 });
      frontG.moveTo(-11.4, -14.2).lineTo(-3.4, -14.2).stroke({ color: 0x1f2b18, width: 0.8 });
      frontG.roundRect(3.4, -16.2, 8.0, 5.4, 0.8).fill(0x465b38).stroke({ color: 0x1f2b18, width: 0.9 });
      frontG.moveTo(3.4, -14.2).lineTo(11.4, -14.2).stroke({ color: 0x1f2b18, width: 0.8 });
      frontG.circle(0, -12.6, 2.2).fill(0xdc2626).stroke({ color: 0xfee2e2, width: 0.7 });
      frontG.circle(0, -12.6, 0.85).fill(0xffffff);
      return { visible: true };
    }

    case 'ani_sao_swordsman': {
      // Back: Kirito black hair + Elucidator & Dark Repulser crossed swords + flaring Blackwyrm coat tails
      backG
        .poly([-15, -29, -17, -35, -12, -37.5, -8, -42.2, -1, -39, 4, -42.5, 9.5, -38, 15.5, -37, 14.2, -30.5])
        .fill(0x14161d)
        .stroke({ color: 0x020617, width: 1.2, join: 'round' });
      backG.moveTo(-19, -39).lineTo(12.5, -2.5).stroke({ color: 0x09090b, width: 4.3, cap: 'round' });
      backG.moveTo(-19, -39).lineTo(-13, -32).stroke({ color: 0xcbd5e1, width: 2.8, cap: 'round' });
      backG.moveTo(-17.2, -30.5).lineTo(-10.2, -36.5).stroke({ color: 0x94a3b8, width: 2.0, cap: 'round' });
      backG.moveTo(-11.8, -31).lineTo(11.5, -4).stroke({ color: 0x64748b, width: 1.0, cap: 'round' });
      backG.moveTo(19, -39).lineTo(-12.5, -2.5).stroke({ color: 0x0f766e, width: 4.3, cap: 'round' });
      backG.moveTo(18.2, -38).lineTo(-11.8, -3.5).stroke({ color: 0x5eead4, width: 2.2, cap: 'round' });
      backG.moveTo(10.2, -36.5).lineTo(17.2, -30.5).stroke({ color: 0xccfbf1, width: 2.1, cap: 'round' });
      backG.moveTo(19, -39).lineTo(13.5, -32.5).stroke({ color: 0xf0fdfa, width: 2.3, cap: 'round' });
      backG
        .poly([-13.5, -13, -19.2, -3.2, -8.5, -5.5, -4, -8, 4, -8, 8.5, -5.5, 19.2, -3.2, 13.5, -13])
        .fill(0x14161d)
        .stroke({ color: 0x020617, width: 1.3, join: 'round' });
      backG.moveTo(-18, -4.5).lineTo(-8.5, -6.5).moveTo(18, -4.5).lineTo(8.5, -6.5).stroke({ color: 0x475569, width: 1.0 });

      // Front: bangs + jet-black overcoat + silver diagonal strap + buckle + lapel snaps
      frontG
        .moveTo(-13.6, -32.6)
        .quadraticCurveTo(-12.5, -38, 0, -38)
        .quadraticCurveTo(12.5, -38, 13.6, -32.6)
        .quadraticCurveTo(10.2, -34.8, 7, -33.2)
        .quadraticCurveTo(3.2, -35.8, 0, -32.8)
        .quadraticCurveTo(-3.5, -35.6, -7.2, -33.2)
        .quadraticCurveTo(-10.5, -34.6, -13.6, -32.6)
        .closePath()
        .fill(0x14161d)
        .stroke({ color: 0x020617, width: 0.9, join: 'round' });
      drawFittedTunicPath(frontG, topY, -0.2).fill(0x181b22).stroke({ color: 0x09090b, width: 2.0, join: 'round' });
      frontG.poly([-14.0, -20.4, -6.0, -20.4, -4.5, -6.8, -12.6, -11.0]).fill(0x272b36).stroke({ color: 0x09090b, width: 0.7 });
      frontG.poly([14.0, -20.4, 6.0, -20.4, 4.5, -6.8, 12.6, -11.0]).fill(0x1e222b).stroke({ color: 0x09090b, width: 0.7 });
      frontG.moveTo(-13.8, -20.6).quadraticCurveTo(0, -16.8, 13.8, -20.6).stroke({ color: 0x64748b, width: 2.0, cap: 'round' });
      frontG.moveTo(-12.0, -19.8).lineTo(10.6, -8.6).stroke({ color: 0x475569, width: 3.6, cap: 'round' });
      frontG.moveTo(-12.0, -19.8).lineTo(10.6, -8.6).stroke({ color: 0x94a3b8, width: 1.6, cap: 'round' });
      frontG.roundRect(-2.6, -15.6, 5.2, 3.6, 0.7).fill(0xe2e8f0).stroke({ color: 0x334155, width: 0.8 });
      frontG.moveTo(0, -15.6).lineTo(0, -12.0).stroke({ color: 0x334155, width: 0.9 });
      frontG.moveTo(-13.2, -9.8).quadraticCurveTo(0, -6.8, 13.2, -9.8).stroke({ color: 0x334155, width: 2.0, cap: 'round' });
      frontG.moveTo(0, -9.5).lineTo(0, -5.6).stroke({ color: 0x64748b, width: 1.2 });
      frontG.rect(-8.6, -16.8, 1.8, 1.8).fill(0xcbd5e1);
      frontG.rect(6.8, -16.8, 1.8, 1.8).fill(0xcbd5e1);
      return { visible: true };
    }

    case 'ani_spy_assassin': {
      // Back: brown leather spy briefcase + Loid Forger parted blond hair
      backG.roundRect(-22.2, -12.8, 9.8, 8.2, 1.2).fill(0x78350f).stroke({ color: 0x292524, width: 1.2 });
      backG.moveTo(-19.2, -12.8).lineTo(-19.2, -14.8).lineTo(-15.4, -14.8).lineTo(-15.4, -12.8).stroke({ color: 0x451a03, width: 1.3, cap: 'round' });
      backG.roundRect(-18.3, -9.6, 2.0, 1.5, 0.3).fill(0xfacc15);
      backG
        .poly([-14.6, -29.5, -16.2, -35.5, -10.5, -38.8, -3, -41.8, 5, -41.2, 11.5, -38, 16.2, -34, 14.2, -29.2])
        .fill(0xe6c373)
        .stroke({ color: 0x92400e, width: 1.15, join: 'round' });

      // Front: bangs + dusty sage-green three-piece tailored suit + vest + crimson tie + gold pin
      frontG
        .moveTo(-13.6, -32.6)
        .quadraticCurveTo(-12.5, -38.2, 0, -38.2)
        .quadraticCurveTo(12.5, -38.2, 13.6, -32.6)
        .quadraticCurveTo(9.8, -34.8, 4.8, -33.6)
        .quadraticCurveTo(1.5, -35.6, -1.8, -36.0)
        .quadraticCurveTo(-6.8, -34.8, -13.6, -32.6)
        .closePath()
        .fill(0xe6c373)
        .stroke({ color: 0x92400e, width: 0.95, join: 'round' });
      drawFittedTunicPath(frontG, topY, -0.2).fill(0x486658).stroke({ color: 0x182b23, width: 2.0, join: 'round' });
      frontG
        .moveTo(5.6, topY + 0.6)
        .lineTo(13.8, topY + 0.6)
        .lineTo(13.8, -18.8)
        .bezierCurveTo(13.8, -9.8, 9.6, -6.7, 3.8, -6.2)
        .bezierCurveTo(7.4, -10.5, 7.2, -15.5, 5.6, topY + 0.6)
        .closePath()
        .fill({ color: 0x324a3f, alpha: 0.56 });
      frontG.poly([-6.2, -20.4, 6.2, -20.4, 4.2, -7.6, -4.2, -7.6]).fill(0x3b5448).stroke({ color: 0x182b23, width: 0.7 });
      frontG.poly([-4.6, -20.4, 4.6, -20.4, 0, -12.8]).fill(0xf8fafc);
      frontG.poly([-9.6, -20.4, -5.4, -20.4, -0.4, -9.6, -4.0, -10.8]).fill(0x527565).stroke({ color: 0x182b23, width: 0.7 });
      frontG.poly([9.6, -20.4, 5.4, -20.4, 0.4, -9.6, 4.0, -10.8]).fill(0x527565).stroke({ color: 0x182b23, width: 0.7 });
      frontG.poly([-1.5, -20.0, 1.5, -20.0, 0.9, -18.0, -0.9, -18.0]).fill(0x881337);
      frontG.poly([-1.0, -18.0, 1.0, -18.0, 1.8, -12.6, 0, -10.6, -1.8, -12.6]).fill(0xa92838).stroke({ color: 0x4c0519, width: 0.55 });
      frontG.circle(0, -9.2, 0.8).fill(0x1c1917);
      frontG.circle(0, -7.2, 0.8).fill(0x1c1917);
      frontG.poly([6.0, -14.8, 9.6, -15.2, 9.2, -13.4, 6.0, -13.4]).fill(0xf8fafc);
      frontG.circle(-7.2, -16.4, 1.35).fill(0xfacc15).stroke({ color: 0x854d0e, width: 0.6 });
      frontG.circle(-7.2, -16.4, 0.5).fill(0xfef9c3);
      return { visible: true };
    }

    case 'ani_gojo_blindfold': {
      // Back: glowing azure Limitless halo aura + tall gravity-defying silver-white spiky hair
      backG.circle(13.5, -29.5, 9.5).fill({ color: 0x38bdf8, alpha: 0.22 });
      backG.circle(13.5, -29.5, 7.6).stroke({ color: 0x38bdf8, width: 1.5, alpha: 0.72 });
      backG.circle(13.5, -29.5, 5.2).stroke({ color: 0xe0f2fe, width: 0.9, alpha: 0.85 });
      backG.circle(18.5, -36.5, 1.3).fill(0x7dd3fc);
      backG.circle(-16.5, -37.0, 1.0).fill(0xbae6fd);
      backG
        .poly([
          -14.5, -30, -19.2, -36.5, -13.2, -38.5, -15.8, -45.2, -8.0, -40.2, -4.5, -46.8,
          0.5, -41.0, 5.8, -46.5, 8.8, -40.5, 15.8, -44.2, 13.8, -37.5, 19.0, -34.8, 13.2, -29.5,
        ])
        .fill(0xf1f5f9)
        .stroke({ color: 0x64748b, width: 1.15, join: 'round' });
      backG.moveTo(-4.5, -46.8).lineTo(-2.5, -39.5).moveTo(5.8, -46.5).lineTo(3.8, -39.2).stroke({ color: 0xcbd5e1, width: 0.9 });

      // Front: silver spiky hair crest + signature black blindfold + sleek dark high-collar uniform
      frontG
        .poly([
          -13.8, -33.2, -12.0, -39.2, -6.5, -36.8, -1.8, -41.5, 3.0, -37.0, 8.5, -40.2,
          13.6, -33.4, 9.2, -34.6, 5.0, -33.4, 0, -35.2, -5.0, -33.4, -9.2, -34.8,
        ])
        .fill(0xf8fafc)
        .stroke({ color: 0x64748b, width: 0.95, join: 'round' });
      drawFittedTunicPath(frontG, topY, -0.2)
        .fill(0x111827)
        .stroke({ color: 0x030712, width: 2.0, join: 'round' });
      // Subtle navy right-side fold shadow
      frontG
        .moveTo(5.4, topY + 0.6)
        .lineTo(13.8, topY + 0.6)
        .lineTo(13.8, -18.8)
        .bezierCurveTo(13.8, -9.8, 9.6, -6.7, 3.8, -6.2)
        .bezierCurveTo(7.4, -10.5, 7.2, -15.5, 5.4, topY + 0.6)
        .closePath()
        .fill({ color: 0x1e293b, alpha: 0.7 });
      // Signature high stand-up collar & dark center placket button
      frontG
        .moveTo(-12.8, topY + 0.4)
        .lineTo(-10.5, -16.8)
        .lineTo(10.5, -16.8)
        .lineTo(12.8, topY + 0.4)
        .quadraticCurveTo(0, -18.2, -12.8, topY + 0.4)
        .closePath()
        .fill(0x1f2937)
        .stroke({ color: 0x030712, width: 1.0 });
      frontG.moveTo(0, -18.0).lineTo(0, -5.6).stroke({ color: 0x030712, width: 1.4 });
      frontG.circle(-2.4, -13.6, 1.3).fill(0x475569).stroke({ color: 0x030712, width: 0.6 });
      frontG.circle(-2.4, -9.6, 1.3).fill(0x475569).stroke({ color: 0x030712, width: 0.6 });
      // Iconic black cloth blindfold wrapping across brow (sits just over visor top for unmistakable silhouette)
      frontG
        .roundRect(-14.6, -34.2, 29.2, 6.2, 2.2)
        .fill(0x0b0f19)
        .stroke({ color: 0x020617, width: 1.0 });
      frontG.moveTo(-10.5, -32.4).quadraticCurveTo(0, -33.2, 10.5, -32.4).stroke({ color: 0x334155, width: 0.85, cap: 'round' });
      frontG.moveTo(-6.5, -29.8).quadraticCurveTo(2.5, -29.2, 11.5, -30.2).stroke({ color: 0x1e293b, width: 0.75, cap: 'round' });
      return { visible: true };
    }

    case 'ani_anya_eden': {
      // Back: pastel pink fluffy bob hair + twin iconic black-gold conical hair horns!
      backG
        .moveTo(-12.5, -34)
        .quadraticCurveTo(-20.2, -26, -18.2, -14.5)
        .quadraticCurveTo(-13.8, -11.5, -10.5, -14.0)
        .lineTo(-10.5, -32)
        .closePath()
        .fill(0xf9a8d4)
        .stroke({ color: 0x9d174d, width: 1.15, join: 'round' });
      backG
        .moveTo(12.5, -34)
        .quadraticCurveTo(20.2, -26, 18.2, -14.5)
        .quadraticCurveTo(13.8, -11.5, 10.5, -14.0)
        .lineTo(10.5, -32)
        .closePath()
        .fill(0xf472b6)
        .stroke({ color: 0x9d174d, width: 1.15, join: 'round' });
      // Twin signature black & gold triangular hair horns
      backG.poly([-13.5, -33.5, -17.5, -45.0, -7.8, -36.8]).fill(0x18181b).stroke({ color: 0x09090b, width: 1.2, join: 'round' });
      backG.poly([-12.4, -34.2, -15.6, -42.2, -9.2, -36.5]).stroke({ color: 0xfacc15, width: 1.0, join: 'round' });
      backG.poly([13.5, -33.5, 17.5, -45.0, 7.8, -36.8]).fill(0x18181b).stroke({ color: 0x09090b, width: 1.2, join: 'round' });
      backG.poly([12.4, -34.2, 15.6, -42.2, 9.2, -36.5]).stroke({ color: 0xfacc15, width: 1.0, join: 'round' });
      // Pleated black dress skirt flare
      backG
        .moveTo(-14.2, -14)
        .lineTo(-17.4, -5.5)
        .quadraticCurveTo(0, -2.8, 17.4, -5.5)
        .lineTo(14.2, -14)
        .closePath()
        .fill(0x1c1917)
        .stroke({ color: 0x09090b, width: 1.2, join: 'round' });
      backG.moveTo(-16.6, -7.0).quadraticCurveTo(0, -4.2, 16.6, -7.0).stroke({ color: 0xeab308, width: 1.5 });

      // Front: pink bob bangs + Eden Academy black-gold uniform dress + red ribbon bow
      frontG
        .moveTo(-13.6, -32.8)
        .quadraticCurveTo(-13.2, -38.4, 0, -38.4)
        .quadraticCurveTo(13.2, -38.4, 13.6, -32.8)
        .quadraticCurveTo(9.2, -34.5, 5.2, -33.2)
        .quadraticCurveTo(1.8, -35.8, -1.0, -32.9)
        .quadraticCurveTo(-5.2, -35.5, -9.0, -33.3)
        .quadraticCurveTo(-11.4, -34.8, -13.6, -32.8)
        .closePath()
        .fill(0xf9a8d4)
        .stroke({ color: 0x9d174d, width: 0.95, join: 'round' });
      // Iconic black Eden Academy uniform dress with gold trim
      drawFittedTunicPath(frontG, topY, -0.2)
        .fill(0x1c1917)
        .stroke({ color: 0x09090b, width: 2.0, join: 'round' });
      // Crisp white collar bib
      frontG.poly([-7.8, -20.6, 7.8, -20.6, 0, -14.2]).fill(0xf8fafc).stroke({ color: 0x1c1917, width: 0.8 });
      // Gold horizontal shoulder yoke & double vertical trim lines
      frontG.moveTo(-14.2, -16.8).quadraticCurveTo(0, -13.8, 14.2, -16.8).stroke({ color: 0xfacc15, width: 1.25 });
      frontG.moveTo(-5.8, -19.8).lineTo(-5.2, -6.2).moveTo(5.8, -19.8).lineTo(5.2, -6.2).stroke({ color: 0xfacc15, width: 1.1 });
      // Gold lower skirt hem trim
      frontG.moveTo(-13.0, -7.8).quadraticCurveTo(0, -4.8, 13.0, -7.8).stroke({ color: 0xfacc15, width: 1.8 });
      // Iconic bright crimson ribbon bow tie!
      frontG.poly([0, -17.6, -5.2, -19.4, -4.4, -15.2]).fill(0xdc2626).stroke({ color: 0x7f1d1d, width: 0.7 });
      frontG.poly([0, -17.6, 5.2, -19.4, 4.4, -15.2]).fill(0xdc2626).stroke({ color: 0x7f1d1d, width: 0.7 });
      frontG.poly([-1.0, -16.5, -3.2, -11.4, -0.4, -12.8]).fill(0xb91c1c);
      frontG.poly([1.0, -16.5, 3.2, -11.4, 0.4, -12.8]).fill(0xb91c1c);
      frontG.circle(0, -17.3, 1.5).fill(0xef4444).stroke({ color: 0x7f1d1d, width: 0.7 });
      // Tiny double gold buttons
      frontG.circle(-3.0, -11.2, 1.0).fill(0xfacc15);
      frontG.circle(3.0, -11.2, 1.0).fill(0xfacc15);
      frontG.circle(-3.0, -8.5, 1.0).fill(0xfacc15);
      frontG.circle(3.0, -8.5, 1.0).fill(0xfacc15);
      return { visible: true };
    }

    case 'ani_nezuko_kimono': {
      // Back: long jet-black hair with fiery coral-orange dipped tips + flared dark haori sides
      backG
        .moveTo(-12.5, -34)
        .quadraticCurveTo(-21.2, -26, -21.0, -11.5)
        .quadraticCurveTo(-18.5, -6.5, -14.2, -7.8)
        .lineTo(-12.0, -28)
        .closePath()
        .fill(0x18181b)
        .stroke({ color: 0x09090b, width: 1.15, join: 'round' });
      backG
        .moveTo(12.5, -34)
        .quadraticCurveTo(21.2, -26, 21.0, -11.5)
        .quadraticCurveTo(18.5, -6.5, 14.2, -7.8)
        .lineTo(12.0, -28)
        .closePath()
        .fill(0x18181b)
        .stroke({ color: 0x09090b, width: 1.15, join: 'round' });
      // Iconic fiery coral-orange dipped tips
      backG.poly([-20.9, -15.5, -15.0, -15.5, -14.2, -7.8, -18.5, -6.5, -21.0, -11.5]).fill(0xf97316);
      backG.poly([20.9, -15.5, 15.0, -15.5, 14.2, -7.8, 18.5, -6.5, 21.0, -11.5]).fill(0xf97316);
      // Wide dark brown-black outer haori sleeve flare
      backG
        .moveTo(-14.5, -18.5)
        .lineTo(-18.8, -6.2)
        .lineTo(-13.8, -5.5)
        .lineTo(-13.5, -16.5)
        .closePath()
        .fill(0x271c19)
        .stroke({ color: 0x09090b, width: 1.1, join: 'round' });
      backG
        .moveTo(14.5, -18.5)
        .lineTo(18.8, -6.2)
        .lineTo(13.8, -5.5)
        .lineTo(13.5, -16.5)
        .closePath()
        .fill(0x271c19)
        .stroke({ color: 0x09090b, width: 1.1, join: 'round' });

      // Front: black bangs + pink hair ribbon + asanoha pink kimono + red-white checkered obi + bamboo muzzle!
      frontG
        .moveTo(-13.6, -32.8)
        .quadraticCurveTo(-12.8, -38.4, 0, -38.4)
        .quadraticCurveTo(12.8, -38.4, 13.6, -32.8)
        .quadraticCurveTo(9.0, -35.2, 4.4, -33.2)
        .quadraticCurveTo(0, -35.8, -4.4, -33.2)
        .quadraticCurveTo(-9.0, -35.2, -13.6, -32.8)
        .closePath()
        .fill(0x18181b)
        .stroke({ color: 0x09090b, width: 0.95 });
      // Signature pastel-pink bow hair ribbon on upper left
      frontG.poly([-8.8, -35.8, -13.0, -38.2, -12.6, -33.8]).fill(0xf472b6).stroke({ color: 0x9d174d, width: 0.7 });
      frontG.poly([-8.8, -35.8, -5.2, -37.8, -5.4, -33.8]).fill(0xf9a8d4).stroke({ color: 0x9d174d, width: 0.7 });
      frontG.circle(-8.8, -35.8, 1.1).fill(0xec4899);

      // Iconic pink asanoha kimono base
      drawFittedTunicPath(frontG, topY, -0.2)
        .fill(0xf9a8d4)
        .stroke({ color: 0x1c1917, width: 2.0, join: 'round' });
      // Subtle geometric hemp-leaf (asanoha) diamond lines across pink kimono
      for (const cx of [-6.0, 0, 6.0]) {
        frontG
          .moveTo(cx, -18.5).lineTo(cx + 3.0, -14.2).lineTo(cx, -9.8).lineTo(cx - 3.0, -14.2).closePath()
          .stroke({ color: 0xec4899, width: 0.75, alpha: 0.65 });
        frontG.moveTo(cx, -18.5).lineTo(cx, -9.8).moveTo(cx - 3.0, -14.2).lineTo(cx + 3.0, -14.2)
          .stroke({ color: 0xfbe7f3, width: 0.55, alpha: 0.75 });
      }
      // Dark brown-black open haori lapels framing sides
      frontG
        .moveTo(-14.6, topY)
        .lineTo(-8.2, topY)
        .lineTo(-7.2, -5.8)
        .quadraticCurveTo(-12.5, -7.2, -14.6, -18.8)
        .closePath()
        .fill(0x271c19)
        .stroke({ color: 0x09090b, width: 1.0 });
      frontG
        .moveTo(14.6, topY)
        .lineTo(8.2, topY)
        .lineTo(7.2, -5.8)
        .quadraticCurveTo(12.5, -7.2, 14.6, -18.8)
        .closePath()
        .fill(0x271c19)
        .stroke({ color: 0x09090b, width: 1.0 });
      // White kimono crossed collar inside lapels
      frontG.poly([-7.8, -20.5, 0, -14.2, -4.0, -20.5]).fill(0xf8fafc);
      frontG.poly([7.8, -20.5, 0, -14.2, 4.0, -20.5]).fill(0xf8fafc);
      // Iconic red-and-white checkered ichimatsu obi sash!
      const obiY = -13.2;
      frontG.rect(-9.0, obiY, 18.0, 4.8).fill(0xffffff).stroke({ color: 0x7f1d1d, width: 0.8 });
      for (let i = 0; i < 6; i++) {
        for (let r = 0; r < 2; r++) {
          if ((i + r) % 2 === 0) {
            frontG.rect(-9.0 + i * 3.0, obiY + r * 2.4, 3.0, 2.4).fill(0xdc2626);
          }
        }
      }
      // Emerald green braided obijime cord across middle of obi
      frontG.moveTo(-9.2, obiY + 2.4).lineTo(9.2, obiY + 2.4).stroke({ color: 0x16a34a, width: 1.4 });
      frontG.circle(0, obiY + 2.4, 1.3).fill(0xfacc15).stroke({ color: 0x14532d, width: 0.6 });
      // Iconic green bamboo muzzle (竹筒口枷) with red ribbon resting neatly below visor line!
      frontG.moveTo(-7.2, -22.2).lineTo(13.2, -22.2).stroke({ color: 0xe11d48, width: 1.15 });
      frontG.roundRect(1.6, -24.1, 10.6, 3.8, 1.2).fill(0x22c55e).stroke({ color: 0x14532d, width: 1.0 });
      frontG.lineTo(1.6, -24.1);
      frontG.moveTo(5.0, -24.0).lineTo(5.0, -20.4).moveTo(8.8, -24.0).lineTo(8.8, -20.4).stroke({ color: 0x15803d, width: 0.8 });
      frontG.ellipse(12.2, -22.2, 0.9, 1.8).fill(0x14532d);
      return { visible: true };
    }

    case 'ani_pikachu_kigurumi': {
      // Back: iconic tall yellow ears with black tips + zigzag lightning bolt tail!
      // Lightning bolt tail extending right/back
      backG
        .poly([
          -12, -11, -18.5, -14.5, -16.5, -20.5, -23.5, -25.0, -21.5, -34.5,
          -14.2, -31.8, -16.2, -25.8, -11.5, -21.8, -14.0, -16.8, -10.5, -13.5,
        ])
        .fill(0xfacc15)
        .stroke({ color: 0x713f12, width: 1.3, join: 'round' });
      // Brown tail root patch
      backG.poly([-12, -11, -16.8, -13.6, -15.2, -16.5, -10.5, -13.5]).fill(0x92400e);
      // Left tall ear w/ black tip
      backG
        .moveTo(-9.5, -34.5)
        .quadraticCurveTo(-18.5, -42.5, -16.2, -46.2)
        .quadraticCurveTo(-11.2, -45.5, -4.5, -36.5)
        .closePath()
        .fill(0xfacc15)
        .stroke({ color: 0x713f12, width: 1.3, join: 'round' });
      backG
        .moveTo(-13.8, -41.2)
        .quadraticCurveTo(-17.0, -44.2, -16.2, -46.2)
        .quadraticCurveTo(-12.6, -45.8, -9.8, -41.8)
        .closePath()
        .fill(0x18181b);
      // Right tall ear w/ black tip
      backG
        .moveTo(9.5, -34.5)
        .quadraticCurveTo(18.5, -42.5, 16.2, -46.2)
        .quadraticCurveTo(11.2, -45.5, 4.5, -36.5)
        .closePath()
        .fill(0xfacc15)
        .stroke({ color: 0x713f12, width: 1.3, join: 'round' });
      backG
        .moveTo(13.8, -41.2)
        .quadraticCurveTo(17.0, -44.2, 16.2, -46.2)
        .quadraticCurveTo(12.6, -45.8, 9.8, -41.8)
        .closePath()
        .fill(0x18181b);

      // Front: bright yellow hoodie/onesie + twin brown stripes + iconic round red cheeks!
      drawFittedTunicPath(frontG, topY, -0.2)
        .fill(0xfacc15)
        .stroke({ color: 0x713f12, width: 2.0, join: 'round' });
      // Cream cozy belly patch
      frontG.ellipse(0, -12.6, 8.2, 5.2).fill(0xfef08a);
      // Twin classic Pikachu brown side accent stripes
      frontG.roundRect(-13.8, -16.2, 6.2, 2.5, 1.2).fill(0x92400e);
      frontG.roundRect(-13.2, -11.4, 5.8, 2.4, 1.2).fill(0x92400e);
      // Subtle yellow hood brow band + tiny lightning zip pull
      frontG.moveTo(-12.8, -33.6).quadraticCurveTo(0, -37.2, 12.8, -33.6).stroke({ color: 0xca8a04, width: 2.0, cap: 'round' });
      frontG.poly([0, -19.2, -2.0, -15.4, 0.2, -15.4, -0.8, -11.8, 2.2, -16.0, 0.0, -16.0]).fill(0xf59e0b).stroke({ color: 0x713f12, width: 0.65 });
      // Iconic bright crimson round cheek pouches below visor sides
      frontG.circle(-4.2, -21.8, 2.8).fill(0xef4444).stroke({ color: 0x991b1b, width: 0.7 });
      frontG.circle(13.2, -21.8, 2.4).fill(0xef4444).stroke({ color: 0x991b1b, width: 0.7 });
      frontG.circle(-5.0, -22.6, 0.75).fill({ color: 0xfecaca, alpha: 0.85 });
      return { visible: true };
    }

    case 'ani_conan_detective': {
      // Back: iconic dark-brown spiky hair with swept cowlick ahoge!
      backG
        .poly([
          -14.2, -30, -18.5, -35.8, -13.0, -37.2, -14.2, -43.5, -6.5, -38.8,
          -2.2, -44.2, 2.2, -39.5, 9.5, -45.2, 8.8, -38.5, 16.5, -41.0, 14.0, -34.2, 16.5, -30,
        ])
        .fill(0x452b1f)
        .stroke({ color: 0x1c1917, width: 1.2, join: 'round' });
      // Royal blue suit collar backing
      backG.moveTo(-14.5, -21).quadraticCurveTo(0, -18, 14.5, -21).stroke({ color: 0x1e3a8a, width: 2.0 });

      // Front: Conan brown bangs + round glasses + royal blue blazer + white shirt + iconic red bowtie!
      frontG
        .moveTo(-13.6, -33.0)
        .quadraticCurveTo(-12.5, -38.2, 0, -38.2)
        .quadraticCurveTo(12.5, -38.2, 13.6, -33.0)
        .quadraticCurveTo(8.5, -35.2, 4.5, -33.0)
        .quadraticCurveTo(0.2, -36.0, -4.2, -33.0)
        .quadraticCurveTo(-8.8, -35.5, -13.6, -33.0)
        .closePath()
        .fill(0x5b3a29)
        .stroke({ color: 0x1c1917, width: 0.95, join: 'round' });
      // Iconic round detective glasses frames with crisp specular white gleam
      frontG.circle(3.4, -27.6, 4.5).stroke({ color: 0x111827, width: 1.25 });
      frontG.circle(11.4, -27.6, 4.3).stroke({ color: 0x111827, width: 1.25 });
      frontG.moveTo(7.7, -27.8).lineTo(7.2, -27.8).stroke({ color: 0x111827, width: 1.3 });
      frontG.moveTo(-1.2, -27.8).lineTo(-10.5, -28.8).stroke({ color: 0x111827, width: 1.0 });
      frontG.circle(2.1, -29.0, 1.4).fill({ color: 0xffffff, alpha: 0.65 });
      frontG.circle(10.2, -29.0, 1.3).fill({ color: 0xffffff, alpha: 0.65 });

      // Royal blue detective blazer + grey shorts hem
      drawFittedTunicPath(frontG, topY, -0.2)
        .fill(0x1d4ed8)
        .stroke({ color: 0x172554, width: 2.0, join: 'round' });
      // Subtle navy right-side fold shadow
      frontG
        .moveTo(5.6, topY + 0.6)
        .lineTo(13.8, topY + 0.6)
        .lineTo(13.8, -18.8)
        .bezierCurveTo(13.8, -9.8, 9.6, -6.7, 3.8, -6.2)
        .bezierCurveTo(7.4, -10.5, 7.2, -15.5, 5.6, topY + 0.6)
        .closePath()
        .fill({ color: 0x1e3a8a, alpha: 0.52 });
      // Crisp white shirt triangle + notched blue lapels
      frontG.poly([-4.8, -20.5, 4.8, -20.5, 0, -11.4]).fill(0xf8fafc);
      frontG.poly([-9.2, -20.5, -4.8, -20.5, -0.8, -10.5, -4.8, -11.8]).fill(0x2563eb).stroke({ color: 0x172554, width: 0.75 });
      frontG.poly([9.2, -20.5, 4.8, -20.5, 0.8, -10.5, 4.8, -11.8]).fill(0x2563eb).stroke({ color: 0x172554, width: 0.75 });
      // Iconic bright crimson voice-changing bowtie!
      frontG.poly([0, -18.6, -6.0, -20.8, -5.8, -15.6]).fill(0xdc2626).stroke({ color: 0x7f1d1d, width: 0.85, join: 'round' });
      frontG.poly([0, -18.6, 6.0, -20.8, 5.8, -15.6]).fill(0xdc2626).stroke({ color: 0x7f1d1d, width: 0.85, join: 'round' });
      frontG.roundRect(-1.5, -19.8, 3.0, 3.0, 0.8).fill(0xef4444).stroke({ color: 0x7f1d1d, width: 0.7 });
      // Gold blazer buttons + white pocket square
      frontG.circle(-3.0, -10.0, 1.1).fill(0xfacc15).stroke({ color: 0x92400e, width: 0.55 });
      frontG.circle(3.0, -10.0, 1.1).fill(0xfacc15).stroke({ color: 0x92400e, width: 0.55 });
      frontG.poly([5.8, -14.2, 9.6, -14.8, 9.2, -12.8, 5.8, -12.8]).fill(0xf8fafc);
      // Grey shorts accent at very bottom edge
      frontG
        .moveTo(-12.2, -7.8)
        .quadraticCurveTo(0, -4.6, 12.2, -7.8)
        .lineTo(11.6, -5.8)
        .quadraticCurveTo(0, -3.6, -11.6, -5.8)
        .closePath()
        .fill(0x64748b);
      return { visible: true };
    }

    case 'ani_cooking_master': {
      // Back: golden culinary radiance halo + Mao's spiky dark hair + fluttering red headband tails!
      backG.circle(0, -24, 17.5).fill({ color: 0xfde047, alpha: 0.14 });
      backG.circle(0, -24, 16.5).stroke({ color: 0xfbbf24, width: 1.2, alpha: 0.55 });
      // Flowing crimson headband tails trailing behind head
      backG
        .moveTo(-12.5, -33.2)
        .quadraticCurveTo(-20.5, -34.0, -23.5, -26.5)
        .lineTo(-20.2, -25.2)
        .quadraticCurveTo(-17.8, -30.5, -11.5, -30.8)
        .closePath()
        .fill(0xdc2626)
        .stroke({ color: 0x7f1d1d, width: 1.0, join: 'round' });
      backG
        .moveTo(-12.0, -31.6)
        .quadraticCurveTo(-19.0, -29.0, -20.5, -20.5)
        .lineTo(-17.4, -20.2)
        .quadraticCurveTo(-16.2, -26.5, -11.0, -29.5)
        .closePath()
        .fill(0xb91c1c)
        .stroke({ color: 0x7f1d1d, width: 1.0, join: 'round' });
      // Mao's energetic spiky near-black hair silhouette
      backG
        .poly([
          -14.5, -30.5, -19.2, -35.8, -13.5, -37.2, -15.2, -43.5, -7.8, -39.2,
          -3.2, -45.2, 1.5, -39.5, 7.6, -44.8, 9.2, -38.5, 16.2, -41.0, 13.8, -34.2, 17.0, -30.8,
        ])
        .fill(0x261a16)
        .stroke({ color: 0x111827, width: 1.2, join: 'round' });

      // Front: spiky bangs + iconic red bandana headband + canon WHITE & RED chef tunic + yellow accents + light-blue armband with green-dragon-ring red 「特」 emblem!
      frontG
        .moveTo(-13.6, -33.2)
        .quadraticCurveTo(-12.5, -38.4, 0, -38.4)
        .quadraticCurveTo(12.5, -38.4, 13.6, -33.2)
        .quadraticCurveTo(9.2, -35.5, 5.2, -33.2)
        .quadraticCurveTo(1.5, -36.2, -2.5, -33.0)
        .quadraticCurveTo(-7.2, -35.6, -13.6, -33.2)
        .closePath()
        .fill(0x36241d)
        .stroke({ color: 0x111827, width: 0.95, join: 'round' });
      // Signature red forehead headband (紅頭帶)
      frontG
        .moveTo(-14.3, -33.8)
        .quadraticCurveTo(0, -35.8, 14.3, -33.8)
        .lineTo(14.1, -31.1)
        .quadraticCurveTo(0, -33.1, -14.1, -31.1)
        .closePath()
        .fill(0xdc2626)
        .stroke({ color: 0x7f1d1d, width: 0.95, join: 'round' });
      frontG.moveTo(-10.5, -33.2).quadraticCurveTo(0, -34.6, 10.5, -33.2).stroke({ color: 0xfca5a5, width: 0.75, alpha: 0.65 });

      // Canon crisp WHITE Chinese chef tunic (白底紅邊特級廚師服)
      drawFittedTunicPath(frontG, topY, -0.2)
        .fill(0xf8fafc)
        .stroke({ color: 0x334155, width: 1.9, join: 'round' });
      // Red lower hem / baggy trousers peeking beneath tunic
      frontG
        .moveTo(-13.4, -7.8)
        .quadraticCurveTo(0, -4.6, 13.4, -7.8)
        .lineTo(12.2, -1.6)
        .quadraticCurveTo(0, 1.0, -12.2, -1.6)
        .closePath()
        .fill(0xdc2626)
        .stroke({ color: 0x7f1d1d, width: 1.1, join: 'round' });
      // Red Mandarin stand collar with subtle yellow edge
      frontG
        .moveTo(-11.2, topY)
        .quadraticCurveTo(0, -18.2, 11.2, topY)
        .lineTo(9.8, -17.3)
        .quadraticCurveTo(0, -14.9, -9.8, -17.3)
        .closePath()
        .fill(0xdc2626)
        .stroke({ color: 0x7f1d1d, width: 0.95 });
      frontG
        .moveTo(-9.5, -17.4)
        .quadraticCurveTo(0, -15.3, 9.5, -17.4)
        .stroke({ color: 0xfacc15, width: 0.65, alpha: 0.9 });
      // Traditional Chinese diagonal RED-trimmed overlap & gold/yellow frog clasps (盤扣)
      frontG
        .moveTo(0.8, -17.9)
        .lineTo(8.5, -14.7)
        .lineTo(8.5, -9.8)
        .stroke({ color: 0xdc2626, width: 1.65, cap: 'round', join: 'round' });
      frontG.moveTo(3.2, -16.7).lineTo(6.2, -15.5).stroke({ color: 0xfacc15, width: 1.2, cap: 'round' });
      frontG.circle(6.4, -15.4, 0.9).fill(0xfacc15).stroke({ color: 0xb45309, width: 0.45 });
      frontG.moveTo(5.6, -13.6).lineTo(8.4, -13.6).stroke({ color: 0xfacc15, width: 1.2, cap: 'round' });
      frontG.circle(8.6, -13.6, 0.9).fill(0xfacc15).stroke({ color: 0xb45309, width: 0.45 });
      frontG.moveTo(5.6, -11.4).lineTo(8.4, -11.4).stroke({ color: 0xfacc15, width: 1.2, cap: 'round' });
      frontG.circle(8.6, -11.4, 0.9).fill(0xfacc15).stroke({ color: 0xb45309, width: 0.45 });

      // Red waist sash with yellow decorative stripe & knotted tail
      frontG
        .moveTo(-13.8, -10.2)
        .quadraticCurveTo(0, -7.2, 13.8, -10.2)
        .lineTo(13.2, -7.5)
        .quadraticCurveTo(0, -4.5, -13.2, -7.5)
        .closePath()
        .fill(0xb91c1c)
        .stroke({ color: 0x7f1d1d, width: 0.9 });
      frontG.moveTo(-12.6, -8.8).quadraticCurveTo(0, -6.0, 12.6, -8.8).stroke({ color: 0xfacc15, width: 0.85, alpha: 0.95 });
      frontG.circle(5.5, -7.4, 1.7).fill(0xfacc15).stroke({ color: 0x92400e, width: 0.7 });
      frontG.poly([4.8, -6.2, 3.2, -3.4, 5.4, -4.1]).fill(0xb91c1c);
      frontG.poly([6.2, -6.2, 8.2, -3.7, 6.4, -3.9]).fill(0xdc2626);

      // HERO DETAIL: Light-blue armband ribbon + Green dragon-ringed white medallion + crisp RED 「特」!
      const bx = -7.0;
      const by = -14.0;
      // Light-blue sleeve band (淺藍色左臂臂帶)
      frontG
        .roundRect(bx - 6.8, by - 2.3, 13.6, 4.6, 1.5)
        .fill(0x38bdf8)
        .stroke({ color: 0x0369a1, width: 0.9 });
      // Green dragon circular emblem ring (翠綠龍紋圓框) + cream/white inner field
      frontG.circle(bx, by, 5.45).fill(0x16a34a).stroke({ color: 0x14532d, width: 1.05 });
      frontG.circle(bx, by, 4.25).fill(0xfefce8).stroke({ color: 0x4ade80, width: 0.7 });
      // Subtle stylized green dragon notches along the border
      frontG.circle(bx, by - 4.85, 0.75).fill(0x86efac);
      frontG.circle(bx + 4.85, by, 0.65).fill(0x86efac);
      frontG.circle(bx, by + 4.85, 0.65).fill(0x86efac);
      frontG.circle(bx - 4.85, by, 0.65).fill(0x86efac);
      // Crisp vector 「特」 (left radical 牜 + right radical 寺) in signature RED!
      const tk = { color: 0xdc2626, width: 0.98, cap: 'round' as const, join: 'round' as const };
      // Left radical 牜
      frontG.moveTo(bx - 2.6, by - 2.1).lineTo(bx - 3.0, by - 0.6).stroke(tk);
      frontG.moveTo(bx - 2.7, by - 1.1).lineTo(bx - 0.9, by - 1.1).stroke(tk);
      frontG.moveTo(bx - 1.7, by - 2.6).lineTo(bx - 1.7, by + 2.6).stroke(tk);
      frontG.moveTo(bx - 2.9, by + 0.9).lineTo(bx - 0.7, by + 0.1).stroke(tk);
      // Right radical 寺 (top 土 + bottom 寸)
      frontG.moveTo(bx + 0.2, by - 1.7).lineTo(bx + 2.7, by - 1.7).stroke(tk);
      frontG.moveTo(bx + 1.45, by - 2.6).lineTo(bx + 1.45, by - 0.5).stroke(tk);
      frontG.moveTo(bx - 0.1, by - 0.5).lineTo(bx + 3.0, by - 0.5).stroke(tk);
      frontG.moveTo(bx + 0.0, by + 0.8).lineTo(bx + 2.9, by + 0.8).stroke(tk);
      frontG.moveTo(bx + 2.1, by - 0.4).lineTo(bx + 2.1, by + 2.5).lineTo(bx + 1.2, by + 2.2).stroke(tk);
      frontG.circle(bx + 0.65, by + 1.75, 0.45).fill(0xdc2626);
      return { visible: true };
    }

    default:
      return { visible: false };
  }
};
