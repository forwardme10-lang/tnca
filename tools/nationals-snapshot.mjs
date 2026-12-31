// Saves the championship's results from Veloxo into js/nationals-data.js, which nationals.html shows.
// Run it again after a correction in Veloxo:  node tools/nationals-snapshot.mjs
import { writeFileSync } from 'node:fs';
import { VELOXO } from '../js/veloxo-config.js';

// One spelling for every race: "ROAD RACE" → "Road race", "MEN ELITE" / "U-23 Women" → "Elite Men" / "U23 Women"
const discipline = d => { const t = d.trim().toLowerCase(); return t[0].toUpperCase() + t.slice(1); };
const category = c => {
  const t = c.toLowerCase().replace(/u-?23/, 'u23').replace(/sub[- ]junior/, 'sub junior');
  const age = ['sub junior', 'youth', 'u23', 'elite', 'junior'].find(a => t.includes(a));
  const who = t.match(/\b(women|men|boys|girls)\b/)?.[0];
  if (!age) throw new Error(`Unknown category: ${c}`);
  return [age, who].filter(Boolean).join(' ').replace(/\b[a-z]/g, x => x.toUpperCase());
};

const hhmm = t => (t ? String(t).slice(0, 5) : '');

// Veloxo's club_live() answer → the shape the page draws (the same shape the old Firebase page used).
function fromVeloxo(p) {
  const races = (p.races || []).map((r, i) => ({
    id: r.id,
    discipline: discipline(r.discipline),
    category: category(r.category),
    distance: r.distance || '',
    // for average speeds: only the distance entered in Veloxo, never the guide's planned one
    km: parseFloat((r.distance || '').match(/^\s*(\d+(?:\.\d+)?)\s*km\b/i)?.[1]) || 0,
    communique: r.communique || '',
    date: r.race_date || '',
    start: hhmm(r.start_time),
    order: i,
    status: r.status,
    notes: r.notes || '',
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
  return races;
}

const res = await fetch(`${VELOXO.SUPABASE_URL}/rest/v1/rpc/club_live`, {
  method: 'POST',
  headers: { apikey: VELOXO.SUPABASE_KEY, 'Content-Type': 'application/json' },
  body: JSON.stringify({ p_slug: VELOXO.CLUB, p_code: VELOXO.EVENT_CODE })
});
if (!res.ok) throw new Error(`Veloxo: ${res.status}`);
const page = await res.json();
if (!page.found) throw new Error('Veloxo has no public page for this event ("Show on the club site" is off). Nothing was changed.');
const races = fromVeloxo(page);
const open = races.filter(r => r.status !== 'official');
if (open.length) console.warn('Not official yet:', open.map(r => `${r.discipline} ${r.category}`).join(', '));
writeFileSync(new URL('../js/nationals-data.js', import.meta.url),
  `// Results of the championship, saved from Veloxo by tools/nationals-snapshot.mjs. Do not edit by hand.\nexport const RACES = [\n${races.map(r => JSON.stringify(r)).join(',\n')}\n];\n`);
console.log(`${races.length} races saved.`);
