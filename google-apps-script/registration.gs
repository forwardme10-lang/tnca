/**
 * TNCA rider registration → Google Sheet
 *
 * Paste this into the Apps Script editor of the registration Google Sheet
 * (Extensions → Apps Script), then Deploy → New deployment → Web app,
 * "Execute as: Me", "Who has access: Anyone". Put the web app URL in
 * js/sheets-config.js. Full steps are in README.md.
 */

// Tab the rows go into. Created with a header row if it does not exist.
const SHEET_NAME = 'Registrations 2026';

// Send a short notice to this address for every new registration.
// Leave empty ('') to turn the emails off.
const NOTIFY_EMAIL = 'cycling.tamilnadustate@gmail.com';

// Columns, in order: [form field name, column heading].
const COLUMNS = [
  ['name', 'Full name'],
  ['dob', 'Date of birth'],
  ['phone', 'Contact number'],
  ['email', 'Email'],
  ['district', 'District'],
  ['category', 'Category'],
  ['discipline', 'Discipline'],
  ['club', 'Club'],
  ['address', 'Address'],
];

const REQUIRED = ['name', 'dob', 'phone', 'address'];
const MAX_LEN = 1000;

function doPost(e) {
  const p = (e && e.parameter) || {};

  // Spam trap: a hidden field people never see or fill in.
  if (p.website) return reply_({ ok: true });

  for (const key of REQUIRED) {
    if (!String(p[key] || '').trim()) return reply_({ ok: false, error: 'missing ' + key });
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sheet = sheet_();
    const ref = 'TNCA-' + new Date().getFullYear() + '-' + String(sheet.getLastRow()).padStart(4, '0');
    const row = [new Date(), ref].concat(COLUMNS.map(([key]) => clean_(p[key])));
    sheet.appendRow(row);
    notify_(ref, p);
    return reply_({ ok: true, ref: ref });
  } finally {
    lock.releaseLock();
  }
}

// Lets you open the web app URL in a browser to check it is live.
function doGet() {
  return reply_({ ok: true, service: 'TNCA registration' });
}

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow(['Submitted', 'Reference'].concat(COLUMNS.map(([, h]) => h)).concat(['Status', 'Notes']));
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, sheet.getLastColumn()).setFontWeight('bold');
  }
  return sheet;
}

// Keeps values plain text: trims, caps length, and stops a leading = + - @
// from being read by Sheets as a formula.
function clean_(v) {
  let s = String(v == null ? '' : v).trim().slice(0, MAX_LEN);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

function notify_(ref, p) {
  if (!NOTIFY_EMAIL) return;
  try {
    const lines = COLUMNS.map(([key, h]) => h + ': ' + String(p[key] || '').trim());
    const mail = {
      to: NOTIFY_EMAIL,
      subject: 'New rider registration ' + ref + ' — ' + String(p.name || '').trim(),
      body: lines.join('\n') + '\n\nSheet: ' + SpreadsheetApp.getActiveSpreadsheet().getUrl(),
    };
    const email = String(p.email || '').trim();
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) mail.replyTo = email;
    MailApp.sendEmail(mail);
  } catch (err) {
    console.error('notify failed', err);
  }
}

function reply_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
