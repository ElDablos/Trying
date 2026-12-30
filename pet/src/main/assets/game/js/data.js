// All game content lives here. Balance numbers for the life simulation are in sim.js.
globalThis.DATA = {
  STAGES: ['egg', 'baby', 'child', 'teen', 'adult', 'elder'],

  // Coat colours are [hue, saturation, lightness]. The last three are rare mutations.
  COATS: [
    ['Peach', 24, 85, 72], ['Mint', 155, 48, 66], ['Sky', 205, 75, 70], ['Lavender', 262, 58, 74],
    ['Rose', 345, 75, 74], ['Honey', 42, 88, 64], ['Coral', 10, 82, 66], ['Cream', 38, 60, 86],
    ['Slate', 222, 24, 56], ['Moss', 92, 40, 58], ['Cocoa', 22, 38, 52], ['Teal', 180, 52, 54],
    ['Gold', 47, 100, 58], ['Midnight', 248, 52, 38], ['Bubblegum', 318, 88, 72],
  ],
  RARE_FROM: 12,
  PATTERNS: ['Plain', 'Spots', 'Stripes', 'Patch', 'Socks'],

  TRAITS: {
    energy: ['Sleepyhead', 'Livewire'], curious: ['Cautious', 'Curious'], cuddly: ['Independent', 'Cuddly'],
    tidy: ['Messy', 'Tidy'], greedy: ['Picky', 'Greedy'], brave: ['Shy', 'Bold'],
  },

  // how: the hint shown in the Blipdex.
  SPECIES: {
    blip:     { name: 'Blip',     stage: 'baby',  how: 'Every life starts here.' },
    bibi:     { name: 'Bibi',     stage: 'child', how: 'A baby that was never left waiting.' },
    grub:     { name: 'Grub',     stage: 'child', how: 'A baby that had to shout for its dinner.' },
    pippin:   { name: 'Pippin',   stage: 'teen',  how: 'Train a clever child.' },
    zoomy:    { name: 'Zoomy',    stage: 'teen',  how: 'Keep a child on the move.' },
    lulu:     { name: 'Lulu',     stage: 'teen',  how: 'Fuss over a child.' },
    scruff:   { name: 'Scruff',   stage: 'teen',  how: 'Let a child run wild.' },
    hootle:   { name: 'Hootle',   stage: 'adult', how: 'Clever, and beautifully cared for.' },
    tinkit:   { name: 'Tinkit',   stage: 'adult', how: 'Clever, with a few rough edges.' },
    drakko:   { name: 'Drakko',   stage: 'adult', how: 'Fit, and beautifully cared for.' },
    bunbolt:  { name: 'Bunbolt',  stage: 'adult', how: 'Fit, with a few rough edges.' },
    petalyn:  { name: 'Petalyn',  stage: 'adult', how: 'Charming, and beautifully cared for.' },
    mewsy:    { name: 'Mewsy',    stage: 'adult', how: 'Charming, with a few rough edges.' },
    embrit:   { name: 'Embrit',   stage: 'adult', how: 'Wild at heart, but loved.' },
    gloop:    { name: 'Gloop',    stage: 'adult', how: 'Raised on junk food and neglect.' },
    mossback: { name: 'Mossback', stage: 'adult', how: 'Secret. It smells of fresh soil.' },
    noctip:   { name: 'Noctip',   stage: 'adult', how: 'Secret. It only knows you by moonlight.' },
    celesti:  { name: 'Celesti',  stage: 'adult', how: 'Secret. Good at everything, wanting for nothing.' },
  },

  // f: fullness, j: joy, w: weight, junk: feeds the wild side, h: health
  FOODS: {
    milk:     { name: 'Milk',          price: 4,  f: 18, j: 2,  w: 1, h: 2 },
    rice:     { name: 'Rice bowl',     price: 6,  f: 30, j: 1,  w: 1, h: 1 },
    apple:    { name: 'Apple',         price: 6,  f: 20, j: 4,  w: 0, h: 3 },
    carrot:   { name: 'Carrot',        price: 5,  f: 18, j: 1,  w: 0, h: 4 },
    berry:    { name: 'Strawberry',    price: 9,  f: 14, j: 9,  w: 0, h: 3 },
    corn:     { name: 'Corn',          price: 9,  f: 26, j: 4,  w: 1, h: 2 },
    fish:     { name: 'Grilled fish',  price: 14, f: 38, j: 4,  w: 1, h: 3 },
    sushi:    { name: 'Sushi',         price: 18, f: 30, j: 11, w: 1, h: 2 },
    ramen:    { name: 'Ramen',         price: 18, f: 44, j: 9,  w: 2, h: 0 },
    burger:   { name: 'Burger',        price: 14, f: 42, j: 10, w: 3, h: -1, junk: 2 },
    pizza:    { name: 'Pizza',         price: 14, f: 36, j: 12, w: 3, h: -1, junk: 2 },
    cookie:   { name: 'Cookie',        price: 5,  f: 7,  j: 9,  w: 2, h: -1, junk: 1 },
    cake:     { name: 'Cake',          price: 16, f: 16, j: 18, w: 4, h: -2, junk: 2 },
    icecream: { name: 'Ice cream',     price: 10, f: 9,  j: 15, w: 3, h: -1, junk: 2 },
    pumpkin:  { name: 'Pumpkin soup',  price: 24, f: 48, j: 8,  w: 1, h: 6 },
    star:     { name: 'Starfruit',     price: 45, f: 25, j: 25, w: 0, h: 15 },
  },

  CROPS: {
    carrot:  { name: 'Carrot',     price: 6,  hours: 3,  yield: 3 },
    berry:   { name: 'Strawberry', price: 12, hours: 6,  yield: 3 },
    corn:    { name: 'Corn',       price: 16, hours: 10, yield: 4 },
    pumpkin: { name: 'Pumpkin',    price: 30, hours: 20, yield: 3 },
    star:    { name: 'Starfruit',  price: 60, hours: 30, yield: 3 },
  },

  HATS: {
    bow: ['Ribbon', 40], flower: ['Daisy', 40], cap: ['Ball cap', 60], beanie: ['Beanie', 60], party: ['Party hat', 70],
    scarf: ['Scarf', 80], shades: ['Shades', 100], phones: ['Headphones', 130], santa: ['Festive hat', 130],
    wizard: ['Wizard hat', 180], crown: ['Crown', 400], halo: ['Halo', 600],
  },
  // [name, price, base colour, pattern colour, pattern]
  WALLS: {
    peach: ['Peach dots', 0, '#f6c9a8', '#f0b48e', 'dots'], mint: ['Mint stripes', 80, '#bfe3cd', '#a6d6ba', 'stripes'],
    sky: ['Cloud blue', 80, '#b8d8f0', '#d4e9f8', 'dots'], plum: ['Plum diamonds', 120, '#8a6a9e', '#9d7db0', 'diamond'],
    cocoa: ['Log cabin', 160, '#a9744f', '#8f5f3f', 'logs'], space: ['Deep space', 260, '#2c2a55', '#f4e9a0', 'stars'],
  },
  FLOORS: {
    oak: ['Oak boards', 0, '#c98f5c', '#b27a4b', 'boards'], grey: ['Ash boards', 60, '#a9a3ad', '#938c99', 'boards'],
    check: ['Checkerboard', 100, '#f1e6d8', '#e0776b', 'check'], grass: ['Indoor lawn', 140, '#8cc46b', '#76ad58', 'tufts'],
    cloud: ['Cloud floor', 260, '#dfe9fb', '#c6d6f2', 'tufts'],
  },
  TOYS: {
    ball: ['Bouncy ball', 0, 'Fling it. It gets brought back, sometimes.'],
    bubbles: ['Bubble wand', 40, 'Tap to blow bubbles.'],
    wand: ['Feather wand', 70, 'Drag it around and watch the chase.'],
  },

  TRICKS: ['sit', 'spin', 'jump', 'dance', 'roll', 'sing', 'flop', 'wave'],
  TRICK_NAMES: { sit: 'Sit', spin: 'Spin', jump: 'Jump', dance: 'Dance', roll: 'Roll over', sing: 'Sing', flop: 'Play dead', wave: 'Wave' },

  GAMES: {
    catch: ['Fruit Drop', 'fit', 'Slide to catch fruit. Dodge the thorns.'],
    hop: ['Cloud Hop', 'fit', 'Slide to steer from cloud to cloud.'],
    echo: ['Echo Song', 'smart', 'Listen, then repeat the tune.'],
    mind: ['Mind Reader', 'smart', 'Rock, paper, scissors. It learns how you think.'],
  },

  TRIPS: {
    park: ['Pocket Park', 20, 'child'], beach: ['Pixel Beach', 60, 'child'],
    woods: ['Whisper Woods', 180, 'teen'], ruins: ['Star Ruins', 480, 'adult'],
  },
  TRIP_TALES: {
    park: ['chased a pigeon and lost', 'shared a bench with a very old snail', 'went down the slide eleven times', 'made friends with a puddle'],
    beach: ['built a castle with a working moat', 'was gently defeated by a crab', 'found a shell that hums', 'buried itself and forgot where'],
    woods: ['followed a glowing moth for an hour', 'heard the trees telling jokes', 'napped inside a hollow log', 'out-stared an owl'],
    ruins: ['found a door drawn in starlight', 'read a wall and understood half of it', 'met its own echo', 'watched two moons rise'],
  },

  // Small treasures the pet finds and gives you: [name, what it says about it]
  KEEPSAKES: {
    button: ['A red button', 'It does not press anything.'], shell: ['A humming shell', 'You can hear the bath in it.'], plume: ['A blue feather', 'Dropped by somebody important.'], marble: ['A swirly marble', 'There is weather inside.'],
    key: ['A tiny key', 'It opens nothing. Yet.'], acorn: ['An acorn', 'Tree, some assembly required.'], bolt: ['A lost bolt', 'Something somewhere is wobbling.'], clover: ['A lucky clover', 'Four leaves. Counted twice.'],
    bell: ['A small bell', 'It rings when you smile.'], boat: ['A paper boat', 'Seaworthy in puddles.'], tooth: ['A baby tooth', 'Nobody is saying whose.'], domino: ['A domino', 'Its friends all fell over.'],
    pebble: ['A heart pebble', 'Heavier than it looks.'], ticket: ['Half a ticket', 'It was a very good show.'], moonrock: ['A bit of moon', 'Please do not tell the moon.'], fossil: ['A curly fossil', 'Older than you. Just about.'],
  },

  ACHIEVEMENTS: {
    seek: ['Found you', 'Win hide and seek 10 times', 50], keep: ['Magpie', 'Collect 12 keepsakes', 150],
    hatch: ['Hello, world', 'Hatch your first egg', 20], fed25: ['Head chef', 'Serve 25 meals', 30],
    trick1: ['Good listener', 'Teach a trick until it sticks', 40], trick5: ['Star pupil', 'Teach 5 tricks', 120],
    adult: ['All grown up', 'Raise an adult', 80], elder: ['Golden years', 'Raise an elder', 150],
    gen2: ['Family tree', 'Start generation 2', 80], gen5: ['Dynasty', 'Reach generation 5', 300],
    dex6: ['Naturalist', 'Discover 6 forms', 60], dex12: ['Curator', 'Discover 12 forms', 150], dex18: ['Complete Blipdex', 'Discover all 18 forms', 1000],
    potty: ['House trained', 'Reach the toilet in time 10 times', 50], harvest: ['Green thumb', 'Harvest 10 crops', 60],
    catch50: ['Butterfingers no more', 'Score 50 in Fruit Drop', 60], hop100: ['Cloud nine', 'Climb 100 in Cloud Hop', 60],
    echo8: ['Perfect pitch', 'Repeat an 8-note tune', 80], rare: ['One in forty', 'Raise a rare coat', 100],
    bond: ['Inseparable', 'Reach full bond', 100], walk: ['Walkies', 'Walk 10,000 steps together', 80],
  },
};
