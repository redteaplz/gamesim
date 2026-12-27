import type { PlayerState } from '../../platform/types';
import {
  DRAW_CANVAS_HEIGHT,
  DRAW_CANVAS_WIDTH,
  type DrawGuessGameState,
  type DrawGuessHostSecret,
  type DrawGuessPrivateDrawerState,
  type DrawGuessSettings,
  type DrawStroke,
  type DrawWordChoice,
} from './types';
import { formatDrawBankLabel, pickWordChoices } from './wordBanks';

export function normalizeGuessText(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[\s\u3000.,!?，。！？、；;：:'"「」『』（）()【】[\]~～\-_]+/g, '');
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i += 1) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j += 1) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[n];
}

export function checkGuessMatch(
  guessRaw: string,
  secretWord: string
): 'exact' | 'close' | 'miss' {
  const g = normalizeGuessText(guessRaw);
  const s = normalizeGuessText(secretWord);
  if (!g || !s) return 'miss';
  if (g === s) return 'exact';

  if (s.length >= 2) {
    const dist = levenshtein(g, s);
    if (dist === 1 && Math.abs(g.length - s.length) <= 1) {
      return 'close';
    }
    if (s.length >= 3 && g.length >= 2) {
      if (s.includes(g) && g.length >= Math.ceil(s.length * 0.6)) {
        return 'close';
      }
      let overlap = 0;
      const sChars = new Set(s.split(''));
      for (const ch of new Set(g.split(''))) {
        if (sChars.has(ch)) overlap += 1;
      }
      if (overlap >= Math.ceil(s.length * 0.65) && Math.abs(g.length - s.length) <= 1) {
        return 'close';
      }
    }
  }
  return 'miss';
}

export function buildWordHint(word: string, revealedIndices: number[] = []): string {
  const revealSet = new Set(revealedIndices);
  const chars = Array.from(word);
  return chars
    .map((ch, idx) => {
      if (ch === ' ' || ch === '\u3000') return '  ';
      if (revealSet.has(idx)) return ch;
      return '_';
    })
    .join(' ');
}

export function pickNextHintIndex(word: string, alreadyRevealed: number[]): number | null {
  const chars = Array.from(word);
  const hidden = chars
    .map((ch, idx) => ({ ch, idx }))
    .filter(({ ch, idx }) => ch !== ' ' && ch !== '\u3000' && !alreadyRevealed.includes(idx));
  if (hidden.length <= 1) return null; // always keep at least 1 character hidden
  const pick = hidden[Math.floor(Math.random() * hidden.length)];
  return pick ? pick.idx : null;
}

export function calculateGuesserPoints(
  elapsedMs: number,
  drawTimeSec: number,
  solveOrder: number
): number {
  const durationMs = Math.max(10_000, drawTimeSec * 1000);
  const ratio = Math.max(0, Math.min(1, 1 - elapsedMs / durationMs));
  const base = Math.round(120 + ratio * 380);
  const bonus = solveOrder === 1 ? 80 : solveOrder === 2 ? 40 : solveOrder === 3 ? 15 : 0;
  return base + bonus;
}

export function calculateDrawerBonusPerSolve(totalGuessers: number): number {
  if (totalGuessers <= 1) return 120;
  if (totalGuessers <= 3) return 95;
  return Math.max(45, Math.round(320 / totalGuessers));
}

export function buildTurnOrder(players: PlayerState[], roundsPerPlayer: number): string[] {
  const ids = players.filter((p) => p.online !== false).map((p) => p.id);
  const base = ids.length > 0 ? ids : players.map((p) => p.id);
  const shuffled = [...base];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const order: string[] = [];
  for (let r = 0; r < roundsPerPlayer; r += 1) {
    order.push(...shuffled);
  }
  return order;
}

