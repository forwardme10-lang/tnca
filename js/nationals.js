// Public Nationals page: live stream, schedule, live results, medal tally.
// Races, results, stream and notice come from Veloxo (the results desk uses the Veloxo console);
// the page checks for changes every few seconds and re-renders only when something changed.
import { store, MODE, STATUSES, esc, sortResults, medalTally, isTeamRace, teamRows, avgSpeed, fmtDate, fmtUpdated } from './nationals-store.js?v=2026122802';
import { resolveStream, mountPlayer } from './stream.js?v=2026122802';
import { GUIDE_EVENT, GUIDE_RACES } from './nationals-guide.js?v=2026122802';

const $ = s => document.querySelector(s);
const raceKey = r => `${r.discipline} · ${r.category}`;
const statusChip = s => `<span class="nat-status s-${esc(s)}">${s === 'live' ? '<i class="dot"></i>' : ''}${esc(STATUSES[s] || 'Scheduled')}</span>`;
const hasResults = r => (r.results || []).length > 0;

let data = { event: null, races: [] };
let streamKey = '', unmountPlayer = () => {};
let countdownTimer;

if (MODE === 'offline') $('#nat-demo').hidden = false;

/* ---------- header ---------- */
function renderHead(ev, races) {
  $('#nat-name').textContent = ev.name || 'National Road Cycling Championship';
  document.title = `${ev.name || 'Road Nationals'} · Live — Tamil Nadu Cycling Association`;
  $('#nat-edition').textContent = ev.edition || '';
  $('#nat-edition').hidden = !ev.edition;
  const dates = ev.startDate ? (ev.endDate && ev.endDate !== ev.startDate
    ? `${fmtDate(ev.startDate, { day: 'numeric', month: 'short' })} – ${fmtDate(ev.endDate, { day: 'numeric', month: 'short', year: 'numeric' })}`
    : fmtDate(ev.startDate, { day: 'numeric', month: 'long', year: 'numeric' })) : 'Dates to be announced';
  const facts = [dates, [ev.venue, ev.city].filter(Boolean).join(', '), `${races.length} races`].filter(Boolean);
  $('#nat-facts').innerHTML = facts.map(f => `<li>${esc(f)}</li>`).join('');

  const today = new Date().toISOString().slice(0, 10);
  const live = races.some(r => r.status === 'live') || ev.stream?.mode === 'live';
  const ended = ev.endDate && today > ev.endDate && !live;
  const st = $('#nat-state');
  st.hidden = false;
  st.className = 'nat-state mono ' + (live ? 'is-live' : ended ? 'is-ended' : 'is-soon');
  st.innerHTML = live ? '<i class="dot"></i>Live now' : ended ? 'Championship concluded' : 'Upcoming';

  // countdown to the first start
  clearInterval(countdownTimer);
  const first = races.find(r => r.date && r.start) || null;
  const startIso = first ? `${first.date}T${first.start}:00+05:30` : ev.startDate ? `${ev.startDate}T00:00:00+05:30` : '';
  const target = startIso ? new Date(startIso).getTime() : NaN;
  const cd = $('#nat-countdown');
  cd.hidden = live || ended || !(target > Date.now());
  if (!cd.hidden) {
    const pad = n => String(n).padStart(2, '0');
    const tick = () => {
      const s = Math.max(0, Math.floor((target - Date.now()) / 1000));
      const v = { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
      for (const k in v) cd.querySelector(`[data-u="${k}"]`).textContent = pad(v[k]);
      if (s === 0) { clearInterval(countdownTimer); cd.hidden = true; }
    };
    tick(); countdownTimer = setInterval(tick, 1000);
  }

  const n = $('#nat-notice');
  n.hidden = !ev.notice;
  $('#nat-notice-text').textContent = ev.notice || '';

  $('#nat-venue').textContent = ev.venue || 'To be announced';
  $('#nat-venue-sub').textContent = [ev.city, dates].filter(Boolean).join(' · ');
  $('#nat-host').textContent = ev.host || 'Tamil Nadu Cycling Association';
  $('#nat-contacts').textContent = ev.contacts || 'cycling.tamilnadustate@gmail.com · +91 75501 48588';
}

/* ---------- stream ---------- */
function renderStream(ev) {
  const s = ev.stream || {};
  const mode = s.mode || 'off';
  $('#nat-stream-title').textContent = s.title || 'The stream link is posted here when racing is shown live.';
  const resolved = (mode === 'live' || mode === 'replay') && s.url ? resolveStream(s.url) : null;
  const key = resolved && !resolved.error ? resolved.src : '';
  const empty = $('#nat-player-empty');
  if (key !== streamKey) {
    unmountPlayer();
    unmountPlayer = key ? mountPlayer($('#nat-player'), resolved, s.title || 'Live stream') : () => {};
    streamKey = key;
  }
  empty.hidden = !!key;
  $('#nat-player').hidden = !key;
  const msg = {
    off: ['No live stream right now.', 'Results appear below as the commissaires release them.'],
    upcoming: ['The live stream will start with the first race.', 'This page updates by itself. No need to refresh.'],
    ended: ['The live stream has ended.', 'Full results are below.'],
    live: ['The live stream is starting…', 'This page updates by itself.'],
    replay: ['The replay is not available yet.', '']
  }[mode] || ['', ''];
  $('#nat-player-msg').textContent = msg[0];
  $('#nat-player-sub').textContent = msg[1];
}

/* ---------- side panel ---------- */
function renderSide(races) {
  const now = races.filter(r => r.status === 'live');
  $('#nat-now').innerHTML = now.length
    ? now.map(r => `<li><a href="#race-${esc(r.id)}"><b>${esc(raceKey(r))}</b><span class="mono">${esc(r.distance || '')}${r.start ? ' · started ' + esc(r.start) : ''}</span></a></li>`).join('')
    : `<li class="none">No race on course right now.${nextRaceLine(races)}</li>`;

  const done = races.filter(r => (r.status === 'official' || r.status === 'provisional') && hasResults(r));
  const latest = done.sort((a, b) => (b.updatedAt?.seconds || 0) - (a.updatedAt?.seconds || 0))[0];
  if (!latest) { $('#nat-latest').innerHTML = '<p class="none">No results yet.</p>'; return; }
  const ranked = sortResults(latest.results).filter(r => !r.status);
  // team races: the first three teams, not three riders of the winning team
  const top = (isTeamRace(latest) ? teamRows(ranked).map(r => ({ ...r, name: r.team, team: r.riders.map(x => x.name).join(', ') })) : ranked).slice(0, 3);
  $('#nat-latest').innerHTML = `<a class="nat-latest" href="#race-${esc(latest.id)}"><b>${esc(raceKey(latest))}</b>${statusChip(latest.status)}
    <ol>${top.map(r => `<li><span class="pos p${r.rank}">${r.rank}</span><span>${esc(r.name)}<small>${esc(r.team || '')}</small></span><span class="mono">${esc(r.rank === 1 ? r.time : r.gap || r.time)}</span></li>`).join('')}</ol></a>`;
}
function nextRaceLine(races) {
  const next = races.find(r => r.status === 'scheduled');
  return next ? `<span class="mono">Next: ${esc(raceKey(next))} · ${esc(fmtDate(next.date))} ${esc(next.start || '')}</span>` : '';
}

/* ---------- schedule ---------- */
function renderSchedule(races) {
  if (!races.length) { $('#nat-schedule').innerHTML = '<p class="nat-empty">The race programme will be published soon.</p>'; return; }
  const days = new Map();
  races.forEach(r => { const k = r.date || ''; if (!days.has(k)) days.set(k, []); days.get(k).push(r); });
  let i = 0;
  $('#nat-schedule').innerHTML = [...days].map(([date, list]) => `
    <div class="nat-day">
      <div class="nat-day-head"><b>Day ${++i}</b><span class="mono">${esc(date ? fmtDate(date, { weekday: 'long', day: 'numeric', month: 'long' }) : 'Date to be confirmed')}</span></div>
      <ol class="nat-sched">${list.map(r => `
        <li class="${r.status === 'live' ? 'is-live' : ''}">
          <span class="t${r.start ? '' : ' tba'}">${esc(r.start || 'TBA')}</span>
          <div><h3>${esc(r.discipline)} <em>${esc(r.category)}</em></h3><p class="mono">${esc(r.distance || '')}</p>${r.notes ? `<p class="nat-sched-note">${esc(r.notes)}</p>` : ''}</div>
          ${statusChip(r.status)}
          ${hasResults(r) ? `<a class="textlink" href="#race-${esc(r.id)}">Results <svg aria-hidden="true"><use href="#i-arrow"/></svg></a>` : '<span></span>'}
        </li>`).join('')}</ol>
    </div>`).join('');
}

/* ---------- results ---------- */
function fillSelect(sel, values) {
  const cur = sel.value;
  sel.length = 1;
  values.forEach(v => sel.add(new Option(v, v)));
  sel.value = values.includes(cur) ? cur : '';
}
// Team races as on the official sheet: one line per team with its times, the riders below it.
// Finish time and average move under the team's name on phones (.sub).
function teamTable(rows, showPts, km) {
  const teams = teamRows(rows).map(t => ({ ...t, avg: t.status ? '' : avgSpeed(km, t.time) }));
  const showFinish = teams.some(t => t.finish), showAvg = teams.some(t => t.avg);
  const nums = 2 + showFinish + showAvg + showPts;
  return `
      <div class="nat-table-wrap"><table class="nat-table nat-teams">
        <thead><tr><th>Pos</th><th>Bib</th><th>Team / riders</th>${showFinish ? '<th class="num wide">Finish time</th>' : ''}<th class="num">${showFinish ? 'Final time' : 'Time'}</th><th class="num">Gap</th>${showAvg ? '<th class="num wide">Avg km/h</th>' : ''}${showPts ? '<th class="num">Pts</th>' : ''}</tr></thead>
        ${teams.map(t => {
          const sub = [t.finish && `Finish ${t.finish}`, t.avg && `${t.avg} km/h`].filter(Boolean).join(' · ');
          return `<tbody class="${t.status ? 'is-out' : ''}"><tr class="team">
          <td>${t.status ? `<span class="out">${esc(t.status)}</span>` : `<span class="pos p${t.rank}">${t.rank}</span>`}</td>
          <th scope="rowgroup" colspan="2">${esc(t.team)}</th>
          ${showFinish ? `<td class="num mono wide">${esc(t.finish)}</td>` : ''}
          <td class="num mono">${esc(t.time || '')}</td>
          <td class="num mono">${esc(t.status ? '' : t.gap || (t.rank === 1 && t.time ? '+0.00' : ''))}</td>
          ${showAvg ? `<td class="num mono wide">${esc(t.avg)}</td>` : ''}
          ${showPts ? `<td class="num mono">${esc(t.points || '')}</td>` : ''}</tr>
          ${sub ? `<tr class="sub"><td></td><td class="mono" colspan="${nums + 2}">${esc(sub)}</td></tr>` : ''}
          ${t.riders.map(x => `<tr><td></td><td class="mono">${esc(x.bib || '')}</td><td colspan="${nums + 1}">${esc(x.name)}${x.status ? ` <span class="out">${esc(x.status)}</span>` : ''}</td></tr>`).join('')}</tbody>`;
        }).join('')}
      </table></div>`;
}
function renderResults(races) {
  fillSelect($('#f-discipline'), [...new Set(races.map(r => r.discipline).filter(Boolean))]);
  fillSelect($('#f-category'), [...new Set(races.map(r => r.category).filter(Boolean))]);
  const fd = $('#f-discipline').value, fc = $('#f-category').value, onlyDone = $('#f-done').checked;
  const list = races
    .filter(r => (!fd || r.discipline === fd) && (!fc || r.category === fc) && (!onlyDone || hasResults(r) || r.status === 'live'))
    .sort((a, b) => ({ live: 0, provisional: 1, official: 2, scheduled: 3 }[a.status] ?? 4) - ({ live: 0, provisional: 1, official: 2, scheduled: 3 }[b.status] ?? 4) || (b.date || '').localeCompare(a.date || '') || (b.start || '').localeCompare(a.start || ''));
  if (!list.length) {
    $('#nat-results').innerHTML = `<p class="nat-empty">${races.some(hasResults) ? 'No races match these filters.' : 'Results will appear here as soon as the first race finishes.'}</p>`;
    return;
  }
  $('#nat-results').innerHTML = list.map(r => {
    const rows = sortResults(r.results);
    const showPts = rows.some(x => x.points);
    const avg = x => x.status ? '' : avgSpeed(r.km, x.time);
    const showFinish = rows.some(x => x.finish), showAvg = rows.some(avg);
    const sub = x => [x.finish && `Finish ${x.finish}`, avg(x) && `${avg(x)} km/h`].filter(Boolean).join(' · ');
    const body = rows.length && isTeamRace(r) ? teamTable(rows, showPts, r.km) : rows.length ? `
      <div class="nat-table-wrap"><table class="nat-table">
        <thead><tr><th>Pos</th><th>Bib</th><th>Rider</th><th>State / team</th>${showFinish ? '<th class="num wide">Finish time</th>' : ''}<th class="num">${showFinish ? 'Final time' : 'Time'}</th><th class="num">Gap</th>${showAvg ? '<th class="num wide">Avg km/h</th>' : ''}${showPts ? '<th class="num">Pts</th>' : ''}</tr></thead>
        <tbody>${rows.map(x => `<tr class="${x.status ? 'is-out' : x.rank <= 3 ? 'p' + x.rank : ''}">
          <td>${x.status ? `<span class="out">${esc(x.status)}</span>` : `<span class="pos p${x.rank}">${x.rank}</span>`}</td>
          <td class="mono">${esc(x.bib || '')}</td>
          <td class="rider">${esc(x.name)}${sub(x) ? `<small class="mono sub">${esc(sub(x))}</small>` : ''}</td>
          <td>${esc(x.team || '')}</td>
          ${showFinish ? `<td class="num mono wide">${esc(x.finish || '')}</td>` : ''}
          <td class="num mono">${esc(x.time || '')}</td>
          <td class="num mono">${esc(x.status ? '' : x.gap || '')}</td>
          ${showAvg ? `<td class="num mono wide">${esc(avg(x))}</td>` : ''}
          ${showPts ? `<td class="num mono">${esc(x.points || '')}</td>` : ''}</tr>`).join('')}</tbody>
      </table></div>` : `<p class="nat-empty small">${r.status === 'live' ? 'Race in progress. Results will be posted at the finish.' : 'No results yet.'}</p>`;
    return `<article class="nat-race" id="race-${esc(r.id)}">
      <header><div><span class="mono">${esc(fmtDate(r.date))}${r.start ? ' · ' + esc(r.start) : ''}${r.distance ? ' · ' + esc(r.distance) : ''}</span><h3>${esc(r.discipline)} <em>${esc(r.category)}</em></h3></div>
      <div class="nat-race-meta">${statusChip(r.status)}${r.communique && hasResults(r) ? `<span class="mono">Communiqué no. ${esc(r.communique)}</span>` : ''}${r.updatedAt && hasResults(r) ? `<span class="mono">Updated ${esc(fmtUpdated(r.updatedAt))}</span>` : ''}</div></header>
      ${body}${r.notes ? `<p class="nat-notes">${esc(r.notes)}</p>` : ''}</article>`;
  }).join('');
}

/* ---------- medal tally ---------- */
function renderTally(races, homeTeam = 'Tamil Nadu') {
  const t = medalTally(races);
  if (!t.length) { $('#nat-tally').innerHTML = '<p class="nat-empty">The medal tally starts with the first official result.</p>'; return; }
  $('#nat-tally').innerHTML = `<div class="nat-table-wrap"><table class="nat-table nat-tally">
    <thead><tr><th>#</th><th>State / team</th><th class="num"><span class="medal gold">Gold</span></th><th class="num"><span class="medal silver">Silver</span></th><th class="num"><span class="medal bronze">Bronze</span></th><th class="num">Total</th></tr></thead>
    <tbody>${t.map((x, i) => `<tr class="${x.team === homeTeam ? 'is-home' : ''}"><td class="mono">${i + 1}</td><td class="rider">${esc(x.team)}</td><td class="num">${x.g}</td><td class="num">${x.s}</td><td class="num">${x.b}</td><td class="num"><b>${x.total}</b></td></tr>`).join('')}</tbody>
  </table></div>`;
}

/* ---------- wiring ---------- */
// Name, dates and venue come from the Technical Guide (Veloxo's event days also cover arrivals, meals and kit).
// Veloxo adds the notice, the stream, contacts and the home state.
const eventOf = () => {
  const v = data.event;
  if (!v) return GUIDE_EVENT;
  return { ...GUIDE_EVENT, notice: v.notice, stream: v.stream, contacts: v.contacts || GUIDE_EVENT.contacts, homeTeam: v.homeTeam };
};
// The programme is the Technical Guide's races merged with Veloxo's: a race entered in Veloxo replaces the guide
// race with the same discipline and category (word order, capitals, dashes and short forms like ITT, TTT, RR,
// U23 don't matter) and keeps the guide's day and distance where Veloxo leaves them empty. Veloxo races that match
// no guide race are added. So the full schedule stays visible while the results desk adds races one by one.
const ALIASES = { itt: 'individual time trial', tt: 'individual time trial', ttt: 'team time trial', rr: 'road race', crit: 'criterium', 'under 23': 'u23', 'u 23': 'u23', subjunior: 'sub junior' };
const norm = t => {
  let x = ' ' + String(t || '').toLowerCase().replace(/[^a-z0-9+]+/g, ' ').trim() + ' ';
  for (const [k, v] of Object.entries(ALIASES)) x = x.split(` ${k} `).join(` ${v} `);
  return x.trim().split(' ').filter(Boolean).sort().join(' ');
};
export const raceMatchKey = r => `${norm(r.discipline)}|${norm(r.category)}`;
export function mergeProgramme(guide, veloxo) {
  const byKey = new Map();
  veloxo.forEach(r => { const k = raceMatchKey(r); if (!byKey.has(k)) byKey.set(k, []); byKey.get(k).push(r); });
  const used = new Set();
  const merged = guide.map(g => {
    const v = byKey.get(raceMatchKey(g))?.find(r => !used.has(r));
    if (!v) return g;
    used.add(v);
    return { ...v, date: v.date || g.date, distance: v.distance || g.distance, notes: v.notes || g.notes || '', order: g.order };
  });
  veloxo.forEach((r, i) => { if (!used.has(r)) merged.push({ ...r, order: 1000 + i }); });
  return merged.sort((a, b) =>
    (a.date || '9999').localeCompare(b.date || '9999') || (a.start || '99:99').localeCompare(b.start || '99:99') || a.order - b.order);
}
const racesOf = () => mergeProgramme(GUIDE_RACES, data.races);

function render() {
  const ev = eventOf(), races = racesOf();
  renderHead(ev, races);
  renderStream(ev);
  renderSide(races);
  renderSchedule(races);
  renderResults(races);
  renderTally(races, ev.homeTeam || 'Tamil Nadu');
}
['#f-discipline', '#f-category', '#f-done'].forEach(s => $(s).addEventListener('change', () => renderResults(racesOf())));

let first = true;
store.subscribe(d => {
  data = d;
  $('#nat-loading').hidden = true;
  $('#nat-error').hidden = true;
  render();
  const sync = $('#nat-sync');
  sync.classList.add('ok');
  sync.querySelector('span').textContent = MODE === 'offline'
    ? 'Programme from the Technical Guide · live results not connected yet'
    : `Live updates on · last change ${new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', second: '2-digit' })}`;
  if (first && location.hash.startsWith('#race-')) document.querySelector(location.hash)?.scrollIntoView();
  first = false;
}, err => {
  console.error(err);
  $('#nat-loading').hidden = true;
  // keep showing what was loaded last; the page keeps trying and hides this once Veloxo answers again
  $('#nat-error').hidden = false;
  if (!data.event && !data.races.length) render();
});
