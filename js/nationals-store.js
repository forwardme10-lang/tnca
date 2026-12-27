// Data layer for the Nationals live page: reads the championship from Veloxo.
// The results desk works in the Veloxo console (event → Live page): races, results, status, stream, notice.
// Visitors' browsers ask Veloxo for a small change marker every few seconds and fetch the page only when it changed.
import { VELOXO } from './veloxo-config.js?v=2026122801';

export const MODE = VELOXO.SUPABASE_KEY ? 'live' : 'offline';

export const STATUSES = {
  scheduled: 'Scheduled',
  live: 'Live now',
  provisional: 'Provisional',
  official: 'Official'
};
export const RIDER_STATUSES = ['DNF', 'DNS', 'DSQ', 'OTL', 'LAP'];

async function rpc(fn, args) {
  const res = await fetch(`${VELOXO.SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    cache: 'no-store',
    headers: { apikey: VELOXO.SUPABASE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(args)
  });
  if (!res.ok) throw new Error(`Veloxo ${fn}: ${res.status}`);
  return res.json();
}

const hhmm = t => (t ? String(t).slice(0, 5) : '');
const secondsOf = iso => (iso ? { seconds: Math.floor(new Date(iso).getTime() / 1000) } : null);

// Veloxo's club_live() answer → the shape the page draws (the same shape the old Firebase page used).
export function fromVeloxo(p) {
  const event = {
    name: p.title,
    startDate: p.first_day || '',
    endDate: p.last_day || '',
    venue: p.start_location || '',
    notice: p.notice || '',
    contacts: p.contacts || '',
    homeTeam: p.home_team || '',
    stream: { mode: p.stream?.mode || 'off', url: p.stream?.url || '', title: p.stream?.title || '' }
  };
  const races = (p.races || []).map((r, i) => ({
    id: r.id,
    discipline: r.discipline,
    category: r.category,
    distance: r.distance || '',
    // for average speeds: only the distance entered in Veloxo, never the guide's planned one
    km: parseFloat((r.distance || '').match(/^\s*(\d+(?:\.\d+)?)\s*km\b/i)?.[1]) || 0,
    communique: r.communique || '',
    date: r.race_date || '',
    start: hhmm(r.start_time),
    order: i,
    status: r.status,
    notes: r.notes || '',
    updatedAt: secondsOf(r.results_at),
    results: (r.results || []).map(x => ({
      rank: x.status ? 0 : Number(x.pos) || 0,
      status: x.status || '',
      bib: x.bib || '',
      name: x.name,
      team: x.team || '',
      time: x.time || '',
      gap: x.gap || '',
      points: x.points || '',
      finish: x.finish || ''
    }))
  }));
  return { event, races };
}

function veloxoStore() {
  const args = { p_slug: VELOXO.CLUB, p_code: VELOXO.EVENT_CODE };
  return {
    // cb({ event, races }) on the first load and after every change; event is null while the page isn't
    // switched on in Veloxo. onError(err) when Veloxo can't be reached (it keeps trying).
    subscribe(cb, onError) {
      let stamp = null, timer = null, stopped = false, failing = false;
      const load = async () => {
        const p = await rpc('club_live', args);
        stamp = p?.found ? p.stamp : '';
        cb(p?.found ? fromVeloxo(p) : { event: null, races: [] });
      };
      const check = async () => {
        if (stopped) return;
        try {
          if (stamp === null) await load();
          else {
            const s = await rpc('club_live_stamp', args);
            if ((s || '') !== stamp) await load();
          }
          failing = false;
        } catch (err) {
          if (!failing) onError?.(err);
          failing = true;
        }
        if (!stopped) timer = setTimeout(check, (document.hidden ? 60 : VELOXO.POLL_SECONDS) * 1000);
      };
      // check straight away when the visitor comes back to the tab
      const onVisible = () => { if (!document.hidden && !stopped) { clearTimeout(timer); check(); } };
      document.addEventListener('visibilitychange', onVisible);
      check();
      return () => { stopped = true; clearTimeout(timer); document.removeEventListener('visibilitychange', onVisible); };
    }
  };
}

// Without a key the page shows the Technical Guide programme only.
function offlineStore() {
  return { subscribe(cb) { setTimeout(() => cb({ event: null, races: [] })); return () => {}; } };
}

export const store = MODE === 'live' ? veloxoStore() : offlineStore();

/* ---------------- Shared helpers ---------------- */
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// "1:02:03.4", "62:03", "3:45.12" → seconds; null when not a time
export function parseTime(t) {
  if (!t || !/^\d+(:\d{1,2}){0,2}(\.\d+)?$/.test(String(t).trim())) return null;
  return String(t).trim().split(':').reduce((acc, p) => acc * 60 + parseFloat(p), 0);
}
export function fmtGap(sec) {
  if (sec == null || sec <= 0) return '';
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = Math.round((sec % 60) * 100) / 100;
  const ss = Number.isInteger(s) ? String(s).padStart(2, '0') : s.toFixed(2).padStart(5, '0');
  return '+' + (h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`);
}

