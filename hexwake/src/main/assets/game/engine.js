// Hexwake rules engine. Pure game logic: no DOM, no timers, state is plain JSON.
// Every tunable number lives in RULES or RACES so balance changes stay in one place.

export const RULES = {
  life: { 2: 40, 3: 45, 4: 50, 5: 55 },   // no upper limit on healing; bigger tables hit harder, so everyone starts tougher
  hand: 5,           // everyone draws back up to this at the end of their turn
  swapCost: 2,       // life paid to swap a card, once a round; the card is also shown
  openBonus: 3,      // an opening spell starts at card power + this
  neutralGain: 1,    // weaving in an unrelated element
  strands: 7,        // the 7th strand can't be answered
  stormRound: 4,     // from this round on, openings gain +1 per round
  short: { life: .6, storm: 4 },   // a short game: this share of the life, and the storm this many rounds sooner
  darkEvery: 5,      // a full game grows darker after every 5 rounds: every hit is this much harder, and every round costs everyone life
  darkHarm: 4, darkBite: 1,   // the life is this much for each player who sat down, so big tables feel it most
  galeRound: 8,      // and from this one the storm grows by 3 a round, because healing has no limit
  exposed: 4,        // extra harm or healing from the element you're exposed to
  umbralHeal: 3,
  stoneSkin: 2,
  dawnHeal: 5,
  burn: 2,
  drain: 2,
  scatter: 2,
  fizzleHeal: 3,
  guardShare: 0.5,   // a guard blocks this share of its card's power, rounded up
  desperate: 1,      // extra cards held at half life or less
  arcanaGuard: 2,    // what an arcana is worth as a guard
  shieldFire: 3, shieldWater: 3, shieldEarth: 2, shieldShadow: 2,   // what its element adds
  flare: 2, mist: 2, bulwark: 2, siphon: 1,     // element sparks
  eventEvery: 3, moon: 3, fuse: 5, level: 8,     // round events
  bossGuard: 4, bossHeal: 3,                                    // campaign bosses
  charmOpen: 4, charmGuard: 3, charmHeal: 3, charmLife: 15,     // charms won from them
  vowLife: 5, vowGuard: 1, vowHeal: 5, vowOpen: 1, vowStand: 6,  // what each rank of a vow gives
  mirrorCost: 4, graveCards: 3, debt: 3,                         // hidden cards
  nightLife: .25, nightServant: 12, nightExtra: 30, nightGuard: 2, nightMight: 1,                  // harder nights
  immolate: 5, standFirm: 10, awakenHeal: 8,                    // race powers
  hush: 2, tithe: 3, rain: 3, veil: 5, thorns: 3, lastBreath: 8, toll: 2,         // relics
  windBase: 3, priceHeal: 6, priceGrow: 3, bloom: 3, bloomRounds: 4, phoenix: 5,
};

export const ELEMENTS = [
  { id: 'fire', name: 'Fire', opposite: 1 },
  { id: 'water', name: 'Water', opposite: 0 },
  { id: 'earth', name: 'Earth', opposite: 3 },
  { id: 'air', name: 'Air', opposite: 2 },
  { id: 'light', name: 'Light', opposite: 5 },
  { id: 'shadow', name: 'Shadow', opposite: 4 },
];
export const FIRE = 0, WATER = 1, EARTH = 2, AIR = 3, LIGHT = 4, SHADOW = 5;

// Sparks: the bonus you get for weaving in the SAME element as the hex.
export const SPARKS = [
  { name: 'Flare', text: `The hex grows by ${RULES.flare} more.` },
  { name: 'Mist', text: `You heal ${RULES.mist}.` },
  { name: 'Bulwark', text: `You gain ${RULES.bulwark} guard this round.` },
  { name: 'Gust', text: 'The weaver before you discards a random card.' },
  { name: 'Grace', text: 'Older brands are wiped from the hex.' },
  { name: 'Siphon', text: `Steal ${RULES.siphon} life from the weaver before you.` },
];

// Shields: what a guard's element does on top of its number.
export const SHIELDS = [
  { name: 'Burning shield', short: `hits back ${RULES.shieldFire}`, text: `When the hex lands on you, whoever cast it last loses ${RULES.shieldFire} life.` },
  { name: 'Healing shield', short: `heals you ${RULES.shieldWater}`, text: `You heal ${RULES.shieldWater} at once.` },
  { name: 'Stone shield', short: `${RULES.shieldEarth} stronger`, text: `It blocks ${RULES.shieldEarth} more.` },
  { name: 'Feather shield', short: 'draws a card', text: 'You draw a new card at once.' },
  { name: 'Holy shield', short: 'stops brands', text: 'You are no longer exposed, and no brand of the hex touches you.' },
  { name: 'Hungry shield', short: `takes ${RULES.shieldShadow} life`, text: `You take ${RULES.shieldShadow} life from whoever cast the hex last.` },
];

export const FORMS = [
  { id: 'bolt', name: 'Bolt', text: 'Aim the hex at any one player.' },
  { id: 'nova', name: 'Nova', text: 'The hex now hits everyone except you.' },
  { id: 'shift', name: 'Shift', text: 'Turn every target one seat, either way round.' },
  { id: 'swell', name: 'Swell', text: 'This card changes the number by double.' },
  { id: 'invert', name: 'Invert', text: 'Harm becomes healing. Healing becomes harm.' },
  { id: 'brand', name: 'Brand', text: 'Tie an affliction to the hex.' },
  // the rare forms: one card for each element
  { id: 'chain', name: 'Chain', text: 'Everyone beside a target becomes a target too, except you.' },
  { id: 'pierce', name: 'Pierce', text: 'Until someone changes this hex, wards and guards cannot stop its harm.' },
  { id: 'leech', name: 'Leech', text: 'If this is the last spell, heal half the harm it does to rivals.' },
  { id: 'judge', name: 'Verdict', text: 'Aim the hex at the rival with the most life.' },
  { id: 'trade', name: 'Trade', text: 'Trade places with a rival, both at the table and under the hex.' },
];
export const BOLT = 0, NOVA = 1, SHIFT = 2, SWELL = 3, INVERT = 4, BRAND = 5, CHAIN = 6, PIERCE = 7, LEECH = 8, JUDGE = 9, TRADE = 10;

export const BRANDS = [
  { name: 'Burn', text: `Victims lose ${RULES.burn} more life when the next round starts.` },
  { name: 'Chill', text: 'Victims hold 1 card fewer all next round.' },
  { name: 'Root', text: 'Victims miss their first reply next round.' },
  { name: 'Scatter', text: `Victims discard ${RULES.scatter} random cards and refill only after their next turn.` },
  { name: 'Dazzle', text: 'Victims play next round with their hand face up.' },
  { name: 'Drain', text: `The last weaver heals ${RULES.drain} for each victim.` },
];

// Every spell is named after its picture: no two cards share a picture.
const NAMES = [
  ['Pyre Caller', 'Phoenix', 'Infernal Gate', 'Hell Dragon', 'Hourglass of Ash', 'Demon Skull', 'Chained Sun', 'Hellforged Blade', 'Cup of Cinders', 'Throne of Flames', 'Infernal Pact'],
  ['Sea Serpent', 'The Kraken', 'Sunken Bell', 'Drowned King', 'Grail of Tides', 'Leviathan Skull', 'Chained Pearl', 'Drowned Reaper', 'Drowned Hand', 'Angel of the Deep', 'Sunken Coffin'],
  ['Grave Reaper', 'Hanging Tree', 'Cemetery Gate', 'Barrow King', 'Restless Coffin', 'Grave Spider', 'Thing Below', 'Warden\'s Sword', 'Hand from the Grave', 'Funeral Bell', 'Barrow Pact'],
  ['Storm Raven', 'Falling Star', 'Tower of Winds', 'Sky Dragon', 'Hourglass of Storms', 'Eye of the Storm', 'Chained Thunder', 'Sky Caller', 'Claw of the Gale', 'Storm Seraph', 'Cage of Winds'],
  ['Dawn Caller', 'Cathedral Star', 'Heaven\'s Door', 'Crown of the Sun', 'Holy Grail', 'Skull of a Saint', 'Cathedral Bell', 'Blade of Saints', 'Gilded Spider', 'Golden Archangel', 'Empty Throne'],
  ['Moon Reaper', 'Black Star', 'Midnight Tower', 'Nightmare Tree', 'Midnight Hourglass', 'The Watcher', 'Captive Soul', 'Night Weaver', 'Vampire\'s Coffin', 'Crown of Nightmares', 'Midnight Pact'],
];
// The stronger copy of a common spell has a name and a picture of its own.
const NAMES_B = [
  ['Burning Seraph', 'Burning Tree', 'Tower of Embers', 'Cinder King', 'Coffin of Embers', 'Demon\'s Grasp'],
  ['Storm Caller', 'Drowned Star', 'Sunken Gate', 'Crown of Pearls', 'Cage of the Deep', 'Eye of the Abyss'],
  ['Grave Caller', 'Bramble Star', 'Hanging Cage', 'Moss Throne', 'Gravedigger\'s Hour', 'Skull of the Barrow'],
  ['Skyfall Blade', 'Cloud Kraken', 'Throne of Clouds', 'Cloud King', 'Chalice of Winds', 'Storm Skull'],
  ['Gilded Raven', 'Golden Dragon', 'Sacred Pact', 'Gilded King', 'Saint\'s Hourglass', 'All-Seeing Eye'],
  ['Midnight Raven', 'Nightmare Dragon', 'Midnight Gate', 'King of Nightmares', 'Fallen Angel', 'Nightmare Skull'],
];

