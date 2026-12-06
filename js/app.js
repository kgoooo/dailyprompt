import { DEFAULT_SOURCES, DEFAULT_COMPETITORS, DEFAULT_TOPICS } from './sources.js';
import { fetchAll, dedupe } from './feeds.js';
import { makeLabeller, publisherBoost } from './labels.js';
import { store } from './store.js';

const TABS = [
  { id: 'front', name: 'Front Page' },
  { id: 'work', name: 'Retail & RL' },
  { id: 'news', name: "What's New" },
  { id: 'learn', name: 'Learn' },
  { id: 'watch', name: 'Watch' },
  { id: 'saved', name: 'Saved' },
];

const state = { refreshing: false, progress: [0, 0], filter: null, sort: 'top', savedFilter: 'todo' };
const $ = (sel, root = document) => root.querySelector(sel);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- Sources & edition ----------

function allSources(settings) {
  return [...DEFAULT_SOURCES, ...settings.customSources];
}
function activeSources(settings) {
  return allSources(settings).filter((s) => !settings.disabledSources.includes(s.id));
}

function labelAll(items, settings) {
  const label = makeLabeller(settings);
  const now = Date.now();
  const labelled = items.map((it) => {
    const l = label(it);
    const hours = it.published ? (now - it.published) / 36e5 : 72;
    const fresh = Math.max(0, 8 - hours / 6) - (hours > 24 * 7 ? 3 : 0); // +8 when brand-new, 0 after 2 days, -3 after a week
    const pub = publisherBoost(it.source, settings.hiddenPublishers);
    return { ...it, ...l, score: l.relevance + fresh + pub, hidden: pub < -50 || l.offTopic };
  }).filter((it) => !it.hidden);
  return mergeSameStory(labelled);
}

// Google News often carries one story from many outlets. Keep the best telling and note the rest.
const STOP = new Set('a an the and or of to in on for with at by from as is are its it this that new how why what ai'.split(' '));
const words = (t) => new Set(t.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(' ').filter((w) => w.length > 2 && !STOP.has(w)));
function mergeSameStory(items) {
  const sorted = [...items].sort((a, b) => b.score - a.score);
  const kept = [];
  for (const it of sorted) {
    const w = words(it.title);
    const twin = kept.find((k) => {
      let shared = 0;
      for (const x of w) if (k._w.has(x)) shared++;
      return shared >= 3 && shared / Math.min(w.size, k._w.size) >= 0.6;
    });
    if (twin) {
      twin.alsoIn = [...new Set([...(twin.alsoIn || []), it.source])].filter((s) => s !== twin.source).slice(0, 6);
      if (!twin.image && it.image) twin.image = it.image;
    } else kept.push({ ...it, _w: w, alsoIn: it.alsoIn || [] });
  }
  return kept.map(({ _w, ...it }) => ({ ...it, score: it.score + Math.min(it.alsoIn.length, 3) }));
}

function pickFront(items) {
  const perSection = { news: 0, learn: 0, retail: 0, video: 0 };
  const caps = { news: 3, learn: 2, retail: 3, video: 2 };
  const out = [];
  const ranked = [...items].sort((a, b) => b.score - a.score);
  // Make sure the best work story always makes the front page.
  const bestRetail = ranked.find((i) => i.section === 'retail');
  if (bestRetail) { out.push(bestRetail.id); perSection.retail++; }
  for (const it of ranked) {
    if (out.length >= 9) break;
    if (out.includes(it.id) || perSection[it.section] >= caps[it.section]) continue;
    out.push(it.id);
    perSection[it.section]++;
  }
  const byId = new Map(items.map((i) => [i.id, i]));
  return out.map((id) => byId.get(id)).sort((a, b) => b.score - a.score).map((i) => i.id);
}

