export interface SuitColorOption {
  id: string;
  name: string;
  body: string;
  shade: string;
}

export const SUIT_COLOR_OPTIONS: SuitColorOption[] = [
  { id: 'rose', name: '珊瑚紅', body: '#f43f5e', shade: '#be123c' },
  { id: 'crimson', name: '寶石紅', body: '#dc2626', shade: '#991b1b' },
  { id: 'orange', name: '活力橘', body: '#f97316', shade: '#c2410c' },
  { id: 'amber', name: '琥珀金', body: '#f59e0b', shade: '#b45309' },
  { id: 'yellow', name: '亮黃色', body: '#facc15', shade: '#ca8a04' },
  { id: 'lime', name: '嫩芽綠', body: '#84cc16', shade: '#4d7c0f' },
  { id: 'emerald', name: '翡翠綠', body: '#10b981', shade: '#047857' },
  { id: 'teal', name: '湖水青', body: '#14b8a6', shade: '#0f766e' },
  { id: 'cyan', name: '冰川青', body: '#06b6d4', shade: '#0e7490' },
  { id: 'sky', name: '天空藍', body: '#0ea5e9', shade: '#0369a1' },
  { id: 'indigo', name: '靛青藍', body: '#6366f1', shade: '#4338ca' },
  { id: 'violet', name: '紫羅蘭', body: '#8b5cf6', shade: '#5b21b6' },
  { id: 'pink', name: '櫻花粉', body: '#ec4899', shade: '#be185d' },
  { id: 'brown', name: '可可棕', body: '#92400e', shade: '#5c2808' },
  { id: 'slate', name: '午夜灰', body: '#475569', shade: '#1e293b' },
  { id: 'cream', name: '奶油白', body: '#f5f0e6', shade: '#b8aa96' },
];

export interface HatOption {
  id: string;
  name: string;
  icon: string;
}

export const HAT_OPTIONS: HatOption[] = [
  { id: 'crown', name: '王者皇冠', icon: '👑' },
  { id: 'tophat', name: '紳士高帽', icon: '🎩' },
  { id: 'cap', name: '運動鴨舌帽', icon: '🧢' },
  { id: 'bow', name: '蝴蝶結', icon: '🎀' },
  { id: 'cat_ears', name: '貓咪耳朵', icon: '🐱' },
  { id: 'bunny_ears', name: '兔兔長耳', icon: '🐰' },
  { id: 'sprout', name: '頭頂嫩芽', icon: '🌱' },
  { id: 'headphones', name: '電競耳機', icon: '🎧' },
  { id: 'grad_cap', name: '學士帽', icon: '🎓' },
  { id: 'cowboy', name: '牛仔帽', icon: '🤠' },
  { id: 'wizard', name: '巫師尖帽', icon: '🧙' },
  { id: 'halo', name: '天使光環', icon: '😇' },
  { id: 'devil_horns', name: '小惡魔角', icon: '😈' },
  { id: 'party_hat', name: '派對尖帽', icon: '🎉' },
  { id: 'chef', name: '主廚白帽', icon: '👨‍🍳' },
  { id: 'flower', name: '櫻花頭飾', icon: '🌸' },
  { id: 'beret', name: '藝術貝雷帽', icon: '🎨' },
  { id: 'pirate', name: '海盜船長帽', icon: '🏴‍☠️' },
  { id: 'santa_hat', name: '聖誕帽', icon: '🎅' },
  { id: 'reindeer_antlers', name: '麋鹿角', icon: '🦌' },
  { id: 'elf_hat', name: '精靈尖帽', icon: '🧝' },
  { id: 'xmas_tree_hat', name: '聖誕樹帽', icon: '🎄' },
  { id: 'snowman_hat', name: '雪人禮帽', icon: '⛄' },
  { id: 'glasses_2027', name: '2027 眼鏡', icon: '🥳' },
  { id: 'ingot_hat', name: '招財元寶帽', icon: '🪙' },
  { id: 'gold_tiara', name: '金星派對冠', icon: '✨' },
  { id: 'lantern_band', name: '紅燈籠髮箍', icon: '🏮' },
];

export function getHatOption(hatId: string | null | undefined): HatOption | null {
  if (!hatId || hatId === 'none') return null;
  return HAT_OPTIONS.find((h) => h.id === hatId) || null;
}

export function getSuitColor(
  colorId: string | undefined,
  fallbackSeed: string
): SuitColorOption {
  if (colorId) {
    const found = SUIT_COLOR_OPTIONS.find((c) => c.id === colorId);
    if (found) return found;
  }
  const safeSeed = typeof fallbackSeed === 'string' ? fallbackSeed : '';
  let hash = 0;
  for (let i = 0; i < safeSeed.length; i++) {
    hash = (hash * 31 + safeSeed.charCodeAt(i)) >>> 0;
  }
  return SUIT_COLOR_OPTIONS[hash % SUIT_COLOR_OPTIONS.length];
}

