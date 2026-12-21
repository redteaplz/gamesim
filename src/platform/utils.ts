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
  '💍',
  '🥂',
];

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

export function loadSavedProfile(): { name: string; avatar: string } {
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
        };
      }
    }
  } catch {
    // ignore
  }
  return {
    name: '',
    avatar: AVATAR_OPTIONS[Math.floor(Math.random() * AVATAR_OPTIONS.length)],
  };
}

export function saveProfile(profile: { name: string; avatar: string }) {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore
  }
}