// One shared deck of 156 cards: 114 spells and 42 arcana.
// 72 spells: 6 elements x 6 forms x 2 copies. The copies differ by 2 power (1-5).
export const CARDS = [];
for (let el = 0; el < 6; el++) for (let form = 0; form < 6; form++) for (let c = 0; c < 2; c++) {
  CARDS.push({ id: CARDS.length, el, form, power: 1 + ((el + form) % 3) + c * 2, name: (c ? NAMES_B : NAMES)[el][form] });
}

// 44 arcana: 12 skills x 2 copies and 20 relics, one of each. Rites work at once.
// Seals wait face down until something sets them off.
export const ARCANA = [
  { id: 'wind', name: 'Second Wind', kind: 'rite', group: 'heal',
    text: `Heal ${RULES.windBase}, plus 1 for each strand on the hex.` },
  { id: 'price', name: 'Blood Price', kind: 'rite', group: 'heal', needsHex: true,
    text: `Heal ${RULES.priceHeal}. The hex grows by ${RULES.priceGrow}.` },
  { id: 'bloom', name: 'Slow Bloom', kind: 'rite', group: 'heal',
    text: `Heal ${RULES.bloom} at the start of each of the next ${RULES.bloomRounds} rounds. Ends if a hex harms you.` },
  { id: 'phoenix', name: 'Phoenix Seal', kind: 'seal', group: 'guard',
    text: `When you would fall, stand back up with ${RULES.phoenix} life.` },
  { id: 'mirror', name: 'Mirror Skin', kind: 'seal', group: 'guard',
    text: 'When a hex harms you, half of it strikes the last weaver instead.' },
  { id: 'blight', name: 'Blight', kind: 'rite', group: 'antiheal', target: true,
    text: 'Choose a rival. They cannot heal by any means until the end of next round, and their Bloom withers.' },
  { id: 'thief', name: 'Stolen Grace', kind: 'seal', group: 'antiheal',
    text: 'When a hex would heal a rival, you take that healing and they get none.' },
  { id: 'cup', name: 'Poisoned Cup', kind: 'seal', group: 'antiheal',
    text: 'When a hex would heal a rival, it harms them for half as much instead.' },
  { id: 'bond', name: 'Blood Bond', kind: 'rite', group: 'trick', target: true,
    text: 'Choose a rival. This round, whatever life the hex takes from you it takes from them too.' },
  { id: 'hush', name: 'Hush', kind: 'rite', group: 'trick',
    text: `Heal ${RULES.hush}. Break every rival's seal, and heal ${RULES.hush} more for each one.` },
  { id: 'unravel', name: 'Unravel', kind: 'rite', group: 'trick', needsHex: true,
    text: 'Pull 2 strands out of the hex, so the end is further away, and strip its brands.' },
  { id: 'bell', name: 'Doom Bell', kind: 'rite', group: 'trick', needsHex: true,
    text: 'The hex jumps 2 strands closer to the end, but never onto the final one.' },
  { id: 'tithe', name: 'Tithe', kind: 'rite', group: 'heal', relic: true,
    text: `Take ${RULES.tithe} life from the rival who has the most.` },
  { id: 'rain', name: 'Cleansing Rain', kind: 'rite', group: 'heal', relic: true,
    text: `Wash off everything that ails you, even Blight. Then heal ${RULES.rain}.` },
  { id: 'veil', name: 'Veil', kind: 'rite', group: 'guard', needsHex: true, relic: true,
    text: `Lose ${RULES.veil} life and step out of the hex. If it was aimed only at you, it turns on the last weaver.` },
  { id: 'thorns', name: 'Coat of Thorns', kind: 'seal', group: 'guard', relic: true,
    text: `When a hex harms you, take ${RULES.thorns} less. The last weaver loses ${RULES.thorns} life.` },
  { id: 'breath', name: 'Last Breath', kind: 'seal', group: 'guard', relic: true,
    text: `When a hex fells you, the last weaver loses ${RULES.lastBreath} life.` },
  { id: 'widdershins', name: 'Widdershins', kind: 'rite', group: 'trick', needsHex: true, relic: true, table: 3, seats: true,
    text: 'Turns run the other way around the table until the round ends.' },
  { id: 'fates', name: 'Trade Fates', kind: 'rite', group: 'trick', target: true, relic: true,
    text: 'Swap omens with a rival.' },
  { id: 'echo', name: 'Echo', kind: 'rite', group: 'trick', needsHex: true, relic: true,
    text: 'Take the last spell played on this hex into your hand.' },
  { id: 'goat', name: 'Scapegoat', kind: 'rite', group: 'trick', needsHex: true, target: true, relic: true,
    text: "Add a rival to the hex's targets." },
  { id: 'silence', name: 'Iron Silence', kind: 'rite', group: 'trick', needsHex: true, relic: true,
    text: 'Rivals cannot play arcana until the round ends.' },
  { id: 'wild', name: 'Wild Fate', kind: 'rite', group: 'trick', needsHex: true, relic: true,
    text: 'Throw away your hand and draw a new one with 1 extra card.' },
  { id: 'toll', name: 'Death Toll', kind: 'rite', group: 'trick', needsHex: true, relic: true,
    text: `Until the round ends, a rival who passes loses ${RULES.toll} life. It cannot finish them.` },
  // relics that change who plays when. `table: 3` needs three players, `seats` also needs everyone to play for themselves.
  { id: 'snare', name: 'Snare', kind: 'rite', group: 'trick', target: true, relic: true, table: 3,
    text: 'A rival misses their next turn this round.' },
  { id: 'banish', name: 'Banish', kind: 'rite', group: 'trick', target: true, relic: true, table: 3, seats: true,
    text: 'A rival moves to the seat behind you, so they play last.' },
  { id: 'beckon', name: 'Beckon', kind: 'rite', group: 'trick', target: true, relic: true, table: 3, seats: true,
    text: 'A rival moves to the seat after yours, so they play next.' },
  { id: 'carousel', name: 'Carousel', kind: 'rite', group: 'trick', relic: true, table: 3, seats: true,
    text: 'All your rivals change seats at random.' },
  { id: 'quick', name: 'Quickening', kind: 'rite', group: 'trick', relic: true,
    text: 'After your next spell this turn, you play again.' },
  { id: 'crown', name: 'Stolen Crown', kind: 'rite', group: 'trick', relic: true,
    text: 'You open the next round.' },
  // relics that meddle with other people's hands. In a duel one of them is enough.
  { id: 'plague', name: 'Plague Doctor', kind: 'rite', group: 'trick', relic: true, table: 3,
    text: 'Every rival throws away their hand and draws a new one.' },
  { id: 'doll', name: 'Cursed Doll', kind: 'rite', group: 'trick', target: true, relic: true,
    text: 'Choose a rival. They throw away their hand and draw a new one.' },
];
export const WIND = 0, PRICE = 1, BLOOM = 2, PHOENIX = 3, MIRROR = 4, BLIGHT = 5, THIEF = 6, CUP = 7, BOND = 8, HUSH = 9, UNRAVEL = 10, BELL = 11,
  TITHE = 12, RAIN = 13, VEIL = 14, THORNS = 15, BREATH = 16, WIDDER = 17, FATES = 18, ECHO = 19, GOAT = 20, SILENCE = 21, WILD = 22, TOLL = 23,
  SNARE = 24, BANISH = 25, BECKON = 26, CAROUSEL = 27, QUICK = 28, CROWN = 29, PLAGUE = 30, DOLL = 31;
for (const relic of [false, true]) for (let k = 0; k < PLAGUE; k++) if (!!ARCANA[k].relic === relic) for (let c = 0; c < (relic ? 1 : 2); c++) CARDS.push({ id: CARDS.length, arcana: k, name: ARCANA[k].name });
// 12 twin spells, one of each: every pair of elements that are not opposites.
// Matched by one of their elements, they turn the hex into the other.
export const TWINS = [
  [0, 2, 7, 3, 'Magma Dragon'], [0, 3, 1, 3, 'Comet Star'], [0, 4, 4, 3, 'Crown of Flames'], [0, 5, 5, 2, 'Hellfire Eye'],
  [1, 2, 5, 2, 'Mire Oak'], [1, 3, 2, 3, 'Tempest Gate'], [1, 4, 4, 3, 'Hourglass of Tears'], [1, 5, 8, 3, 'Abyssal Kraken'],
  [2, 4, 7, 3, 'Angel of Graves'], [2, 5, 3, 2, 'Bone Tower'], [3, 4, 6, 3, 'Shackles of Heaven'], [3, 5, 10, 3, 'Phantom Reaper'],
];
TWINS.forEach(([el, el2, form, power, name], twin) => CARDS.push({ id: CARDS.length, el, el2, form, power, name, twin }));
// 30 rare spells: the last five forms, one of each element.
for (let el = 0; el < 6; el++) for (let form = CHAIN; form <= TRADE; form++) CARDS.push({ id: CARDS.length, el, form, power: 2 + ((el + form) % 3), name: NAMES[el][form] });
for (let k = PLAGUE; k < ARCANA.length; k++) CARDS.push({ id: CARDS.length, arcana: k, name: ARCANA[k].name });   // at the end, so that a game saved earlier keeps its cards
// [the element a card meets this hex with, the element it leaves behind]
export const sides = (spell, c) => c.el2 === undefined || !spell ? [c.el, c.el] : spell.el === c.el ? [c.el, c.el2] : spell.el === c.el2 ? [c.el2, c.el] : [c.el, c.el];
export const isSpell = id => CARDS[id].arcana === undefined;
// Which cards belong at this table. Changing seats means nothing between two players, or when a boss and the servants
// play as one side, and "the healthiest rival" is no choice with a single rival.
export const needsSeats = c => c.arcana === undefined ? c.form === SHIFT || c.form === CHAIN || c.form === TRADE : !!ARCANA[c.arcana].seats;
export const needsThree = c => c.arcana === undefined ? c.form === JUDGE : ARCANA[c.arcana].table === 3;
export const fits = (c, left, boss) => !(needsSeats(c) && (boss || left < 3)) && !(needsThree(c) && left < 3);