export function createInitialDrawGuessRound(params: {
  players: PlayerState[];
  settings: DrawGuessSettings;
  now: number;
  roundIndex?: number;
  turnOrder?: string[];
  usedWords?: string[];
  drawVersion?: number;
}): {
  state: DrawGuessGameState;
  drawerState: DrawGuessPrivateDrawerState;
  hostSecret: DrawGuessHostSecret;
  choices: DrawWordChoice[];
} {
  const {
    players,
    settings,
    now,
    roundIndex = 0,
    usedWords = [],
    drawVersion = 1,
  } = params;
  const turnOrder =
    params.turnOrder && params.turnOrder.length > 0
      ? params.turnOrder
      : buildTurnOrder(players, settings.roundsPerPlayer || 2);
  const drawerId = turnOrder[roundIndex] || turnOrder[0];
  const choices = pickWordChoices(settings.bankIds, usedWords, 3);

  const state: DrawGuessGameState = {
    phase: 'choosing',
    roundIndex,
    totalRounds: turnOrder.length,
    turnOrder,
    drawerId,
    bankLabel: formatDrawBankLabel(settings.bankIds),
    roundStartedAt: now,
    phaseDurationSec: settings.chooseTimeSec || 12,
    wordLength: 0,
    revealedHint: '',
    revealedIndices: [],
    solved: {},
    drawerPointsEarned: 0,
    lastWord: null,
    lastCategory: null,
    lastRoundEndReason: null,
    drawVersion,
    usedWords,
  };

  const drawerState: DrawGuessPrivateDrawerState = {
    roundIndex,
    choices,
    selectedWord: null,
    selectedBankName: null,
  };

  const hostSecret: DrawGuessHostSecret = {
    roundIndex,
    secretWord: null,
    secretBankName: null,
    choices,
  };

  return { state, drawerState, hostSecret, choices };
}

function hexToRgba(hex: string): [number, number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return [0, 0, 0, 255];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 255];
}

export function floodFillCanvas(
  ctx: CanvasRenderingContext2D,
  startX: number,
  startY: number,
  fillHex: string
): void {
  const w = DRAW_CANVAS_WIDTH;
  const h = DRAW_CANVAS_HEIGHT;
  const sx = Math.max(0, Math.min(w - 1, Math.round(startX)));
  const sy = Math.max(0, Math.min(h - 1, Math.round(startY)));

  const image = ctx.getImageData(0, 0, w, h);
  const data = image.data;
  const [fr, fg, fb, fa] = hexToRgba(fillHex);

  const startIdx = (sy * w + sx) * 4;
  const sr = data[startIdx];
  const sg = data[startIdx + 1];
  const sb = data[startIdx + 2];
  const sa = data[startIdx + 3];

  const tol = 28;
  const close = (r: number, g: number, b: number, a: number) =>
    Math.abs(r - sr) <= tol &&
    Math.abs(g - sg) <= tol &&
    Math.abs(b - sb) <= tol &&
    Math.abs(a - sa) <= tol;

  if (Math.abs(sr - fr) <= 2 && Math.abs(sg - fg) <= 2 && Math.abs(sb - fb) <= 2 && Math.abs(sa - fa) <= 2) {
    return;
  }

  const visited = new Uint8Array(w * h);
  const stack: number[] = [sx, sy];

  while (stack.length > 0) {
    const cy = stack.pop()!;
    const cx = stack.pop()!;
    const pIdx = cy * w + cx;
    if (visited[pIdx]) continue;

    let lx = cx;
    while (lx >= 0) {
      const i = (cy * w + lx) * 4;
      if (!close(data[i], data[i + 1], data[i + 2], data[i + 3])) break;
      lx -= 1;
    }
    lx += 1;

    let rx = cx;
    while (rx < w) {
      const i = (cy * w + rx) * 4;
      if (!close(data[i], data[i + 1], data[i + 2], data[i + 3])) break;
      rx += 1;
    }
    rx -= 1;

    let aboveOpen = false;
    let belowOpen = false;
    for (let x = lx; x <= rx; x += 1) {
      const idx = cy * w + x;
      visited[idx] = 1;
      const o = idx * 4;
      data[o] = fr;
      data[o + 1] = fg;
      data[o + 2] = fb;
      data[o + 3] = fa;

      if (cy > 0) {
        const upIdx = (cy - 1) * w + x;
        const uo = upIdx * 4;
        const matchUp = !visited[upIdx] && close(data[uo], data[uo + 1], data[uo + 2], data[uo + 3]);
        if (matchUp && !aboveOpen) {
          stack.push(x, cy - 1);
          aboveOpen = true;
        } else if (!matchUp) {
          aboveOpen = false;
        }
      }
      if (cy < h - 1) {
        const dnIdx = (cy + 1) * w + x;
        const dno = dnIdx * 4;
        const matchDn = !visited[dnIdx] && close(data[dno], data[dno + 1], data[dno + 2], data[dno + 3]);
        if (matchDn && !belowOpen) {
          stack.push(x, cy + 1);
          belowOpen = true;
        } else if (!matchDn) {
          belowOpen = false;
        }
      }
    }
  }

  ctx.putImageData(image, 0, 0);
}

