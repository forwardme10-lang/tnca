// Shared helpers for the Nationals results page: sorting, average speeds, team rows and the medal tally.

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
