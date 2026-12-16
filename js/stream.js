// Turns what the admin pastes (a link or a provider's <iframe> embed code) into a player.
// Only https links are used; from pasted embed code only the iframe src is kept, never scripts.

export function resolveStream(input) {
  const raw = String(input || '').trim();
  if (!raw) return null;
  let url = raw;
  if (/<iframe/i.test(raw)) {
    const m = raw.match(/<iframe[^>]*\ssrc\s*=\s*["']([^"']+)["']/i);
    if (!m) return { error: 'No iframe src found in the embed code.' };
    url = m[1].replace(/&amp;/g, '&');
  }
  let u;
  try { u = new URL(url); } catch { return { error: 'That is not a valid link.' }; }
  if (u.protocol !== 'https:') return { error: 'The stream link must start with https://' };
  const host = u.hostname.replace(/^www\.|^m\./, '');
  const path = u.pathname;

  // YouTube: watch?v=, youtu.be/ID, /live/ID, /embed/ID, /shorts/ID, channel live
  if (host === 'youtu.be') return yt(path.slice(1));
  if (host.endsWith('youtube.com') || host === 'youtube-nocookie.com') {
    if (u.searchParams.get('v')) return yt(u.searchParams.get('v'));
    const m = path.match(/^\/(?:live|embed|shorts)\/([\w-]{6,})/);
    if (m && m[1] !== 'live_stream') return yt(m[1]);
    if (path.startsWith('/embed/live_stream')) return frame(u.href, 'YouTube');
    const ch = path.match(/^\/channel\/(UC[\w-]+)/);
    if (ch) return frame(`https://www.youtube.com/embed/live_stream?channel=${ch[1]}&autoplay=1&mute=1`, 'YouTube');
    return { error: 'Use the YouTube video or live link (youtube.com/watch?v=… or youtube.com/live/…).' };
  }
  if (host.endsWith('facebook.com') || host === 'fb.watch') {
    if (path.startsWith('/plugins/video.php')) return frame(u.href, 'Facebook');
    return frame(`https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(u.href)}&show_text=false&autoplay=true&mute=1`, 'Facebook');
  }
  if (host === 'vimeo.com') {
    const ev = path.match(/^\/event\/(\d+)/);
    if (ev) return frame(`https://vimeo.com/event/${ev[1]}/embed`, 'Vimeo');
    const v = path.match(/^\/(\d+)/);
    if (v) return frame(`https://player.vimeo.com/video/${v[1]}?autoplay=1&muted=1`, 'Vimeo');
  }
  if (/\.m3u8$/i.test(path)) return { kind: 'hls', src: u.href, provider: 'HLS stream' };
  if (/\.(mp4|webm)$/i.test(path)) return { kind: 'video', src: u.href, provider: 'Video file' };
  return frame(u.href, host); // any other provider's embeddable player link
}
const yt = id => frame(`https://www.youtube.com/embed/${encodeURIComponent(id)}?autoplay=1&mute=1&playsinline=1&rel=0`, 'YouTube');
const frame = (src, provider) => ({ kind: 'iframe', src, provider });

let hlsLoader;
const loadHls = () => hlsLoader || (hlsLoader = new Promise((res, rej) => {
  const s = document.createElement('script');
  s.src = new URL('./vendor/hls.min.js', import.meta.url).href;
  s.onload = () => res(window.Hls); s.onerror = rej;
  document.head.append(s);
}));

// Renders the player into `box`; returns a cleanup function
export function mountPlayer(box, resolved, title = 'Live stream') {
  box.replaceChildren();
  if (!resolved || resolved.error) return () => {};
  if (resolved.kind === 'iframe') {
    const f = document.createElement('iframe');
    f.src = resolved.src; f.title = title;
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.allowFullscreen = true; f.referrerPolicy = 'strict-origin-when-cross-origin';
    box.append(f);
    return () => box.replaceChildren();
  }
  const v = document.createElement('video');
  v.controls = true; v.playsInline = true; v.muted = true; v.autoplay = true;
  v.setAttribute('aria-label', title);
  box.append(v);
  let hls;
  if (resolved.kind === 'hls' && !v.canPlayType('application/vnd.apple.mpegurl')) {
    loadHls().then(Hls => {
      if (!Hls || !Hls.isSupported()) { v.src = resolved.src; return; }
      hls = new Hls({ liveDurationInfinity: true });
      hls.loadSource(resolved.src); hls.attachMedia(v);
    }).catch(() => { v.src = resolved.src; });
  } else v.src = resolved.src;
  return () => { hls?.destroy(); box.replaceChildren(); };
}
