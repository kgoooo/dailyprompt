// The Daily Prompt — feed relay (Cloudflare Worker)
//
// Fetches an RSS/Atom feed on behalf of your app, because most news sites and YouTube
// don't let a web page read their feeds directly. It only answers your own app's address,
// only returns feeds (not ordinary web pages), and caches each feed for 10 minutes.
//
// Paste this whole file into the Cloudflare Worker editor, then press Deploy.

// The web addresses allowed to use this relay. Just the scheme + host, no path.
const ALLOWED_ORIGINS = [
  'https://kgoooo.github.io', // your GitHub Pages site
  'http://localhost:5174',    // local testing
];

const MAX_BYTES = 6 * 1024 * 1024;

export default {
  async fetch(request) {
    const origin = request.headers.get('Origin') || '';
    const allowed = ALLOWED_ORIGINS.includes(origin);
    const cors = {
      'Access-Control-Allow-Origin': allowed ? origin : ALLOWED_ORIGINS[0],
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      Vary: 'Origin',
    };
    const reply = (body, status, extra = {}) => new Response(body, { status, headers: { ...cors, 'Content-Type': 'text/plain; charset=utf-8', ...extra } });

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (request.method !== 'GET') return reply('Only GET is supported', 405);
    if (!allowed) return reply('This relay only works for The Daily Prompt app', 403);

    let target;
    try {
      target = new URL(new URL(request.url).searchParams.get('url') || '');
    } catch {
      return reply('Add ?url=<feed address>', 400);
    }
    if (target.protocol !== 'https:' && target.protocol !== 'http:') return reply('Only http(s) feeds', 400);

    let upstream;
    try {
      upstream = await fetch(target.toString(), {
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; DailyPromptRelay/1.0; personal feed reader)',
          Accept: 'application/rss+xml, application/atom+xml, application/xml;q=0.9, text/xml;q=0.9, */*;q=0.5',
        },
        redirect: 'follow',
        cf: { cacheTtl: 600, cacheEverything: true },
      });
    } catch (err) {
      return reply(`Couldn't reach the site: ${err.message}`, 502);
    }
    if (!upstream.ok) return reply(`The site answered ${upstream.status}`, 502);

    const length = Number(upstream.headers.get('Content-Length') || 0);
    if (length > MAX_BYTES) return reply('Feed is too large', 502);
    const body = await upstream.text();
    if (body.length > MAX_BYTES) return reply('Feed is too large', 502);

    // Only pass feeds through, so the relay can't be used as a general web proxy.
    const head = body.slice(0, 1000).replace(/^﻿/, '').trimStart();
    if (!/^(<\?xml|<rss|<feed|<rdf:RDF)/i.test(head)) return reply("That address isn't an RSS or Atom feed", 415);

    return new Response(body, {
      status: 200,
      headers: { ...cors, 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=600' },
    });
  },
};
