import { PLAYER_REFERRER, buildEmbedUrl, isPlayerUrlAllowed, playerSource, youtubeVideoId } from '../src/utils/player';

describe('youtubeVideoId', () => {
  it.each([
    ['https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'dQw4w9WgXcQ'],
    ['https://www.youtube.com/watch?feature=x&v=dQw4w9WgXcQ', 'dQw4w9WgXcQ'],
    ['https://youtu.be/dQw4w9WgXcQ?t=10', 'dQw4w9WgXcQ'],
    ['https://www.youtube.com/embed/dQw4w9WgXcQ', 'dQw4w9WgXcQ'],
  ])('reads the id from %s', (url, id) => {
    expect(youtubeVideoId(url)).toBe(id);
  });

  it('returns null without an id', () => {
    expect(youtubeVideoId('https://www.youtube.com/channel/abc')).toBeNull();
  });
});

describe('buildEmbedUrl', () => {
  it('builds a YouTube embed URL', () => {
    expect(buildEmbedUrl('https://youtu.be/dQw4w9WgXcQ', 'youtube')).toBe(
      'https://www.youtube.com/embed/dQw4w9WgXcQ?autoplay=1&playsinline=1&rel=0&fs=1' +
        `&origin=${encodeURIComponent(PLAYER_REFERRER)}`,
    );
  });

  it('keeps a YouTube URL without a video id as is', () => {
    expect(buildEmbedUrl('https://www.youtube.com/@chan', 'youtube')).toBe('https://www.youtube.com/@chan');
  });

  it('wraps SoundCloud URLs in the widget player, encoded', () => {
    const url = buildEmbedUrl('https://soundcloud.com/a/b?x=1', 'soundcloud');
    expect(url.startsWith('https://w.soundcloud.com/player/?url=https%3A%2F%2Fsoundcloud.com%2Fa%2Fb%3Fx%3D1&')).toBe(true);
  });

  it('leaves Bandcamp URLs untouched', () => {
    expect(buildEmbedUrl('https://x.bandcamp.com/album/y', 'bandcamp')).toBe('https://x.bandcamp.com/album/y');
  });
});

describe('isPlayerUrlAllowed', () => {
  it.each([
    'about:blank',
    'https://www.youtube.com/embed/abc',
    'https://m.youtube.com/watch?v=abc',
    'https://consent.youtube.com/m?continue=x',
    'https://youtu.be/abc',
    'https://www.youtube-nocookie.com/embed/abc',
    'https://w.soundcloud.com/player/?url=x',
    'https://soundcloud.com/artist/track',
    'https://user:pw@soundcloud.com/x',
    'https://WWW.YOUTUBE.COM/embed/abc',
  ])('allows %s', (url) => {
    expect(isPlayerUrlAllowed(url)).toBe(true);
  });

  it.each([
    'https://evil.example/?next=youtube.com',
    'https://evil.example/youtube.com/watch',
    'https://notyoutube.com/embed/abc',
    'https://youtube.com.evil.example/embed/abc',
    'https://youtube.com@evil.example/',
    'https://accounts.google.com/signin',
    'intent://foo#Intent;end',
    'not a url',
    '',
  ])('blocks %s', (url) => {
    expect(isPlayerUrlAllowed(url)).toBe(false);
  });
});

describe('playerSource', () => {
  it('identifies the app to YouTube (else: "Error 153")', () => {
    expect(PLAYER_REFERRER).toMatch(/^https:\/\/[a-z0-9.]+$/);
    const source = playerSource('https://youtu.be/dQw4w9WgXcQ', 'youtube');
    expect(source.uri).toContain('/embed/dQw4w9WgXcQ');
    expect(source.headers).toEqual({ Referer: PLAYER_REFERRER });
  });

  it('sends no extra header to other platforms', () => {
    expect(playerSource('https://soundcloud.com/a/b', 'soundcloud').headers).toBeUndefined();
  });
});