export function drawSingleStroke(ctx: CanvasRenderingContext2D, stroke: DrawStroke): void {
  if (stroke.tool === 'clear') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, DRAW_CANVAS_WIDTH, DRAW_CANVAS_HEIGHT);
    return;
  }
  if (stroke.tool === 'fill') {
    if (stroke.points.length >= 2) {
      floodFillCanvas(ctx, stroke.points[0], stroke.points[1], stroke.color || '#ffffff');
    }
    return;
  }

  const pts = stroke.points;
  if (!pts || pts.length < 2) return;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = stroke.tool === 'eraser' ? '#ffffff' : stroke.color || '#1c1917';
  ctx.fillStyle = ctx.strokeStyle;
  ctx.lineWidth = Math.max(2, stroke.size || 6);

  if (pts.length === 2) {
    ctx.beginPath();
    ctx.arc(pts[0], pts[1], ctx.lineWidth / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length - 2; i += 2) {
    const midX = (pts[i] + pts[i + 2]) / 2;
    const midY = (pts[i + 1] + pts[i + 3]) / 2;
    ctx.quadraticCurveTo(pts[i], pts[i + 1], midX, midY);
  }
  const lastX = pts[pts.length - 2];
  const lastY = pts[pts.length - 1];
  ctx.lineTo(lastX, lastY);
  ctx.stroke();
  ctx.restore();
}

export function renderStrokesToCanvas(
  ctx: CanvasRenderingContext2D,
  strokes: DrawStroke[]
): void {
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, DRAW_CANVAS_WIDTH, DRAW_CANVAS_HEIGHT);
  for (const stroke of strokes) {
    drawSingleStroke(ctx, stroke);
  }
}

/** Generate a tiny cute doodle stroke sequence when a simulated bot is the drawer */
export function buildBotDoodleStrokes(seed: number, now: number): DrawStroke[] {
  const palette = ['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#1c1917'];
  const c1 = palette[seed % palette.length];
  const c2 = palette[(seed + 2) % palette.length];
  const circle: number[] = [];
  const cx = 400;
  const cy = 260;
  const r = 110;
  for (let i = 0; i <= 18; i += 1) {
    const a = (i / 18) * Math.PI * 2;
    circle.push(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r));
  }
  const smile: number[] = [];
  for (let i = 0; i <= 10; i += 1) {
    const a = Math.PI * 0.2 + (i / 10) * Math.PI * 0.6;
    smile.push(Math.round(cx + Math.cos(a) * 58), Math.round(cy + 12 + Math.sin(a) * 48));
  }
  return [
    { id: `bot_${now}_1`, tool: 'pen', color: c1, size: 10, points: circle, seq: now },
    { id: `bot_${now}_2`, tool: 'pen', color: c2, size: 14, points: [358, 226, 360, 228], seq: now + 1 },
    { id: `bot_${now}_3`, tool: 'pen', color: c2, size: 14, points: [440, 226, 442, 228], seq: now + 2 },
    { id: `bot_${now}_4`, tool: 'pen', color: '#f97316', size: 8, points: smile, seq: now + 3 },
  ];
}