// Ranked rows first, then DNF / DNS / DSQ; gaps filled from times where missing
export function sortResults(input = []) {
  const rows = input.map(r => ({ ...r, rank: Number(r.rank) || 0 }));
  const ranked = rows.filter(r => !r.status && r.rank).sort((a, b) => a.rank - b.rank);
  const rest = rows.filter(r => r.status || !r.rank);
  const lead = ranked.length ? parseTime(ranked[0].time) : null;
  ranked.forEach((r, i) => {
    if (!r.gap && i > 0 && lead != null) { const t = parseTime(r.time); if (t != null && t > lead) r.gap = fmtGap(Math.round((t - lead) * 100) / 100); }
  });
  return [...ranked, ...rest];
}

// "41.011" km/h, as on the official sheet; '' without a distance or a time
export function avgSpeed(km, time) {
  const sec = parseTime(time);
  return km && sec ? (km * 3600 / sec).toFixed(3) : '';
}

// Team time trial, mixed team relay…: the result lists every rider, but the team wins one medal
export const isTeamRace = race => /\b(team|ttt|relay)\b/i.test(race.discipline || '');

// Team races as on the official sheet: one row per team and position, its riders listed in `riders`
// (rows as sorted by sortResults). A rider who is out (DNF…) stays with their team when the team is ranked.
export function teamRows(rows) {
  const teams = new Map(), ranked = new Map();
  for (const r of rows) {
    const team = r.team || r.name, out = r.status || !r.rank;
    const key = out && ranked.has(team) ? ranked.get(team) : `${out ? r.status : r.rank}|${team}`;
    if (!out && !ranked.has(team)) ranked.set(team, key);
    if (!teams.has(key)) teams.set(key, { ...r, team, riders: [] });
    const t = teams.get(key);
    if (r.team) t.riders.push({ bib: r.bib, name: r.name, status: t.status ? '' : r.status });
  }
  return [...teams.values()];
}

// Medal tally by state/team from official results (provisional too when asked).
// Individual races: one medal per rider. Team races: one medal per team and position.
export function medalTally(races, includeProvisional = false) {
  const tally = new Map();
  for (const race of races) {
    if (!(race.status === 'official' || (includeProvisional && race.status === 'provisional'))) continue;
    const teamRace = isTeamRace(race), counted = new Set();
    for (const r of race.results || []) {
      if (r.status || ![1, 2, 3].includes(Number(r.rank)) || !r.team) continue;
      const id = r.team.trim().toLowerCase();   // RAJASTHAN and Rajasthan are one state
      const key = `${Number(r.rank)}|${id}`;
      if (teamRace && counted.has(key)) continue;
      counted.add(key);
      const t = tally.get(id) || { team: r.team.trim(), g: 0, s: 0, b: 0 };
      t[['g', 's', 'b'][Number(r.rank) - 1]]++;
      tally.set(id, t);
    }
  }
  return [...tally.values()].map(t => ({ ...t, total: t.g + t.s + t.b })).sort((a, b) => b.g - a.g || b.s - a.s || b.b - a.b || a.team.localeCompare(b.team));
}

export const fmtDate = (iso, opts = { weekday: 'short', day: 'numeric', month: 'short' }) => {
  if (!iso) return '';
  const d = new Date(iso + 'T00:00:00');
  return isNaN(d) ? iso : d.toLocaleDateString('en-IN', opts);
};
export const fmtUpdated = ts => {
  if (!ts) return '';
  const d = new Date((ts.seconds ?? ts / 1000) * 1000);
  return d.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
};
