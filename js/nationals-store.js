// Data layer for the Nationals live page and admin.
// Two back ends with one interface: Firebase (live, shared) and a browser-only demo.
import { firebaseConfig, EVENT_ID } from './firebase-config.js?v=2026122103';
import { DEMO_EVENT, DEMO_RACES } from './nationals-demo.js?v=2026122103';

const isLocalHost = ['localhost', '127.0.0.1'].includes(location.hostname);
const useEmulator = isLocalHost && new URLSearchParams(location.search).has('emulator');
export const MODE = useEmulator || firebaseConfig.apiKey ? 'firebase' : 'demo';

export const STATUSES = {
  scheduled: 'Scheduled',
  live: 'Live now',
  provisional: 'Provisional',
  official: 'Official'
};
export const RIDER_STATUSES = ['DNF', 'DNS', 'DSQ', 'OTL', 'LAP'];

const byOrder = (a, b) =>
  (a.date || '').localeCompare(b.date || '') ||
  (a.start || '').localeCompare(b.start || '') ||
  (a.order || 0) - (b.order || 0);

/* ---------------- Firebase back end ---------------- */
async function firebaseStore() {
  const fb = await import('./vendor/firebase.js');
  const cfg = useEmulator ? { apiKey: 'demo-key', authDomain: 'localhost', projectId: 'demo-tnca' } : firebaseConfig;
  const app = fb.initializeApp(cfg);
  const auth = fb.getAuth(app);
  const db = fb.getFirestore(app);
  if (useEmulator) {
    fb.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    fb.connectFirestoreEmulator(db, '127.0.0.1', 8080);
  }
  const eventRef = fb.doc(db, 'nationals', EVENT_ID);
  const racesRef = fb.collection(db, 'nationals', EVENT_ID, 'races');

  return {
    subscribe(cb, onError) {
      let event = null, races = [], gotEvent = false, gotRaces = false;
      const emit = () => { if (gotEvent && gotRaces) cb({ event, races: [...races].sort(byOrder) }); };
      const u1 = fb.onSnapshot(eventRef, s => { event = s.exists() ? s.data() : null; gotEvent = true; emit(); }, onError);
      const u2 = fb.onSnapshot(racesRef, s => { races = s.docs.map(d => ({ id: d.id, ...d.data() })); gotRaces = true; emit(); }, onError);
      return () => { u1(); u2(); };
    },
    onAuth(cb) {
      return fb.onAuthStateChanged(auth, async user => {
        if (!user) return cb(null);
        let admin = false;
        try { admin = (await fb.getDoc(fb.doc(db, 'admins', user.uid))).exists(); } catch { admin = false; }
        cb({ email: user.email, uid: user.uid, admin });
      });
    },
    login: (email, password) => fb.signInWithEmailAndPassword(auth, email, password),
    logout: () => fb.signOut(auth),
    resetPassword: email => fb.sendPasswordResetEmail(auth, email),
    saveEvent: data => fb.setDoc(eventRef, { ...data, updatedAt: fb.serverTimestamp() }, { merge: true }),
    async saveRace(id, data) {
      const body = { ...data, updatedAt: fb.serverTimestamp() };
      if (id) { await fb.setDoc(fb.doc(racesRef, id), body, { merge: true }); return id; }
      return (await fb.addDoc(racesRef, body)).id;
    },
    deleteRace: id => fb.deleteDoc(fb.doc(racesRef, id))
  };
}

/* ---------------- Demo back end (this browser only) ---------------- */
function demoStore() {
  const KEY = 'tnca-nationals-demo-v2';
  const load = () => {
    try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.event && Array.isArray(s.races)) return s; } catch {}
    return { event: structuredClone(DEMO_EVENT), races: structuredClone(DEMO_RACES) };
  };
  let state = load();
  const listeners = new Set();
  let user = sessionStorage.getItem(KEY + '-user') ? { email: sessionStorage.getItem(KEY + '-user'), uid: 'demo', admin: true } : null;
  const authListeners = new Set();
  const now = () => ({ seconds: Math.floor(Date.now() / 1000) });
  const emit = () => listeners.forEach(cb => cb({ event: state.event, races: [...state.races].sort(byOrder) }));
  const persist = () => { localStorage.setItem(KEY, JSON.stringify(state)); emit(); };
  addEventListener('storage', e => { if (e.key === KEY) { state = load(); emit(); } });

  return {
    subscribe(cb) { listeners.add(cb); setTimeout(() => cb({ event: state.event, races: [...state.races].sort(byOrder) })); return () => listeners.delete(cb); },
    onAuth(cb) { authListeners.add(cb); setTimeout(() => cb(user)); return () => authListeners.delete(cb); },
    async login(email, password) {
      if (!email || !password) throw Object.assign(new Error('Enter an email and password.'), { code: 'demo/missing' });
      user = { email, uid: 'demo', admin: true };
      sessionStorage.setItem(KEY + '-user', email);
      authListeners.forEach(cb => cb(user));
    },
    async logout() { user = null; sessionStorage.removeItem(KEY + '-user'); authListeners.forEach(cb => cb(null)); },
    async resetPassword() {},
    async saveEvent(data) { state.event = { ...state.event, ...data, updatedAt: now() }; persist(); },
    async saveRace(id, data) {
      if (id) state.races = state.races.map(r => (r.id === id ? { ...r, ...data, updatedAt: now() } : r));
      else { id = 'r' + Date.now().toString(36); state.races.push({ id, ...data, updatedAt: now() }); }
      persist(); return id;
    },
    async deleteRace(id) { state.races = state.races.filter(r => r.id !== id); persist(); },
    resetDemo() { localStorage.removeItem(KEY); state = load(); emit(); }
  };
}

export const store = MODE === 'firebase' ? await firebaseStore() : demoStore();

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

// Medal tally by state/team from official results (provisional too when asked)
export function medalTally(races, includeProvisional = false) {
  const tally = new Map();
  for (const race of races) {
    if (!(race.status === 'official' || (includeProvisional && race.status === 'provisional'))) continue;
    for (const r of race.results || []) {
      if (r.status || ![1, 2, 3].includes(Number(r.rank)) || !r.team) continue;
      const t = tally.get(r.team) || { team: r.team, g: 0, s: 0, b: 0 };
      t[['g', 's', 'b'][Number(r.rank) - 1]]++;
      tally.set(r.team, t);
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
