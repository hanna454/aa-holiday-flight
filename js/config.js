// Alignable Air holiday flight: settings.
// Paste the firebaseConfig block from the Firebase console here.
// Leave it null to run in local test mode (syncs across tabs in one browser only).
window.AA_FIREBASE = {
  apiKey: "AIzaSyB-n6Hh2w2FNcFY3rUl9GWSAN5F_6cVTwM",
  authDomain: "alignable-air.firebaseapp.com",
  databaseURL: "https://alignable-air-default-rtdb.firebaseio.com",
  projectId: "alignable-air",
  storageBucket: "alignable-air.firebasestorage.app",
  messagingSenderId: "988415746214",
  appId: "1:988415746214:web:73d05d5812a94ca6ead467"
};

window.AA_SETTINGS = {
  hintBudget: 4,          // calls to the cockpit per row, whole game
  hintPenaltySec: 120,    // each call adds 2 minutes
  flightMs: 9000,         // length of each flight animation between stops
  maxRows: 12
};

// Testing aid: add ?fast to the URL for short flights.
if (/[?&]fast\b/.test(location.search)) window.AA_SETTINGS.flightMs = 1500;
