export const AVATAR_OPTIONS = [
  '🦊',
  '🐱',
  '🐶',
  '🐰',
  '🐻',
  '🐼',
  '🐨',
  '🦁',
  '🐯',
  '🐸',
  '🐧',
  '🦄',
  '🦋',
  '🌸',
  '🎮',
  '🌟',
];

export interface SuitColorOption {
  id: string;
  name: string;
  body: string;
  shade: string;
}

export const SUIT_COLOR_OPTIONS: SuitColorOption[] = [
  { id: 'rose', name: '珊瑚紅', body: '#f43f5e', shade: '#be123c' },
  { id: 'orange', name: '活力橘', body: '#f97316', shade: '#c2410c' },
  { id: 'amber', name: '琥珀金', body: '#f59e0b', shade: '#b45309' },
  { id: 'yellow', name: '亮黃色', body: '#facc15', shade: '#ca8a04' },
  { id: 'lime', name: '嫩芽綠', body: '#84cc16', shade: '#4d7c0f' },
  { id: 'emerald', name: '翡翠綠', body: '#10b981', shade: '#047857' },
  { id: 'teal', name: '湖水青', body: '#14b8a6', shade: '#0f766e' },
  { id: 'sky', name: '天空藍', body: '#0ea5e9', shade: '#0369a1' },
  { id: 'indigo', name: '靛青藍', body: '#6366f1', shade: '#4338ca' },
  { id: 'violet', name: '紫羅蘭', body: '#8b5cf6', shade: '#5b21b6' },
  { id: 'pink', name: '櫻花粉', body: '#ec4899', shade: '#be185d' },
  { id: 'slate', name: '午夜灰', body: '#475569', shade: '#1e293b' },
  { id: 'cream', name: '奶油白', body: '#f5f0e6', shade: '#b8aa96' },
];

export function getSuitColor(
  colorId: string | undefined,
  fallbackSeed: string
): SuitColorOption {
  if (colorId) {
    const found = SUIT_COLOR_OPTIONS.find((c) => c.id === colorId);
    if (found) return found;
  }
  let hash = 0;
  for (let i = 0; i < fallbackSeed.length; i++) {
    hash = (hash * 31 + fallbackSeed.charCodeAt(i)) >>> 0;
  }
  return SUIT_COLOR_OPTIONS[hash % SUIT_COLOR_OPTIONS.length];
}

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRoomCode(length = 4): string {
  let result = '';
  for (let i = 0; i < length; i++) {
    result += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return result;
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
};

const PROFILE_KEY = 'partyhub_profile_v1';

export function loadSavedProfile(): {
  name: string;
  avatar: string;
  color: string;
} {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.name === 'string') {
        return {
          name: parsed.name.slice(0, 14),
          avatar:
            typeof parsed.avatar === 'string'
              ? parsed.avatar
              : AVATAR_OPTIONS[0],
          color:
            typeof parsed.color === 'string' &&
            SUIT_COLOR_OPTIONS.some((c) => c.id === parsed.color)
              ? parsed.color
              : SUIT_COLOR_OPTIONS[
                  Math.floor(Math.random() * SUIT_COLOR_OPTIONS.length)
                ].id,
        };
      }
    }
  } catch {
    // ignore
  }
  return {
    name: '',
    avatar: AVATAR_OPTIONS[Math.floor(Math.random() * AVATAR_OPTIONS.length)],
    color:
      SUIT_COLOR_OPTIONS[Math.floor(Math.random() * SUIT_COLOR_OPTIONS.length)]
        .id,
  };
}

export function saveProfile(profile: {
  name: string;
  avatar: string;
  color: string;
}) {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore
  }
}
