import { describe, expect, it } from 'vitest';
import {
  buildYouTubeEmbedUrl,
  extractYouTubeVideoId,
  normalizeNyStreamsConfig,
} from './nyStreams';

describe('nyStreams', () => {
  it('extracts valid 11-char YouTube video IDs from common URL formats and raw IDs', () => {
    expect(extractYouTubeVideoId('dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(extractYouTubeVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(extractYouTubeVideoId('https://www.youtube.com/watch?v=AbCdEfGhI_0&feature=share')).toBe(
      'AbCdEfGhI_0'
    );
    expect(extractYouTubeVideoId('https://youtu.be/123456789ab?t=10')).toBe('123456789ab');
    expect(extractYouTubeVideoId('https://www.youtube.com/live/ZzYyXxWw123?si=abc')).toBe(
      'ZzYyXxWw123'
    );
    expect(extractYouTubeVideoId('https://www.youtube-nocookie.com/embed/abcdefghijk')).toBe(
      'abcdefghijk'
    );
    expect(extractYouTubeVideoId('https://example.com/watch?v=dQw4w9WgXcQ')).toBeNull();
    expect(extractYouTubeVideoId('not-a-valid-id')).toBeNull();
    expect(extractYouTubeVideoId('')).toBeNull();
  });

  it('builds nocookie and standard embed URLs with mute and playsinline params', () => {
    const mutedUrl = buildYouTubeEmbedUrl('dQw4w9WgXcQ', true);
    expect(mutedUrl).toContain('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?');
    expect(mutedUrl).toContain('mute=1');
    expect(mutedUrl).toContain('playsinline=1');

    const standardUrl = buildYouTubeEmbedUrl('https://youtu.be/dQw4w9WgXcQ', false, 'standard');
    expect(standardUrl).toContain('https://www.youtube.com/embed/dQw4w9WgXcQ?');
    expect(standardUrl).toContain('mute=0');
  });

  it('normalizes array and RTDB object maps safely and deduplicates IDs', () => {
    const cfg = normalizeNyStreamsConfig({
      updatedAt: 1234,
      embedHost: 'standard',
      channels: {
        a: { id: 'ch1', name: ' 彰化 ', videoId: 'https://youtu.be/dQw4w9WgXcQ', enabled: true },
        b: { id: 'ch1', name: '台北 101', videoId: 'invalid', enabled: false },
        c: { id: 'ch2', name: '', videoId: '', enabled: true },
      },
    });
    expect(cfg.updatedAt).toBe(1234);
    expect(cfg.embedHost).toBe('standard');
    expect(cfg.channels).toHaveLength(2);
    expect(cfg.channels[0]).toEqual({
      id: 'ch1',
      name: '彰化',
      videoId: 'dQw4w9WgXcQ',
      enabled: true,
    });
    expect(cfg.channels[1].id).toBe('ch1_1');
    expect(cfg.channels[1].videoId).toBe('');
    expect(cfg.channels[1].enabled).toBe(false);

    expect(normalizeNyStreamsConfig({ updatedAt: 1, channels: [] }).embedHost).toBe('nocookie');
  });
});
