// Sample data shown only in DEMO mode (before Firebase is connected).
// Every rider here is a placeholder; real data comes from the admin page.
const rows = (team, list) => list.map(([rank, bib, time, status], i) => ({
  rank, bib, name: `Sample Rider ${bib}`, team: team[i % team.length], time: time || '', gap: '', status: status || ''
}));
const STATES = ['Tamil Nadu', 'Karnataka', 'Maharashtra', 'Kerala', 'Punjab', 'Haryana', 'Rajasthan', 'Andhra Pradesh'];

export const DEMO_EVENT = {
  name: 'National Road Cycling Championship',
  edition: 'Sample event · connect Firebase to publish the real one',
  startDate: '2027-01-21',
  endDate: '2027-01-24',
  venue: 'Venue to be announced',
  city: 'Tamil Nadu',
  host: 'Tamil Nadu Cycling Association',
  notice: 'This is sample data. Results, schedule and the live stream are managed from the admin page.',
  stream: { mode: 'upcoming', url: '', title: 'Live stream starts with the first race' },
  contacts: 'cycling.tamilnadustate@gmail.com · +91 75501 48588'
};

export const DEMO_RACES = [
  { id: 'd1', order: 1, date: '2027-01-21', start: '07:00', discipline: 'Individual time trial', category: 'Junior Men', distance: '20 km', status: 'official',
    results: rows(STATES, [[1, 112, '27:41.20'], [2, 105, '27:58.04'], [3, 131, '28:10.77'], [4, 120, '28:31.00'], [5, 108, '28:44.15'], [6, 127, '29:02.80'], [0, 133, '', 'DNS']]) },
  { id: 'd2', order: 2, date: '2027-01-21', start: '09:30', discipline: 'Individual time trial', category: 'Junior Women', distance: '15 km', status: 'official',
    results: rows(['Kerala', 'Tamil Nadu', 'Maharashtra', 'Karnataka', 'Punjab'], [[1, 214, '23:05.10'], [2, 201, '23:19.42'], [3, 209, '23:40.00'], [4, 222, '24:02.37'], [5, 218, '24:30.91']]) },
  { id: 'd3', order: 3, date: '2027-01-22', start: '07:00', discipline: 'Individual time trial', category: 'Elite Men', distance: '40 km', status: 'provisional',
    results: rows(['Tamil Nadu', 'Haryana', 'Karnataka', 'Punjab', 'Rajasthan'], [[1, 11, '52:14.60'], [2, 24, '52:40.12'], [3, 7, '53:01.98'], [4, 18, '53:33.40'], [5, 30, '54:10.05']]) },
  { id: 'd4', order: 4, date: '2027-01-22', start: '10:00', discipline: 'Individual time trial', category: 'Elite Women', distance: '25 km', status: 'live', results: [] },
  { id: 'd5', order: 5, date: '2027-01-23', start: '07:00', discipline: 'Road race', category: 'Junior Men', distance: '100 km', status: 'scheduled', results: [] },
  { id: 'd6', order: 6, date: '2027-01-23', start: '07:15', discipline: 'Road race', category: 'Junior Women', distance: '70 km', status: 'scheduled', results: [] },
  { id: 'd7', order: 7, date: '2027-01-24', start: '07:00', discipline: 'Road race', category: 'Elite Men', distance: '160 km', status: 'scheduled', results: [] },
  { id: 'd8', order: 8, date: '2027-01-24', start: '07:15', discipline: 'Road race', category: 'Elite Women', distance: '100 km', status: 'scheduled', results: [] },
  { id: 'd9', order: 9, date: '2027-01-24', start: '15:00', discipline: 'Criterium', category: 'Masters 30+', distance: '45 min + 2 laps', status: 'scheduled', results: [] }
];
