export type Platform = 'youtube' | 'x';

export type ParsedVideoUrl = {
  platform: Platform;
  /** Canonical URL handed to yt-dlp (tracking params and playlist context removed). */
  url: string;
  /** YouTube video id or tweet id. */
  id: string;
};

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
const TWEET_ID = /^\d{1,25}$/;

const YOUTUBE_HOSTS = new Set(['youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com']);
const X_HOSTS = new Set(['x.com', 'twitter.com', 'mobile.twitter.com', 'mobile.x.com']);

function toUrl(input: string): URL | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    return new URL(withScheme);
  } catch {
    return null;
  }
}

function youtubeId(url: URL, host: string): string | null {
  const segments = url.pathname.split('/').filter(Boolean);

  if (host === 'youtu.be') return segments[0] ?? null;
  if (!YOUTUBE_HOSTS.has(host)) return null;

  if (segments[0] === 'watch') return url.searchParams.get('v');
  if (['shorts', 'live', 'embed', 'v'].includes(segments[0] ?? '')) return segments[1] ?? null;
  return null;
}

function tweetId(url: URL, host: string): string | null {
  if (!X_HOSTS.has(host)) return null;
  // /<user>/status/<id>[/video/1] and /i/web/status/<id>
  const segments = url.pathname.split('/').filter(Boolean);
  const statusIndex = segments.indexOf('status');
  return statusIndex >= 0 ? (segments[statusIndex + 1] ?? null) : null;
}

/** Parses a pasted YouTube or X/Twitter video link; returns null when it is not one. */
export function parseVideoUrl(input: string): ParsedVideoUrl | null {
  const url = toUrl(input);
  if (!url) return null;
  const host = url.hostname.toLowerCase().replace(/^www\./, '');

  const ytId = youtubeId(url, host);
  if (ytId && YOUTUBE_ID.test(ytId)) {
    return { platform: 'youtube', id: ytId, url: `https://www.youtube.com/watch?v=${ytId}` };
  }

  const tId = tweetId(url, host);
  if (tId && TWEET_ID.test(tId)) {
    return { platform: 'x', id: tId, url: `https://x.com/i/status/${tId}` };
  }

  return null;
}

/** Finds the first YouTube/X link inside arbitrary text (e.g. "Check this out https://youtu.be/..."). */
export function findVideoUrl(text: string): ParsedVideoUrl | null {
  const direct = parseVideoUrl(text);
  if (direct) return direct;
  for (const token of text.split(/\s+/)) {
    const parsed = parseVideoUrl(token);
    if (parsed) return parsed;
  }
  return null;
}
