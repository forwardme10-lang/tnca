// Firebase settings for the Nationals live page (nationals.html) and admin (admin.html).
//
// Paste the web-app config from Firebase console → Project settings → Your apps → Web app.
// These values are public by design: access is controlled by firestore.rules, not by hiding them.
// While apiKey is empty the pages run in DEMO mode: sample data, and admin edits are saved
// only in the browser you are using.
export const firebaseConfig = {
  apiKey: '',
  authDomain: '',
  projectId: '',
  storageBucket: '',
  messagingSenderId: '',
  appId: ''
};

// Firestore document that holds the championship. Change it for each new championship
// (for example 'road-2027'); the previous one stays in the database as an archive.
export const EVENT_ID = 'road-nationals';
