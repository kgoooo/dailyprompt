# The Daily Prompt

A personal morning paper for AI: new features and launches, tutorials, videos, and what
fashion & retail companies are doing with AI. Built as an installable web app (PWA) for the
Galaxy Z Fold: one column folded, newspaper columns unfolded.

- **Stays put until you refresh.** An edition is stored on the phone and only changes when you tap **Refresh**.
- **Read later / Watch later.** Saved stories survive every refresh. Mark them done when finished.
- **Labels explain relevance.** Each story shows labels (Ralph Lauren, a peer brand, Agentic commerce,
  Digital tech ops, AI strategy input, MCP, Agents, Skills, Tutorial…) and a *Why it's here* line.
- **Sections:** Front Page · Retail & RL · What's New · Learn · Watch · Saved.
- **Grows with you:** add peer brands, your own topics, new feeds or YouTube channels in Settings.

## Files to upload to GitHub Pages

Upload everything **except** `server.mjs` and the `.claude` folder, keeping the folders:

```
index.html
styles.css
manifest.webmanifest
sw.js
icons/icon.svg
icons/icon-192.png
icons/icon-512.png
js/app.js
js/feeds.js
js/labels.js
js/sources.js
js/store.js
```

`worker/relay.js` goes to Cloudflare, not GitHub — see **RELAY-SETUP.md**.
When you change app files later, bump `VERSION` in `sw.js` so phones pick up the update.

## Install on the Fold

Open the GitHub Pages address in Chrome → ⋮ menu → **Add to home screen** → **Install**.

## Local testing

```bash
node server.mjs
```

Opens at http://localhost:5174. The local server includes the same relay at
`http://localhost:5174/relay`, so you can paste that into Settings while testing.

## How ranking works

Each story gets points from its labels (Ralph Lauren mentions count most, then peer brands,
tech ops, agentic commerce, AI strategy, MCP/Skills…), plus freshness (new stories get up to +8,
fading over two days), plus +2 for trusted publishers. When several outlets carry the same story,
it's shown once with “Also covered by…”. The rules live in `js/labels.js`.
