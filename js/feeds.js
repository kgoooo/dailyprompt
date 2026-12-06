// Fetches every enabled source through the relay and turns RSS / Atom into story objects.
import { mentionsAI } from './labels.js';

const MAX_PER_FEED = 25;
const MAX_AGE_DAYS = { news: 21, retail: 30, learn: 45, video: 45 };
const TIMEOUT_MS = 20000;

export async function fetchAll(sources, relayUrl, onProgress = () => {}) {
  const results = [];
  let done = 0;
  const queue = [...sources];
  const worker = async () => {
    while (queue.length) {
      const src = queue.shift();
      try {
        const xml = await fetchText(src.url, relayUrl);
        const items = parseFeed(xml, src);
        results.push({ src, ok: true, items });
      } catch (err) {
        results.push({ src, ok: false, error: String(err.message || err), items: [] });
      }
      onProgress(++done, sources.length, src);
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  return results;
}

async function fetchText(url, relayUrl) {
  const target = relayUrl ? `${relayUrl.replace(/\/$/, '')}?url=${encodeURIComponent(url)}` : url;
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(target, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('timed out');
    if (e instanceof TypeError) throw new Error(relayUrl ? 'relay unreachable' : 'blocked by the site (needs the relay)');
    throw e;
  } finally {
    clearTimeout(t);
  }
}

// ---------- Parsing ----------

// Job listings (e.g. BoF Careers) aren't news.
const JOB_POST = /( job with |\|\s*\d{5,}\s*$|\bBoF Careers\b|\b(is )?hiring\b.*\bjob\b)/i;

const MEDIA_NS = 'http://search.yahoo.com/mrss/';

function parseFeed(xml, src) {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  if (doc.querySelector('parsererror')) throw new Error('not a feed');
  const rssItems = [...doc.getElementsByTagName('item')];
  const atomEntries = [...doc.getElementsByTagName('entry')];
  const raw = rssItems.length ? rssItems.map((n) => fromRss(n, src)) : atomEntries.map((n) => fromAtom(n, src));
  if (!rssItems.length && !atomEntries.length && !doc.querySelector('rss, feed, channel')) throw new Error('not a feed');

  const cutoff = Date.now() - (MAX_AGE_DAYS[src.section] || 30) * 864e5;
  return raw
    .filter((it) => it.title && it.link)
    .filter((it) => !JOB_POST.test(it.title))
    .filter((it) => !it.published || it.published >= cutoff)
    .filter((it) => !src.mustMatchAI || mentionsAI(`${it.title} ${it.summary}`))
    .sort((a, b) => (b.published || 0) - (a.published || 0))
    .slice(0, MAX_PER_FEED);
}

const text = (node, tag) => {
  const el = node.getElementsByTagName(tag)[0];
  return el ? el.textContent.trim() : '';
};
const mediaEls = (node, local) => [...node.getElementsByTagNameNS(MEDIA_NS, local)];

function fromRss(n, src) {
  let title = decode(text(n, 'title'));
  let source = src.name;
  const gnSource = n.getElementsByTagName('source')[0];
  if (gnSource) {
    source = gnSource.textContent.trim() || source;
    title = title.replace(new RegExp(`\\s+-\\s+${escapeRe(source)}$`), '');
  }
  const html = text(n, 'content:encoded') || text(n, 'description');
  const link = text(n, 'link') || n.getElementsByTagName('guid')[0]?.textContent.trim();
  return base(src, {
    title, link, source,
    published: Date.parse(text(n, 'pubDate') || text(n, 'dc:date')) || null,
    summary: gnSource ? '' : toPlain(html),
    image: rssImage(n, html),
  });
}

function fromAtom(n, src) {
  const links = [...n.getElementsByTagName('link')];
  const link = (links.find((l) => (l.getAttribute('rel') || 'alternate') === 'alternate') || links[0])?.getAttribute('href') || '';
  const videoId = n.getElementsByTagName('yt:videoId')[0]?.textContent;
  const mediaDesc = mediaEls(n, 'description')[0]?.textContent || '';
  const html = text(n, 'content') || text(n, 'summary') || mediaDesc;
  const thumb = mediaEls(n, 'thumbnail')[0]?.getAttribute('url');
  const author = n.getElementsByTagName('author')[0];
  return base(src, {
    title: decode(text(n, 'title')),
    link,
    source: videoId ? (author ? text(author, 'name') : src.name) : src.name,
    published: Date.parse(text(n, 'published') || text(n, 'updated')) || null,
    summary: toPlain(html),
    image: videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : thumb || firstImg(html),
    videoId: videoId || null,
  });
}

function base(src, it) {
  const summary = (it.summary || '').slice(0, 320);
  it.title = (it.title || '').replace(/^[\s|:–—-]+/, '').trim();
  return {
    id: hash(it.link || it.title),
    sourceId: src.id,
    section: src.section,
    isVideo: src.section === 'video' || Boolean(it.videoId),
    ...it,
    summary,
  };
}

function rssImage(n, html) {
  const media = [...mediaEls(n, 'content'), ...mediaEls(n, 'thumbnail')]
    .find((m) => (m.getAttribute('medium') || 'image') === 'image' || /\.(jpe?g|png|webp)/i.test(m.getAttribute('url') || ''));
  if (media?.getAttribute('url')) return media.getAttribute('url');
  const enc = n.getElementsByTagName('enclosure')[0];
  if (enc && /^image\//.test(enc.getAttribute('type') || '')) return enc.getAttribute('url');
  return firstImg(html);
}

function firstImg(html) {
  const m = /<img[^>]+src=["']([^"']+)["']/i.exec(html || '');
  if (!m) return null;
  const url = decode(m[1]);
  return /^https:\/\//.test(url) && !/(feeds\.feedburner|pixel|tracking|\.gif)/i.test(url) ? url : null;
}

function toPlain(html) {
  if (!html) return '';
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('script, style, figure, img').forEach((e) => e.remove());
  return (doc.body.textContent || '')
    .replace(/\s+/g, ' ')
    .replace(/The post .* appeared first on .*$/i, '')
    .trim();
}

function decode(s) {
  if (!s || !/&[#\w]+;/.test(s)) return s;
  const ta = document.createElement('textarea');
  ta.innerHTML = s;
  return ta.value;
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}

// Same story from two feeds (common with Google News) → keep one, prefer the one with a picture.
export function dedupe(items) {
  const byKey = new Map();
  for (const it of items) {
    const key = it.title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 70);
    const prev = byKey.get(key);
    if (!prev || (!prev.image && it.image)) byKey.set(key, prev ? { ...it, section: prev.section } : it);
  }
  return [...byKey.values()];
}
