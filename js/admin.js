// Results admin: sign in, edit the championship, races, results and the live stream.
import { store, MODE, STATUSES, RIDER_STATUSES, esc, parseTime, fmtDate } from './nationals-store.js?v=2026122103';
import { resolveStream, mountPlayer } from './stream.js?v=2026122103';
import { GUIDE_EVENT, GUIDE_RACES } from './nationals-guide.js?v=2026122103';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const show = (el, on = true) => { el.hidden = !on; };
const timeNow = () => new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', second: '2-digit' });

let data = { event: null, races: [] };
let currentId = null;       // race being edited (null = new race)
let raceDirty = false, eventDirty = false, eventLoaded = false;
let unsub = null;

if (MODE === 'demo') show($('#adm-demo'));
$('#adm-reset-demo')?.addEventListener('click', () => { if (confirm('Reset all demo races and results to the Technical Guide programme?')) { store.resetDemo(); currentId = null; openRace(null, true); } });

const errMsg = e => {
  const c = e?.code || '';
  if (c.includes('invalid-credential') || c.includes('wrong-password') || c.includes('user-not-found')) return 'Email or password is incorrect.';
  if (c.includes('too-many-requests')) return 'Too many attempts. Wait a few minutes and try again.';
  if (c.includes('permission-denied')) return 'This account is not allowed to make changes.';
  if (c.includes('network') || c.includes('unavailable')) return 'No connection. Your changes were not saved; try again.';
  return e?.message || 'Something went wrong.';
};
const showErr = (el, e) => { el.textContent = typeof e === 'string' ? e : errMsg(e); show(el, !!e); };

/* ---------------- auth ---------------- */
store.onAuth(user => {
  show($('#adm-loading'), false);
  show($('#adm-login'), !user);
  show($('#adm-denied'), !!user && !user.admin);
  show($('#adm-app'), !!user?.admin);
  show($('#adm-user'), !!user); show($('#adm-logout'), !!user);
  $('#adm-user').textContent = user?.email || '';
  if (user && !user.admin) { $('#denied-email').textContent = user.email; $('#denied-uid').textContent = user.uid; }
  if (user?.admin && !unsub) unsub = store.subscribe(onData, e => showErr($('#race-error'), e));
  if (!user?.admin && unsub) { unsub(); unsub = null; }
});

$('#login-form').addEventListener('submit', async e => {
  e.preventDefault();
  const btn = $('#login-form .btn');
  btn.disabled = true; showErr($('#login-error'), '');
  try { await store.login($('#l-email').value.trim(), $('#l-pass').value); }
  catch (err) { showErr($('#login-error'), err); }
  finally { btn.disabled = false; }
});
$('#forgot').addEventListener('click', async () => {
  const email = $('#l-email').value.trim();
  if (!email) return showErr($('#login-error'), 'Type your email above first, then press "Forgot password?".');
  try { await store.resetPassword(email); showErr($('#login-error'), `If ${email} has an account, a reset link has been sent.`); }
  catch (err) { showErr($('#login-error'), err); }
});
$('#adm-logout').addEventListener('click', () => {
  if ((raceDirty || eventDirty) && !confirm('You have unsaved changes. Sign out anyway?')) return;
  store.logout();
});
addEventListener('beforeunload', e => { if (raceDirty || eventDirty) { e.preventDefault(); e.returnValue = ''; } });

/* ---------------- tabs ---------------- */
$$('.adm-tabs button').forEach(b => b.addEventListener('click', () => {
  $$('.adm-tabs button').forEach(x => x.setAttribute('aria-selected', String(x === b)));
  $$('.adm-panel').forEach(p => show(p, p.dataset.panel === b.dataset.tab));
}));

/* ---------------- data ---------------- */
function onData(d) {
  data = d;
  renderList();
  if (!eventLoaded || !eventDirty) loadEvent();
  if (currentId && !raceDirty) {
    const r = data.races.find(x => x.id === currentId);
    if (r) fillRace(r); else openRace(null, true);
  }
}