export const RACES = [
  { id: 'emberkin', name: 'Emberkin', el: FIRE, life: 12,
    boon: 'You start with 12 more life, and your Fire cards have +2 power.', flaw: 'Water harms you for 1 more.' },
  { id: 'tidefolk', name: 'Tidefolk', el: WATER, life: -10,
    boon: 'You hold 6 cards.', flaw: 'You start with 10 less life, and Air harms you for 2 more.' },
  { id: 'stoneborn', name: 'Stoneborn', el: EARTH, life: 0,
    boon: `Spells harm you for ${RULES.stoneSkin} less.`, flaw: 'You can never swap a card.' },
  { id: 'galewing', name: 'Galewing', el: AIR, life: -14,
    boon: 'Your Shift cards match any hex. In duels and the campaign, which have no Shift cards, your Bolt cards do.', flaw: 'You start with 14 less life.' },
  { id: 'dawnsworn', name: 'Dawnsworn', el: LIGHT, life: 1,
    boon: `You start with 1 more life, and healing spells give you ${RULES.dawnHeal} more.`, flaw: 'Shadow harms you for 1 more.' },
  { id: 'umbral', name: 'Umbral', el: SHADOW, life: 1,
    boon: `You start with 1 more life, and heal ${RULES.umbralHeal} when the hex lands harm and yours was the last strand.`, flaw: 'Healing spells heal you for half.' },
];
// Each race has one power. It awakens at half life or less and works once a game.
export const POWERS = [
  { name: 'Immolate', text: `The hex turns to Fire and grows by ${RULES.immolate}.` },
  { name: 'Undertow', text: 'Everyone the hex was aimed at is safe, and everyone it was not aimed at becomes a target.' },
  { name: 'Stand Firm', text: `Gain ${RULES.standFirm} guard this round.` },
  { name: 'Slipstream', text: 'Step out of the hex and leave a rival of your choice in your place.', target: true },
  { name: 'Absolution', text: 'Flip the hex between harm and healing, and wipe its brands.' },
  { name: 'Nightfall', text: 'Your next spell this turn is final. Nobody can answer it.' },
];

// Round events: with them switched on, every third round has a rule of its own, known one round ahead.
export const EVENTS = [
  { name: 'Blood Moon', text: `Harm spells do ${RULES.moon} more to everyone they hit.` },
  { name: 'Living Spring', text: 'All healing is doubled.' },
  { name: 'Turning Tables', text: 'Everyone hands all their cards to the next player.' },
  { name: 'Still Hall', text: 'Nobody can play arcana.' },
  { name: 'Ill Omens', text: 'Nobody is warded. Everyone is exposed to something.' },
  { name: 'Short Fuse', text: `Strand ${RULES.fuse} is the final one.` },
  { name: 'Open Hands', text: 'All hands lie face up. Tap a player to see theirs.' },
  { name: 'Great Scales', text: `The player with the most life gives up to ${RULES.level} to the one with the least.` },
  { name: 'Upside-Down Night', text: 'The opening spell starts as healing, aimed at whoever casts it.' },
];
export const MOON = 0, SPRING = 1, TABLES = 2, STILL = 3, ILL = 4, FUSE = 5, OPEN = 6, SCALES = 7, UPSIDE = 8;
// The strand that can't be answered.
// ---------- a custom game: the table sets these numbers itself. s.house holds them, and a game without it is the standard one.
// Each has its name, the least, the most and the step. Where 'never' is set, the step past the most means that it does not happen, kept as 0.
export const HOUSE = [
  { k: 'life', min: 20, max: 150, step: 5, usual: n => RULES.life[n] },
  { k: 'hand', min: 3, max: 7, step: 1, usual: () => RULES.hand },
  { k: 'openBonus', min: 0, max: 10, step: 1, usual: () => RULES.openBonus },
  { k: 'strands', min: 4, max: 9, step: 1, usual: () => RULES.strands },
  { k: 'swapCost', min: 0, max: 8, step: 1, usual: () => RULES.swapCost },
  { k: 'stormRound', min: 2, max: 12, step: 1, never: true, usual: () => RULES.stormRound },
  { k: 'darkEvery', min: 2, max: 12, step: 1, never: true, usual: () => RULES.darkEvery },
  { k: 'darkHarm', min: 1, max: 10, step: 1, usual: () => RULES.darkHarm },
  { k: 'eventEvery', min: 1, max: 6, step: 1, never: true, usual: () => RULES.eventEvery },
];
export const usualHouse = n => ({ ...Object.fromEntries(HOUSE.map(h => [h.k, h.usual(Math.max(2, n))])), arcana: true, powers: true });
// Whatever comes in, from a store or from another phone, leaves as numbers the game can work with.
export function tidyHouse(x, n) {
  const o = usualHouse(n); if (!x || typeof x !== 'object') return o;
  for (const h of HOUSE) { const v = x[h.k]; if (h.never && v === 0) o[h.k] = 0; else if (Number.isFinite(v)) o[h.k] = Math.min(h.max, Math.max(h.min, h.min + Math.round((v - h.min) / h.step) * h.step)); }
  for (const k of ['arcana', 'powers']) o[k] = x[k] !== false;
  if (!o.stormRound && !o.darkEvery) o.darkEvery = HOUSE.find(h => h.k === 'darkEvery').max;   // without either of them healing would win, and the game would never end
  return o;
}
export const rule = (s, k) => s.house ? s.house[k] : RULES[k];
export const finalStrand = s => s.event === FUSE ? Math.min(RULES.fuse, rule(s, 'strands')) : rule(s, 'strands');
// Darkness falls on a full game after every five rounds, so it cannot drag on. Short games have an early storm instead, and bosses their own rules.
export const surge = s => (s.event === MOON ? RULES.moon : 0) + rule(s, 'darkHarm') * darkness(s);   // what every harmful hit gains on top
export const bite = s => RULES.darkBite * s.players.length * darkness(s);   // what a round in the dark costs everyone
export const darkness = s => s.short || s.boss || !rule(s, 'darkEvery') ? 0 : Math.max(0, Math.floor((s.round - 1) / rule(s, 'darkEvery')));