async function refresh() {
  if (state.refreshing) return;
  const settings = store.getSettings();
  const sources = activeSources(settings);
  state.refreshing = true;
  state.progress = [0, sources.length];
  renderMasthead();

  const results = await fetchAll(sources, settings.relayUrl, (done, total) => {
    state.progress = [done, total];
    renderProgress();
  });
  state.refreshing = false;

  const ok = results.filter((r) => r.ok);
  if (!ok.length) {
    renderMasthead();
    toast(settings.relayUrl ? "Couldn't reach any sources. Check your relay in Settings." : 'Set up your relay in Settings so the app can read news sites.', 6000);
    return;
  }
  const items = labelAll(dedupe(ok.flatMap((r) => r.items)), settings);
  const edition = {
    createdAt: Date.now(),
    items,
    front: pickFront(items),
    sources: results.map((r) => ({ id: r.src.id, name: r.src.name, section: r.src.section, ok: r.ok, error: r.error || null, count: r.items.length })),
  };
  if (!store.setEdition(edition)) {
    // Storage full: keep fewer stories rather than losing the edition.
    edition.items = items.sort((a, b) => b.score - a.score).slice(0, 250);
    store.setEdition(edition);
  }
  state.filter = null;
  render();
  const failed = results.length - ok.length;
  toast(`New edition: ${items.length} stories${failed ? ` · ${failed} source${failed > 1 ? 's' : ''} didn't load` : ''}`);
}

// ---------- Rendering ----------

function route() {
  const id = (location.hash.replace(/^#\/?/, '') || 'front').split('?')[0];
  return [...TABS.map((t) => t.id), 'settings'].includes(id) ? id : 'front';
}

function render() {
  renderMasthead();
  renderNav();
  const view = route();
  const main = $('#main');
  main.dataset.view = view;
  if (view === 'settings') main.innerHTML = settingsView();
  else if (view === 'saved') main.innerHTML = savedView();
  else main.innerHTML = sectionView(view);
  bindImages(main);
}

function renderMasthead() {
  const ed = store.getEdition();
  const now = new Date();
  const dateLine = now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  let editionLine = 'No edition yet — tap Refresh to print your first one.';
  if (ed) {
    const t = new Date(ed.createdAt);
    const okCount = ed.sources.filter((s) => s.ok).length;
    editionLine = `Printed ${relDay(t)} at ${t.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })} · ${ed.items.length} stories · ${okCount}/${ed.sources.length} sources`;
  }
  $('#masthead').innerHTML = `
    <div class="mast-top">
      <span class="dateline">${esc(dateLine)}</span>
      <a class="icon-btn" href="#/settings" aria-label="Settings" title="Settings">${ICONS.gear}</a>
    </div>
    <h1 class="nameplate"><a href="#/front">The Daily Prompt</a></h1>
    <p class="tagline">AI news, tutorials &amp; retail moves — edited for you</p>
    <div class="edition-bar">
      <span class="edition-line">${esc(editionLine)}</span>
      <button class="refresh-btn" id="refresh" ${state.refreshing ? 'disabled' : ''}>
        ${ICONS.refresh}<span>${state.refreshing ? 'Printing…' : 'Refresh'}</span>
      </button>
    </div>
    <div class="progress" ${state.refreshing ? '' : 'hidden'}><div class="progress-fill"></div></div>`;
  renderProgress();
}

function renderProgress() {
  const fill = $('.progress-fill');
  if (!fill) return;
  const [d, t] = state.progress;
  fill.style.width = t ? `${Math.round((d / t) * 100)}%` : '0%';
  const btn = $('#refresh span');
  if (btn && state.refreshing) btn.textContent = `Printing ${d}/${t}`;
}

function renderNav() {
  const current = route();
  const savedCount = store.getSaved().filter((s) => !s.done).length;
  $('#nav').innerHTML = TABS.map((t) => `
    <a href="#/${t.id}" class="tab ${t.id === current ? 'active' : ''}" ${t.id === current ? 'aria-current="page"' : ''}>
      ${esc(t.name)}${t.id === 'saved' && savedCount ? `<span class="badge">${savedCount}</span>` : ''}
    </a>`).join('');
  $('#nav .active')?.scrollIntoView({ block: 'nearest', inline: 'center' });
}

const WORK_LABELS = new Set(['rl', 'agentic-commerce', 'ops']);
const isWork = (it) => it.section === 'retail' || it.labels.some((l) => WORK_LABELS.has(l.id) || l.id.startsWith('brand:'));

function sectionItems(view, ed) {
  const items = ed.items;
  switch (view) {
    case 'front': {
      const byId = new Map(items.map((i) => [i.id, i]));
      return ed.front.map((id) => byId.get(id)).filter(Boolean);
    }
    case 'work': return items.filter(isWork);
    case 'news': return items.filter((i) => i.section === 'news');
    case 'learn': return items.filter((i) => i.section === 'learn' || (i.section !== 'video' && i.labels.some((l) => l.id === 'tutorial')));
    case 'watch': return items.filter((i) => i.isVideo);
    default: return [];
  }
}

const INTROS = {
  front: 'The most relevant stories across everything you follow.',
  work: 'What fashion and retail companies are doing with AI — plus anything touching tech ops or Ralph Lauren.',
  news: 'New models, features and launches from the AI world.',
  learn: 'Tutorials and explainers on generative AI, agents, MCP, skills and more.',
  watch: 'New videos from the AI channels you follow.',
};

function sectionView(view) {
  const ed = store.getEdition();
  if (!ed) return welcomeView();
  let items = sectionItems(view, ed);
  if (view !== 'front') {
    items = state.sort === 'latest'
      ? items.sort((a, b) => (b.published || 0) - (a.published || 0))
      : items.sort((a, b) => b.score - a.score);
  }
  const labelCounts = new Map();
  for (const it of items) for (const l of it.labels) labelCounts.set(l.id, { ...l, n: (labelCounts.get(l.id)?.n || 0) + 1 });
  if (state.filter && !labelCounts.has(state.filter)) state.filter = null;
  const filtered = state.filter ? items.filter((i) => i.labels.some((l) => l.id === state.filter)) : items;

  const chips = [...labelCounts.values()].sort((a, b) => b.n - a.n).slice(0, 14);
  const controls = view === 'front' ? '' : `
    <div class="controls">
      <div class="seg" role="group" aria-label="Sort">
        <button data-sort="top" aria-pressed="${state.sort === 'top'}">Most relevant</button>
        <button data-sort="latest" aria-pressed="${state.sort === 'latest'}">Latest</button>
      </div>
      <div class="chip-row" aria-label="Filter by label">
        ${chips.map((c) => `<button class="label k-${c.kind} ${state.filter === c.id ? 'on' : ''}" data-filter="${esc(c.id)}">${esc(c.text)} <small>${c.n}</small></button>`).join('')}
      </div>
    </div>`;

  const read = store.getRead();
  const savedIds = new Set(store.getSaved().map((s) => s.id));
  const body = filtered.length
    ? `<div class="grid grid-${view}">${filtered.map((it, i) => card(it, { lead: i === 0 && !state.filter, read: read.has(it.id), saved: savedIds.has(it.id) })).join('')}</div>`
    : `<p class="empty">Nothing here in this edition${state.filter ? ' with that label' : ''}.</p>`;

  return `
    <header class="section-head">
      <h2>${esc(TABS.find((t) => t.id === view).name)}</h2>
      <p>${esc(INTROS[view])}</p>
    </header>
    ${controls}
    ${body}
    ${view === 'front' ? frontFooter(ed) : ''}`;
}

function frontFooter(ed) {
  const counts = ['work', 'news', 'learn', 'watch'].map((v) => {
    const n = sectionItems(v, ed).length;
    return `<a class="more-link" href="#/${v}">${esc(TABS.find((t) => t.id === v).name)} <span>${n}</span></a>`;
  });
  return `<nav class="more" aria-label="More sections"><h3>Inside this edition</h3>${counts.join('')}</nav>`;
}

function card(it, { lead = false, read = false, saved = false, savedView = false } = {}) {
  const when = it.published ? timeAgo(it.published) : '';
  const img = it.image
    ? `<a class="story-img ${it.isVideo ? 'video' : ''}" href="${esc(it.link)}" target="_blank" rel="noopener" data-open="${esc(it.id)}" tabindex="-1" aria-hidden="true">
        <img src="${esc(it.image)}" alt="" loading="lazy" referrerpolicy="no-referrer">
        ${it.isVideo ? `<span class="play">${ICONS.play}</span>` : ''}
      </a>`
    : '';
  const sectionName = { news: "What's New", learn: 'Learn', retail: 'Retail', video: 'Video' }[it.section];
  return `
  <article class="story ${lead ? 'lead' : ''} ${read ? 'read' : ''} ${it.image ? 'has-img' : ''}" data-id="${esc(it.id)}">
    ${img}
    <div class="story-body">
      <div class="kicker"><span class="sec sec-${it.section}">${esc(sectionName)}</span><span class="src">${esc(it.source)}</span>${when ? `<time>${esc(when)}</time>` : ''}</div>
      <h3 class="headline"><a href="${esc(it.link)}" target="_blank" rel="noopener" data-open="${esc(it.id)}">${esc(it.title)}</a></h3>
      ${it.summary ? `<p class="dek">${esc(it.summary)}</p>` : ''}
      ${it.labels.length ? `<ul class="labels">${it.labels.map((l) => `<li><button class="label k-${l.kind}" data-filter="${esc(l.id)}" ${savedView ? 'disabled' : ''}>${esc(l.text)}</button></li>`).join('')}</ul>` : ''}
      <p class="why"><span>Why it's here</span> ${esc(it.why)}${it.alsoIn?.length ? ` Also covered by ${esc(it.alsoIn.slice(0, 3).join(', '))}${it.alsoIn.length > 3 ? ` +${it.alsoIn.length - 3} more` : ''}.` : ''}</p>
      <div class="actions">
        ${savedView
          ? `<button class="act" data-done="${esc(it.id)}">${ICONS.check}<span>${it.done ? 'Move back to To read' : 'Mark done'}</span></button>
             <button class="act" data-save="${esc(it.id)}">${ICONS.trash}<span>Remove</span></button>`
          : `<button class="act save ${saved ? 'on' : ''}" data-save="${esc(it.id)}" aria-pressed="${saved}">${saved ? ICONS.bookmarkFill : ICONS.bookmark}<span>${saved ? 'Saved' : it.isVideo ? 'Watch later' : 'Read later'}</span></button>`}
        <button class="act" data-share="${esc(it.id)}">${ICONS.share}<span>Share</span></button>
      </div>
    </div>
  </article>`;
}

function savedView() {
  const all = store.getSaved();
  const todo = all.filter((s) => !s.done);
  const done = all.filter((s) => s.done);
  const list = state.savedFilter === 'done' ? done : todo;
  return `
    <header class="section-head">
      <h2>Saved</h2>
      <p>Stories and videos you kept for later. They stay here through every refresh.</p>
    </header>
    <div class="controls">
      <div class="seg" role="group" aria-label="Show">
        <button data-saved="todo" aria-pressed="${state.savedFilter === 'todo'}">To read & watch <small>${todo.length}</small></button>
        <button data-saved="done" aria-pressed="${state.savedFilter === 'done'}">Done <small>${done.length}</small></button>
      </div>
    </div>
    ${list.length
      ? `<div class="grid grid-saved">${list.map((it) => card(it, { savedView: true })).join('')}</div>`
      : `<p class="empty">${state.savedFilter === 'done' ? 'Nothing marked done yet.' : 'Nothing saved yet. Tap <b>Read later</b> or <b>Watch later</b> on any story.'}</p>`}`;
}

function welcomeView() {
  const s = store.getSettings();
  return `
    <section class="welcome">
      <h2>Welcome to your morning paper</h2>
      <p>Each edition gathers AI news, tutorials, videos, and what fashion & retail companies are doing with AI. Every story carries labels explaining why it's relevant to you.</p>
      <p>An edition stays put until you tap <b>Refresh</b>, so you can read at your own pace.</p>
      ${s.relayUrl
        ? `<button class="primary" data-action="refresh">Print my first edition</button>`
        : `<ol>
            <li>Set up your free relay (about 5 minutes — see <b>RELAY-SETUP.md</b>).</li>
            <li>Paste its address into <a href="#/settings">Settings</a>.</li>
            <li>Tap <b>Refresh</b>.</li>
          </ol>
          <p class="muted">Without the relay, only a few sources that allow direct access will load.</p>
          <a class="primary" href="#/settings">Open Settings</a>`}
    </section>`;
}

function settingsView() {
  const s = store.getSettings();
  const ed = store.getEdition();
  const health = new Map((ed?.sources || []).map((x) => [x.id, x]));
  const groups = { news: "What's New", learn: 'Learn', retail: 'Retail & RL', video: 'Watch' };
  const sourceRows = (sec) => allSources(s).filter((x) => x.section === sec).map((x) => {
    const h = health.get(x.id);
    const status = !h ? '' : h.ok ? `<span class="ok">${h.count} stories</span>` : `<span class="bad">${esc(h.error)}</span>`;
    const custom = s.customSources.some((c) => c.id === x.id);
    return `<li>
      <label><input type="checkbox" data-source="${esc(x.id)}" ${s.disabledSources.includes(x.id) ? '' : 'checked'}> ${esc(x.name)}</label>
      ${status}
      ${custom ? `<button class="link-btn" data-remove-source="${esc(x.id)}">Remove</button>` : ''}
    </li>`;
  }).join('');

  return `
    <header class="section-head"><h2>Settings</h2></header>
    <form class="settings" id="settings-form" autocomplete="off">
      <fieldset>
        <legend>Relay</legend>
        <p class="hint">Most news sites and YouTube don't let a web app read their feeds directly. Your free Cloudflare relay fetches them for you. Steps are in <b>RELAY-SETUP.md</b>.</p>
        <label class="field">Relay address
          <input type="url" name="relayUrl" value="${esc(s.relayUrl)}" placeholder="https://daily-prompt-relay.yourname.workers.dev" inputmode="url">
        </label>
        <div class="row"><button type="button" data-action="test-relay">Test relay</button><span id="relay-result" class="hint"></span></div>
      </fieldset>

      <fieldset>
        <legend>Peer brands to watch</legend>
        <p class="hint">Stories that mention these get a brand label and move up. One per line. Case matters, so “Gap Inc” won't match “the gap”.</p>
        <textarea name="competitors" rows="8">${esc(s.competitors.join('\n'))}</textarea>
      </fieldset>

      <fieldset>
        <legend>Your topics</legend>
        <p class="hint">Products, tools or ideas you want flagged as they come up. One per line — add new ones as the AI space changes.</p>
        <textarea name="topics" rows="6">${esc(s.topics.join('\n'))}</textarea>
      </fieldset>

      <fieldset>
        <legend>Publishers to hide</legend>
        <p class="hint">Google News pulls from many outlets. Any publisher name containing one of these words is left out. One per line.</p>
        <textarea name="hiddenPublishers" rows="4" placeholder="e.g. Crypto Briefing">${esc((s.hiddenPublishers || []).join('\n'))}</textarea>
      </fieldset>

      <fieldset>
        <legend>Sources</legend>
        ${Object.entries(groups).map(([k, v]) => `<h4>${esc(v)}</h4><ul class="sources">${sourceRows(k)}</ul>`).join('')}
        <details class="add-source">
          <summary>Add a source</summary>
          <label class="field">Name <input name="newName" placeholder="e.g. Vogue Business AI"></label>
          <label class="field">RSS / Atom feed URL, or a YouTube channel ID (starts with UC)
            <input name="newUrl" placeholder="https://… or UCxxxxxxxx"></label>
          <label class="field">Section
            <select name="newSection">
              <option value="news">What's New</option><option value="learn">Learn</option>
              <option value="retail">Retail & RL</option><option value="video">Watch</option>
            </select></label>
          <button type="button" data-action="add-source">Add source</button>
        </details>
      </fieldset>

      <fieldset>
        <legend>Appearance</legend>
        <p class="hint">Style</p>
        <div class="seg" role="group" aria-label="Style">
          <button type="button" data-style-set="classic" aria-pressed="${s.style !== 'modern'}">Classic newspaper</button>
          <button type="button" data-style-set="modern" aria-pressed="${s.style === 'modern'}">Modern muted</button>
        </div>
        <p class="hint">Light or dark</p>
        <div class="seg" role="group" aria-label="Light or dark">
          ${['system', 'light', 'dark'].map((t) => `<button type="button" data-theme-set="${t}" aria-pressed="${s.theme === t}">${t === 'system' ? 'Match phone' : t[0].toUpperCase() + t.slice(1)}</button>`).join('')}
        </div>
      </fieldset>

      <fieldset>
        <legend>Backup</legend>
        <p class="hint">Saves your settings and saved stories to a file.</p>
        <div class="row">
          <button type="button" data-action="export">Export backup</button>
          <label class="file-btn">Import backup<input type="file" accept="application/json" data-action="import" hidden></label>
        </div>
        <button type="button" class="link-btn" data-action="reset">Restore default brands, topics &amp; sources</button>
      </fieldset>

      <div class="sticky-save"><button type="submit" class="primary">Save settings</button></div>
    </form>`;
}

// ---------- Events ----------

function findItem(id) {
  return store.getEdition()?.items.find((i) => i.id === id) || store.getSaved().find((i) => i.id === id);
}

document.addEventListener('click', async (e) => {
  const t = e.target.closest('button, a, input');
  if (!t) return;
  const d = t.dataset;

  if (t.classList.contains('tab')) state.filter = null;
  if (t.id === 'refresh' || d.action === 'refresh') return refresh();
  if (d.open) {
    store.markRead(d.open);
    t.closest('.story')?.classList.add('read');
    return;
  }
  if (d.save) {
    const it = findItem(d.save);
    if (!it) return;
    const nowSaved = store.toggleSaved(it);
    if (route() === 'saved') render();
    else {
      t.outerHTML = card(it, { saved: nowSaved }).match(/<button class="act save[\s\S]*?<\/button>/)[0];
      renderNav();
    }
    toast(nowSaved ? 'Saved for later' : 'Removed from Saved');
    return;
  }
  if (d.done) {
    const it = store.getSaved().find((s) => s.id === d.done);
    store.markSavedDone(d.done, !it.done);
    render();
    return;
  }
  if (d.share) {
    const it = findItem(d.share);
    if (!it) return;
    try {
      if (navigator.share) await navigator.share({ title: it.title, url: it.link });
      else { await navigator.clipboard.writeText(it.link); toast('Link copied'); }
    } catch { /* share sheet closed */ }
    return;
  }
  if (d.filter && !t.disabled) {
    state.filter = state.filter === d.filter ? null : d.filter;
    if (route() === 'front') {
      const it = findItem(t.closest('.story')?.dataset.id);
      const tab = it && isWork(it) ? 'work' : { news: 'news', learn: 'learn', video: 'watch', retail: 'work' }[it?.section] || 'news';
      location.hash = `#/${tab}`;
      return;
    }
    render();
    return;
  }
  if (d.sort) { state.sort = d.sort; render(); return; }
  if (d.saved) { state.savedFilter = d.saved; render(); return; }
  if (d.styleSet) { store.setSettings({ style: d.styleSet }); applyTheme(); render(); return; }
  if (d.themeSet) { store.setSettings({ theme: d.themeSet }); applyTheme(); render(); return; }
  if (d.removeSource) {
    const s = store.getSettings();
    store.setSettings({ customSources: s.customSources.filter((c) => c.id !== d.removeSource) });
    render();
    return;
  }
  if (d.action === 'test-relay') return testRelay();
  if (d.action === 'add-source') return addSource();
  if (d.action === 'export') return exportBackup();
  if (d.action === 'reset') {
    if (!confirm('Restore the default peer brands, topics and sources? Your saved stories and relay address stay.')) return;
    store.setSettings({ competitors: DEFAULT_COMPETITORS, topics: DEFAULT_TOPICS, disabledSources: [], customSources: [] });
    relabel();
    render();
    toast('Defaults restored');
  }
});

// A label tapped on the front page carries its filter into the section it opens.
window.addEventListener('hashchange', () => {
  if (!['work', 'news', 'learn', 'watch'].includes(route())) state.filter = null;
  render();
  window.scrollTo({ top: 0 });
});

document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.dataset.source) {
    const s = store.getSettings();
    const off = new Set(s.disabledSources);
    t.checked ? off.delete(t.dataset.source) : off.add(t.dataset.source);
    store.setSettings({ disabledSources: [...off] });
  }
  if (t.dataset.action === 'import' && t.files[0]) importBackup(t.files[0]);
});

document.addEventListener('submit', (e) => {
  if (e.target.id !== 'settings-form') return;
  e.preventDefault();
  const f = new FormData(e.target);
  const lines = (v) => String(v || '').split('\n').map((x) => x.trim()).filter(Boolean);
  store.setSettings({
    relayUrl: String(f.get('relayUrl') || '').trim().replace(/\/$/, ''),
    competitors: lines(f.get('competitors')),
    topics: lines(f.get('topics')),
    hiddenPublishers: lines(f.get('hiddenPublishers')),
  });
  relabel();
  toast('Settings saved');
  render();
});

// New brands/topics apply to the current edition right away (the stories themselves don't change).
function relabel() {
  const ed = store.getEdition();
  if (!ed) return;
  const items = labelAll(ed.items, store.getSettings());
  store.setEdition({ ...ed, items, front: pickFront(items) });
}

async function testRelay() {
  const out = $('#relay-result');
  const url = $('input[name=relayUrl]').value.trim().replace(/\/$/, '');
  if (!url) { out.textContent = 'Enter the relay address first.'; return; }
  out.textContent = 'Testing…';
  try {
    const res = await fetch(`${url}?url=${encodeURIComponent('https://www.theverge.com/rss/ai-artificial-intelligence/index.xml')}`);
    const txt = await res.text();
    out.textContent = res.ok && /<(rss|feed)/.test(txt) ? '✓ Relay works. Tap Save settings.' : `Relay answered with ${res.status}: ${txt.slice(0, 80)}`;
  } catch {
    out.textContent = "✗ Couldn't reach the relay. Check the address, and that your site's address is in ALLOWED_ORIGINS.";
  }
}

function addSource() {
  const name = $('input[name=newName]').value.trim();
  let url = $('input[name=newUrl]').value.trim();
  const section = $('select[name=newSection]').value;
  if (!name || !url) { toast('Add a name and a feed URL'); return; }
  if (/^UC[\w-]{20,}$/.test(url)) url = `https://www.youtube.com/feeds/videos.xml?channel_id=${url}`;
  const cid = /youtube\.com\/channel\/(UC[\w-]+)/.exec(url)?.[1];
  if (cid) url = `https://www.youtube.com/feeds/videos.xml?channel_id=${cid}`;
  if (!/^https?:\/\//.test(url)) { toast('That doesn\'t look like a link'); return; }
  const s = store.getSettings();
  store.setSettings({ customSources: [...s.customSources, { id: `custom-${Date.now().toString(36)}`, name, url, section, mustMatchAI: section === 'retail' }] });
  render();
  toast(`Added ${name}. It'll show up next time you refresh.`);
}

function exportBackup() {
  const data = { app: 'daily-prompt', version: 1, exportedAt: new Date().toISOString(), settings: store.getSettings(), saved: store.getSaved() };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `daily-prompt-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

async function importBackup(file) {
  try {
    const data = JSON.parse(await file.text());
    if (data.app !== 'daily-prompt') throw new Error();
    store.setSettings(data.settings || {});
    store.setSaved(Array.isArray(data.saved) ? data.saved : []);
    applyTheme();
    relabel();
    render();
    toast('Backup restored');
  } catch {
    toast("That file isn't a Daily Prompt backup");
  }
}

// ---------- Helpers ----------

function bindImages(root) {
  root.querySelectorAll('.story-img img').forEach((img) => {
    img.addEventListener('error', () => {
      const wrap = img.closest('.story-img');
      wrap.closest('.story')?.classList.remove('has-img');
      wrap.remove();
    }, { once: true });
  });
}

function timeAgo(ts) {
  const m = Math.round((Date.now() - ts) / 60000);
  if (m < 60) return `${Math.max(m, 1)}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d}d ago`;
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function relDay(d) {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const that = new Date(d); that.setHours(0, 0, 0, 0);
  const diff = Math.round((today - that) / 864e5);
  if (diff === 0) return 'today';
  if (diff === 1) return 'yesterday';
  return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

let toastTimer;
function toast(msg, ms = 2800) {
  const el = $('#toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, ms);
}

function applyTheme() {
  const { theme, style } = store.getSettings();
  document.documentElement.dataset.style = style === 'modern' ? 'modern' : 'classic';

  if (theme === 'system') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.dataset.theme = theme;
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--paper').trim();
  document.querySelectorAll('meta[name=theme-color]').forEach((m) => m.setAttribute('content', bg));
}

const svg = (p) => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const ICONS = {
  refresh: svg('<path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/>'),
  gear: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>'),
  bookmark: svg('<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>'),
  bookmarkFill: svg('<path fill="currentColor" d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>'),
  share: svg('<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/>'),
  check: svg('<path d="M20 6L9 17l-5-5"/>'),
  trash: svg('<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>'),
  play: '<svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path fill="currentColor" d="M8 5v14l11-7z"/></svg>',
};

// ---------- Start ----------

applyTheme();
render();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