/* ---------------- race list ---------------- */
function renderList() {
  const list = $('#race-list');
  if (!data.races.length) {
    list.innerHTML = `<li class="none">No races yet. Add the first one, or load the ${GUIDE_RACES.length} races of the Technical Guide (dates, categories and distances; add the start times after).
      <button type="button" class="adm-btn small" id="race-load-guide">Load the Technical Guide programme</button></li>`;
    return;
  }
  list.innerHTML = data.races.map(r => `
    <li><button type="button" data-id="${esc(r.id)}" class="${r.id === currentId ? 'on' : ''}">
      <span class="mono">${esc(fmtDate(r.date))} ${esc(r.start || '')}</span>
      <b>${esc(r.discipline)}</b><span>${esc(r.category)}</span>
      <span class="nat-status s-${esc(r.status)}">${esc(STATUSES[r.status] || 'Scheduled')}</span>
      <small class="mono">${(r.results || []).length} rows</small>
    </button></li>`).join('');
}
$('#race-list').addEventListener('click', e => {
  const b = e.target.closest('button[data-id]');
  if (b) openRace(b.dataset.id);
});
$('#race-new').addEventListener('click', () => openRace(null));
$('#race-list').addEventListener('click', async e => {
  const b = e.target.closest('#race-load-guide');
  if (!b || data.races.length) return;
  if (!confirm(`Add the ${GUIDE_RACES.length} races from the Technical Guide? Visitors will see them straight away.`)) return;
  b.disabled = true; showErr($('#race-error'), '');
  try {
    for (const { id, ...race } of GUIDE_RACES) await store.saveRace(null, race);
  } catch (err) { showErr($('#race-error'), err); b.disabled = false; }
});

function openRace(id, force = false) {
  if (!force && raceDirty && !confirm('Discard unsaved changes to this race?')) return;
  currentId = id;
  const r = id ? data.races.find(x => x.id === id) : null;
  show($('#race-empty'), false); show($('#race-form'));
  $('#race-saved').textContent = '';
  fillRace(r || { status: 'scheduled', results: [], date: data.event?.startDate || '' });
  if (!r) $('#r-discipline').focus();
  renderList();
  if (innerWidth < 900) $('#race-editor').scrollIntoView({ behavior: 'smooth' });
}

/* ---------------- race editor ---------------- */
function fillRace(r) {
  $('#race-title').textContent = currentId ? `${r.discipline || ''} · ${r.category || ''}` : 'New race';
  $('#r-discipline').value = r.discipline || '';
  $('#r-category').value = r.category || '';
  $('#r-date').value = r.date || '';
  $('#r-start').value = r.start || '';
  $('#r-distance').value = r.distance || '';
  $('#r-status').value = r.status || 'scheduled';
  $('#r-notes').value = r.notes || '';
  $('#rows').innerHTML = '';
  (r.results || []).forEach(addRow);
  updateCount();
  show($('#race-delete'), !!currentId);
  setRaceDirty(false);
  showErr($('#race-error'), '');
}

const OUT_OPTS = ['', ...RIDER_STATUSES].map(s => `<option value="${s}">${s || '—'}</option>`).join('');
function addRow(x = {}) {
  const tr = document.createElement('tr');
  tr.innerHTML = `
    <td><input class="c-rank" inputmode="numeric" aria-label="Position" value="${esc(x.status ? '' : x.rank || '')}"></td>
    <td><input class="c-bib" aria-label="Bib" value="${esc(x.bib ?? '')}"></td>
    <td><input class="c-name" aria-label="Rider name" value="${esc(x.name || '')}"></td>
    <td><input class="c-team" list="dl-team" aria-label="State or team" value="${esc(x.team || '')}"></td>
    <td><input class="c-time" aria-label="Time" placeholder="h:mm:ss" value="${esc(x.time || '')}"></td>
    <td><input class="c-gap" aria-label="Gap" value="${esc(x.gap || '')}"></td>
    <td><input class="c-pts" inputmode="numeric" aria-label="Points" value="${esc(x.points ?? '')}"></td>
    <td><select class="c-status" aria-label="Did not finish / start">${OUT_OPTS}</select></td>
    <td><button type="button" class="adm-x" aria-label="Remove row">×</button></td>`;
  $('.c-status', tr).value = x.status || '';
  $('#rows').append(tr);
  return tr;
}
function collectRows() {
  return $$('#rows tr').map(tr => {
    const v = c => $(c, tr).value.trim();
    let rank = v('.c-rank'), status = v('.c-status');
    if (RIDER_STATUSES.includes(rank.toUpperCase())) { status = rank.toUpperCase(); rank = ''; }
    const row = { rank: status ? 0 : parseInt(rank, 10) || 0, bib: v('.c-bib'), name: v('.c-name'), team: v('.c-team'), time: v('.c-time'), gap: v('.c-gap'), status };
    if (v('.c-pts')) row.points = v('.c-pts');
    return row;
  }).filter(r => r.name || r.bib);
}
function updateCount() { const n = $$('#rows tr').length; $('#row-count').textContent = n ? `${n} rows` : ''; }
function setRaceDirty(on) { raceDirty = on; show($('#race-dirty'), on); }