// The campaign: you against a boss, who breaks one rule and may bring servants. Beat the boss to win.
// life is the boss's own, servant what each servant gets, extra what you get on top of your usual life. Beating a boss earns the charm with the same number.
export const BOSSES = [
  { name: 'The Ashen Widow', race: 0, life: 42, servants: [], servant: 0, extra: 0, level: 1, text: 'Every harmful spell she casts also carries Burn.' },
  { name: 'The Drowner', race: 1, life: 28, servants: [1], servant: 9, extra: 47, level: 0, text: 'You hold 1 card fewer.' },
  { name: 'The Gargoyle', race: 2, life: 39, servants: [], servant: 0, extra: 0, level: 1, text: `Starts every round with ${RULES.bossGuard} guard.` },
  { name: 'The Crow King', race: 3, life: 25, servants: [3], servant: 9, extra: 52, level: 1, text: 'At the start of every new round, his crows carry off a card from your hand.' },
  { name: 'The Pale Abbess', race: 4, life: 28, servants: [4], servant: 10, extra: 58, level: 1, text: `Heals ${RULES.bossHeal} at the start of every round.` },
  { name: 'The Nightmother', race: 5, life: 30, servants: [5], servant: 12, extra: 49, level: 1, text: 'You start every round exposed, and she starts it warded.' },
  { name: 'Hexwake', race: 0, life: 72, servants: [], servant: 0, extra: 0, level: 2, text: 'There is an event every round. When it falls for the first time, it rises again with half its life.' },
];
export const WIDOW = 0, DROWNER = 1, GARGOYLE = 2, CROWS = 3, ABBESS = 4, MOTHER = 5, LAST = 6;
export const CHARMS = [
  { name: "Widow's Ash", text: `Your opening spells are ${RULES.charmOpen} stronger.` },
  { name: 'Black Pearl', text: 'You hold 1 more card.' },
  { name: 'Gargoyle Shard', text: `You start every round with ${RULES.charmGuard} guard.` },
  { name: 'Crow Feather', text: 'Your race power wakes at three quarters of your life.' },
  { name: "Abbess's Tear", text: `You heal ${RULES.charmHeal} at the start of every round.` },
  { name: 'Night Veil', text: 'You start every round warded, never exposed.' },
  { name: 'Crown of Hexes', text: `You start with ${RULES.charmLife} more life.` },
];
// Vows make you stronger for good, in the campaign only. They cost souls, which only winning pays. One price for each rank.
export const VOWS = [
  { name: 'Stone Heart', pic: 'vow-0', cost: [10, 15, 20, 30, 40], text: `You start with ${RULES.vowLife} more life for each rank.` },
  { name: 'Iron Vigil', pic: 'vow-1', cost: [15, 30, 50], text: `You start every round with ${RULES.vowGuard} guard for each rank.` },
  { name: 'Wild Blood', pic: 'vow-2', cost: [10, 20, 30], text: `Using your race power heals ${RULES.vowHeal} more for each rank.` },
  { name: 'First Word', pic: 'vow-3', cost: [15, 25, 40], text: `Your opening spells are ${RULES.vowOpen} stronger for each rank.` },
  { name: 'Last Stand', pic: 'vow-4', cost: [30, 50, 80], text: `Once in a fight, when you would fall, you stay up with ${RULES.vowStand} life for each rank.` },
  { name: 'Twofold Oath', pic: 'vow-5', cost: [70], text: 'You carry two charms into a fight.' },
  { name: 'Deep Pockets', pic: 'vow-6', cost: [80], text: 'You hold 1 more card.' },
];
export const HEART = 0, VIGIL = 1, BLOOD = 2, WORD = 3, STAND = 4, OATH = 5, POCKETS = 6;
export const rank = (p, k) => p.vows?.[k] || 0;
const wears = (p, k) => p.charm === k || p.charm2 === k;
// Hidden cards: found by doing what the riddle asks, in the campaign. You carry one into a fight, beside your hand where nothing can
// steal it. It works once in a fight and counts as your arcana for the round.
export const SECRETS = [
  { name: 'Grave Goods', pic: 'secret-0', text: `Draw ${RULES.graveCards} extra cards.`, riddle: 'Go back to the one who buried you, and bury them.' },
  { name: 'Blood Debt', pic: 'secret-1', text: 'Heal a third of all the life you have lost since the fight began.', riddle: 'Let your candle burn down to ten, and win all the same.' },
  { name: 'Black Mirror', pic: 'secret-2', needsHex: true, text: `Lose ${RULES.mirrorCost} life. The hex now aims only at whoever cast it.`, riddle: 'Let the boss strike you, and be cut by your skin or your thorns.' },
  { name: 'Black Mass', pic: 'secret-3', needsHex: true, text: 'Double the number of the hex, whoever it is aimed at.', riddle: 'One great blow on a boss, five and twenty strong.' },
  { name: 'Second Dawn', pic: 'secret-4', text: 'Your race power wakes now, whatever your life, even if you have used it.', riddle: 'Wake what sleeps in your blood, and beat a boss with it.' },
  { name: "Raven's Eye", pic: 'secret-5', text: "Until the fight ends you see your rivals' hands.", riddle: 'The Crow King sees every hand. Take his eye.' },
  { name: 'Moonless Night', pic: 'secret-6', needsHex: true, text: 'The hex vanishes and the round ends. You open the next one.', riddle: 'Quench a hex in a boss fight until nothing is left of it.' },
];
export const GOODS = 0, DEBT = 1, GLASS = 2, MASS = 3, SECOND = 4, EYE = 5, MOONLESS = 6;
// Once all seven have fallen they come back for another night, each harder than the last. What a night adds stays for the next ones.
export const NIGHTS = [
  { name: 'Night I', text: 'The bosses as they are.' },
  { name: 'Night II', text: 'Bosses and servants have a quarter more life and play like Archmages. Bosses who fought alone bring a servant.' },
  { name: 'Night III', text: `The boss starts every round with ${RULES.nightGuard} more guard.` },
  { name: 'Night IV', text: 'The boss holds 1 more card.' },
  { name: 'Night V', text: `The boss's spells are ${RULES.nightMight} stronger.` },
];
export const foe = (k, night = 1) => {
  const b = BOSSES[k], later = night > 1, alone = !b.servants.length, more = n => Math.round(n * (later ? 1 + RULES.nightLife : 1));
  return { life: more(b.life), level: later ? 2 : b.level, ...(later && alone ? { servants: [b.race], servant: RULES.nightServant, extra: RULES.nightExtra } : { servants: b.servants, servant: more(b.servant), extra: b.extra }) };
};
// How much of the boss you have worn down, from 0 to 1. The last one has to fall twice.
export function wornDown(s) {
  const b = s.players[s.boss.seat], again = s.boss.k === LAST ? Math.ceil(b.max / 2) : 0;
  return Math.min(1, Math.max(0, 1 - (b.life + (again && !b.risen ? again : 0)) / (b.max + again)));
}
// Souls for beating a boss, double the first time on each night. Losing pays nothing.
export const souls = (k, night, first) => Math.round((12 + 4 * k) * (first ? 2 : 1) * (1 + (night - 1) / 2));
const ASH = 0, PEARL = 1, SHARD = 2, FEATHER = 3, TEAR = 4, NIGHT = 5, CROWNED = 6;
// In the campaign the boss and the servants are on the same side.
export const allies = (s, a, b) => !!s.boss && a !== b && a !== s.boss.hero && b !== s.boss.hero;
export const rivals = (s, a, b) => a !== b && !allies(s, a, b);

const EMBER = 0, TIDE = 1, STONE = 2, GALE = 3, DAWN = 4, UMBRAL = 5;

