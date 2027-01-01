// All game content lives here. Balance numbers for the life simulation are in sim.js.
globalThis.DATA = {
  VERSION: ['1.30', 31],   // filled in by pet/tools/stamp.mjs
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
    tomato:   { name: 'Tomato',        price: 7,  f: 16, j: 4,  w: 0, h: 4 },
    potato:   { name: 'Baked potato',  price: 8,  f: 34, j: 3,  w: 1, h: 2 },
    lemon:    { name: 'Lemon',         price: 11, f: 8,  j: 6,  w: 0, h: 5 },
    melon:    { name: 'Watermelon',    price: 20, f: 28, j: 13, w: 0, h: 5 },
    // Dishes cannot be bought, only cooked. clue: shown in the cookbook until you find it.
    pudding:  { name: 'Rice pudding',  dish: 1, f: 40, j: 10, w: 1, h: 3, clue: 'Two white things, one warm bowl.' },
    pie:      { name: 'Apple pie',     dish: 1, f: 34, j: 18, w: 2, h: 2, clue: 'Fruit under a crumbly biscuit lid.' },
    smoothie: { name: 'Berry smoothie', dish: 1, f: 26, j: 16, w: 0, h: 6, clue: 'Pink, cold and from a bottle.' },
    salad:    { name: 'Fruit salad',   dish: 1, f: 30, j: 12, w: 0, h: 8, clue: 'Two red fruits meet in a bowl.' },
    curry:    { name: 'Carrot curry',  dish: 1, f: 50, j: 11, w: 1, h: 6, clue: 'Something orange on something fluffy.' },
    tart:     { name: 'Berry tart',    dish: 1, f: 24, j: 20, w: 2, h: 1, clue: 'Garden jewels on a biscuit.' },
    popcorn:  { name: 'Sweet popcorn', dish: 1, f: 20, j: 22, w: 1, h: 0, clue: 'It jumps. Add a sweet crunch.' },
    chowder:  { name: 'Corn chowder',  dish: 1, f: 54, j: 12, w: 1, h: 6, clue: 'Yellow pearls by the sea.' },
    stew:     { name: 'Garden stew',   dish: 1, f: 52, j: 10, w: 1, h: 8, clue: 'One red, one from under the ground, one big pot.' },
    soup:     { name: 'Potato soup',   dish: 1, f: 46, j: 9,  w: 1, h: 5, clue: 'Something floury in something white.' },
    chips:    { name: 'Fish and chips', dish: 1, f: 56, j: 18, w: 3, h: 0, clue: 'Best by the sea, out of paper.' },
    pasta:    { name: 'Tomato noodles', dish: 1, f: 48, j: 16, w: 1, h: 4, clue: 'Long, slurpy and now bright red.' },
    ppizza:   { name: 'Party pizza',   dish: 1, f: 44, j: 24, w: 3, h: 1, clue: 'It already had sauce. It wants more.' },
    sorbet:   { name: 'Lemon sorbet',  dish: 1, f: 16, j: 22, w: 1, h: 2, clue: 'Cold meets sour.' },
    lcake:    { name: 'Lemon drizzle', dish: 1, f: 26, j: 25, w: 3, h: 1, clue: 'A cake that makes you squint.' },
    punch:    { name: 'Melon punch',   dish: 1, f: 24, j: 20, w: 0, h: 8, clue: 'Two pink things, one big bowl, one straw.' },
    starade:  { name: 'Star lemonade', dish: 1, f: 22, j: 30, w: 0, h: 14, clue: 'Sour, and from very far away.' },
    ccake:    { name: 'Carrot cake',   dish: 1, f: 30, j: 24, w: 3, h: 3, clue: 'A party with a vegetable at it.' },
    ppie:     { name: 'Pumpkin pie',   dish: 1, f: 48, j: 22, w: 2, h: 5, clue: 'The big orange one, baked in crumbs.' },
    sundae:   { name: 'Berry sundae',  dish: 1, f: 18, j: 28, w: 3, h: 0, clue: 'Freezing, with something red on top.' },
    sramen:   { name: 'Sea ramen',     dish: 1, f: 60, j: 18, w: 2, h: 5, clue: 'Noodles went swimming.' },
    stardust: { name: 'Stardust soup', dish: 1, f: 60, j: 36, w: 0, h: 25, clue: 'The rarest fruit, melted into the biggest.' },
    mush:     { name: 'Mystery mush',  dish: 1, f: 22, j: -2, w: 1, h: 0 },
  },

  // Two ingredients, in alphabetical order of their ids. Anything else comes out as mystery mush.
  RECIPES: { 'milk+rice': 'pudding', 'apple+cookie': 'pie', 'berry+milk': 'smoothie', 'apple+berry': 'salad', 'carrot+rice': 'curry', 'berry+cookie': 'tart', 'cookie+corn': 'popcorn', 'corn+fish': 'chowder', 'cake+carrot': 'ccake', 'cookie+pumpkin': 'ppie', 'berry+icecream': 'sundae', 'fish+ramen': 'sramen', 'pumpkin+star': 'stardust', 'fish+rice': 'sushi', 'potato+tomato': 'stew', 'milk+potato': 'soup', 'fish+potato': 'chips', 'ramen+tomato': 'pasta', 'pizza+tomato': 'ppizza', 'icecream+lemon': 'sorbet', 'cake+lemon': 'lcake', 'berry+melon': 'punch', 'lemon+star': 'starade' },

  // Furniture. corner: living room, yard: garden (one of each at a time). rug and quilt are colours.
  // What can be changed in each room. A room's own walls and floor start out as they always were.
  ROOMSET: { living: ['wall', 'floor', 'rug', 'corner', 'curtain', 'cabinet'], kitchen: ['wall_kitchen', 'floor_kitchen', 'fridge', 'counter', 'kmat'], bath: ['wall_bath', 'floor_bath', 'tub', 'tubtoy', 'loo', 'bmat'], bedroom: ['wall_bedroom', 'floor_bedroom', 'bed', 'quilt', 'lamp', 'poster', 'nest'], garden: ['yard', 'fence'] },
  SETNAME: { wall: 'Walls', floor: 'Floor', rug: 'Rug', corner: 'Corner', curtain: 'Curtains', cabinet: 'Cabinet', fridge: 'Fridge', counter: 'Units', kmat: 'Mat', tub: 'Bath', tubtoy: 'Bath toy', loo: 'Toilet', bmat: 'Mat', bed: 'Bed', quilt: 'Quilt', lamp: 'Lamp', poster: 'Poster', nest: 'Little bed', yard: 'By the fence', fence: 'Fence' },
  DECOR: {
    corner: { tank: ['Fish tank', 140], record: ['Record player', 180], scope: ['Telescope', 220], tent: ['Blanket fort', 160], piano: ['Little piano', 260], arcade: ['Arcade machine', 340], clock: ['Grandfather clock', 200], gum: ['Gumball machine', 150] },
    yard: { birds: ['Bird house', 110], pond: ['Lily pond', 200], gnome: ['Garden gnome', 90], bouncer: ['Trampoline', 240], fire: ['Campfire', 170], crow: ['Scarecrow', 120], lantern: ['Star lantern', 0, 'story'] },
    curtain: { red: ['Red curtains', 0, '#e0605e'], sky: ['Sky curtains', 50, '#5aa9dc'], moss: ['Moss curtains', 50, '#6fae62'], gold: ['Gold curtains', 60, '#f3b13f'], plum: ['Plum curtains', 60, '#8a6a9e'], pink: ['Pink curtains', 60, '#f0a0b8'] },
    cabinet: { oak: ['Oak cabinet', 0, '#c07a4a'], white: ['White cabinet', 90, '#efe6da'], teal: ['Teal cabinet', 90, '#4fa9a0'], red: ['Red cabinet', 90, '#d25b55'], night: ['Midnight cabinet', 110, '#4b4a7a'] },
    fridge: { mint: ['Mint fridge', 0, '#7cc7bd'], red: ['Retro red fridge', 120, '#d95a55'], cream: ['Cream fridge', 100, '#f1e2bd'], steel: ['Steel fridge', 160, '#aab4c4'], pink: ['Pink fridge', 120, '#f0a3b8'], night: ['Black fridge', 150, '#4a4660'] },
    counter: { oak: ['Oak units', 0, '#c07a4a'], white: ['White units', 110, '#e9e1d6'], sage: ['Sage units', 110, '#86a986'], navy: ['Navy units', 130, '#4d6399'], coral: ['Coral units', 130, '#e88371'] },
    kmat: { honey: ['Honey mat', 0, 'orange', 'cream'], teal: ['Teal mat', 50, 'teal', 'white'], berry: ['Berry mat', 50, 'red', 'pink'], blue: ['Blue mat', 50, 'blue', 'white'] },
    tub: { white: ['White bath', 0], pink: ['Pink bath', 140], barrel: ['Wooden tub', 160], copper: ['Copper bath', 220], rock: ['Hot spring', 260], swan: ['Swan bath', 380] },
    tubtoy: { duck: ['Rubber duck', 0], boat: ['Tug boat', 60, 'Toot toot. All aboard.'], whale: ['Whale', 90, 'It squirted me. On purpose.'], octo: ['Octopus', 90, 'Eight arms and it still will not wash my back.'], croc: ['Crocodile', 100, 'We have an agreement. It has the taps end.'], sub: ['Submarine', 120, 'Down periscope!'] },
    loo: { white: ['White toilet', 0, 'white'], pink: ['Pink toilet', 80, 'pink'], blue: ['Blue toilet', 80, 'blue'], black: ['Black toilet', 110, 'dark'], gold: ['Golden throne', 500, 'gold'] },
    bmat: { blue: ['Blue bath mat', 0, 'blue', 'white'], pink: ['Pink bath mat', 50, 'pink', 'white'], leaf: ['Leaf bath mat', 50, 'leaf', 'cream'], gold: ['Sunny bath mat', 50, 'yellow', 'white'] },
    bed: { oak: ['Oak bed', 0, 'brown'], white: ['White bed', 120, 'white', 'ball'], blue: ['Sailor bed', 140, 'blue', 'ball'], pink: ['Heart bed', 180, 'pink', 'heart'], racer: ['Racing car bed', 280, 'red', 'racer'], royal: ['Royal bed', 420, 'gold', 'star'] },
    nest: { basket: ['Cosy basket', 0], slipper: ['Giant slipper', 80], boat: ['Little boat', 130], tent: ['Tiny tent', 120], mush: ['Mushroom house', 190], castle: ['Tiny castle', 320] },
    lamp: { sun: ['Sunny lamp', 0, 'yellow'], pink: ['Pink lamp', 60, 'pink'], teal: ['Teal lamp', 60, 'teal'], mush: ['Mushroom lamp', 130, 'red', 1], moon: ['Moon lamp', 160, 'cream', 2] },
    poster: { star: ['Star poster', 0, 'star', '#2c2a55'], love: ['Heart poster', 50, 'love', '#fbd0d8', 'I drew that heart myself. Do not check.'], music: ['Band poster', 60, 'music', '#ffe08a', 'That is my favourite band. They are called Soup Tragedy.'], fish: ['Fish poster', 60, 'fish', '#8fd0dc', 'I named it Kevin.'], cake: ['Cake poster', 60, 'cake', '#fff3dc', 'I look at it when I cannot sleep. It does not help.'], trip: ['Travel poster', 80, 'trip', '#b6e487', 'One day. With snacks.'] },
    fence: { white: ['Picket fence', 0, '#f7ead2', '#cdb796'], wood: ['Wooden fence', 80, '#b57a4c', '#8c5a36'], blue: ['Blue fence', 90, '#8fc4e8', '#6a9fc6'], pink: ['Pink fence', 90, '#f6b3c4', '#d98aa0'], rainbow: ['Rainbow fence', 200, 'rainbow', '#cdb796'] },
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
    { id: 'feast', name: 'Christmas', d: [[12, 24], [12, 25], [12, 26]], hat: 'santa', food: ['cookie', 3], c: ['#e0605e', '#77b574', '#fff3dc'], say: 'Warm lights, cold noses and far too much to eat.' },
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
    tomato:  { name: 'Tomato',     price: 9,  hours: 5,  yield: 4 },
    potato:  { name: 'Potato',     price: 11, hours: 8,  yield: 4 },
    corn:    { name: 'Corn',       price: 16, hours: 10, yield: 4 },
    lemon:   { name: 'Lemon',      price: 18, hours: 12, yield: 4 },
    melon:   { name: 'Watermelon', price: 26, hours: 16, yield: 3 },
    pumpkin: { name: 'Pumpkin',    price: 30, hours: 20, yield: 3 },
    star:    { name: 'Starfruit',  price: 60, hours: 30, yield: 3 },
  },

  // Clothes: [name, price, where it goes, which ages can wear it]. One thing per place, so nothing overlaps.
  HATS: {
    bow: ['Ribbon', 40], flower: ['Daisy', 40], cap: ['Ball cap', 60], beanie: ['Beanie', 60], party: ['Party hat', 70], straw: ['Straw hat', 80], beret: ['Beret', 80], chef: ['Chef hat', 90], phones: ['Headphones', 130], santa: ['Festive hat', 130],
    pirate: ['Pirate hat', 160], viking: ['Viking helmet', 170], wizard: ['Wizard hat', 180], crown: ['Crown', 400], halo: ['Halo', 600],
    bonnet: ['Baby bonnet', 30, 'head', ['baby']], propeller: ['Propeller cap', 0, 'head', ['child']], mohawk: ['Mohawk', 90, 'head', ['teen']], band: ['Headband', 0, 'head', ['teen']], topper: ['Top hat', 150, 'head', ['adult', 'elder']], flatcap: ['Flat cap', 80, 'head', ['elder']],
    glasses: ['Glasses', 50, 'face'], shades: ['Shades', 100, 'face'], hearts: ['Heart glasses', 110, 'face'], patch: ['Eye patch', 60, 'face'], nose: ['Clown nose', 40, 'face'], dummy: ['Dummy', 25, 'face', ['baby']], tache: ['Moustache', 70, 'face', ['adult']], monocle: ['Monocle', 90, 'face', ['adult', 'elder']], halfmoon: ['Reading glasses', 50, 'face', ['elder']],
    scarf: ['Scarf', 80, 'neck'], bowtie: ['Bow tie', 50, 'neck'], collar: ['Bell collar', 60, 'neck'], medal: ['Gold medal', 140, 'neck'], pearls: ['Pearls', 160, 'neck'], cape: ['Hero cape', 150, 'neck'], bib: ['Bib', 25, 'neck', ['baby']], tie: ['Tie', 0, 'neck', ['adult']],
    tee: ['T-shirt', 60, 'body'], stripes: ['Striped jumper', 80, 'body'], dungarees: ['Dungarees', 90, 'body'], tutu: ['Tutu', 90, 'body'], nappy: ['Nappy', 0, 'body', ['baby']], hero: ['Star shirt', 100, 'body', ['child', 'teen']], jacket: ['Cool jacket', 140, 'body', ['teen', 'adult']], waistcoat: ['Waistcoat', 120, 'body', ['adult', 'elder']], cardigan: ['Cardigan', 80, 'body', ['elder']],
    gloves: ['Gloves', 50, 'hands'], mittens: ['Mittens', 50, 'hands'], boxing: ['Boxing gloves', 110, 'hands'],
    rattle: ['Rattle', 20, 'hold', ['baby']], lolly: ['Giant lolly', 40, 'hold'], balloon: ['Balloon', 50, 'hold'], brolly: ['Umbrella', 90, 'hold'], sword: ['Toy sword', 80, 'hold', ['child', 'teen']], board: ['Skateboard', 130, 'hold', ['teen']], bag: ['Briefcase', 90, 'hold', ['adult']], mug: ['Big mug', 40, 'hold', ['adult', 'elder']], cane: ['Walking stick', 0, 'hold', ['elder']],
  },
  SLOTS: { head: ['hat', 'Head'], face: ['face', 'Face'], neck: ['neck', 'Neck'], body: ['body', 'Body'], hands: ['hands', 'Hands'], hold: ['hold', 'Carry'] },
  // What can be dyed, and the colour it starts out in.
  DYE: { bow: 'red', cap: 'blue', beanie: 'teal', party: 'purple', beret: 'red', phones: 'red', santa: 'red', wizard: 'purple', bonnet: 'pink', propeller: 'red', mohawk: 'pink', band: 'red', topper: 'dark', flatcap: 'brown', glasses: 'dark', shades: 'dark', hearts: 'pink', dummy: 'teal', tache: 'brown', scarf: 'red', bowtie: 'red', collar: 'blue', cape: 'red', bib: 'yellow', tie: 'blue', tee: 'teal', stripes: 'red', dungarees: 'blue', tutu: 'pink', nappy: 'white', hero: 'blue', jacket: 'dark', waistcoat: 'green', cardigan: 'purple', gloves: 'red', mittens: 'teal', boxing: 'red', rattle: 'yellow', lolly: 'pink', balloon: 'red', brolly: 'blue', board: 'teal', mug: 'white' },
  DYES: ['red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple', 'pink', 'white', 'dark'],
  AGEWEAR: { baby: 'nappy', child: 'propeller', teen: 'band', adult: 'tie', elder: 'cane' },
  WALLS: {
    peach: ['Peach dots', 0, '#f6c9a8', '#f0b48e', 'dots'], mint: ['Mint stripes', 80, '#bfe3cd', '#a6d6ba', 'stripes'],
    sky: ['Cloud blue', 80, '#b8d8f0', '#d4e9f8', 'dots'], plum: ['Plum diamonds', 120, '#8a6a9e', '#9d7db0', 'diamond'],
rose: ['Rose hearts', 90, '#f7c4cf', '#ef9fb2', 'hearts'], lemon: ['Lemon check', 90, '#fbe7a1', '#f5d56d', 'gingham'],
    sea: ['Ocean waves', 110, '#8fd0dc', '#6fb7c9', 'waves'], moss: ['Forest green', 90, '#86b08a', '#739c78', 'stripes'], cherry: ['Cherry red', 100, '#cf6a62', '#bd564f', 'diamond'], navy: ['Midnight blue', 110, '#4b5d96', '#5a6da8', 'dots'], tile: ['White tiles', 90, '#eef3f5', '#c9d8de', 'tiles'], coral: ['Coral tiles', 110, '#f4a58c', '#fbd0bf', 'tiles'],
    night: ['Soft black', 120, '#44405a', '#514c6a', 'stripes'], confetti: ['Confetti', 150, '#fff3dc', '#e0605e', 'confetti'],
    cocoa: ['Log cabin', 160, '#a9744f', '#8f5f3f', 'logs'], space: ['Deep space', 260, '#2c2a55', '#f4e9a0', 'stars'],
  },
  FLOORS: {
    oak: ['Oak boards', 0, '#c98f5c', '#b27a4b', 'boards'], grey: ['Ash boards', 60, '#a9a3ad', '#938c99', 'boards'],
    check: ['Checkerboard', 100, '#f1e6d8', '#e0776b', 'check'], grass: ['Indoor lawn', 140, '#8cc46b', '#76ad58', 'tufts'],
white: ['White boards', 80, '#e8e0d6', '#d3c8bb', 'boards'], dark: ['Dark walnut', 90, '#7d5540', '#694534', 'boards'], pinkc: ['Candy check', 100, '#fbe3e8', '#f09ab0', 'check'], bluec: ['Blue check', 100, '#e9f4f8', '#6fa9d8', 'check'], sand: ['Beach sand', 140, '#efd9a3', '#dcc083', 'tufts'],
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

  // The housemate: what it may ask for each day, and what it can learn to do.
  WANTS: { fetch: ['ball', 'wants to play fetch'], cups: ['games', 'wants to hide under a box'], snack: ['food', 'would like a snack from you'], cuddle: ['love', 'wants a tickle'], trick: ['train', 'wants to learn something'] },
  MATE_TRICKS: { roll: 'Roly-poly', spin: 'Twirl', jump: 'Big hops', dance: 'Wiggle dance', flex: 'Strong pose', faces: 'Silly faces' },
  // What earns one, two and three stars.
  STARS: { catch: [25, 60, 110], hop: [60, 130, 230], echo: [5, 8, 12], beat: [70, 120, 180], mind: [3, 5, 6] },

  // ---- the village. home: where they stand. hours: when they are about. likes: best presents. perk: what a good friend gives you. ----
  // What a grown-up wants to be. Each answer to a bad day: [button, what it says back, trait, how much, what it will remember you said].
  CALLS: (() => {
    const FOOD = { fish: 'Fish', berry: 'Berries', cake: 'Cake', corn: 'Corn', apple: 'Apple', carrot: 'Carrot', tomato: 'Tomato', cookie: 'Cookie' }, MOVES = { spin: 'Spin', jump: 'Leap', sway: 'Sway', flex: 'Strong pose', faces: 'Silly faces', roll: 'Roll', topple: 'Fall over nicely', wave: 'Big wave' };
    return {
      paint: { name: 'Painter', icon: 'c-paint', like: ['curious', 1], why: 'The fridge door is not big enough any more.', yes: 'I will need a very small hat and a lot of blue.', end: 'They looked at my pictures. All of them looked!', work: 'a picture', again: ['Ta-da. Same as before, but with feeling.', 'I see something new in it every time. I made it, and still.', 'The secret is the last bit of blue.'],
        parts: [['Paint what?', { sun: 'The sun', moon: 'The moon', you: 'You', flower: 'A flower', fish: 'A fish', house: 'Our house' }], ['In which colours?', { warm: 'Warm', cool: 'Cool', candy: 'Sweets', night: 'Night' }], ['How?', { neat: 'Neatly', dots: 'With dots', wild: 'Wildly' }]],
        made: ['It is a bit wobbly. So am I. I love it.', 'Look, the edges are where I put them!', 'I did not know I could do that. Did you?'], doubt: ['I painted a horse. Fern said "nice potato". I am never painting again.', [['Potatoes are hard to paint', 'They ARE hard. It was a very good potato.', 'brave', 4, 'I painted a very good potato'], ['Paint it again tomorrow', 'Tomorrow. Yes. With longer legs.', 'curious', 4, 'you can always paint it again tomorrow'], ['I would hang it up', 'You would? Where? ... I will get a nail.', 'cuddly', 5, 'you would hang up even my bad horse']]] },
      music: { name: 'Musician', icon: 'c-music', like: ['energy', 1], why: 'There is a tune in my head and it wants to come out.', yes: 'One, two, three, four! That is the hard part done.', end: 'They hummed it on the way home. MY tune!', work: 'a tune', again: ['Thank you. I am here all week. I live here.', 'I added a tiny bit in the middle. Did you hear?', 'That one goes out to you.'],
        parts: [['Play it on', { guitar: 'Guitar', piano: 'Piano', bells: 'Bells' }], ['How fast?', { slow: 'Slow', steady: 'Steady', bouncy: 'Bouncy' }], ['It is about', { rain: 'Rain', soup: 'Soup', you: 'You', tuesday: 'Tuesday', stars: 'Stars' }]],
        made: ['Some of those notes were even on purpose.', 'My paws knew where to go. I only watched.', 'I played it, and the room went quiet. In a good way.'], doubt: ['I played for the birds. They left. All of them. One looked back and shook its head.', [['Birds are jealous', 'Of course. They only have the one song.', 'brave', 4, 'the birds were only jealous'], ['Play it for me', 'Just for you? That is the best audience. You cannot fly.', 'cuddly', 5, 'you would always be my audience'], ['Slow down and listen', 'Slower... Oh. There it is. It was hiding.', 'energy', -4, 'when it goes wrong, slow down and listen']]] },
      cook: { name: 'Cook', icon: 'c-cook', like: ['greedy', 1], why: 'I think about lunch all day anyway. I may as well be paid.', yes: 'First rule of the kitchen: the cook tastes everything. Twice.', end: 'They licked the plates. Bruno licked the table!', work: 'a dish', again: ['Fresh from the pan. I saved you the burnt bit, it is the best bit.', 'A pinch of this. A lot of that.', 'You have to say mmm. It is the law.'],
        parts: [['First', FOOD], ['Then', FOOD], ['And a bit of', FOOD]], made: ['It is crunchy. It should not be crunchy. I like it.', 'It tastes like I meant it to!', 'I cried into it a little. That was the missing thing.'], doubt: ['I made soup. It bounced.', [['Bouncy soup is new', 'NEW. Yes. I am not bad, I am early.', 'curious', 5, 'my soup was not bad, it was early'], ['We have all made that soup', 'You too? I feel better. Did yours bounce far?', 'cuddly', 5, 'you once made bouncy soup too'], ['Taste as you go', 'But then there is none left. ... Small tastes. Fine.', 'tidy', 4, 'cooks should taste as they go, in small tastes']]] },
      build: { name: 'Inventor', icon: 'c-build', like: ['tidy', -1], why: 'Everything in this house could have one more wheel.', yes: 'Stand back. Further. That is probably enough.', end: 'It WORKED! In front of everybody! On purpose!', work: 'a machine', again: ['It is meant to make that noise.', 'Nobody knows what it is for. That is why it is special.', 'I tightened one thing and loosened another.'],
        parts: [['Start with', { box: 'A box', teapot: 'A teapot', boot: 'A boot', clock: 'A clock' }], ['Give it', { legs: 'Legs', wheels: 'Wheels', wings: 'Wings', spring: 'A spring' }], ['It makes', { bubbles: 'Bubbles', toast: 'Crumbs', music: 'Music', sparks: 'Sparks' }]],
        made: ['It fell apart twice. Now it only falls apart once.', 'I had no screws left over. Well. Four.', 'I do not want to boast, but it has a lever.'], doubt: ['It exploded. Only a little. But it exploded in front of the postman.', [['What did you learn?', 'That the postman can jump. And about the spring.', 'curious', 5, 'every explosion teaches you something'], ['Is everybody all right?', 'Yes. Thank you for asking that first.', 'cuddly', 5, 'the first question is whether everybody is all right'], ['Build it stronger', 'STRONGER. Where is my second hammer?', 'brave', 5, 'when it breaks you build it stronger']]] },
      dance: { name: 'Dancer', icon: 'c-dance', like: ['brave', 1], why: 'My feet have been doing it without asking me.', yes: 'I shall need the whole rug.', end: 'I fell over in the middle and they thought it was ART!', work: 'a dance', again: ['And bow. You can clap now.', 'My left foot improvised.', 'I did the whole thing and only hit the lamp once.'],
        parts: [['It opens with', MOVES], ['Then', MOVES], ['And ends with', MOVES]], made: ['I went left when I meant right. Nobody died.', 'I counted to eight and it was still me!', 'For a moment there, I did not weigh anything.'], doubt: ['I saw myself in the window. I look like a sack of turnips falling down stairs.', [['I love that sack', 'You are supposed to say "what sack". ... Thank you.', 'cuddly', 5, 'you loved the sack of turnips'], ['Dance with your eyes shut', 'Oh. OH. It is much better in here.', 'brave', 4, 'dancing is better with your eyes shut'], ['Stairs are difficult', 'They are! Nobody talks about it!', 'energy', 3, 'stairs are difficult for everybody']]] },
    };
  })(),
  TOWN: {
    crumb: { name: 'Mrs Crumb', job: 'Baker', sp: 'bunbolt', g: { coat: 0, accent: 3, pattern: 1, eye: 2, size: 2, pitch: 5, id: 901 }, stage: 'adult', wear: ['chef', 'scarf:white'], home: 190, hours: [7, 21], likes: ['berry', 'milk'], perk: 'chef', about: 'Up at four, asleep by nine, covered in flour in between.',
      lines: ['Smell that? That is Tuesday\'s bread. It is always Tuesday\'s bread.', 'I name every loaf. It makes selling them very hard.', 'The secret is butter. The other secret is more butter.', 'A bun is just a cake that went to school.', 'I once dropped a tray of forty tarts. The pigeons still salute me.'],
      story: ['I came here with one oven and a cat. The cat did most of the talking.', 'My first loaf was so hard that Old Tock used it as a doorstop. He still does. Do not tell him I know.'] },
    stitch: { name: 'Monsieur Stitch', job: 'Tailor', sp: 'mewsy', g: { coat: 6, accent: 9, pattern: 2, eye: 4, size: 0, pitch: 7, id: 902 }, stage: 'adult', wear: ['waistcoat', 'monocle', 'bowtie'], home: 350, hours: [8, 21], likes: ['cake', 'sushi'], perk: 'bowtie', about: 'Can tell your size from across the street. Will.',
      lines: ['Stand still. No. Stiller. Yes, that is your colour.', 'A scarf is a hug that you buy once.', 'I do not follow fashion. It follows me, at a respectful distance.', 'Never trust a creature with no pockets.', 'Horizontal stripes? Brave. I like brave.'],
      story: ['I learned to sew from my grandmother. She made sails. My first shirt could cross an ocean.', 'The coat in the window is not for sale. I am keeping it for somebody who has not come back yet.'] },
    fern: { name: 'Fern', job: 'Seven and a half', sp: 'bibi', g: { coat: 3, accent: 1, pattern: 3, eye: 1, size: 0, pitch: 9, id: 903 }, stage: 'child', wear: ['propeller', 'hero'], home: 548, hours: [8, 20], likes: ['icecream', 'cookie'], perk: 'lolly', about: 'Runs everywhere. Knows every worm by name.',
      lines: ['I can hold my breath for ELEVEN.', 'This worm is called Barbara.', 'Do you want to see a scab? No? It is a good one.', 'When I grow up I will be a digger. Not a digger driver. A digger.', 'I am not allowed in the fountain. Any more.'],
      story: ['I had an imaginary friend. Then you came. He said it is fine.', 'I buried a treasure and forgot where. So now EVERYWHERE might be treasure.'] },
    bruno: { name: 'Bruno', job: 'Runs the cafe', sp: 'mossback', g: { coat: 8, accent: 2, pattern: 0, eye: 3, size: 2, pitch: 1, id: 904 }, stage: 'adult', wear: ['beret:green', 'tache', 'mug'], home: 800, hours: [8, 23], likes: ['fish', 'pumpkin'], perk: 'mug', about: 'Speaks slowly. Hears everything.',
      lines: ['Sit. The chairs get lonely.', 'I do not gossip. I just know things, out loud.', 'Cocoa fixes most of it. The rest is weather.', 'You learn a lot from how somebody holds a cup.', 'That moss on my back? Started as a joke.'],
      story: ['I used to be a sailor. Then I got a table that did not move, and I wept.', 'Every evening I put out one extra cup. You never know who has had a day.'] },
    tock: { name: 'Old Tock', job: 'Curiosities', sp: 'tinkit', g: { coat: 4, accent: 0, pattern: 0, eye: 0, size: 1, pitch: 2, id: 905 }, stage: 'elder', wear: ['halfmoon', 'cane', 'bowtie:dark'], home: 956, hours: [9, 21], likes: ['pumpkin', 'cookie'], perk: 'monocle', about: 'Repairs clocks. All of them are wrong, differently.',
      lines: ['That vase is three hundred years old. Or three. I lost the label.', 'Tick. Tock. See? Still got it.', 'I sell memories. Dusting is extra.', 'It is five past something. It usually is.', 'Broken? No, no. It is resting.'],
      story: ['I once fixed a clock that ran backwards. I was younger when I finished.', 'The doorstop? Mrs Crumb baked it for me, the week my wife went to the stars. I have never told her what it means to me.'] },
    posy: { name: 'Posy', job: 'Post', sp: 'petalyn', g: { coat: 9, accent: 5, pattern: 1, eye: 5, size: 1, pitch: 6, id: 906 }, stage: 'adult', wear: ['cap:red', 'collar:yellow', 'bag'], home: 1114, hours: [7, 21], likes: ['apple', 'carrot'], perk: 'bag', about: 'Has never lost a letter. Has hidden two.',
      lines: ['Neither rain nor snow. Wasps, though. Wasps I stop for.', 'I do not read the postcards. I just look at them until the words go in.', 'Somebody posted a sandwich. No address. I ate it with respect.', 'Fern sends letters to a worm. The worm has written back twice.', 'My feet know every cobble. That one there is Kevin.'],
      story: ['I ran away to see the world, once. I got as far as the bridge. Turns out this was it.', 'I have one letter that I never delivered. It is to me. One day I will open it.'] },
    luna: { name: 'Luna', job: 'Watches the sky', sp: 'noctip', g: { coat: 7, accent: 4, pattern: 0, eye: 3, size: 1, pitch: 3, id: 907 }, stage: 'adult', wear: ['cape:dark', 'glasses:yellow'], home: 1250, hours: [19, 6], likes: ['star', 'berry'], perk: 'wizard', about: 'Only comes out when the lamps are lit.',
      lines: ['Shh. That one is about to twinkle.', 'Everybody looks smaller at night. And kinder.', 'I count them every evening. There is always one more.', 'Daytime is far too loud. All that light, shouting.', 'If you are quiet you can hear the moon hum.'],
      story: ['When somebody leaves us, a new one comes up over your garden. I write down the names.', 'I was afraid of the dark, you know. So I went out to meet it.'] },
    gus: { name: 'Gus', job: 'Market trader', sp: 'gloop', g: { coat: 2, accent: 7, pattern: 1, eye: 2, size: 2, pitch: 0, id: 908 }, stage: 'adult', wear: ['straw', 'waistcoat:red'], home: 446, hours: [8, 20], market: 1, likes: ['burger', 'pizza'], perk: 'straw', about: 'Here at weekends with a cart and a loud voice.',
      lines: ['Roll up! Roll up! Or walk, I am not fussy.', 'Best prices in the village! Only prices in the village!', 'I would not cheat you. I would cheat a goose. Geese know what they did.', 'Fresh? This carrot was in the ground when it was born!', 'Buy low, sell high, nap in the middle.'],
      story: ['The cart was my dad\'s. It squeaks in his voice.', 'I go to nine villages. I tell all of them they are my favourite. It is this one.'] },
  },
  LOST: ['reading glasses', 'left mitten', 'house key', 'lucky button', 'tiny spoon', 'other left mitten'],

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
    whistle: ['A tin whistle', 'It only knows one note. It is proud of it.'], dice: ['A single die', 'It always lands on something.'], snail: ['An empty snail shell', 'The owner has moved somewhere bigger.'], cork: ['A cork', 'It remembers a party.'],
    candle: ['A birthday candle', 'One wish left in it.'], magnet: ['A magnet', 'Very attached to the fridge.'], star: ['A paper star', 'Folded by somebody patient.'], spring: ['A spring', 'Not the season. Although it did arrive in March.'],
    // third: the neighbour who gives you this once you are like family
    spoon: ['The first spoon', 'Every cake in the village began with it.', 'crumb'], thimble: ['A silver thimble', 'It crossed an ocean on a small finger.', 'stitch'], worm: ['Barbara (a drawing)', 'She is smiling. It is hard to tell which end.', 'fern'], cup: ['The good cup', 'Only for people who sit properly.', 'bruno'], cog: ['The missing cog', 'He kept saying he had lost it.', 'tock'], stamp: ['A rare stamp', 'The sheep on it is upside down.', 'posy'], lens: ['A star lens', 'Look through it and everything is closer.', 'luna'],
  },

  // Everything it can come down with. cure: what really helps. mild: no danger, it can still play, and it passes by itself in a day or so. once: never again.
  ILLS: (() => { const A = ['child', 'teen', 'adult', 'elder'], I = (name, cure, act, sign, ages, look, help, say, o) => ({ name, cure, act, sign, ages, look, help, say, ...o }); return {
    wind: I('Windy tummy', 'cuddle', 'squirm', '', ['baby'], 'It pulls its knees up and grumbles.', 'Babies get this. Hold it and stroke it until it passes.', 'Buuuh!', { mild: 1 }),
    teething: I('Teething', 'cloth', 'scratch', 'swell', ['baby'], 'One cheek is warm and everything goes in its mouth.', 'Something cool on the sore bit.', 'Gnnn!', { mild: 1 }),
    cold: I('A cold', 'broth', 'sneeze', 'nose', A, 'Its nose is red and it keeps sneezing.', 'Something warm to drink. It comes back when it is wet and cold out.', 'A-choo!'),
    flu: I('The flu', 'medicine', 'shiver', 'therm', A, 'It is hot, then cold, and shakes like a jelly.', 'Proper medicine, two or three spoons. Mostly a winter thing.', 'Brrr. So hot. So cold.', { n: 3 }),
    germs: I('Grubby germs', 'medicine', 'shiver', 'green', A, 'It has gone a bit green round the edges.', 'Medicine now. A clean floor and a bath keep these away.', 'The floor did this.'),
    tummy: I('Tummy ache', 'broth', 'squirm', 'green', A, 'It holds its tummy and will not look at cake.', 'Something warm and plain. Too many sweets in a row did this.', 'Too much cake. Ow.'),
    tooth: I('Toothache', 'teeth', 'sad', 'wrap', A, 'It holds its cheek and winces at anything sweet.', 'Brush those teeth. It comes back if the sweets do.', 'My toof!', { back: 2 }),
    puffed: I('Out of puff', 'rest', 'flop', 'sweat', A, 'Three steps and it has to sit down.', 'A rest. Then fewer sweets and a workout now and then.', 'Phew. Stairs.', { mild: 1 }),
    blue: I('The blues', 'cuddle', 'sad', '', A, 'It sighs a lot and stares at the wall.', 'It has been unhappy for a while. Stay and stroke it.', 'Everything is a bit grey.'),
    rash: I('Itchy bumps', 'cloth', 'scratch', 'bumps', A, 'It came out in bumps right after eating.', 'Something cool on the bumps. Leave that food out from now on.', 'Itchy! It was the food!', { mild: 1 }),
    nits: I('Tiny visitors', 'comb', 'scratch', 'nits', ['child', 'teen', 'adult', 'elder'], 'It scratches, and something very small waves back.', 'A really good brushing gets every one.', 'Something lives on me.', { mild: 1 }),
    pox: I('Spotty pox', 'bath', 'scratch', 'spots', ['child'], 'Red spots. Everywhere. It has counted forty.', 'A cool bath takes the itch out. You only ever get this once.', 'I have DOTS!', { once: 1, n: 2 }),
    knee: I('A scraped knee', 'plaster', 'sad', 'graze', ['child', 'teen'], 'There was running. Then there was less running.', 'A plaster. Mostly it is the plaster that helps.', 'I did a fall!', { mild: 1 }),
    ears: I('Earache', 'medicine', 'sad', 'wrap', ['child'], 'It tips its head and says everything sounds like soup.', 'Medicine. Rainy days bring it back.', 'My ear is loud.', { back: 1.6 }),
    growing: I('Growing pains', 'rest', 'stretch', '', ['child', 'teen'], 'Its legs ache, and nothing at all happened to them.', 'Early to bed. It means it is getting bigger.', 'My legs are too long today.', { mild: 1 }),
    zits: I('Spots', 'bath', 'shy', 'zits', ['teen'], 'It is hiding its face. There are three. It says there are nine hundred.', 'A wash, and fewer sweets. They do come back.', 'Nobody look at me. Ever.', { mild: 1, back: 1.3 }),
    heart: I('A sore heart', 'cuddle', 'sad', '', ['teen', 'adult'], 'It plays the same sad song and looks at the door.', 'There is no medicine for it. Just be there.', 'I do not want to talk about it. Stay, though.', { mild: 1 }),
    allnight: I('Worn out', 'rest', 'yawn', 'bags', ['teen', 'adult'], 'It has bags under its eyes. They have bags too.', 'Bed. Right now. It has been running on empty.', 'I am fine. What day is it?'),
    head: I('A headache', 'cloth', 'sad', 'pack', ['adult', 'elder'], 'It squints and asks who is shouting. Nobody is shouting.', 'A cool cloth on the forehead.', 'Could the light be quieter?', { mild: 1 }),
    hay: I('Hay fever', 'medicine', 'sneeze', 'nose', ['teen', 'adult', 'elder'], 'Every flower makes it sneeze. It likes flowers.', 'A spoon of medicine. Some have it every spring and summer, all their life.', 'A-choo! Lovely tulips. A-CHOO!', { mild: 1, back: 1.4 }),
    back: I('A bad back', 'rest', 'squirm', '', ['adult', 'elder'], 'It bent down for a sock and stayed there.', 'Lie down for a while. Once you have had it, it visits.', 'I only picked up a sock.', { mild: 1, back: 1.7 }),
    creaks: I('Creaky knees', 'broth', 'sit', '', ['elder'], 'You can hear it coming. It says it is the floorboards.', 'Something warm. It comes with age, and nobody did anything wrong.', 'My knees are making remarks.', { mild: 1, back: 1.3 }),
    chest: I('A chesty cough', 'medicine', 'shiver', 'therm', ['elder'], 'A cough that shakes the teacups.', 'Medicine, and do not leave it too long at this age.', 'Hrm. Hrrrm. Excuse me, dear.', { n: 2 }),
    foggy: I('A foggy head', 'cuddle', 'look', '', ['elder'], 'It is looking for its glasses. They are on its face.', 'Sit with it a while. It clears.', 'I came in here for something. Was it you?', { mild: 1 }),
  }; })(),
  // What you can try: [name, icon, what it says when that is not the answer]
  CURES: {
    medicine: ['Medicine', 'medicine', 'Blergh. That did a bit. Only a bit.'], broth: ['Warm broth', 'soup', 'Nice. Warm. Still feel the same.'], plaster: ['Plaster', 'k-plaster', 'Where do I stick it? It does not hurt on the outside.'], cloth: ['Cool cloth', 'k-cloth', 'That is just a wet cloth on me now.'], teeth: ['Brush teeth', 'k-teeth', 'Minty. My teeth were fine, though.'],
    bath: ['A wash', 'sponge', 'I am clean now. Clean and still poorly.'], comb: ['Good brushing', 'brush', 'I look lovely. I feel terrible.'], rest: ['A lie-down', 'sleep', 'I am not tired. I am poorly. It is different.'], cuddle: ['A cuddle', 'love', 'That was nice. It did not fix it. Do it again anyway.'],
  },
  ACHIEVEMENTS: {
    tales: ['Storyteller', 'Live through 4 stories that last for days', 120],    doctor: ['Good doctor', 'Cure 10 different things', 120], grownup: ['Stands on its own feet', 'One Blipkin that can do six things alone', 120],
    firsts: ['Firsts', 'Tooth, bike, letter and breakfast with one Blipkin', 120], calling: ['Found a calling', 'Stand on a stage with a grown-up of yours', 150], orders: ['In demand', 'Make 10 things for the neighbours', 120], scholar: ['Good listener', 'Tell your pet 12 things it did not know', 80], feastb: ['Head chef', 'Discover 18 different dishes', 200], host: ['Open house', 'Have five different neighbours round', 120], bauble: ['Star on the tree', 'Hang 7 baubles on the village tree', 60], helper: ['Extra pair of paws', 'Help out in the shops 15 times', 80], errands: ['Good neighbour', 'Run 10 errands in the village', 80], beloved: ['One of us', 'Become good friends with all seven villagers', 250], dressed: ['Best dressed', 'Wear five things at once', 80], homely: ['Interior designer', 'Buy 12 things for the house', 150], wise: ['Good question', 'Answer 6 big questions', 60], tales: ['Once upon a time', 'Hear 5 stories from an elder', 80], farewell: ['Star light', 'Say a proper goodbye', 100], catcher: ['Safe pair of paws', 'Catch 10 dropped snacks', 60], poke: ['Curious fingers', 'Find 25 house secrets', 100], photo: ['Say cheese', 'Take 5 booth photos', 60], wild: ['Field friend', 'Befriend 8 wild creatures', 120], bestmate: ['Two hearts', 'Be best friends with your housemate yourself', 150], mates: ['Two peas', 'Two pets become best friends', 100], story: ['Already there', 'Finish the star map', 200], seek: ['Found you', 'Win hide and seek 10 times', 50], allstars: ['Full marks', 'Earn all 15 minigame stars', 200], streets: ['Street wise', 'Find your pet hiding in the village', 60], keep: ['Magpie', 'Collect 12 keepsakes', 150], cook: ['Secret recipe', 'Discover 7 dishes', 100], beat: ['In the groove', 'Score 80 in Beat Bop', 80],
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