$('#race-form').addEventListener('input', () => setRaceDirty(true));
$('#race-form').addEventListener('change', () => setRaceDirty(true));
$('#rows').addEventListener('click', e => {
  if (e.target.closest('.adm-x')) { e.target.closest('tr').remove(); updateCount(); setRaceDirty(true); }
});
$('#row-add').addEventListener('click', () => {
  const last = $$('#rows tr .c-rank').map(i => parseInt(i.value, 10) || 0).reduce((a, b) => Math.max(a, b), 0);
  const tr = addRow({ rank: last + 1 }); updateCount(); setRaceDirty(true); $('.c-bib', tr).focus();
});
$('#row-clear').addEventListener('click', () => {
  if ($$('#rows tr').length && confirm('Remove all result rows from this race? (Nothing is saved until you press Save.)')) { $('#rows').innerHTML = ''; updateCount(); setRaceDirty(true); }
});
$('#row-rank').addEventListener('click', () => {
  const rows = collectRows();
  const timed = rows.filter(r => !r.status && parseTime(r.time) != null).sort((a, b) => parseTime(a.time) - parseTime(b.time));
  const others = rows.filter(r => !timed.includes(r));
  timed.forEach((r, i) => { r.rank = i + 1; r.gap = ''; });
  others.forEach(r => { if (!r.status) r.rank = 0; });
  $('#rows').innerHTML = ''; [...timed, ...others].forEach(addRow); updateCount(); setRaceDirty(true);
  if (!timed.length) showErr($('#race-error'), 'No times to rank by. Enter times like 27:41.20 or 4:02:15.');
});

/* paste from spreadsheet */
$('#row-paste').addEventListener('click', () => { show($('#paste-box')); $('#paste-text').focus(); });
$('#paste-cancel').addEventListener('click', () => { show($('#paste-box'), false); $('#paste-text').value = ''; });
export function parsePasted(text) {
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const sep = lines.some(l => l.includes('\t')) ? '\t' : lines.some(l => l.includes(';')) ? ';' : ',';
  return lines.map(l => l.split(sep).map(c => c.trim())).filter(c => {
    const first = (c[0] || '').toUpperCase();
    return /^\d+$/.test(first) || RIDER_STATUSES.includes(first) || first === '';
  }).map(([pos = '', bib = '', name = '', team = '', time = '', gap = '', points = '']) => {
    const P = pos.toUpperCase();
    const status = RIDER_STATUSES.includes(P) ? P : '';
    const r = { rank: status ? 0 : parseInt(pos, 10) || 0, bib, name, team, time, gap, status };
    if (points) r.points = points;
    return r;
  }).filter(r => r.name || r.bib);
}
$('#paste-apply').addEventListener('click', () => {
  const rows = parsePasted($('#paste-text').value);
  if (!rows.length) return showErr($('#race-error'), 'No rows recognised. Each line should start with a position number or DNF / DNS / DSQ.');
  if ($('#paste-replace').checked) $('#rows').innerHTML = '';
  rows.forEach(addRow); updateCount(); setRaceDirty(true);
  show($('#paste-box'), false); $('#paste-text').value = ''; showErr($('#race-error'), '');
});

