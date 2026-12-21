// 31st National Road Cycling Championship 2026 — from the Technical Guide (version 1).
// Used by the live page until the results desk saves its own event and races in the admin,
// and by the admin's "Load the programme from the Technical Guide" button.
// Start times are not in the guide yet: the race office adds them in the admin.

export const GUIDE_EVENT = {
  name: 'HCL Cyclothon 31st National Road Cycling Championship 2026',
  edition: 'Hosted by the Tamil Nadu Cycling Association under the Cycling Federation of India, with SDAT',
  startDate: '2026-12-26',
  endDate: '2026-12-30',
  venue: 'G Square Seven Hills City',
  city: 'Coimbatore, Tamil Nadu',
  host: 'Tamil Nadu Cycling Association',
  notice: '',
  stream: { mode: 'upcoming', url: '', title: 'Every race streamed live from the course.' },
  contacts: 'cycling.tamilnadustate@gmail.com · +91 75501 48588'
};

const ITT = 'Individual time trial', TTT = 'Team time trial', RR = 'Road race', CRIT = 'Criterium', RELAY = 'Mixed relay';

// [date, discipline, category, distance] in the guide's day-wise order
const PROGRAMME = [
  ['2026-12-26', ITT, 'Men U23', '40 km'],
  ['2026-12-26', ITT, 'Sub Junior Boys', '20 km'],
  ['2026-12-26', ITT, 'Sub Junior Girls', '15 km'],
  ['2026-12-26', ITT, 'Women Elite', '30 km'],
  ['2026-12-26', ITT, 'Men Elite', '40 km'],
  ['2026-12-26', ITT, 'Youth Boys', '15 km'],
  ['2026-12-26', ITT, 'Youth Girls', '10 km'],

  ['2026-12-27', ITT, 'Women U23', '30 km'],
  ['2026-12-27', ITT, 'Men Junior', '30 km'],
  ['2026-12-27', ITT, 'Women Junior', '20 km'],
  ['2026-12-27', RELAY, 'Elite', '60 km'],
  ['2026-12-27', TTT, 'Youth Boys', '20 km'],
  ['2026-12-27', TTT, 'Youth Girls', '20 km'],
  ['2026-12-27', TTT, 'Sub Junior Boys', '30 km'],
  ['2026-12-27', TTT, 'Sub Junior Girls', '20 km'],

  ['2026-12-28', TTT, 'Women Junior', '30 km'],
  ['2026-12-28', TTT, 'Men Junior', '40 km'],
  ['2026-12-28', RR, 'Men U23', '120 km'],
  ['2026-12-28', RR, 'Sub Junior Boys', '50 km'],
  ['2026-12-28', RR, 'Sub Junior Girls', '40 km'],

  ['2026-12-29', RR, 'Men Elite', '160 km'],
  ['2026-12-29', RR, 'Women Elite', '100 km'],
  ['2026-12-29', RR, 'Women U23', '80 km'],
  ['2026-12-29', RR, 'Women Junior', '60 km'],

  ['2026-12-30', RR, 'Men Junior', '100 km'],
  ['2026-12-30', CRIT, 'Women Elite', '30 km'],
  ['2026-12-30', CRIT, 'Men Elite', '50 km']
];

export const GUIDE_RACES = PROGRAMME.map(([date, discipline, category, distance], i) => ({
  id: `g${String(i + 1).padStart(2, '0')}`,
  order: i + 1,
  date, start: '', discipline, category, distance,
  status: 'scheduled',
  results: []
}));
