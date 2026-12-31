// Nationals results page: medal tally, race winners and full results from the saved results (js/nationals-data.js).
import { RACES } from './nationals-data.js?v=2026123101';
import { esc, sortResults, medalTally, isTeamRace, teamRows, avgSpeed, fmtDate } from './nationals-store.js?v=2026123101';

const $ = s => document.querySelector(s);

/* ---------- medal tally ---------- */
function renderTally() {
  const t = medalTally(RACES), sum = k => t.reduce((n, x) => n + x[k], 0);
  $('#nat-top3').innerHTML = t.slice(0, 3).map((x, i) => `<li><span class="pos p${i + 1}">${i + 1}</span><h3>${esc(x.team)}</h3><b>${x.total}<small>medals</small></b><p class="mono">${x.g} gold · ${x.s} silver · ${x.b} bronze</p></li>`).join('');
  $('#nat-tally').innerHTML = `<div class="nat-table-wrap"><table class="nat-table nat-tally">
    <thead><tr><th>#</th><th>State / team</th><th class="num"><span class="medal gold">Gold</span></th><th class="num"><span class="medal silver">Silver</span></th><th class="num"><span class="medal bronze">Bronze</span></th><th class="num">Total</th></tr></thead>
    <tbody>${t.map((x, i) => `<tr><td class="mono">${i + 1}</td><td class="rider">${esc(x.team)}</td><td class="num">${x.g}</td><td class="num">${x.s}</td><td class="num">${x.b}</td><td class="num"><b>${x.total}</b></td></tr>`).join('')}</tbody>
    <tfoot><tr><td></td><td class="rider">All teams</td><td class="num">${sum('g')}</td><td class="num">${sum('s')}</td><td class="num">${sum('b')}</td><td class="num"><b>${sum('total')}</b></td></tr></tfoot>
  </table></div>`;
}

/* ---------- winners ---------- */
function renderWinners() {
  const groups = new Map();
  RACES.forEach(r => { if (!groups.has(r.discipline)) groups.set(r.discipline, []); groups.get(r.discipline).push(r); });
  $('#nat-winners').innerHTML = [...groups].map(([discipline, races]) => `
    <div class="nat-win"><h3>${esc(discipline)}</h3><ul>${races.map(r => {
      const rows = sortResults(r.results).filter(x => !x.status);
      const first = isTeamRace(r) ? teamRows(rows)[0] : rows[0];
      const name = isTeamRace(r) ? first.team : first.name;
      const sub = isTeamRace(r) ? first.riders.map(x => x.name).join(', ') : first.team;
      return `<li><a href="#race-${esc(r.id)}"><span class="mono">${esc(r.category)}</span><span><b>${esc(name)}</b><small>${esc(sub)}</small></span><span class="mono">${esc(first.time)}</span></a></li>`;
    }).join('')}</ul></div>`).join('');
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
function renderResults() {
  const fd = $('#f-discipline').value, fc = $('#f-category').value;
  const list = RACES.filter(r => (!fd || r.discipline === fd) && (!fc || r.category === fc));
  if (!list.length) { $('#nat-results').innerHTML = '<p class="nat-empty">No races match these filters.</p>'; return; }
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
      </table></div>` : '<p class="nat-empty small">No results.</p>';
    return `<details class="nat-race" id="race-${esc(r.id)}"${list.length === 1 ? ' open' : ''}>
      <summary><div><span class="mono">${esc(fmtDate(r.date))}${r.distance ? ' · ' + esc(r.distance) : ''}${r.communique ? ' · Communiqué no. ' + esc(r.communique) : ''}</span><h3>${esc(r.discipline)} <em>${esc(r.category)}</em></h3></div></summary>
      ${body}${r.notes ? `<p class="nat-notes">${esc(r.notes)}</p>` : ''}</details>`;
  }).join('');
}

// A link to a race (winners list, shared address) opens that race, also when a filter hides it
function openRace() {
  if (!location.hash.startsWith('#race-')) return;
  const id = location.hash.slice(1);
  if (!RACES.some(r => `race-${r.id}` === id)) return;
  if (!document.getElementById(id)) { $('#f-discipline').value = $('#f-category').value = ''; renderResults(); }
  const el = document.getElementById(id);
  el.open = true;
  el.scrollIntoView();
}

renderTally();
renderWinners();
fillSelect($('#f-discipline'), [...new Set(RACES.map(r => r.discipline))]);
fillSelect($('#f-category'), [...new Set(RACES.map(r => r.category))]);
renderResults();
['#f-discipline', '#f-category'].forEach(s => $(s).addEventListener('change', renderResults));
$('#nat-winners').addEventListener('click', e => { if (e.target.closest('a')?.hash === location.hash) openRace(); });
addEventListener('hashchange', openRace);
openRace();