// --- randomness: seed is part of the state so games can be saved and replayed
export function rand(s) {
  s.rng = (s.rng + 0x6d2b79f5) | 0;
  let t = Math.imul(s.rng ^ (s.rng >>> 15), 1 | s.rng);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export function shuffle(s, a) {
  for (let i = a.length - 1; i > 0; i--) { const j = (rand(s) * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export const maxLife = (race, seats, short, house) => Math.max(5, Math.round(((house ? house.life : RULES.life[seats]) + RACES[race].life) * (short ? RULES.short.life : 1)));
// Whose hand lies open: Dazzle for a round, Open Hands for everybody, and the Raven's Eye until the fight ends. Nothing washes the last two off.
export const faceUp = (s, i) => { const p = s.players[i]; return p.alive && !!(p.dazzled || s.event === OPEN || s.eye >= 0 && rivals(s, i, s.eye)); };
export const handSize = p => RULES.hand + (p.race === TIDE ? 1 : 0) + (p.life <= p.max / 2 ? RULES.desperate : 0) - p.chill + (wears(p, PEARL) ? 1 : 0) + rank(p, POCKETS) + (p.grip || 0) - (p.drowned ? 1 : 0);
export const sealOf = p => p.seal < 0 ? -1 : CARDS[p.seal].arcana;
export const powerOf = (p, card) => card.power + (p.race === EMBER && (card.el === FIRE || card.el2 === FIRE) ? 2 : 0) + (p.might || 0);

export function newGame(seats, seed, { ghosts = false, short = false, events = false, house = null, setup = null } = {}) {
  if (house) { house = tidyHouse(house, seats.length); short = false; events = house.eventEvery > 0; }
  const s = {
    v: 3, ring: seats.map((_, i) => i), crown: -1, rng: seed | 0, round: 0, leader: 0, turn: 0, phase: 'open', spell: null,
    deck: [], discard: [], ash: [], chain: [], winner: -1, ghosts, short, haunts: [], dir: 1, silence: -1, toll: -1,
    events, event: -1, coming: -1, boss: null,
    players: seats.map(x => ({
      name: x.name, race: x.race, human: !!x.human, max: maxLife(x.race, seats.length, short, house), life: maxLife(x.race, seats.length, short, house), hand: [], alive: true,
      omen: null, burn: 0, chill: 0, rooted: false, dazzled: false,
      chillNext: 0, rootNext: false, dazzleNext: false,
      used: false, seal: -1, bloom: 0, blight: 0, bond: -1, haste: false,
      guard: 0, guarded: false, shield: -1, passed: 0, spent: false, nightfall: false,
    })),
  };
  if (house) { s.house = house; for (const p of s.players) { if (house.hand !== RULES.hand) p.grip = house.hand - RULES.hand; if (!house.powers) p.spent = true; } }
  setup?.(s);
  s.deck = shuffle(s, CARDS.filter(c => fits(c, seats.length, s.boss) && (!house || (house.arcana || isSpell(c.id)) && (house.powers || c.arcana !== SECOND))).map(c => c.id));
  for (const p of s.players) refill(s, p);
  s.leader = (rand(s) * seats.length) | 0;
  startRound(s, []);
  return s;
}

// A campaign fight. You sit in seat 0 and the boss in seat 1.
export function newFight(k, me, seed) {
  const night = me.night || 1, b = { ...BOSSES[k], ...foe(k, night) };
  const s = newGame([{ ...me, human: me.human ?? true }, { name: b.name, race: b.race }, ...b.servants.map((race, j) => ({ name: (me.servant || 'Servant') + (b.servants.length > 1 ? ' ' + (j + 1) : ''), race }))], seed, { setup(s) {
    s.boss = { k, hero: 0, seat: 1, night }; s.events = k === LAST;
    if (k === LAST) s.coming = (rand(s) * EVENTS.length) | 0;
    s.players.forEach((p, i) => { if (i) p.life = p.max = i === 1 ? b.life : b.servant; });
    if (night > 3) s.players[1].grip = 1;
    if (night > 4) s.players[1].might = RULES.nightMight;
    s.players[1].art = 'boss-' + k;
    const p = s.players[0];
    p.life = p.max += b.extra;   // alone against several
    p.vows = [...(me.vows || [])]; p.secret = me.secret ?? -1;
    p.charm = me.charm ?? -1; p.charm2 = rank(p, OATH) ? me.charm2 ?? -1 : -1;
    p.life = p.max += RULES.vowLife * rank(p, HEART);
    if (wears(p, CROWNED)) p.life = p.max += RULES.charmLife;
    p.drowned = k === DROWNER;
  } });
  return s;
}

function draw(s, p) {
  if (!s.deck.length) {   // burnt cards come back only when there is nothing else left to draw
    const pile = s.discard.length ? s.discard : s.ash || []; if (!pile.length) return false;
    s.deck = shuffle(s, pile); if (s.discard.length) s.discard = []; else s.ash = [];
  }
  p.hand.push(s.deck.pop());
  return true;
}
export function refill(s, p, extra = 0) {
  // A card set aside as a guard is not replaced until the round is over.
  while (p.hand.length < handSize(p) + extra - (p.guarded && !wardOf(p, AIR) ? 1 : 0)) {
    if (!draw(s, p)) break;
  }
}
// These players throw their hands away and draw as many cards again. They draw first, so nobody gets an old card back while there are others.
function redeal(s, seats) {
  const old = seats.map(j => { const q = s.players[j], h = q.hand; q.hand = []; for (const _ of h) draw(s, q); return h; });
  s.discard.push(...old.flat());
  seats.forEach((j, k) => { const q = s.players[j]; while (q.hand.length < old[k].length && draw(s, q)); });
}
// Once only two are left, the cards that need more players leave the game. Whoever held one draws another.
function trim(s, ev) {
  const left = living(s).length, bad = id => !fits(CARDS[id], left, s.boss), gone = [...s.deck, ...s.discard, ...(s.ash ||= [])].filter(bad); s.ash = s.ash.filter(id => !bad(id));
  s.deck = s.deck.filter(id => !bad(id)); s.discard = s.discard.filter(id => !bad(id));
  for (const p of s.players) { const out = p.hand.filter(bad); p.hand = p.hand.filter(id => !bad(id)); gone.push(...out); for (const _ of out) draw(s, p); }
  if (gone.length) { s.out = [...(s.out || []), ...gone]; ev.push({ t: 'trim', n: gone.length }); }
}

// All healing goes through here so Blight always applies. Life has no upper limit.
const mend = (s, i, n) => gain(s, i, n * (s.event === SPRING ? 2 : 1));
function gain(s, i, n) {
  const p = s.players[i];
  if (p.blight || !p.alive) return 0;
  p.life += n;
  return n;
}

// s.ring is who sits where, clockwise. Cards can change it, and it stays changed.
export function nextSeat(s, i, dir = 1, ring = s.ring) {
  const n = ring.length;
  let k = ring.indexOf(i);
  do k = (k + dir + n) % n; while (!s.players[ring[k]].alive);
  return ring[k];
}
export const traded = (ring, a, b) => ring.map(x => x === a ? b : x === b ? a : x);
// The ring with `who` taken out and put back beside i: before them in turn order, or after.
export function reseat(s, who, i, after) {
  const ring = s.ring.filter(x => x !== who);
  ring.splice(ring.indexOf(i) + (after === (s.dir > 0) ? 1 : 0), 0, who);
  return ring;
}
export const living = s => s.players.map((p, i) => i).filter(i => s.players[i].alive);
export const stormBonus = s => s.house ? s.house.stormRound && stormAt(s.round + RULES.stormRound - s.house.stormRound) : stormAt(s.round + (s.short ? RULES.short.storm : 0));
const stormAt = round => Math.max(0, round - RULES.stormRound + 1) + 2 * Math.max(0, round - RULES.galeRound + 1);

function startRound(s, ev) {
  s.dir = 1; s.silence = s.toll = -1;
  if (s.events) s.event = s.coming;
  s.round++; s.phase = 'open'; s.spell = null; s.chain = []; s.turn = s.leader;
  const k = s.boss ? s.boss.k : -1, boss = s.boss && s.boss.seat;
  const order = [s.leader];
  for (let i = nextSeat(s, s.leader); i !== s.leader; i = nextSeat(s, i)) order.push(i);
  const els = shuffle(s, [0, 1, 2, 3, 4, 5]);
  if (darkness(s)) ev.push({ t: 'dark', step: darkness(s), n: bite(s), fresh: darkness(s) > darkness({ ...s, round: s.round - 1 }) });
  order.forEach((i, j) => {
    const p = s.players[i];
    p.haunted = false;
    p.omen = { kind: j % 2 ? 'exposed' : 'warded', el: els[j] };
    p.used = p.swapped = p.guarded = p.nightfall = p.haste = false; p.bond = -1; p.guard = 0; p.shield = -1; p.passed = 0;
    p.rooted = p.rootNext; p.dazzled = p.dazzleNext; p.chill = Math.min(2, p.chillNext);
    p.rootNext = p.dazzleNext = false; p.chillNext = 0;
    if (k === GARGOYLE && i === boss) p.guard = RULES.bossGuard;
    if (i === boss && s.boss.night > 2) p.guard += RULES.nightGuard;
    if (wears(p, SHARD)) p.guard += RULES.charmGuard;
    p.guard += RULES.vowGuard * rank(p, VIGIL);
    if (wears(p, NIGHT)) p.omen.kind = 'warded';
    if (k === MOTHER && i !== boss && i === s.boss.hero && !wears(p, NIGHT)) p.omen.kind = 'exposed';
    if (k === MOTHER && i === boss) p.omen.kind = 'warded';
    if (p.burn) {
      const lost = Math.min(p.burn, p.life - 1);   // burn never finishes anyone
      p.life -= lost; p.burn = 0;
      if (lost) ev.push({ t: 'burn', p: i, n: lost });
    }
    if (darkness(s)) {
      const n = Math.min(bite(s), p.life - 1);   // it never finishes anyone either
      p.life -= n;
    }
    if (p.bloom) { p.bloom--; const n = mend(s, i, RULES.bloom); if (n) ev.push({ t: 'bloom', p: i, n }); }
    const rest = (k === ABBESS && i === boss ? RULES.bossHeal : 0) + (wears(p, TEAR) ? RULES.charmHeal : 0);
    if (rest) { const n = mend(s, i, rest); if (n) ev.push({ t: 'rest', p: i, n }); }
  });
  trim(s, ev);
  if (k === CROWS && s.round > 1) {
    const from = s.boss.hero, h = s.players[from].hand;
    if (h.length) { const [card] = h.splice((rand(s) * h.length) | 0, 1); s.discard.push(card); ev.push({ t: 'steal', p: boss, from, card }); }
  }
  if (s.events) startEvent(s, ev);
  const lead = s.players[s.leader];
  // A leader must be able to open: a hand with no spell in it is replaced.
  while (!lead.hand.some(isSpell)) { s.discard.push(...lead.hand); lead.hand = []; refill(s, lead); }
  ev.push({ t: 'round', n: s.round, leader: s.leader });
  // Fallen players act first: each may flip one living player's omen.
  s.haunts = s.ghosts ? s.players.map((p, i) => i).filter(i => !s.players[i].alive) : [];
  if (s.haunts.length) { s.phase = 'haunt'; s.turn = s.haunts[0]; }
}

function startEvent(s, ev) {
  const every = s.boss ? 1 : rule(s, 'eventEvery');
  if (s.event >= 0) {
    const e = { t: 'event', id: s.event }, all = s.ring.filter(i => s.players[i].alive);
    if (s.event === TABLES) {
      const hands = all.map(i => s.players[i].hand);
      all.forEach((i, j) => { s.players[i].hand = hands[(j + all.length - 1) % all.length]; refill(s, s.players[i]); });
    } else if (s.event === ILL) for (const i of all) { if (!wears(s.players[i], NIGHT)) s.players[i].omen.kind = 'exposed'; }
    else if (s.event === SCALES) {
      const life = i => s.players[i].life, hi = all.reduce((a, b) => life(b) > life(a) ? b : a), lo = all.reduce((a, b) => life(b) < life(a) ? b : a);
      const n = Math.min(RULES.level, (life(hi) - life(lo)) >> 1);
      if (n > 0) { s.players[hi].life -= n; s.players[lo].life += n; Object.assign(e, { from: hi, to: lo, n }); }
    }
    ev.push(e);
  }
  // Roll the next one a round before it happens.
  const pool = [...EVENTS.keys()].filter(x => x !== s.event && x !== s.coming);
  s.coming = (s.round + 1) % every ? -1 : pool[(rand(s) * pool.length) | 0];
}

export function matches(s, i, cardId) {
  const c = CARDS[cardId];
  if (c.arcana !== undefined) return false;
  if (!s.spell) return true;
  return c.el === s.spell.el || c.el2 === s.spell.el || c.form === s.spell.form || (s.players[i].race === GALE && c.form === (!s.boss && living(s).length > 2 ? SHIFT : BOLT));
}

// What element relation a card has with the live hex: fuel, quench or neutral.
export function relation(spell, card) {
  const [el] = sides(spell, card);
  return el === spell.el ? 'fuel' : ELEMENTS[spell.el].opposite === el ? 'quench' : 'neutral';
}

// Pure: the hex that would exist after player i plays this action.
export const wakesAt = p => Math.floor(p.max * (wears(p, FEATHER) ? .75 : .5));
export const awake = p => p.alive && !p.spent && (!!p.woken || p.life <= wakesAt(p));
export const shieldsOf = id => [CARDS[id].el, CARDS[id].el2].filter(e => e !== undefined);   // a twin brings both its elements
const wardOf = (p, el) => p.guarded && (p.shield ?? -1) >= 0 && shieldsOf(p.shield).includes(el);
export const guardValue = (p, id) => isSpell(id) ? Math.ceil(powerOf(p, CARDS[id]) * RULES.guardShare) + (shieldsOf(id).includes(EARTH) ? RULES.shieldEarth : 0) : RULES.arcanaGuard;
// Guarding answers a hex that is about to hurt you. Nothing stops a piercing one.
export const canGuard = (s, i = s.turn) => s.phase === 'weave' && !s.players[i].guarded && s.spell.form !== PIERCE && s.spell.targets.includes(i) && impact(s, s.spell, i) < 0;

// Pure: the hex after player i uses their race power on it.
export function empower(s, i, a) {
  const sp = s.spell, race = s.players[i].race;
  if (race === EMBER) return { ...sp, el: FIRE, amt: sp.amt + RULES.immolate };
  if (race === TIDE) return { ...sp, targets: living(s).filter(x => !sp.targets.includes(x)) };
  if (race === GALE) return { ...sp, targets: [...new Set(sp.targets.map(x => x === i ? a.target : x))].sort((x, y) => x - y) };
  if (race === DAWN) return { ...sp, heal: !sp.heal, brands: [] };
  return sp;
}

function nextRival(s, i, ring) {
  let k = nextSeat(s, i, 1, ring);
  while (allies(s, i, k)) k = nextSeat(s, k, 1, ring);
  return k;
}
export function weave(s, i, a) {
  const c = CARDS[a.card], pw = powerOf(s.players[i], c), k = c.form === SWELL ? 2 : 1, old = s.spell;
  const [met, left] = sides(old, c);
  let amt, heal, targets, brands;
  if (!old) {
    amt = pw * k + rule(s, 'openBonus') + stormBonus(s) + (wears(s.players[i], ASH) ? RULES.charmOpen : 0) + RULES.vowOpen * rank(s.players[i], WORD);
    heal = s.event === UPSIDE; brands = [];   // healing opens on yourself, harm on the next rival
    targets = [heal !== (c.form === INVERT) ? i : nextRival(s, i, c.form === TRADE ? traded(s.ring, i, a.target) : s.ring)];
  } else {
    const r = relation(old, c);
    amt = Math.max(0, old.amt + k * (r === 'fuel' ? pw : r === 'quench' ? -pw : RULES.neutralGain));
    heal = old.heal; targets = old.targets; brands = old.brands;
    if (r === 'fuel' && met === FIRE) amt += RULES.flare;
    if (r === 'fuel' && met === LIGHT) brands = [];
  }
  if (c.form === BOLT) targets = [a.target];
  else if (c.form === TRADE) { if (old) targets = targets.map(x => x === i ? a.target : x === a.target ? i : x).sort((x, y) => x - y); }
  else if (c.form === NOVA) targets = living(s).filter(x => rivals(s, x, i));
  else if (c.form === CHAIN) targets = living(s).filter(x => targets.includes(x) || (rivals(s, x, i) && (targets.includes(nextSeat(s, x)) || targets.includes(nextSeat(s, x, -1)))));
  else if (c.form === JUDGE) {
    const foes = living(s).filter(x => rivals(s, x, i)), most = Math.max(...foes.map(x => s.players[x].life));
    targets = foes.filter(x => s.players[x].life === most);
  } else if (c.form === SHIFT) targets = targets.map(x => nextSeat(s, x, a.dir)).sort((x, y) => x - y);
  else if (c.form === INVERT) heal = !heal;
  else if (c.form === BRAND) brands = [...brands, c.el, ...(c.el2 === undefined ? [] : [c.el2])];
  if (s.boss && s.boss.k === WIDOW && i === s.boss.seat && !heal && !brands.includes(FIRE)) brands = [...brands, FIRE];
  return { el: left, form: c.form, amt, heal, targets, brands, last: i, strands: (old ? old.strands : 0) + 1 };
}

// Pure: the hex after player i steps out of it.
export function unveil(s, i) {
  const rest = s.spell.targets.filter(x => x !== i);
  return { ...s.spell, targets: rest.length ? rest : [s.spell.last] };
}
// The last spell on the chain that can still be picked up.
export const echoOf = s => { const c = s.chain.findLast(x => !x.bell); return c && s.discard.includes(c.card) ? c.card : -1; };

// Pure: signed life change for player i if this hex landed now (before life caps).
export function impact(s, spell, i) {
  if (!spell.targets.includes(i) || spell.amt <= 0) return 0;
  const p = s.players[i], o = p.omen;
  const pierce = spell.form === PIERCE && !spell.heal;
  if (o && o.kind === 'warded' && o.el === spell.el && !pierce) return 0;
  let n = spell.amt + (o && o.kind === 'exposed' && o.el === spell.el ? RULES.exposed : 0);
  if (spell.heal) {
    if (p.race === DAWN) n += RULES.dawnHeal;
    if (p.race === UMBRAL) n = Math.floor(n / 2);
    return s.event === SPRING ? n * 2 : n;
  }
  n += surge(s);
  if (p.race === EMBER && spell.el === WATER) n += 1;
  if (p.race === TIDE && spell.el === AIR) n += 2;
  if (p.race === DAWN && spell.el === SHADOW) n += 1;
  if (p.race === STONE) n -= RULES.stoneSkin;
  if (!pierce) n -= p.guard;
  return -Math.max(0, n) || 0;
}

export function legalActions(s) {
  const i = s.turn, p = s.players[i], out = [], seen = new Set();
  if (s.phase === 'over') return out;
  if (s.phase === 'haunt') return [{ type: 'rest' }, ...living(s).filter(t => !s.players[t].haunted).map(target => ({ type: 'haunt', target }))];
  if (isLegal(s, { type: 'secret' })) out.push({ type: 'secret' });
  if (!p.used) for (const card of p.hand) {
    const k = CARDS[card].arcana;
    if (k === undefined || seen.has('a' + k)) continue;
    seen.add('a' + k);
    if (ARCANA[k].target) { for (const target of living(s)) if (isLegal(s, { type: 'arcana', card, target })) out.push({ type: 'arcana', card, target }); }
    else if (isLegal(s, { type: 'arcana', card })) out.push({ type: 'arcana', card });
  }
  for (const id of p.hand) {
    if (!matches(s, i, id)) continue;
    const c = CARDS[id], key = c.el2 === undefined ? c.el * 1000 + c.form * 10 + c.power : 'twin' + id;
    if (seen.has(key)) continue;
    seen.add(key);
    if (c.form === BOLT) for (const t of living(s)) out.push({ type: 'cast', card: id, target: t });
    else if (c.form === TRADE) { for (const t of living(s)) if (t !== i) out.push({ type: 'cast', card: id, target: t }); }
    else if (c.form === SHIFT) for (const dir of [1, -1]) out.push({ type: 'cast', card: id, dir });
    else out.push({ type: 'cast', card: id });
  }
  if (s.phase === 'weave') {
    for (const a of awake(p) ? [{ type: 'power' }, ...living(s).map(target => ({ type: 'power', target }))] : []) if (isLegal(s, a)) out.push(a);
    if (canGuard(s, i)) for (const g of p.hand) out.push({ type: 'pass', guard: g });
    out.push({ type: 'pass' });
  }
  return out;
}

// Why the player whose turn it is can't play this arcana now, or '' if they can. A card that would do nothing stays in the hand.
const opensNext = s => s.crown >= 0 && s.players[s.crown].alive ? s.crown : nextSeat(s, s.leader);
// The same for your hidden card.
export function secretBlocked(s) {
  const i = s.turn, p = s.players[i], sp = s.spell, k = p.secret;
  if (p.used) return 'used';
  if (s.event === STILL) return 'still';
  if (s.silence >= 0 && rivals(s, s.silence, i)) return 'silence';
  if (SECRETS[k].needsHex && !sp) return 'hex';
  if (k === DEBT) return p.blight ? 'blight' : p.max - p.life < RULES.debt ? 'whole' : '';
  if (k === GLASS) return p.life <= RULES.mirrorCost ? 'weak' : sp.last === i ? 'own' : sp.targets.length === 1 && sp.targets[0] === sp.last ? 'mirrored' : '';
  if (k === SECOND && awake(p)) return 'awake';
  return '';
}
function playSecret(s, i, ev) {
  const p = s.players[i], k = p.secret, e = { t: 'secret', p: i, id: k, n: 0 };
  p.used = p.told = true; ev.push(e);
  if (k === GOODS) for (let n = 0; n < RULES.graveCards; n++) draw(s, p);
  else if (k === DEBT) e.n = mend(s, i, Math.floor((p.max - p.life) / RULES.debt));
  else if (k === GLASS) { p.life -= RULES.mirrorCost; s.spell = { ...s.spell, targets: [s.spell.last] }; }
  else if (k === MASS) s.spell = { ...s.spell, amt: s.spell.amt * 2 };
  else if (k === SECOND) { p.spent = false; p.woken = true; }
  else if (k === EYE) s.eye = i;
  else if (k === MOONLESS) { s.crown = i; endRound(s, ev); }
}
const ill = q => q.blight > 1 && !q.bloom;   // Blight could do nothing more to them
export function blocked(s, id) {
  const i = s.turn, p = s.players[i], n = CARDS[id].arcana, k = ARCANA[n], sp = s.spell;
  if (p.used) return 'used';
  if (s.event === STILL) return 'still';
  if (s.silence >= 0 && rivals(s, s.silence, i)) return 'silence';
  if (k.kind === 'seal' && p.seal >= 0) return 'seal';
  if (!fits(CARDS[id], living(s).length, s.boss)) return 'few';
  if (k.needsHex && !sp) return 'hex';
  if (n === VEIL) return p.life <= RULES.veil ? 'weak' : !sp.targets.includes(i) || (sp.targets.length === 1 && sp.last === i) ? 'aim' : '';
  if (n === GOAT && living(s).every(x => !rivals(s, x, i) || sp.targets.includes(x))) return 'all';
  if (n === UNRAVEL && sp.strands < 2 && !sp.brands.length) return 'first';
  if (n === BELL && sp.strands >= finalStrand(s) - 1) return 'last';
  if (n === ECHO && echoOf(s) < 0) return 'echo';
  if (n === CROWN && opensNext(s) === i) return 'crown';
  if ((n === PLAGUE || n === DOLL) && living(s).every(x => !rivals(s, x, i) || !s.players[x].hand.length)) return 'hands';
  const foes = living(s).filter(x => rivals(s, x, i)).map(x => s.players[x]);
  if (p.blight && (n === WIND || n === HUSH && foes.every(q => q.seal < 0))) return 'blight';
  if (n === BLIGHT && foes.every(ill)) return 'ill';
  if (n === TITHE && foes.every(q => q.life < 2)) return 'poor';
  return '';
}

// Why the player whose turn it is can't swap a card, or '' if they can.
export function swapBlocked(s) {
  const p = s.players[s.turn];
  return p.race === STONE ? 'stone' : p.swapped ? 'used' : p.life <= rule(s, 'swapCost') ? 'weak' : s.deck.length + s.discard.length + (s.ash || []).length ? '' : 'empty';
}
export function isLegal(s, a) {
  if (s.phase === 'over') return false;
  if (a.type === 'rest') return s.phase === 'haunt';
  if (a.type === 'haunt') { const q = s.players[a.target]; return s.phase === 'haunt' && !!q?.alive && !q.haunted; }
  if (s.phase === 'haunt') return false;
  const p = s.players[s.turn], c = CARDS[a.card];
  if (a.type === 'power') {
    if (s.phase !== 'weave' || !awake(p)) return false;
    if (p.race === GALE) return s.spell.targets.includes(s.turn) && rivals(s, a.target, s.turn) && !!s.players[a.target]?.alive;
    return a.target === undefined && (p.race !== TIDE || s.spell.targets.length < living(s).length);
  }
  if (a.type === 'secret') return (p.secret ?? -1) >= 0 && !p.told && !secretBlocked(s);
  if (a.type === 'pass' && a.guard !== undefined) return canGuard(s) && p.hand.includes(a.guard);
  if (a.type === 'pass') return s.phase === 'weave';
  if (a.type === 'swap') return !swapBlocked(s) && p.hand.includes(a.card);
  if (a.type === 'arcana') {
    const k = c && ARCANA[c.arcana];
    if (!k || !p.hand.includes(a.card) || blocked(s, a.card)) return false;
    if (c.arcana === SNARE && (s.players[a.target]?.rooted || s.players[a.target]?.passed === 1)) return false;
    if ((c.arcana === BANISH || c.arcana === BECKON) && (!s.players[a.target]?.alive || nextSeat(s, s.turn, c.arcana === BECKON ? s.dir : -s.dir) === a.target)) return false;
    if (c.arcana === BLIGHT && s.players[a.target] && ill(s.players[a.target])) return false;
    if (c.arcana === DOLL && !s.players[a.target]?.hand.length) return false;
    if (c.arcana === GOAT && s.spell.targets.includes(a.target)) return false;
    return !k.target || (rivals(s, a.target, s.turn) && !!s.players[a.target]?.alive);
  }
  if (!c || !p.hand.includes(a.card) || !matches(s, s.turn, a.card)) return false;
  if (c.form === BOLT) return Number.isInteger(a.target) && !!s.players[a.target]?.alive;
  if (c.form === TRADE) return a.target !== s.turn && !!s.players[a.target]?.alive;
  if (c.form === SHIFT) return a.dir === 1 || a.dir === -1;
  return true;
}

// Mutates s, returns the list of things that happened (for animation and the log).
export function apply(s, a) {
  if (!isLegal(s, a)) throw new Error('Illegal action ' + JSON.stringify(a));
  const ev = [], i = s.turn, p = s.players[i];
  if (s.phase === 'haunt') {
    if (a.type === 'haunt') {
      const q = s.players[a.target];
      q.omen = { kind: q.omen.kind === 'warded' ? 'exposed' : 'warded', el: q.omen.el };
      q.haunted = true;
      ev.push({ t: 'haunt', p: i, target: a.target, kind: q.omen.kind, el: q.omen.el });
    }
    s.haunts.shift();
    // Nobody left to haunt: don't ask the remaining ghosts.
    if (s.haunts.length && living(s).some(t => !s.players[t].haunted)) s.turn = s.haunts[0]; else { s.phase = 'open'; s.turn = s.leader; }
    return ev;
  }
  const was = s.spell;
  if (a.type === 'arcana') { playArcana(s, i, a, ev); reopen(s, was); return ev; }   // your turn continues
  if (a.type === 'secret') { playSecret(s, i, ev); reopen(s, was); return ev; }
  if (a.type === 'swap') {   // your turn continues, whatever you draw
    p.swapped = true; p.life -= rule(s, 'swapCost'); p.hand.splice(p.hand.indexOf(a.card), 1);
    draw(s, p); s.discard.push(a.card);   // in this order, or an empty deck could hand the same card back
    while (s.phase === 'open' && p.hand.length && !p.hand.some(isSpell)) { s.discard.push(p.hand.pop()); draw(s, p); }   // whoever opens must keep a spell to open with
    ev.push({ t: 'swap', p: i, card: a.card, got: p.hand.at(-1), n: rule(s, 'swapCost') });
    return ev;
  }
  if (a.type === 'cast') {
    const c = CARDS[a.card], before = s.spell, rel = before ? relation(before, c) : 'open';
    s.spell = weave(s, i, a);
    if (c.form === TRADE) s.ring = traded(s.ring, i, a.target);
    p.hand.splice(p.hand.indexOf(a.card), 1);
    s.discard.push(a.card);
    s.chain.push({ card: a.card, by: i });
    s.phase = 'weave';
    for (const q of s.players) if (q.passed > 1) q.passed = 0;
    ev.push({ t: 'cast', p: i, card: a.card, rel, from: before ? before.amt : 0, to: s.spell.amt, dir: a.dir, target: c.form === TRADE ? a.target : undefined });
    if (rel === 'fuel') spark(s, i, sides(before, c)[0], before, ev);
    refill(s, p);
    if (s.spell.amt === 0) {
      ev.push({ t: 'fizzle', p: i, n: mend(s, i, RULES.fizzleHeal) });
      endRound(s, ev);
      return ev;
    }
    if (s.spell.strands >= finalStrand(s) || p.nightfall) { land(s, ev); return ev; }
    if (p.haste) { p.haste = false; return ev; }   // Quickening: play again
  } else if (a.type === 'power') {
    p.spent = true;
    ev.push({ t: 'power', p: i, race: p.race, target: a.target, n: mend(s, i, RULES.awakenHeal + RULES.vowHeal * rank(p, BLOOD)) });
    if (p.race === STONE) p.guard += RULES.standFirm;
    else if (p.race === UMBRAL) p.nightfall = true;
    else { s.spell = empower(s, i, a); reopen(s, was); }
    return ev;   // your turn continues
  } else {
    let stops, gains = {};
    // 1: passed, out until the next round. 2: only missed a turn. 3: guarding, or passed in the campaign, which only lasts until
    // the hex changes: a guard costs a card, and a boss with servants could weave on with nobody left to answer. Declining to change your own hex is not a pass.
    if (s.spell.last !== i) p.passed = s.boss || a.guard !== undefined ? 3 : 1;
    if (a.guard !== undefined) { p.hand.splice(p.hand.indexOf(a.guard), 1); (s.ash ||= []).push(a.guard); stops = guardValue(p, a.guard); p.guard += stops; p.guarded = true; p.shield = a.guard; gains = raise(s, i); }
    p.nightfall = p.haste = false;
    refill(s, p);
    ev.push({ t: 'pass', p: i, guard: a.guard, stops, ...gains });
    const due = s.toll >= 0 && (p.passed === 1 || p.passed === 3) && rivals(s, s.toll, i) ? Math.min(RULES.toll, p.life - 1) : 0;
    if (due) { p.life -= due; ev.push({ t: 'toll', p: i, n: due }); }
  }
  advance(s, ev);
  return ev;
}

// A missed turn is over once the hex changes, and so are a guard and a pass in the campaign, whether a spell changed it or something else.
function reopen(s, was) {
  const sp = s.spell, look = x => [x.amt, x.heal, x.el, x.targets].join();
  if (s.phase === 'weave' && was && sp && look(sp) !== look(was)) for (const q of s.players) if (q.passed > 1) q.passed = 0;
}

// A card becomes a shield: what its element does at once.
function raise(s, i) {
  const p = s.players[i], q = s.players[s.spell.last], out = { healed: 0, took: 0 };
  if (wardOf(p, WATER)) out.healed = mend(s, i, RULES.shieldWater);
  if (wardOf(p, LIGHT) && p.omen?.kind === 'exposed') p.omen = null;
  if (wardOf(p, SHADOW) && rivals(s, s.spell.last, i)) { const n = Math.min(RULES.shieldShadow, q.life - 1); q.life -= n; out.took = n; mend(s, i, n); }
  return out;
}

function spark(s, i, el, before, ev) {
  const prev = before.last, p = s.players[i], q = s.players[prev], e = { t: 'spark', p: i, el, n: 0 };
  // Nothing to take from yourself or your own side, and no brands to wipe: no spark.
  if ((el === AIR || el === SHADOW) && !rivals(s, prev, i) || el === AIR && !q.hand.length || el === LIGHT && !before.brands.length) return;
  if (el === WATER) e.n = mend(s, i, RULES.mist);
  else if (el === EARTH) p.guard += RULES.bulwark;
  else if (el === AIR) s.discard.push(q.hand.splice((rand(s) * q.hand.length) | 0, 1)[0]);
  else if (el === SHADOW) { const n = Math.min(RULES.siphon, q.life - 1); q.life -= n; e.n = n; mend(s, i, n); }
  e.victim = prev;
  ev.push(e);
}

function playArcana(s, i, a, ev) {
  const p = s.players[i], id = CARDS[a.card].arcana;
  p.hand.splice(p.hand.indexOf(a.card), 1);
  p.used = true;
  const e = { t: 'arcana', p: i, id, target: a.target, n: 0 };
  ev.push(e);
  if (ARCANA[id].kind === 'seal') { p.seal = a.card; return; }
  s.discard.push(a.card);
  if (id === WIND) e.n = mend(s, i, RULES.windBase + (s.spell ? s.spell.strands : 0));
  else if (id === PRICE) { e.n = mend(s, i, RULES.priceHeal); s.spell = { ...s.spell, amt: s.spell.amt + RULES.priceGrow }; }
  else if (id === BLOOM) p.bloom = RULES.bloomRounds;
  else if (id === BLIGHT) { s.players[a.target].blight = 2; s.players[a.target].bloom = 0; }
  else if (id === BOND) p.bond = a.target;
  else if (id === UNRAVEL) { s.spell = { ...s.spell, strands: Math.max(1, s.spell.strands - 2), brands: [] }; while (s.chain.length > s.spell.strands) s.chain.shift(); }
  else if (id === BELL) { const to = Math.max(s.spell.strands, Math.min(finalStrand(s) - 1, s.spell.strands + 2)); s.spell = { ...s.spell, strands: to }; while (s.chain.length < to) s.chain.unshift({ bell: true, by: i }); }
  else if (id === TITHE) {
    const rich = living(s).filter(j => rivals(s, j, i)).reduce((x, y) => s.players[y].life > s.players[x].life ? y : x), n = Math.min(RULES.tithe, s.players[rich].life - 1);
    s.players[rich].life -= n; e.target = rich; e.n = mend(s, i, n); e.took = n;
  }
  else if (id === RAIN) { p.burn = p.blight = p.chill = p.chillNext = 0; p.rooted = p.rootNext = p.dazzled = p.dazzleNext = false; e.n = mend(s, i, RULES.rain); }
  else if (id === VEIL) { p.life -= RULES.veil; s.spell = unveil(s, i); }
  else if (id === WIDDER) s.dir = -s.dir;
  else if (id === FATES) { const q = s.players[a.target]; [p.omen, q.omen] = [q.omen, p.omen]; }
  else if (id === ECHO) { const c = echoOf(s); s.discard.splice(s.discard.lastIndexOf(c), 1); p.hand.push(c); e.took = c; }
  else if (id === GOAT) s.spell = { ...s.spell, targets: [...s.spell.targets, a.target].sort((x, y) => x - y) };
  else if (id === SILENCE) s.silence = i;
  else if (id === TOLL) s.toll = i;
  else if (id === SNARE) s.players[a.target].rooted = true;
  else if (id === BANISH || id === BECKON) s.ring = reseat(s, a.target, i, id === BECKON);
  else if (id === CAROUSEL) {
    const foes = s.ring.filter(x => x !== i && s.players[x].alive), was = foes.join();
    while (foes.join() === was) shuffle(s, foes);
    s.ring = s.ring.map(x => x !== i && s.players[x].alive ? foes.shift() : x);
  }
  else if (id === PLAGUE || id === DOLL) redeal(s, id === DOLL ? [a.target] : living(s).filter(j => rivals(s, j, i)));
  else if (id === QUICK) p.haste = true;
  else if (id === CROWN) s.crown = i;
  else if (id === WILD) { s.discard.push(...p.hand); p.hand = []; refill(s, p, 1); }
  else if (id === HUSH) {
    let broken = 0;
    s.players.forEach((q, j) => { if (rivals(s, j, i) && q.seal >= 0) { broken++; ev.push({ t: 'broken', p: j, id: sealOf(q) }); s.discard.push(q.seal); q.seal = -1; } });
    e.n = mend(s, i, RULES.hush * (1 + broken));
  }
}

function spendSeal(s, i, ev, victim) {
  const p = s.players[i], id = sealOf(p);
  s.discard.push(p.seal); p.seal = -1;
  ev.push({ t: 'seal', p: i, id, victim });
}

// Who can still answer the hex: not its weaver, and nobody who has passed this round or is missing a turn.
export const toAnswer = s => living(s).filter(i => i !== s.spell.last && !s.players[i].passed);

function advance(s, ev) {
  for (;;) {
    const left = toAnswer(s);
    if (!left.length) { land(s, ev); return; }
    do s.turn = nextSeat(s, s.turn, s.dir); while (!left.includes(s.turn));
    const p = s.players[s.turn];
    if (!p.rooted) return;
    p.rooted = false; p.passed = 2;
    ev.push({ t: 'rooted', p: s.turn });
  }
}

function land(s, ev) {
  const sp = s.spell, last = s.players[sp.last], alive = living(s);
  const change = s.players.map(() => 0), seals = [];
  // Seals answer in seat order, starting with the last weaver.
  const order = [sp.last];
  for (let i = nextSeat(s, sp.last); i !== sp.last; i = nextSeat(s, i)) order.push(i);
  const struck = sp.targets.map(i => ({ p: i, raw: impact(s, sp, i) }));
  if (sp.heal) {
    // The biggest healing draws the first seal. One seal answers one player's healing.
    for (const h of struck.slice().sort((x, y) => y.raw - x.raw)) {
      if (h.raw <= 0 || s.players[h.p].blight) continue;
      const i = order.find(j => rivals(s, j, h.p) && (sealOf(s.players[j]) === THIEF || sealOf(s.players[j]) === CUP));
      if (i === undefined) { change[h.p] += h.raw; s.players[h.p].burn = 0; continue; }
      const id = sealOf(s.players[i]);
      spendSeal(s, i, seals, h.p);
      if (id === THIEF) change[i] += h.raw; else change[h.p] -= h.raw >> 1;
    }
  } else {
    for (const h of struck) {
      if (wardOf(s.players[h.p], FIRE) && rivals(s, sp.last, h.p)) change[sp.last] -= RULES.shieldFire;
      if (h.raw >= 0) continue;
      let n = -h.raw;
      const p = s.players[h.p];
      if (sealOf(p) === MIRROR && n > 1) {
        const back = n >> 1;
        n -= back; const foe = rivals(s, sp.last, h.p); spendSeal(s, h.p, seals, foe ? sp.last : h.p);
        if (foe) change[sp.last] -= back;
      }
      if (sealOf(p) === THORNS && rivals(s, sp.last, h.p)) {
        spendSeal(s, h.p, seals, sp.last);
        n = Math.max(0, n - RULES.thorns); change[sp.last] -= RULES.thorns;
      }
      change[h.p] -= n;
      if (p.bond >= 0) change[p.bond] -= n;
    }
  }
  const hits = [];
  for (const i of alive) {
    const p = s.players[i], before = p.life;
    if (change[i] > 0) gain(s, i, change[i]); else p.life += change[i];
    if (p.life < before) p.bloom = 0;
    if (sp.targets.includes(i) || change[i]) hits.push({ p: i, n: p.life - before });
  }
  ev.push({ t: 'land', spell: sp, hits }, ...seals);
  for (const i of alive) if (rivals(s, sp.last, i) && s.players[i].life <= 0 && sealOf(s.players[i]) === BREATH) {
    spendSeal(s, i, ev, sp.last); last.life -= RULES.lastBreath;
  }
  for (const i of alive) if (s.players[i].life <= 0 && sealOf(s.players[i]) === PHOENIX) {
    spendSeal(s, i, ev, i); s.players[i].life = RULES.phoenix;
  }
  if (s.boss) { const p = s.players[s.boss.hero], n = RULES.vowStand * rank(p, STAND); if (p.alive && p.life <= 0 && n && !p.stood) { p.stood = true; p.life = n; ev.push({ t: 'stand', p: s.boss.hero, n }); } }
  // The last boss gets up once.
  if (s.boss && s.boss.k === LAST) { const b = s.players[s.boss.seat]; if (b.alive && b.life <= 0 && !b.risen) { b.risen = true; b.life = Math.ceil(b.max / 2); ev.push({ t: 'rise', p: s.boss.seat, n: b.life }); } }
  if (!sp.heal) {
    const victims = struck.filter(h => h.raw < 0);
    for (const h of victims) for (const b of sp.brands) {
      const p = s.players[h.p];
      if (wardOf(p, LIGHT)) continue;
      if (b === FIRE) p.burn += RULES.burn;
      else if (b === WATER) p.chillNext++;
      else if (b === EARTH) p.rootNext = true;
      else if (b === AIR) for (let k = 0; k < RULES.scatter && p.hand.length; k++) s.discard.push(p.hand.splice((rand(s) * p.hand.length) | 0, 1)[0]);
      else if (b === LIGHT) p.dazzleNext = true;
      ev.push({ t: 'brand', p: h.p, el: b });
    }
    let gain = victims.length * RULES.drain * sp.brands.filter(b => b === SHADOW).length;
    if (victims.length && last.race === UMBRAL) gain += RULES.umbralHeal;
    if (sp.form === LEECH) gain += hits.reduce((n, h) => rivals(s, h.p, sp.last) && sp.targets.includes(h.p) && h.n < 0 ? n - h.n : n, 0) >> 1;
    if (gain && last.life > 0) { const n = mend(s, sp.last, gain); if (n) ev.push({ t: 'gain', p: sp.last, n }); }
  }
  // If the hex would leave nobody standing, the last weaver clings on.
  // In the campaign that means you and the boss: somebody has to win.
  const key = s.boss ? [s.boss.hero, s.boss.seat] : alive;
  if (key.every(i => s.players[i].life <= 0)) { const who = key.includes(sp.last) ? sp.last : s.boss.seat; s.players[who].life = 1; ev.push({ t: 'cling', p: who }); }
  for (const i of alive) {
    const p = s.players[i];
    if (p.life > 0) continue;
    p.life = 0; p.alive = false; p.omen = null; p.felledBy = sp.last;
    p.burn = p.bloom = p.blight = p.chillNext = 0; p.rootNext = p.dazzleNext = p.rooted = p.dazzled = false; p.bond = -1;
    s.discard.push(...p.hand); p.hand = [];
    if (p.seal >= 0) { s.discard.push(p.seal); p.seal = -1; }
    ev.push({ t: 'fall', p: i });
  }
  endRound(s, ev);
}

function endRound(s, ev) {
  const alive = living(s);
  if (s.boss && !(s.players[s.boss.hero].alive && s.players[s.boss.seat].alive)) { s.phase = 'over'; s.winner = s.players[s.boss.hero].alive ? s.boss.hero : s.boss.seat; ev.push({ t: 'win', p: s.winner }); return; }
  if (alive.length === 1) { s.phase = 'over'; s.winner = alive[0]; ev.push({ t: 'win', p: alive[0] }); return; }
  for (const i of alive) { const p = s.players[i]; if (p.blight) p.blight--; }
  s.leader = opensNext(s);
  s.crown = -1;
  startRound(s, ev);
}