export function pickRandomUnusedColor(usedColorIds: Iterable<string>): string {
  const used = new Set<string>();
  for (const id of usedColorIds) {
    if (id) used.add(id);
  }
  const available = SUIT_COLOR_OPTIONS.filter((c) => !used.has(c.id));
  const pool = available.length > 0 ? available : SUIT_COLOR_OPTIONS;
  return pool[Math.floor(Math.random() * pool.length)].id;
}

const CODE_CHARS = '0123456789';

export function generateRoomCode(length = 4): string {
  let result = '';
  for (let i = 0; i < length; i++) {
    result += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return result;
}

/**
 * Cryptographically-seeded uniform random number in [0, 1).
 * Avoids short-window PRNG clustering on frequent gacha/fortune rolls.
 */
export function secureRandom(): number {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return buf[0] / 4294967296;
  }
  return Math.random();
}

export function generateId(prefix = 'p'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export function formatScore(score: number): string {
  return Math.round(score).toLocaleString('zh-TW');
}

export function formatSeconds(ms: number): string {
  return `${(ms / 1000).toFixed(1)} 秒`;
}

// Gentle Web Audio sound cues (zero external files, fails silently if blocked)
let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    if (!audioCtx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctx) return null;
      audioCtx = new Ctx();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  } catch {
    return null;
  }
}

function playTone(
  freq: number,
  duration: number,
  type: OscillatorType = 'sine',
  volume = 0.08,
  delay = 0
) {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    const start = ctx.currentTime + delay;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  } catch {
    // ignore audio errors
  }
}

