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

  // What a strong trait looks like day to day: [low, high]. Shown in the check-up.
  NATURE: {
    energy: ['Ambles everywhere and naps on its feet', 'Hurries even when there is nowhere to go'], curious: ['Prefers things it already knows', 'Pokes at everything in the house'],
    cuddly: ['Happy with its own company and a good book', 'Comes over just to stand next to you'], tidy: ['Rolls in the mud on purpose', 'Sweeps up, and even cleans its own mess'],
    greedy: ['Takes one bite and thinks about it', 'Sneaks snacks when it thinks you are not looking'], brave: ['Hides behind its paws', 'Shows off muscles it does not have'],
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
    // Dishes cannot be bought, only cooked. clue: shown in the cookbook until you find it.
    pudding:  { name: 'Rice pudding',  dish: 1, f: 40, j: 10, w: 1, h: 3, clue: 'Two white things, one warm bowl.' },
    pie:      { name: 'Apple pie',     dish: 1, f: 34, j: 18, w: 2, h: 2, clue: 'Fruit under a crumbly biscuit lid.' },
    smoothie: { name: 'Berry smoothie', dish: 1, f: 26, j: 16, w: 0, h: 6, clue: 'Pink, cold and from a bottle.' },
    salad:    { name: 'Fruit salad',   dish: 1, f: 30, j: 12, w: 0, h: 8, clue: 'Two red fruits meet in a bowl.' },
    curry:    { name: 'Carrot curry',  dish: 1, f: 50, j: 11, w: 1, h: 6, clue: 'Something orange on something fluffy.' },
    tart:     { name: 'Berry tart',    dish: 1, f: 24, j: 20, w: 2, h: 1, clue: 'Garden jewels on a biscuit.' },
    popcorn:  { name: 'Sweet popcorn', dish: 1, f: 20, j: 22, w: 1, h: 0, clue: 'It jumps. Add a sweet crunch.' },
    chowder:  { name: 'Corn chowder',  dish: 1, f: 54, j: 12, w: 1, h: 6, clue: 'Yellow pearls by the sea.' },
    ccake:    { name: 'Carrot cake',   dish: 1, f: 30, j: 24, w: 3, h: 3, clue: 'A party with a vegetable at it.' },
    ppie:     { name: 'Pumpkin pie',   dish: 1, f: 48, j: 22, w: 2, h: 5, clue: 'The big orange one, baked in crumbs.' },
    sundae:   { name: 'Berry sundae',  dish: 1, f: 18, j: 28, w: 3, h: 0, clue: 'Freezing, with something red on top.' },
    sramen:   { name: 'Sea ramen',     dish: 1, f: 60, j: 18, w: 2, h: 5, clue: 'Noodles went swimming.' },
    stardust: { name: 'Stardust soup', dish: 1, f: 60, j: 36, w: 0, h: 25, clue: 'The rarest fruit, melted into the biggest.' },
    mush:     { name: 'Mystery mush',  dish: 1, f: 22, j: -2, w: 1, h: 0 },
  },

  // Two ingredients, in alphabetical order of their ids. Anything else comes out as mystery mush.
  RECIPES: { 'milk+rice': 'pudding', 'apple+cookie': 'pie', 'berry+milk': 'smoothie', 'apple+berry': 'salad', 'carrot+rice': 'curry', 'berry+cookie': 'tart', 'cookie+corn': 'popcorn', 'corn+fish': 'chowder', 'cake+carrot': 'ccake', 'cookie+pumpkin': 'ppie', 'berry+icecream': 'sundae', 'fish+ramen': 'sramen', 'pumpkin+star': 'stardust', 'fish+rice': 'sushi' },

  // Furniture. corner: living room, yard: garden (one of each at a time). rug and quilt are colours.
  DECOR: {
    corner: { tank: ['Fish tank', 140], record: ['Record player', 180], scope: ['Telescope', 220], tent: ['Blanket fort', 160] },
    yard: { birds: ['Bird house', 110], pond: ['Lily pond', 200], gnome: ['Garden gnome', 90], lantern: ['Star lantern', 0, 'story'] },
    rug: { teal: ['Lagoon rug', 0, 'teal', 'cream'], berry: ['Berry rug', 70, 'red', 'pink'], honey: ['Honey rug', 70, 'gold', 'cream'], night: ['Midnight rug', 120, 'purple', 'blue'] },
    quilt: { red: ['Star quilt', 0, 'red', 'yellow'], sea: ['Sea quilt', 70, 'blue', 'white'], moss: ['Meadow quilt', 70, 'leaf', 'cream'], plum: ['Dream quilt', 120, 'purple', 'pink'] },
  },

  // The long story. A page appears once its goal is met, at most one a day. {n} is the pet. p: where its star sits.
  STORY: [
    { t: 'The light', k: 'meals', n: 3, goal: 'Serve 3 meals', p: [.08, .62], x: 'The night before the egg turned up, something small and bright fell past your window. Everyone else said it was a plane. Planes do not land in phones.' },
    { t: 'Warm', k: 'bond', n: 25, goal: 'Reach a bond of 25', p: [.24, .34], x: '{n} hums when it thinks you are not listening. It is always the same five notes. You are fairly sure you never taught it that.' },
    { t: 'Roots', k: 'harvest', n: 1, goal: 'Harvest something', p: [.4, .5], x: 'There was a button of smooth glass in the garden bed, still warm, from long before you ever dug there. {n} was not surprised at all.' },
    { t: 'Blinking', k: 'games', n: 8, goal: 'Play 8 games', p: [.5, .18], x: 'You found {n} at the window, blinking at the sky. On, off, on. You were about to say something kind about it. Then one of the stars blinked back.' },
    { t: 'The leaf', k: 'trips', n: 1, goal: 'Come home from a trip', p: [.6, .5], x: '{n} came home with a map drawn on a leaf. Your street is on it. So is your window. The leaf is hundreds of years old.' },
    { t: 'The old recipe', k: 'dishes', n: 3, goal: 'Discover 3 dishes', p: [.77, .32], x: '{n} stirred the pot backwards, the way nobody does, and the steam folded itself into the shape of a door. It was only there for a second. It smelled like somebody else\'s home.' },
    { t: 'Five notes', k: 'tricks', n: 1, goal: 'Teach a trick until it sticks', p: [.92, .6], x: 'Tonight the five notes came from outside. Very far up, very faint. Four of them, and then a pause. {n} sang the last one.' },
    { t: 'The question', k: 'stage', n: 2, goal: 'Raise a teenager', p: [.7, .84], x: 'The light came down as far as the garden fence. It had one question, and it was not for you. {n} thought about it for a long time, holding on to your finger with both hands.' },
    { t: 'Home', k: 'bond', n: 80, goal: 'Reach a bond of 80', p: [.32, .84], x: '{n} answered in five notes, and at last you know what they mean. "I am already there." The light left a lantern by the fence, so they can always find your window. It is never quite dark in the garden now.' },
  ],

  // Days of the year when something is different. d: [month, day], hat: a present the first time.
  FESTIVALS: [
    { id: 'newyear', name: 'New Year', d: [[12, 31], [1, 1]], hat: 'party', food: ['cake', 1], c: ['#ffc145', '#8fd3ff', '#ff9ec0'], say: 'There are fireworks in the garden after dark. Tap the sky to launch your own!' },
    { id: 'hearts', name: 'Hearts Day', d: [[2, 14]], hat: 'bow', food: ['berry', 3], c: ['#ff5f7e', '#ffc0d6'], say: 'A whole day for being fond of each other.' },
    { id: 'bloom', name: 'Blossom Day', d: [[3, 20]], hat: 'flower', food: ['berry', 2], c: ['#ff9ec0', '#b6e487'], say: 'Spring is here. The garden smells wonderful.' },
    { id: 'sun', name: 'Midsummer', d: [[6, 21]], hat: 'shades', food: ['icecream', 2], c: ['#ffc145', '#ff8a5e'], say: 'The longest day of the year. Plenty of time to play.' },
    { id: 'spooky', name: 'Pumpkin Night', d: [[10, 31]], hat: 'wizard', food: ['pumpkin', 2], c: ['#ff8a3c', '#6d4a92'], say: 'Everything is allowed to be a little bit spooky.' },
    { id: 'feast', name: 'Winter Feast', d: [[12, 24], [12, 25], [12, 26]], hat: 'santa', food: ['cookie', 3], c: ['#e0605e', '#77b574', '#fff3dc'], say: 'Warm lights, cold noses and far too much to eat.' },
  ],

  // Halfway through a trip a postcard asks what to do. Each choice leans on one trait.
  POSTCARDS: {
    park: [['A goose is guarding the path.', ['Be brave', 'brave', 'The goose bowed. The path was full of coins.', 'The goose won. It always does.'], ['Offer a snack', 'cuddly', 'The goose is a friend now and gave me a present.', 'The goose ate the snack and my dignity.']], ['There is a shiny thing in the pond.', ['Fish it out', 'curious', 'It was treasure!', 'It was a spoon. I am wet.'], ['Ask a duck', 'cuddly', 'The duck dived for me. What a duck.', 'The duck pretended not to hear.']]],
    beach: [['The tide left a cave open.', ['Go inside', 'brave', 'A crab was giving things away!', 'It was dark. I sang to myself.'], ['Look from outside', 'curious', 'I spotted something behind a rock.', 'Mostly rocks.']], ['A sandcastle contest!', ['Build it tall', 'energy', 'First prize! They clapped.', 'It fell on the judge.'], ['Build it neat', 'tidy', 'Prettiest castle on the beach.', 'A wave had other plans.']]],
    woods: [['A light is blinking between the trees.', ['Follow it', 'curious', 'Fireflies! They showed me a secret place.', 'It was my own reflection.'], ['Stay on the path', 'tidy', 'The path had presents on it. Sensible path.', 'The path went in a circle.']], ['Someone is humming in a hollow log.', ['Hum along', 'cuddly', 'We did a whole concert. They paid me!', 'They stopped humming.'], ['Knock politely', 'brave', 'A badger in slippers gave me lunch.', 'Nobody was home. The log hums.']]],
    ruins: [['A stone door has two handles.', ['The gold one', 'greedy', 'Coins came out. So many coins.', 'It was painted on.'], ['The plain one', 'curious', 'A room full of stars, and something for you.', 'A broom cupboard. An ancient one.']], ['A statue asks: what is the best thing in the world?', ['Say soup', 'greedy', 'CORRECT, said the statue.', 'The statue prefers stew.'], ['Say home', 'cuddly', 'The statue cried a little and gave me a gift.', 'The statue said that was sweet. That was all.']]],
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
    beat: ['Beat Bop', 'charm', 'Tap in time. Your taps play the tune.'],
    mind: ['Mind Reader', 'smart', 'Rock, paper, scissors. It learns how you think.'],
  },

  // Creatures met on walks: [name, place, when, what the field notes say]
  WILD: {
    duck: ['Duck', 'park', 'any', 'Has opinions about bread.'], snail: ['Snail', 'park', 'any', 'Left yesterday. Nearly there.'], squirrel: ['Squirrel', 'park', 'day', 'Forgets where it put everything.'], hedgehog: ['Hedgehog', 'park', 'night', 'Loves a cuddle. Nobody else does.'],
    crab: ['Crab', 'beach', 'any', 'Goes sideways, even in arguments.'], gull: ['Gull', 'beach', 'day', 'Wanted for chip theft.'], turtle: ['Turtle', 'beach', 'night', 'Comes ashore when it is quiet.'], seal: ['Seal', 'beach', 'any', 'Claps at its own jokes.'],
    fox: ['Fox', 'woods', 'any', 'Has read every book about you.'], owl: ['Owl', 'woods', 'night', 'Asks the same question all night.'], frog: ['Frog', 'woods', 'any', 'Practising for the choir.'], deer: ['Deer', 'woods', 'day', 'Was never here. You saw nothing.'],
    lizard: ['Lizard', 'ruins', 'day', 'Sunbathing since the third century.'], bat: ['Bat', 'ruins', 'night', 'Hangs around.'], golem: ['Little golem', 'ruins', 'any', 'Guards something. Forgot what.'], comet: ['Comet cat', 'ruins', 'night', 'Knows where your pet came from.'],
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
    wise: ['Good question', 'Answer 6 big questions', 60], tales: ['Once upon a time', 'Hear 5 stories from an elder', 80], farewell: ['Star light', 'Say a proper goodbye', 100], catcher: ['Safe pair of paws', 'Catch 10 dropped snacks', 60], poke: ['Curious fingers', 'Find 25 house secrets', 100], photo: ['Say cheese', 'Take 5 booth photos', 60], wild: ['Field friend', 'Befriend 8 wild creatures', 120], mates: ['Two peas', 'Two pets become best friends', 100], story: ['Already there', 'Finish the star map', 200], seek: ['Found you', 'Win hide and seek 10 times', 50], keep: ['Magpie', 'Collect 12 keepsakes', 150], cook: ['Secret recipe', 'Discover 7 dishes', 100], beat: ['In the groove', 'Score 80 in Beat Bop', 80],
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
