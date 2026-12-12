import type { Team } from '../types';

export const SIZE = 128;

// Orthographic miniature painter. Each ellipsoid contributes the front
// intersection of the viewing ray and its surface normal. Lighting and
// depth testing happen once per sculpt, never in the animation loop.
const enamel = {
  human: 0x257dd1, orc: 0xd44027,
  'black-orc': 0x7eac36, 'imperial-nobility': 0x9357d4,
};

export function paintFigure(team: Team, role: string) {
  const colour = new Uint8ClampedArray(SIZE * SIZE * 4);
  const depth = new Float32Array(SIZE * SIZE).fill(-Infinity);
  const human = team === 'human' || team === 'imperial-nobility';
  const kit = enamel[team];
  const gold = human ? 0xf4bd55 : 0xd0a270;
  const trim = human ? 0xf7ebc9 : 0x393b3e;
  const iron = 0x343944;
  const leather = 0x643927;
  const skin = human ? 0xb8784b : 0x94b748;
  const heavy = ['ogre', 'troll', 'big-un', 'black-orc', 'blocker', 'bodyguard'].includes(role);
  const light = ['goblin', 'halfling', 'catcher'].includes(role);
  const stride = role === 'thrower' ? -9 : role === 'catcher' ? 12 : 0;
  const size = heavy ? 1.11 : light ? .83 : 1;

  function oval(x: number, y: number, z: number, w: number, h: number, d: number, paint: number) {
    const cx = human ? x : SIZE - x;
    for (let j = Math.max(0, Math.floor(y - h)); j < Math.min(SIZE, y + h); j++) {
      const v = (j - y) / h;
      for (let i = Math.max(0, Math.floor(cx - w)); i < Math.min(SIZE, cx + w); i++) {
        const u = (i - cx) / w;
        const r = 1 - u * u - v * v;
        if (r <= 0) continue;
        const nz = Math.sqrt(r);
        const front = z + d * nz;
        const index = j * SIZE + i;
        if (depth[index] > front) continue;
        depth[index] = front;
        const norm = Math.hypot(u / w, v / h, nz / d);
        const a = u / w / norm, b = v / h / norm, c = nz / d / norm;
        const light = Math.max(0, -.49 * a - .7 * b + .51 * c);
        const sheen = 168 * Math.max(0, -.3 * a - .4 * b + .866 * c) ** 22;
        const rim = 105 * Math.max(0, .87 * a - .46 * b + .15 * c) ** 5;
        const gain = .36 + light * .95;
        colour[index * 4] = (paint >> 16) * gain + sheen + rim;
        colour[index * 4 + 1] = ((paint >> 8) & 255) * gain + sheen + rim * .88;
        colour[index * 4 + 2] = (paint & 255) * gain + sheen + rim * .55;
        colour[index * 4 + 3] = 255;
      }
    }
  }

  // Bevelled base, boots, knee guards, belt and cuirass.
  oval(64, 103, -20, 49, 20, 11, 0x262831);
  oval(64, 100, -17, 49, 19, 10, gold);
  oval(64, 96, -14, 49, 20, 10, kit);
  for (const side of [-1, 1]) {
    const x = 61 + side * 22;
    oval(x, 96 - side * 4, 0, 15, 11, 10, iron);
    oval(x, 90 - side * 4, 3, 11, 9, 10, leather);
    oval(x + 3, 82, 5, 12, 13, 11, trim);
    oval(x + 4, 82, 10, 10, 11, 10, kit);
  }
  oval(61, 70, 3, 25 * size, 18, 16, leather);
  oval(63, 56, 10, 27 * size, 24, 18, kit);
  oval(65, 72, 22, 8, 5, 5, gold);
  oval(65, 72, 26, 4, 3, 3, iron);

  // Pauldrons, rivets, gauntlets and team-specific trim.
  for (const side of [-1, 1]) {
    const x = 63 + side * 34 * size;
    const y = 46 - side * 4;
    oval(x, y + 16, 7, 13, 18, 13, skin);
    oval(x + side * 3, y + 24 - side * stride, 14, 13, 14, 12, leather);
    const fistY = y + 26 - side * stride;
    oval(x + side * 4, fistY - 5, 21, 13, 9, 10, gold);
    oval(x + side * 4, fistY, 25, 12, 11, 9, iron);
    for (const knuckle of [-6, 0, 6]) {
      oval(x + side * 4 + knuckle, fistY + 2, 33, 3.5, 5, 4, 0x835439);
    }
    oval(x, y + 3, 16, 22 * size, 21 * size, 18, gold);
    oval(x, y, 17, 22 * size, 20 * size, 19, kit);
    oval(x, y, 28, 5, 19 * size, 9, trim);
    for (const dx of [-10, 10]) oval(x + dx, y + 6, 32, 3, 3, 3, gold);
    if (!human || heavy) {
      for (let t = 0; t <= 13; t++) {
        const r = 6 - t * .4;
        oval(x + side * (7 + t * .48), y - 9 - t, 34, r, r, r, trim);
      }
    }
  }
  for (const side of [-1, 1]) {
    oval(65 + side * 12, 62, 25, 7, 3, 5, gold);
    oval(67 + side * 10, 65, 26, 5, 2, 4, trim);
  }
  // Slotted face mask or tusks, brow, helmet and role crest.
  oval(68, 38, 34, 22, 23, 18, iron);
  oval(71, 44, 42, 17, 16, 15, human ? iron : skin);
  oval(67, 29, 41, 22, 21, 17, human ? kit : iron);
  oval(68, 34, 51, 22, 5, 9, gold);
  oval(72, 41, 55, 16, 6, 6, 0x131820);
  for (const side of [-1, 1]) {
    oval(73 + side * 8, 41, 61, 4, 2, 2, 0xffcb5c);
    if (human) oval(72 + side * 10, 49, 58, 3, 9, 3, trim);
    else oval(72 + side * 11, 50, 59, 3, 8, 4, 0xffe6ac);
  }
  if (human) {
    oval(72, 51, 60, 15, 2, 3, gold);
    oval(72, 43, 60, 3, 12, 3, gold);
  } else {
    oval(73, 48, 57, 8, 5, 5, skin);
    oval(72, 56, 54, 13, 6, 5, skin);
  }
  oval(66, 20, 50, 5, 14, 9, human ? trim : kit);
  if (role.includes('blitzer') || role === 'thrower' || team === 'imperial-nobility') {
    for (let n = 0; n < 6; n++) {
      oval(65 - 5 * n, 11 + n * n * .45, 54 - n, 5, 9 - n, 5, role === 'thrower' ? gold : 0xd43920);
    }
  }
  return colour;
}
