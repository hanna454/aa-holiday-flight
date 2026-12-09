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
  flightMs: 20000, lobbySec: 120,        // length of each flight animation between stops
  maxRows: 12
};

// Testing aid: add ?fast to the URL for short flights.
if (/[?&]fast\b/.test(location.search)) window.AA_SETTINGS.flightMs = 1500;

// Hanna's recorded announcements, played on each player's laptop when a flight leg starts.
// Add a file to /audio and its length in seconds; the flight lasts the recording plus 3 seconds.
// Legs: s1 = takeoff to Brooklyn, s2 = to Chicago, s3 = to La Grange, s4 = to LA, fin = final approach.
window.AA_AUDIO = {
  s1: { src: 'audio/s1.mp3', sec: 7.0 },
  s2: { src: 'audio/s2.mp3', sec: 17.7 },
  s3: { src: 'audio/s3.mp3', sec: 13.0 },
  s4: { src: 'audio/s4.mp3', sec: 15.9 },
  fin: { src: 'audio/fin.mp3', sec: 6.6 },
  glitch: { src: 'audio/glitch.mp3' },
  landing: { src: 'audio/landing.mp3' },
  opener: { src: 'audio/opener.mp3' }
};
// ?local runs without Firebase (single-browser test mode).
if (/[?&]local\b/.test(location.search)) window.AA_FIREBASE = null;

// Sound files Hanna adds to /audio. Leave a line out until the file exists.
window.AA_SFX = {
  // brooklyn: 'audio/brooklyn.mp3', ice: 'audio/ice.mp3', 'bakery-bell': 'audio/bakery-bell.mp3', la: 'audio/la.mp3',
  // 'screen-door': 'audio/screen-door.mp3', applause: 'audio/applause.mp3', celebrate: 'audio/celebrate.mp3',
};