export const sfx = {
  click: () => playTone(520, 0.06, 'triangle', 0.05),
  dance: () => {
    playTone(523.25, 0.09, 'triangle', 0.065, 0);
    playTone(659.25, 0.09, 'triangle', 0.065, 0.09);
    playTone(783.99, 0.09, 'triangle', 0.065, 0.18);
    playTone(1046.5, 0.16, 'sine', 0.07, 0.27);
  },
  coffeeSip: () => {
    playTone(440, 0.05, 'sine', 0.04, 0);
    playTone(587.33, 0.06, 'sine', 0.045, 0.14);
    playTone(523.25, 0.07, 'triangle', 0.035, 0.34);
    playTone(659.25, 0.08, 'sine', 0.04, 0.52);
  },
  powerup: () => {
    playTone(587.33, 0.08, 'sine', 0.06, 0);
    playTone(880, 0.1, 'sine', 0.07, 0.07);
    playTone(1174.66, 0.18, 'triangle', 0.075, 0.14);
    playTone(1567.98, 0.24, 'sine', 0.06, 0.22);
  },
  dropIn: () => {
    playTone(540, 0.09, 'sine', 0.045, 0);
    playTone(340, 0.1, 'sine', 0.05, 0.08);
    playTone(210, 0.12, 'triangle', 0.075, 0.24);
    playTone(320, 0.1, 'triangle', 0.055, 0.31);
  },
  ready: () => {
    playTone(523.25, 0.08, 'triangle', 0.07);
    playTone(783.99, 0.14, 'triangle', 0.07, 0.06);
  },
  submit: () => {
    playTone(587.33, 0.09, 'sine', 0.07);
    playTone(880, 0.14, 'sine', 0.06, 0.06);
  },
  tickUrgent: () => playTone(760, 0.05, 'triangle', 0.045),
  correct: () => {
    playTone(523.25, 0.12, 'triangle', 0.08);
    playTone(659.25, 0.12, 'triangle', 0.08, 0.08);
    playTone(783.99, 0.24, 'triangle', 0.08, 0.16);
  },
  wrong: () => {
    playTone(280, 0.16, 'sawtooth', 0.04);
    playTone(220, 0.22, 'sawtooth', 0.04, 0.12);
  },
  fanfare: () => {
    playTone(523.25, 0.16, 'triangle', 0.08, 0);
    playTone(659.25, 0.16, 'triangle', 0.08, 0.1);
    playTone(783.99, 0.16, 'triangle', 0.08, 0.2);
    playTone(1046.5, 0.45, 'triangle', 0.09, 0.32);
  },
  marioGrow: () => {
    const notes = [
      261.63, 329.63, 392.0, 329.63, 392.0, 523.25, 392.0, 523.25, 659.25,
      523.25, 659.25, 783.99, 1046.5,
    ];
    notes.forEach((freq, i) => {
      playTone(freq, 0.075, 'square', 0.032, i * 0.048);
    });
  },
  amongUsDeath: () => {
    playTone(190, 0.09, 'sawtooth', 0.06, 0);
    playTone(145, 0.11, 'square', 0.055, 0.07);
    playTone(110, 0.22, 'sawtooth', 0.055, 0.15);
    playTone(72, 0.34, 'triangle', 0.085, 0.22);
    playTone(480, 0.08, 'sine', 0.03, 0.02);
    playTone(320, 0.14, 'sine', 0.025, 0.1);
  },
  kickShoot: () => {
    playTone(920, 0.045, 'square', 0.06, 0);
    playTone(540, 0.065, 'sawtooth', 0.075, 0.015);
    playTone(210, 0.11, 'sawtooth', 0.08, 0.03);
    playTone(95, 0.14, 'triangle', 0.095, 0.04);
  },
  giftUnwrap: () => {
    playTone(620, 0.045, 'triangle', 0.045, 0);
    playTone(760, 0.045, 'triangle', 0.045, 0.12);
    playTone(920, 0.055, 'sine', 0.05, 0.24);
  },
  giftSnow: () => {
    playTone(1046.5, 0.14, 'sine', 0.05, 0);
    playTone(1318.5, 0.14, 'sine', 0.045, 0.08);
    playTone(1567.98, 0.18, 'sine', 0.045, 0.16);
    playTone(2093, 0.28, 'sine', 0.04, 0.25);
  },
  giftCandy: () => {
    playTone(523.25, 0.08, 'triangle', 0.06, 0);
    playTone(659.25, 0.08, 'triangle', 0.06, 0.07);
    playTone(783.99, 0.08, 'triangle', 0.06, 0.14);
    playTone(1046.5, 0.12, 'triangle', 0.065, 0.21);
    playTone(1318.5, 0.18, 'sine', 0.06, 0.29);
  },
  giftStar: () => {
    const notes = [659.25, 783.99, 987.77, 1318.5, 1567.98, 2093];
    notes.forEach((freq, i) => {
      playTone(freq, 0.18, 'sine', 0.055, i * 0.065);
    });
  },
  giftCoal: () => {
    playTone(293.66, 0.14, 'triangle', 0.055, 0);
    playTone(261.63, 0.16, 'triangle', 0.05, 0.12);
    playTone(220, 0.26, 'sawtooth', 0.032, 0.24);
  },
  firework: () => {
    playTone(420, 0.12, 'sine', 0.04, 0);
    playTone(760, 0.14, 'sine', 0.045, 0.05);
    playTone(140, 0.22, 'sawtooth', 0.055, 0.1);
    playTone(1180, 0.14, 'triangle', 0.04, 0.14);
    playTone(1480, 0.18, 'sine', 0.035, 0.2);
  },
  cheers: () => {
    playTone(1760, 0.14, 'sine', 0.045, 0);
    playTone(2093, 0.22, 'sine', 0.04, 0.05);
    playTone(1318.5, 0.16, 'triangle', 0.035, 0.12);
  },
  hotpot: () => {
    playTone(300, 0.07, 'sine', 0.045, 0);
    playTone(460, 0.09, 'sine', 0.05, 0.06);
    playTone(620, 0.1, 'triangle', 0.04, 0.13);
  },
  catMeow: () => {
    const ctx = getAudioContext();
    if (!ctx) return;
    try {
      const start = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(580, start);
      osc.frequency.exponentialRampToValueAtTime(920, start + 0.11);
      osc.frequency.exponentialRampToValueAtTime(640, start + 0.28);
      osc.frequency.exponentialRampToValueAtTime(480, start + 0.4);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.075, start + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.06, start + 0.22);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.42);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.45);
    } catch {
      // ignore audio errors
    }
  },
  newyearFanfare: () => {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
    notes.forEach((freq, i) => {
      playTone(freq, 0.24, 'triangle', 0.065, i * 0.08);
    });
    playTone(130.81, 0.4, 'sawtooth', 0.055, 0.12);
    playTone(196, 0.45, 'sawtooth', 0.045, 0.32);
  },
};

const PROFILE_KEY = 'partyhub_profile_v1';

export function loadSavedProfile(): {
  name: string;
} {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.name === 'string') {
        return {
          name: parsed.name.slice(0, 14),
        };
      }
    }
  } catch {
    // ignore
  }
  return {
    name: '',
  };
}

export function saveProfile(profile: { name: string }) {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify({ name: profile.name }));
  } catch {
    // ignore
  }
}