/* save / delete */
async function saveRace(statusOverride) {
  const discipline = $('#r-discipline').value.trim(), category = $('#r-category').value.trim();
  if (!discipline || !category) return showErr($('#race-error'), 'Discipline and category are required.');
  if (statusOverride) $('#r-status').value = statusOverride;
  const results = collectRows();
  const ranks = results.filter(r => r.rank).map(r => r.rank);
  const dup = ranks.find((r, i) => ranks.indexOf(r) !== i);
  if (dup && !confirm(`Position ${dup} appears more than once. Save anyway?`)) return;
  if ((statusOverride === 'official' || $('#r-status').value === 'official') && !results.length && !confirm('Mark this race official with no results?')) return;
  const body = {
    discipline, category,
    date: $('#r-date').value, start: $('#r-start').value, distance: $('#r-distance').value.trim(),
    status: $('#r-status').value, notes: $('#r-notes').value.trim(), results
  };
  const btns = $$('#race-form .adm-savebar button'); btns.forEach(b => (b.disabled = true));
  showErr($('#race-error'), '');
  try {
    currentId = await store.saveRace(currentId, body);
    setRaceDirty(false);
    $('#race-title').textContent = `${discipline} · ${category}`;
    $('#race-saved').textContent = `Saved ✓ ${timeNow()} · live on the website`;
    show($('#race-delete'));
    renderList();
  } catch (err) { showErr($('#race-error'), err); }
  finally { btns.forEach(b => (b.disabled = false)); }
}
$('#race-form').addEventListener('submit', e => { e.preventDefault(); saveRace(); });
$('#save-prov').addEventListener('click', () => saveRace('provisional'));
$('#save-off').addEventListener('click', () => saveRace('official'));
$('#race-delete').addEventListener('click', async () => {
  if (!currentId) return;
  const r = data.races.find(x => x.id === currentId);
  if (!confirm(`Delete "${r ? r.discipline + ' · ' + r.category : 'this race'}" and all its results? This cannot be undone.`)) return;
  try { await store.deleteRace(currentId); currentId = null; setRaceDirty(false); show($('#race-form'), false); show($('#race-empty')); renderList(); }
  catch (err) { showErr($('#race-error'), err); }
});

/* ---------------- event & stream ---------------- */
const EV = { name: '#e-name', edition: '#e-edition', startDate: '#e-start', endDate: '#e-end', venue: '#e-venue', city: '#e-city', host: '#e-host', contacts: '#e-contacts', notice: '#e-notice' };
function loadEvent() {
  // No championship saved yet: start from the Technical Guide's details (press Save to publish them)
  const ev = data.event || GUIDE_EVENT;
  for (const k in EV) $(EV[k]).value = ev[k] || '';
  $('#s-mode').value = ev.stream?.mode || 'off';
  $('#s-title').value = ev.stream?.title || '';
  $('#s-url').value = ev.stream?.url || '';
  checkStream();
  eventLoaded = true; setEventDirty(!data.event);
}
function setEventDirty(on) { eventDirty = on; show($('#event-dirty'), on); }
$('#event-form').addEventListener('input', () => { setEventDirty(true); checkStream(); });
$('#event-form').addEventListener('change', () => setEventDirty(true));

function checkStream() {
  const raw = $('#s-url').value.trim(), out = $('#s-check');
  if (!raw) { out.textContent = $('#s-mode').value === 'live' ? 'Add a stream link before setting the status to Live.' : ''; out.className = 'adm-hint'; return null; }
  const r = resolveStream(raw);
  out.textContent = r.error ? r.error : `Recognised: ${r.provider}. Press "Preview stream" to check it plays.`;
  out.className = 'adm-hint ' + (r.error ? 'bad' : 'good');
  return r;
}
let unmountPreview = () => {};
$('#s-test').addEventListener('click', () => {
  const r = checkStream();
  unmountPreview();
  show($('#s-preview-wrap'), !!r && !r.error);
  if (r && !r.error) unmountPreview = mountPlayer($('#s-preview'), r, 'Stream preview');
});

$('#event-form').addEventListener('submit', async e => {
  e.preventDefault();
  if (!$('#e-name').value.trim()) return showErr($('#event-error'), 'The championship needs a name.');
  const s = checkStream();
  if ($('#s-mode').value === 'live' && (!s || s.error)) return showErr($('#event-error'), 'The stream is set to Live but the link is missing or not recognised.');
  const body = {};
  for (const k in EV) body[k] = $(EV[k]).value.trim();
  body.stream = { mode: $('#s-mode').value, title: $('#s-title').value.trim(), url: $('#s-url').value.trim() };
  const btn = $('#event-form .btn'); btn.disabled = true; showErr($('#event-error'), '');
  try { await store.saveEvent(body); setEventDirty(false); $('#event-saved').textContent = `Saved ✓ ${timeNow()} · live on the website`; }
  catch (err) { showErr($('#event-error'), err); }
  finally { btn.disabled = false; }
});
