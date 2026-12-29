/**
 * UI color scheme (classic / light / dark), independent of the seasonal room theme.
 * Only affects UI chrome (panels, modals, buttons); the room stage is exempt via
 * the `data-ui-scheme-exempt` attribute (see index.css).
 */
export type UiScheme = 'classic' | 'light' | 'dark';

export const UI_SCHEME_OPTIONS: Array<{ id: UiScheme; label: string }> = [
  { id: 'classic', label: '經典' },
  { id: 'light', label: '淺色' },
  { id: 'dark', label: '深色' },
];

const STORAGE_KEY = 'gamesim_ui_scheme';

export function isUiScheme(value: unknown): value is UiScheme {
  return value === 'classic' || value === 'light' || value === 'dark';
}

export function loadUiScheme(): UiScheme {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (isUiScheme(saved)) return saved;
  } catch {
    // ignore storage errors (private mode etc.)
  }
  return 'classic';
}

export function applyUiScheme(scheme: UiScheme): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.uiScheme = scheme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute(
      'content',
      scheme === 'dark' ? '#1a1715' : scheme === 'light' ? '#f8fafc' : '#fdf8f5'
    );
  }
}

export function saveUiScheme(scheme: UiScheme): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, scheme);
  } catch {
    // ignore storage errors
  }
  applyUiScheme(scheme);
}
