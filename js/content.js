// Story, Allie's announcements, puzzle content and hints.
window.AA_CONTENT = {
  stops: [
    { id: 's1', city: 'Brooklyn, NY', short: 'Brooklyn', maker: 'Hella Cocktail Co.', title: 'The botanical table', x: 585, y: 118, icon: 'bridge' },
    { id: 's2', city: 'Chicago, IL', short: 'Chicago', maker: 'PwP Treats', title: 'Ride the Purpose Line', x: 455, y: 112, icon: 'train' },
    { id: 's3', city: 'La Grange, TX', short: 'La Grange', maker: 'Katy Sweet', title: "Grandma's secret recipe", x: 345, y: 268, icon: 'praline' },
    { id: 's4', city: 'Huntington Park, CA', short: 'Los Angeles', maker: 'La Monarca Bakery', title: 'The bakery hunt', x: 78, y: 212, icon: 'butterfly' },
    { id: 'fin', city: 'Morristown, NJ', short: 'Morristown', maker: 'Savor by Suzie', title: 'Cargo check', x: 575, y: 92, icon: 'pretzel' }
  ],

  // Allie's announcements, unlocked as the row progresses. "when" = the stage at which it appears.
  log: [
    { when: 's1', kind: 'preflight', text: "Hello, folks, this is your captain, Allie, and welcome aboard. We've got a few stops today: Brooklyn, Chicago, La Grange, Texas, and Los Angeles, with our final stop in Morristown, New Jersey. At every stop, our makers have left a little something for you to figure out, and you'll pick up a souvenir luggage tag to take home. Sit back, enjoy our in-flight snacks, and go ahead and crack open your drink, all 12 ounces of it. Head to your breakout rooms, check in with your team number, and I'll see you on board." },
    { when: 's1', kind: 'arrive', text: 'Welcome to Brooklyn, where three friends started mixing bitters in a single mason jar.' },
    { when: 's2', kind: 'snack', text: 'First luggage tag secured. Now serving: a 5-ounce bag of milk chocolate almonds from PwP Treats in Chicago.', special: 'For our special meal passengers: 2-ounce organic dried pineapple from Mavuno Harvest, plus 1.1-ounce cheese-less crackers from Every Body Eat, made just outside Chicago.' },
    { when: 's2', kind: 'arrive', text: 'Welcome to Chicago. Mind the gap.' },
    { when: 's3', kind: 'snack', text: "Two tags down. Now serving: a 1.5-ounce pecan praline from Katy Sweet, from a recipe Kay's grandmother passed down.", special: 'For our special meal passengers: a 1.3-ounce Janabanana banana bar.' },
    { when: 's3', kind: 'arrive', text: "Grandma's not home, but she left the kitchen a bit of a mess." },
    { when: 's4', kind: 'snack', text: 'Three tags down. Now serving: a 7-ounce pack of Mexican Wedding cookies from La Monarca, who help protect monarch butterflies.', special: "For our special meal passengers: a 4.6-ounce pack of Maxine's Heavenly oatmeal creme cookies, from the LA area." },
    { when: 's4', kind: 'arrive', text: "Welcome to Huntington Park, home of La Monarca's very first bakery." },
    { when: 'fin', kind: 'snack', text: "That's your last souvenir tag. Please save your pretzels for landing. We're beginning our final approach into Morristown." },
    { when: 'fin', kind: 'glitch', text: "Folks, this is your captain. We've got a small situation. The airport's system just went down, which, as you may have heard, has been going around lately, and it wiped our flight number. Tower can't clear an unknown flight to land, so I'm going to need your help. Grab your cargo, wrappers and all." },
    { when: 'fin', kind: 'tower', text: 'Morristown tower: "Standard procedure: heaviest cargo loads first. Load your hold, close the cargo doors, then read me the backs of your tags in loading order to confirm your flight."' },
    { when: 'landed', kind: 'landing', text: "Tower confirms: Flight ALGN-2027, cleared to land. Welcome to Morristown, passengers, and happy 2027. Now open those pretzels. Savor by Suzie says a pretzel is a symbol of love and good luck, and I can't think of a better way to start a new year. Thanks for flying with me." }
  ],

  roles: {
    s1: [
      { id: 'a', name: 'Bartender A', blurb: 'Holds recipe card A' },
      { id: 'b', name: 'Bartender B', blurb: 'Holds recipe card B' },
      { id: 'p1', name: 'Pantry 1', blurb: 'Sees jar row 1' },
      { id: 'p23', name: 'Pantry 2 and 3', blurb: 'Sees jar rows 2 and 3 (pick this with 4 players)' },
      { id: 'p2', name: 'Pantry 2', blurb: 'Sees jar row 2' },
      { id: 'p3', name: 'Pantry 3', blurb: 'Sees jar row 3' }
    ],
    s2: [
      { id: 'ca', name: 'Conductor A', blurb: 'Holds ticket A' },
      { id: 'cb', name: 'Conductor B', blurb: 'Holds ticket B' },
      { id: 'n', name: 'Map North', blurb: 'Sees the top of the map' },
      { id: 's', name: 'Map South', blurb: 'Sees the bottom of the map' }
    ]
  },

  jars: [
    ['Cinnamon', 'Juniper', 'Orange peel', 'Vanilla', 'Hibiscus', 'Star anise'],
    ['Cardamom', 'Gentian root', 'Black pepper', 'Cacao', 'Lemon peel', 'Nutmeg'],
    ['Ginger', 'Rosemary', 'Chili', 'Allspice', 'Grapefruit peel', 'Clove']
  ],
  cardA: [['Row 1, jar 3: one dash', 'Row 2, jar 6: one dash'], ['Row 2, jar 2: a twist', 'Row 2, jar 4: a twist']],
  cardB: ['Row 1, jar 1: one dash', 'Row 1, jar 5: one dash', 'Row 3, jar 3: a twist', 'Row 3, jar 6: one dash', 'Row 3, jar 4: one dash', 'Crack your can and take a sip: the jar it tastes of, one dash', 'Row 1, jar 3: one dash'],

  stations: [
    ['Ravenswood', 'R', 120, 40, 'r'], ['Veterans Way', 'D', 120, 95, 'r'], ['Second Chance', 'S', 120, 150, 'r'], ['Union', 'A', 120, 205, 'tl'], ['Mission St', 'T', 120, 270, 'r'], ['Chocolate Ct', 'L', 120, 335, 'r'],
    ['Purpose Point', 'N', 540, 40, 'l'], ['Lakeview', 'H', 540, 95, 'l'], ['Fresh Start', 'A', 540, 150, 'l'], ['Central', 'F', 540, 205, 'tr'], ['Job Training', 'V', 540, 270, 'l'], ['Self-Sufficient', 'E', 540, 335, 'l'],
    ['Westgate', 'M', 40, 205, 'b'], ['Women-Owned Ave', 'O', 260, 205, 'b'], ['Almond Row', 'K', 400, 205, 'b'], ['Lakefront', 'P', 620, 205, 'b']
  ],
  ticketA: ['Board at Ravenswood.', 'Brown, 2 stops south', 'Brown, 1 stop south', 'Transfer to Green, 3 stops east', 'Transfer to Red, 2 stops south'],
  ticketB: ['Board at Purpose Point.', 'Red, 1 stop south', 'Red, 1 stop south', 'Red, 2 stops south', 'Red, 1 stop south', 'Red, 5 stops north'],

  tourUrl: 'https://www.google.com/maps/place/La+Monarca+Bakery+%26+Cafe/@33.981762,-118.2255153,3a,75y,18.09h,90t/data=!3m6!1e1!3m4!1sYPrfK1CyiUWYKweBnFt3FQ!2e0!7i13312!8i6656',
  riddles: [
    "We left the mountain farms to rest up high, rough-coated twins who'd rather brew than buy. One of us wears a code stamped on its side. The number after the first dash is your guide.",
    "Three generations stirred in one warm cup. Your mother's mother whisks it up. In Spanish she's made small and dear. Her box is on display. Her name goes here.",
    "Framed, though they've never stolen a thing, they press and flatten and make dough sing. The whole gang hangs together on the wall. How many are there? Count them all."
  ],

  // Finale crates. tagStop = which stop's luggage tag the crate wears.
  manifest: {
    standard: [
      { tagStop: 's4', name: 'Mexican Wedding cookies', maker: 'La Monarca' },
      { tagStop: 's1', name: 'Grapefruit sparkling aperitif', maker: 'Hella Cocktail Co.' },
      { tagStop: 's3', name: 'Pecan praline', maker: 'Katy Sweet' },
      { tagStop: 's2', name: 'Milk chocolate almonds', maker: 'PwP Treats' }
    ],
    special: [
      { tagStop: 's2', name: 'Organic dried pineapple', maker: 'Mavuno Harvest' },
      { tagStop: 's1', name: 'Grapefruit sparkling aperitif', maker: 'Hella Cocktail Co.' },
      { tagStop: 's3', name: 'Banana snack bar', maker: 'Janabanana' },
      { tagStop: 's4', name: 'Oatmeal creme cookies', maker: "Maxine's Heavenly" }
    ]
  },

  hints: {
    // p: 'a' = first answer box, 'b' = second, '*' = both. Hints for a box the team already solved are skipped.
    s1: [{ p: '*', t: 'Bartenders: read your lines out loud. Pantry: answer only for your row.' }, { p: '*', t: 'A dash is a first letter.' }, { p: '*', t: 'A twist is a last letter.' }, { p: 'b', t: "Card B spells where you're headed next." }],
    s2: [{ p: '*', t: 'Conductors read one leg at a time. Map holders call out the letter where it ends.' }, { p: '*', t: 'Count stops after you board, not the station you are standing on.' }, { p: 'a', t: 'Ticket A spells SAFE.' }, { p: 'b', t: 'Ticket B spells a word for shelter. The long ride north is the last letter.' }],
    s3: [{ p: 'a', t: "The recipe card's title is written in a code. Grandma's tic-tac-toe key is split across the table, front and back." }, { p: 'a', t: 'Plain grids and dotted grids, plain Xs and dotted Xs. Find all four pieces of the key.' }, { p: 'b', t: 'Who measures in fifths? Those numbers are not really measurements.' }, { p: 'b', t: '"Call if you get stuck." The bottom number is a button on the phone. The top number tells you which letter on it.' }],
    s4: [{ p: 'a', t: 'Rough-coated twins are burlap sacks. Look up.' }, { p: 'a', t: 'Back wall, above the pastry cases. Riddle III hangs near the cases too.' }, { p: 'b', t: 'Riddle II is a drinking chocolate. Look for the yellow box.' }],
    fin: [{ p: '*', t: 'Each crate is one of the snacks you were served. Load them by weight.' }, { p: '*', t: 'Ate the evidence? Allie mentioned something about every snack she served. Check the flight log.' }, { p: '*', t: 'Doors closed? Read the letters across the tag backs, then the numbers.' }]
  }
};
