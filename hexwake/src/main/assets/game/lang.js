// Words in other languages. English is written in place and doubles as the key: T('Pass') is 'Pass' in English
// and looks up LT here. {0}, {1}... are filled in; an entry can be a function when the grammar needs one.
import * as E from './engine.js';
import * as F from './feats.js';
import { LEVELS } from './ai.js';

export let lang = 'en';
export function T(key, ...a) {
  const t = lang === 'lt' ? LT[key] ?? key : key;
  return typeof t === 'function' ? t(...a) : t.replace(/\{(\d)\}/g, (_, i) => a[i]);
}

// Lithuanian counts three ways: 1 gyvybė, 2 gyvybės, 10 gyvybių (and 21 is like 1, 12 is like 10).
export const count = (n, one, few, many) => {
  const d = Math.abs(n) % 10, h = Math.abs(n) % 100;
  return `${n} ${d === 0 || (h > 10 && h < 20) ? many : d === 1 ? one : few}`;
};
const lives = n => count(n, 'gyvybė', 'gyvybės', 'gyvybių');        // who? what?
const livesA = n => count(n, 'gyvybę', 'gyvybes', 'gyvybių');       // gain or pay what?
const livesG = n => count(n, 'gyvybės', 'gyvybių', 'gyvybių');      // lose what?
const R = E.RULES;

export const LT = {
  'You': 'Tu', 'you': 'tu', 'everyone': 'visi', 'everyone but {0}': 'visi, tik ne {0}', ' and ': ' ir ', 'Mage': 'Magas',
  // cards and table
  'Seal, set face down': 'Antspaudas, dedamas užverstas', 'Rite, works at once': 'Apeiga, veikia iškart', 'Relic seal, set face down': 'Relikvijos antspaudas, dedamas užverstas', 'Relic, works at once': 'Relikvija, veikia iškart',
  'Match one of its elements and the hex becomes the other.': 'Pritaikyk vieną jo stichiją, ir kerai virs kita.',
  'Warded': 'Apsauga', 'Exposed': 'Silpnybė', 'Ghost': 'Vaiduoklis', 'Fallen': 'Krito', 'Awake': 'Pabudo', 'Guard {0}': 'Skydas {0}', 'Seal': 'Antspaudas',
  'Bloom {0}': 'Žydi {0}', 'Blight': 'Maras', 'Bond: {0}': 'Ryšys: {0}', 'Burn {0}': 'Dega {0}', 'Chill': 'Šaltis', 'Root': 'Šaknys', 'Dazzle': 'Akinimas',
  'safe': 'saugu', 'Next': 'Toliau', 'Cast': 'Metė', 'Passed': 'Pasas', '{0} cards in hand': n => `Rankoje ${count(n, 'korta', 'kortos', 'kortų')}`,
  '<b>Who is thinking.</b> The box at the bottom is gone. Fire runs round the card of whoever is playing, and runes turn on it round an hourglass.': '<b>Kas galvoja.</b> Langelio apačioje nebėra. Aplink žaidžiančiojo kortelę bėga ugnis, o ant jos aplink smėlio laikrodį sukasi runos.',
  '<b>Forged arrows.</b> Harm flies as a thorned spear, healing as a green leaf, and a golden chain leads to whoever cast last. Labels, switches and frames match them.': '<b>Nukaltos rodyklės.</b> Žala skrieja kaip dygliuota ietis, gydymas – kaip žalias lapas, o auksinė grandinė veda prie paskutinio metusio. Etiketės, jungikliai ir rėmai jiems pritaikyti.',
  'All games': 'Visi', 'Tap a card to see what it does.': 'Paliesk kortą ir pamatysi, ką ji daro.', '{0} of {1} won': 'Pergalės: {0} iš {1}', '2 to 5 players': '2–5 žaidėjai', '{0} of 7 bosses': 'Valdovai: {0} iš 7', 'No won games here yet.': 'Laimėtų žaidimų čia dar nėra.', 'No lost games here yet.': 'Pralaimėtų žaidimų čia dar nėra.', 'The moves are kept for the last {0} games.': 'Ėjimai saugomi paskutinių žaidimų, iki {0}.',
  '<b>Your life card moves with your hand.</b> While others play it slides down onto your cards, so no room is wasted, and it rises again when it is your turn.': '<b>Gyvybių kortelė juda su kortomis.</b> Kol žaidžia kiti, ji nusileidžia prie tavo kortų, todėl vieta nešvaistoma, o atėjus tavo ėjimui vėl pakyla.',
  '<b>Steadier and lighter.</b> The table needs much less memory when a game starts. If Android ever stops the game, it now comes back by itself with your game saved. Settings also has Lighter effects for slower phones.': '<b>Stabiliau ir lengviau.</b> Prasidedant žaidimui stalui reikia daug mažiau atminties. Jei „Android“ kada nors sustabdys žaidimą, jis pats grįš su išsaugota partija. Nustatymuose atsirado ir lengvesni efektai lėtesniems telefonams.',
  'Lighter effects': 'Lengvesni efektai', 'For a phone that gets hot or slow': 'Jei telefonas kaista ar stringa', 'The game stopped': 'Žaidimas sustojo', 'Main menu': 'Pagrindinis meniu', 'Your game is saved up to the last move.': 'Tavo žaidimas išsaugotas iki paskutinio ėjimo.', 'If this happens again, send a picture of this window.': 'Jei taip nutiks vėl, atsiųsk šio lango nuotrauką.',
  'The phone ran out of memory.': 'Telefonui pritrūko atminties.', 'A part of Android that draws the game failed.': 'Sutriko „Android“ dalis, kuri piešia žaidimą.', 'The game stopped answering.': 'Žaidimas nustojo atsakyti.',
  '<b>Your own rules.</b> Choose Custom when you start a game and set everything on sliders: life, cards in hand, when the storm comes, how fast it gets harder and more. It works in rooms with friends too.': '<b>Tavo taisyklės.</b> Pradėdamas žaidimą pasirink „Savas“ ir viską nustatyk slankikliais: gyvybes, kortas rankoje, kada ateina audra, kaip greitai sunkėja ir dar daugiau. Veikia ir kambaryje su draugais.',
  '<b>Turn the hex.</b> Two great blades stand beside it: one turns every target clockwise, the other counterclockwise. The hex spins with them, and fire carries the targets to their new seats.': '<b>Pasuk kerus.</b> Šalia kerų stovi dvi didelės geležtės: viena pasuka visus taikinius pagal laikrodžio rodyklę, kita – prieš ją. Kerai apsisuka kartu, o ugnis nuneša taikinius į naujas vietas.',
  'Storm +{0}': 'Audra +{0}', '<b>Turn order:</b> {0}.': '<b>Eilė:</b> {0}.',
  'Menu': 'Meniu', 'Log': 'Eiga', 'Round {0}': '{0} raundas',
 
  'healing': 'gydymas', 'harm': 'žala', ', was {0}': ', buvo {0}', 'No hex yet.': 'Kerų dar nėra.',
  // hints
  '<b>You are a ghost.</b> Tap a player to flip their omen, from warded to exposed or back.': '<b>Tu esi vaiduoklis.</b> Paliesk žaidėją ir apversk jo ženklą: apsauga taps silpnybe arba atvirkščiai.',
  'The ghosts are stirring.': 'Vaiduokliai bunda.',
  '<b>You open the round.</b> Any spell will do.': '<b>Tu pradedi raundą.</b> Tinka bet koks burtas.',
  'Match <b>{0}</b> or <b>{1}</b> to rewrite it.': 'Pakeisti gali <b>{0}</b> arba <b>{1}</b>.',
  '<b>Nightfall.</b> Your next spell is final.': '<b>Sutemos.</b> Kitas tavo burtas bus paskutinis.',
  '<b>Slipstream.</b> Tap the rival who takes your place.': '<b>Išsprūdimas.</b> Paliesk varžovą, kuris užims tavo vietą.',
  'This costs you {0} life. ': n => `Prarasi ${livesA(n)}. `, 'This heals you {0}. ': 'Pasigydysi {0}. ',
  ' The next strand is final.': ' Kita gija bus paskutinė.', ' Final strand!': ' Paskutinė gija!',
  'You can play one arcana a round.': 'Per raundą gali žaisti vieną arkaną.', 'Iron Silence: no arcana until the round ends.': 'Geležinė tyla: iki raundo pabaigos arkanų žaisti negalima.', 'You already have a seal in place.': 'Jau turi padėtą antspaudą.', "It can't be used right now.": 'Dabar jos panaudoti negalima.',
  "It doesn't match {0} or {1}.": 'Netinka: reikia {0} arba {1}.',
  'Same element': 'Ta pati stichija', 'Opposite element': 'Priešinga stichija', 'New element': 'Nauja stichija', 'Opens': 'Pradžia',
  '{0} to ': '{0} → ', ', so it fizzles': ', todėl kerai užgęsta', ' for {0}': '. Taikinys: {0}',
  // buttons
  'See the result': 'Žiūrėti rezultatą', 'Rest this round': 'Šį raundą ilsėtis', 'Skip to the end': 'Peršokti į pabaigą', '{0} is thinking': '{0} galvoja',
  'Never mind': 'Persigalvojau', 'Cast it': 'Mesti', 'Set': 'Padėti', 'Play': 'Žaisti',
  'Swap': 'Keisti', 'for {0} life': 'už {0} gyv.', 'once a round': 'kartą per raundą', 'Thrown away': 'Išmesta', 'Pass': 'Pasuoti', 'Choose a card': 'Pasirink kortą', 'Close': 'Uždaryti', 'Back': 'Atgal',
  // player details
  '<b>Warded against {0}:</b> a hex of that element does nothing to them, harm or healing.': '<b>Apsauga ({0}):</b> šios stichijos kerai neveikia, nei žala, nei gydymas.',
  '<b>Exposed to {0}:</b> a hex of that element does {1} more, harm or healing.': '<b>Silpnybė ({0}):</b> šios stichijos kerai veikia {1} stipriau, ir žala, ir gydymas.',
  '<b>Your seal, {0}:</b> {1}': '<b>Tavo antspaudas, {0}:</b> {1}', '<b>A face-down seal</b> waits for the hex to land.': '<b>Užverstas antspaudas</b> laukia, kol kerai suveiks.',
  '<b>Cast:</b> made the last change to the hex. It lands when everyone else passes.': '<b>Metė:</b> paskutinis pakeitė kerus. Jie suveiks, kai visi kiti pasuos.',
  '<b>Guard {0}:</b> takes that much off any harm this round.': '<b>Skydas {0}:</b> tiek šį raundą sumažina bet kokią žalą.',
  '<b>Slow Bloom:</b> heals {0} at the start of the next {1} rounds, until a hex harms them.': (a, n) => `<b>Lėtas žydėjimas:</b> gydo po ${a} raundo pradžioje. Liko ${count(n, 'raundas', 'raundai', 'raundų')}. Baigiasi, kai kerai sužeidžia.`,
  '<b>Blight:</b> cannot heal.': '<b>Maras:</b> negali gydytis.',
  '<b>Burn:</b> loses {0} life when the next round starts.': n => `<b>Nudegimas:</b> kito raundo pradžioje praras ${livesA(n)}.`,
  '<b>Chill:</b> {0}': '<b>Šaltis:</b> {0}', '<b>Root:</b> {0}': '<b>Šaknys:</b> {0}', 'Hand face up': 'Atverstos kortos', 'Your hand is open': 'Kortos atverstos', '<b>Your hand is open:</b> your rivals can see it this round.': '<b>Tavo kortos atverstos:</b> šį raundą varžovai jas mato.', 'No cards left in hand.': 'Kortų nebeturi.', 'Round {0}, now': '{0} raundas, dabar', 'Later, in round {0}': 'Vėliau, {0} raunde',
  '{0}, {1} life, started with {2}, {3} cards': (r, a, b, n) => `${r}, ${lives(a)}, pradžioje ${b}, ${count(n, 'korta', 'kortos', 'kortų')}`,
  'Boon.': 'Privalumas.', 'Flaw.': 'Trūkumas.', 'Power.': 'Galia.', 'Power, {0}.': 'Galia: {0}.', 'Already used.': 'Jau panaudota.', 'Awake now.': 'Jau pabudo.', 'Wakes at {0} life.': n => `Pabunda, kai lieka ${lives(n)}.`,
  // results
  '{0} {1} healing lands': (n, el) => `${gen(el)} gydymas: ${n}`, '{0} {1} harm lands': (n, el) => `${gen(el)} žala: ${n}`, 'The hex fizzles out': 'Kerai užgęsta', 'Aimed at {0}.': 'Taikinys: {0}.',
  '{0} to {1} life': 'Gyvybės: {0} → {1}', 'Continue': 'Tęsti', 'See who won': 'Kas laimėjo?', 'Next round': 'Kitas raundas',
  'Pass the phone to {0}': 'Perduok telefoną. Eilė: {0}', 'Your hand is hidden until you tap.': 'Tavo kortos paslėptos, kol nepaliesi.', "I'm {0}": 'Čia aš, {0}',
  '{0}, {1} life left after a single round': (r, n) => `${r}, liko ${lives(n)}, vos vienas raundas`, '{0}, {1} life left after {2} rounds': (r, n, k) => `${r}. Liko ${lives(n)}, sužaista ${count(k, 'raundas', 'raundai', 'raundų')}`, 'Play again': 'Žaisti vėl', 'Change players': 'Keisti žaidėjus', 'Home': 'Pradžia',
  'Fate has chosen': 'Likimas parinko', 'Begin': 'Pradėti',
  // lessons
  'Not me': 'Tik ne aš', 'A Fire hex is aimed at you. Match its element or its type to rewrite it. Send it at someone else with your Bolt.': 'Į tave nutaikyti Ugnies kerai. Pakeisk juos tos pačios stichijos arba formos korta. Savo strėle nusiųsk juos kitam.', 'Tap the Fire Bolt, then tap a rival.': 'Paliesk Ugnies strėlę, tada varžovą.',
  'Put it out': 'Užgesink', 'Fire and Water are opposites. An opposite card subtracts its number, and a hex at 0 fizzles. You can only change element by matching the type.': 'Ugnis ir Vanduo yra priešingybės. Priešingos stichijos korta atima savo skaičių, o nulį pasiekę kerai užgęsta. Stichiją pakeisti gali tik tos pačios formos korta.', 'Water Nova is worth 5. That is exactly enough.': 'Vandens nova verta 5. Tiek ir reikia.',
  'Thank you': 'Ačiū', '14 harm is coming at you, and you are hurt. Invert keeps the number but turns harm into healing.': 'Tau gresia 14 žalos, o gyvybių turi mažai. Virsmas palieka skaičių, bet žalą paverčia gydymu.', 'Cast the Light Invert.': 'Mesk Šviesos virsmą.',
  'The weak spot': 'Silpna vieta', 'Moss has 9 life and is exposed to Water, so a Water hex does 4 more to them. This is the 7th strand: nobody can answer you. Finish Moss.': 'Moss turi 9 gyvybes ir silpnybę Vandeniui, todėl Vandens kerai padaro 4 daugiau žalos. Tai 7-oji gija: niekas nebegalės atsakyti. Pribaik varžovą.', 'Water Bolt turns it to 5, plus 4 for the exposure.': 'Vandens strėlė padaro 5, o silpnybė prideda dar 4.',
  'Not so fast': 'Ne taip greitai', 'Moss is about to heal 10 and you cannot match the hex. Play the skill card Stolen Grace: it waits face down and takes a healing meant for a rival. Then pass.': 'Moss tuoj pasigydys 10, o tinkamo burto neturi. Žaisk kortą Pavogta malonė: ji laukia užversta ir pasiima varžovui skirtą gydymą. Tada pasuok.', 'Tap Stolen Grace, set it face down, then pass.': 'Paliesk Pavogtą malonę, padėk ją užverstą, tada pasuok.',
  'Brace yourself': 'Laikykis', 'You have 6 life and nothing that matches. Any card can still save you: set one aside as a guard. Half its number comes off the harm, and its element helps too. The card is destroyed.': 'Turi 6 gyvybes ir nė vienos tinkamos kortos. Išgelbėti vis tiek gali bet kuri: atidėk ją kaip skydą. Pusė jos skaičiaus sumažins žalą, o padės ir jos stichija. Korta sunaikinama.', 'Earth Bolt 5 blocks 3, and Earth blocks 2 more. Select it, then tap Guard 5.': 'Žemės strėlė 5 sulaiko 3, o Žemė dar 2. Pasirink ją ir spausk „Skydas 5“.',
  'Awaken': 'Pabudimas', 'At half life or less your race power wakes. You are Emberkin: Immolate turns the hex to Fire and adds 5. Moss is warded against Earth, so this hex does nothing. Change that.': 'Kai lieka pusė gyvybių ar mažiau, pabunda tavo rasės galia. Tu esi žarijonis: Liepsnojimas paverčia kerus Ugnimi ir prideda 5. Moss turi apsaugą nuo Žemės, todėl šie kerai nieko nepadarys. Pakeisk tai.', 'Tap Immolate beside your life, use it, then pass.': 'Šalia savo gyvybių paliesk „Liepsnojimas“, panaudok, tada pasuok.',
  'Try it': 'Bandyti', 'Leave the lessons': 'Baigti pamokas', "You're ready": 'Jau moki', 'Well played': 'Puikiai', 'Not quite': 'Dar ne visai',
  'Each round also gives everyone a new ward or weak spot, so read the table before you cast. The rulebook has the rest.': 'Kiekvieną raundą visi gauna naują apsaugą arba silpnybę, todėl prieš mesdamas kortą apžvelk stalą. Visa kita rasi taisyklėse.', 'Lesson {0} of {1} done.': 'Pamoka {0} iš {1} baigta.',
  'Play a real game': 'Žaisti iš tikrųjų', 'Next lesson': 'Kita pamoka', 'Try again': 'Bandyti vėl', 'Back to the lesson': 'Grįžti į pamoką',
  // other screens
  'One spell on the table. Everyone rewrites it. Nobody wants to be under it.': 'Ant stalo vieni kerai. Visi juos keičia. Niekas nenori po jais pakliūti.', 'Continue your game': 'Tęsti žaidimą', 'Learn in {0} quick puzzles': n => `Išmok per ${count(n, 'trumpą galvosūkį', 'trumpus galvosūkius', 'trumpų galvosūkių')}`, 'New game': 'Naujas žaidimas', 'Lessons': 'Pamokos', 'Rulebook': 'Taisyklės', 'Most harm': 'Daugiausia žalos', 'Most healing': 'Daugiausia gydymo', 'Hardest blow': 'Stipriausias smūgis', 'You have won {0} of {1}': 'Tavo pergalės: {0} iš {1}',
  'Full game': 'Ilgas žaidimas', 'New in version {0}': 'Kas naujo {0} versijoje',
  '<b>Passed:</b> out until the next round.': '<b>Pasas:</b> iki kito raundo nebežaidžia.', '<b>Stuck:</b> misses this turn, but may answer again once the hex changes.': '<b>Įstrigo:</b> praleidžia šį ėjimą, bet galės atsakyti, kai kerai pasikeis.',
  'Stuck': 'Įstrigo', 'This round': 'Šis raundas', 'Everything this round': 'Visas šis raundas', 'Next: {0}': 'Toliau: {0}', 
  'Still Hall: nobody can play arcana this round.': 'Tylos menė: šį raundą arkanų žaisti negalima.',
  
  'Campaign': 'Kampanija', 'Your charm': 'Tavo talismanas', 'Bosses': 'Valdovai', 'Not yet': 'Dar ne', 'Beaten': 'Įveikta', 'Beat the one before first.': 'Pirma įveik ankstesnį.', 'Boss rule.': 'Valdovo taisyklė.', 'Fight': 'Į kovą', '{0} life': n => lives(n),
  'Seven bosses, and the last of them is Hexwake itself. Each breaks one rule, and some bring servants. Beat the boss and you win, whoever else is standing.': 'Tavęs laukia septyni valdovai, paskutinis jų yra pats Hexwake. Kiekvienas laužo po vieną taisyklę, kai kurie atsiveda tarnų. Įveik valdovą ir laimėsi, kad ir kas dar būtų gyvas.',
  'You can carry one into a fight.': 'Į kovą gali pasiimti vieną.', 'The prize: {0}.': 'Prizas: {0}.', 'You carry {0}.': 'Nešiesi: {0}.', 'This replaces your unfinished game.': 'Nebaigtas žaidimas bus pakeistas šia kova.',
  'Two servants fight at their side, with {0} life each. You start with {1} more life.': (n, k) => `Valdovui padeda du tarnai, kiekvienas turi ${livesA(n)}. Tu pradedi su ${count(k, 'gyvybe', 'gyvybėmis', 'gyvybių')} daugiau.`,
  'One servant fights at their side, with {0} life. You start with {1} more life.': (n, k) => `Valdovui padeda vienas tarnas, jis turi ${livesA(n)}. Tu pradedi su ${count(k, 'gyvybe', 'gyvybėmis', 'gyvybių')} daugiau.`,
  'You win a charm: {0}.': 'Laimi talismaną: {0}.', 'You have broken the Hexwake. All seven have fallen.': 'Hexwake sunaikintas. Visi septyni valdovai krito.', 'Back to the campaign': 'Į kampaniją', 'Try again': 'Bandyti dar kartą', 'Servant': 'Tarnas',
  
  
  
  
  
  
  
  
  'A new version is ready. Update': 'Yra nauja versija. Atnaujinti', 
  'Get the latest version': 'Atnaujinti žaidimą', 'Looking for an update': 'Ieškoma naujinio', 'Downloading {0}%': 'Atsisiunčiama {0}%', 'You have the latest version': 'Jau turi naujausią versiją', 'Installing. The game will close, then open it again': 'Diegiama. Žaidimas užsidarys, tada atverk jį iš naujo', "The update didn't work. See why": 'Atnaujinti nepavyko. Kodėl?', 'The update needs your permission': 'Atnaujinimui reikia tavo leidimo', 'Download it in the browser': 'Atsisiųsti naršyklėje', 'Version {0}': 'Versija {0}',
  "Who's playing?": 'Kas žaidžia?', 'Name': 'Vardas', 'Random': 'Atsitiktinė', 'Remove {0}': 'Pašalinti: {0}',
  'A surprise. You find out when the cards are dealt, and nobody gets a race someone else picked.': 'Staigmena. Sužinosi, kai bus išdalytos kortos. Kito žaidėjo pasirinktos rasės negausi.',
  'Add a player': 'Pridėti žaidėją', 'Bot skill': 'Botų lygis', 
  'Deal the cards': 'Dalyti kortas',
  'Twin spells': 'Dvynių burtai', 'Relics': 'Relikvijos', 'Arcana': 'Arkanos',
  'The rulebook could not be loaded.': 'Nepavyko atverti taisyklių.', 'Paused': 'Pauzė', 'Back to the game': 'Grįžti į žaidimą', 'Save and leave': 'Išsaugoti ir išeiti',
  // sound, and waiting for the others
  'Music': 'Muzika', 'Quiet': 'Tyli', 'Full': 'Garsi', 'You are out until the next round': 'Iki kito raundo nebežaidi', 'You can answer again if the hex changes': 'Jei kerai pasikeis, vėl galėsi atsakyti', 'the hex lands': 'kerai suveiks', 'for now': 'kol kas', 'for the round': 'visam raundui', '<b>Passed:</b> may answer again once the hex changes.': '<b>Pasas:</b> galės vėl atsakyti, kai kerai pasikeis.', 'Your turn': 'Tavo ėjimas',
  
  
  
  
  // updates
  'No internet connection': 'Nėra interneto ryšio', 'Check your Wi-Fi or mobile data, then try again.': 'Patikrink „Wi-Fi“ arba mobiliuosius duomenis ir bandyk dar kartą.', 'Open network settings': 'Atverti tinklo nustatymus',
  'No secure connection': 'Nepavyko saugiai prisijungti', "Check that the phone's date and time are right, or use another network.": 'Patikrink, ar telefono data ir laikas teisingi, arba prisijunk prie kito tinklo.',
  'The download page did not answer properly': 'Atsisiuntimo puslapis neatsakė kaip turėtų', 'On public Wi-Fi you may have to sign in first. Otherwise wait a few minutes and try again.': 'Viešame „Wi-Fi“ tinkle gali reikėti pirma prisijungti. Kitu atveju palauk kelias minutes ir bandyk dar kartą.',
  'The download broke off': 'Atsisiuntimas nutrūko', 'Stay on a steady connection and try again.': 'Prisijunk prie stabilaus tinklo ir bandyk dar kartą.',
  'The downloaded file is damaged': 'Atsisiųstas failas sugadintas', 'Try again. The game downloads a new copy.': 'Bandyk dar kartą. Žaidimas atsisiųs naują kopiją.',
  'Not enough free space': 'Trūksta laisvos vietos', 'Free up some space on the phone, then try again.': 'Atlaisvink vietos telefone ir bandyk dar kartą.', 'Open storage settings': 'Atverti saugyklos nustatymus',
  'Android needs your permission': '„Android“ reikia tavo leidimo', 'Open the setting and switch on “Allow from this source” for Hexwake. Then come back, and the update carries on by itself. If the game has closed, open it and press update again.': 'Atverk nustatymą ir leisk Hexwake diegti programas („Leisti iš šio šaltinio“). Tada grįžk, ir atnaujinimas tęsis pats. Jei žaidimas užsidarė, atverk jį ir vėl spausk atnaujinti.', 'Open the setting': 'Atverti nustatymą',
  'This phone does not allow it': 'Šis telefonas to neleidžia', 'A work profile, parental controls or the owner of the phone forbid installing apps from outside the store. Only they can change that.': 'Diegti programas ne iš parduotuvės draudžia darbo profilis, tėvų kontrolė arba telefono savininkas. Tik jie gali tai pakeisti.',
  'Android blocked the update': '„Android“ užblokavo atnaujinimą', 'This is usually Play Protect. Press “Try again”. If it asks, choose “More details”, then “Install anyway”.': 'Dažniausiai tai „Play Protect“. Spausk „Bandyti dar kartą“. Jei paklaus, rinkis „Daugiau informacijos“, tada „Vis tiek įdiegti“.',
  'Samsung Auto Blocker stopped the update': 'Atnaujinimą sustabdė „Samsung Auto Blocker“', 'You did nothing wrong. Auto Blocker stops every app that is not from the Play Store or the Galaxy Store. Open Settings, Security and privacy, Auto Blocker and switch it off. Come back and press “Try again”. Once the game has updated you can switch it on again.': 'Tu nieko blogo nepadarei. „Auto Blocker“ stabdo visas programėles, kurios ne iš „Play Store“ ar „Galaxy Store“. Atidaryk Nustatymai, Sauga ir privatumas, „Auto Blocker“ ir išjunk. Grįžk ir spausk „Bandyti dar kartą“. Kai žaidimas atsinaujins, gali vėl įjungti.',
  'The phone refused the update': 'Telefonas atmetė atnaujinimą', 'This phone has its own switch for installing apps from outside the store. Look for “Install unknown apps” in the security settings and allow Hexwake. Then try again.': 'Šis telefonas turi atskirą jungiklį programėlėms ne iš parduotuvės. Saugos nustatymuose ieškok „Diegti nežinomas programas“ ir leisk „Hexwake“. Tada bandyk dar kartą.',
  'The update was interrupted': 'Atnaujinimas nutrūko', 'Android stopped halfway, and the version you have still works. Close the game and open it again: if the version at the bottom is new, the update worked after all. Otherwise press “Try again”.': '„Android“ sustojo pusiaukelėje, o turima versija tebeveikia. Uždaryk žaidimą ir vėl atidaryk: jei apačioje nauja versija, atnaujinti vis dėlto pavyko. Jei ne, spausk „Bandyti dar kartą“.',
  'What Android said:': '„Android“ pranešimas:', 'Open security settings': 'Atverti saugos nustatymus',
  'This copy cannot be updated': 'Šios kopijos atnaujinti negalima', 'It was signed with a different key. Uninstall Hexwake and download it again. Progress saved on this phone will be lost.': 'Ji pasirašyta kitu raktu. Pašalink Hexwake ir atsisiųsk iš naujo. Šiame telefone išsaugota pažanga dings.',
  'This phone is too old for the new version': 'Šis telefonas naujai versijai per senas', 'The version you have keeps working.': 'Dabartinė versija veiks toliau.',
  'The update was cancelled': 'Atnaujinimas atšauktas', 'To update, press “Try again” and choose “Update” when Android asks. If the new version is already on the phone, just open the game again.': 'Spausk „Bandyti dar kartą“ ir, kai „Android“ paklaus, rinkis „Atnaujinti“. Jei nauja versija jau telefone, tiesiog atidaryk žaidimą iš naujo.',
  'Something unexpected went wrong': 'Įvyko netikėta klaida', 'The line below is what Android said. Try again, or download the game in the browser.': 'Žemiau parašyta, ką pranešė „Android“. Bandyk dar kartą arba atsisiųsk žaidimą naršyklėje.',
  // why a card can't be played
  'There are not enough players left for it.': 'Jai liko per mažai žaidėjų.', 'There is no hex yet. Open the round with a spell first.': 'Kerų dar nėra. Pirma pradėk raundą burtu.', 'You need more than {0} life to pay for it.': n => `Reikia turėti daugiau nei ${count(n, 'gyvybę', 'gyvybes', 'gyvybių')}.`, 'The hex is not aimed at you, or it is your own.': 'Kerai taiko ne į tave arba jie tavo.',
  'The hex is already aimed at every rival.': 'Kerai jau taiko į visus varžovus.', 'There is only one strand and no brand to undo.': 'Yra tik viena gija ir nėra žymių, nėra ko ardyti.', 'The next strand is already the final one.': 'Kita gija jau ir taip paskutinė.', 'That spell is no longer in the discards.': 'To burto tarp išmestų kortų nebėra.', 'You open the next round anyway.': 'Kitą raundą ir taip pradedi tu.',
  // achievements and the music room
  'Achievement': 'Pasiekimas', 'Achievements': 'Pasiekimai', '{0} of {1} earned': 'Pelnyta: {0} iš {1}',
  'Listen to the music': 'Klausytis muzikos', '{0} pieces, one for every boss': n => `${count(n, 'kūrinys', 'kūriniai', 'kūrinių')}, kiekvienam valdovui savas`, 'The Waltz of the Menu': 'Meniu valsas', 'The Long Game': 'Ilgas lošimas', 'The Cloister': 'Vienuolynas', 'Nocturne': 'Noktiurnas',
  // playing with friends
  'Let a bot play': 'Tegul žaidžia botas',
  'Back to the room': 'Atgal į kambarį',
  'Leave the room': 'Išeiti iš kambario',
  'Back to the room {0}': 'Atgal į kambarį {0}',
  'Play with friends': 'Žaisti su draugais',
  'Everyone on their own phone': 'Kiekvienas savo telefone',
  'Joined the room': 'Jau kambaryje',
  'You cannot join this room': 'Į šį kambarį patekti negali',
  'The two phones have different versions of the game ({0} and {1}). Both need the newest one.': 'Telefonuose skirtingos žaidimo versijos ({0} ir {1}). Abiem reikia naujausios.',
  'They are in the middle of a game. Try again when it is over.': 'Ten jau vyksta žaidimas. Pabandyk, kai jis baigsis.',
  'All five seats are taken.': 'Visos penkios vietos užimtos.',
  'The host has closed your seat.': 'Šeimininkas uždarė tavo vietą.',
  'Invites you to a room': 'Kviečia į kambarį',
  'Join': 'Jungtis',
  'Not now': 'Ne dabar',
  'No connection. Trying again': 'Nėra ryšio. Bandoma iš naujo',
  'Waiting for the phone of {0}': 'Laukiama šeimininko telefono: {0}',
  '{0} has lost the connection': '{0}: dingo ryšys',
  '{0} is choosing': '{0} renkasi', '{0} is taking a while': '{0} ilgai galvoja',
  'Leave the room?': 'Išeiti iš kambario?',
  'You are the host, so the room closes for everyone.': 'Tu esi šeimininkas, todėl kambarys užsidarys visiems.',
  'A bot takes your seat if a game is going on.': 'Jei žaidimas vyksta, tavo vietą užims botas.',
  'Stay': 'Likti',
  'Play Hexwake with me! Room code: {0}': 'Sužaiskime Hexwake! Kambario kodas: {0}',
  'Get the game: {0}': 'Atsisiųsk žaidimą: {0}',
  'Connected': 'Prisijungta',
  'Connecting': 'Jungiamasi',
  'Has the game open': 'Žaidimas atidarytas',
  'Away': 'Dabar nežaidžia',
  'You won {0} of {1} together': 'Kartu sužaista {1}, tavo pergalių {0}',
  'Invited': 'Pakviesta',
  'Invite': 'Kviesti',
  'Everyone you share a room with is added here. After that you can invite them without a code.': 'Čia atsiras visi, su kuriais būsi viename kambaryje. Tada juos galėsi pakviesti be kodo.',
  'Your name': 'Tavo vardas',
  'So they know who you are': 'Kad žinotų, kas tu',
  'Start a room': 'Kurti kambarį',
  'You get a short code. Your friends type it in on their phones.': 'Gausi trumpą kodą. Draugai jį įves savo telefonuose.',
  'Host a room': 'Sukurti kambarį',
  'Join a room': 'Jungtis į kambarį',
  'Code': 'Kodas',
  'Room code': 'Kambario kodas',
  'Friends': 'Draugai',
  'Free, without an account. Everyone needs the same version of the game and a connection.': 'Nemokamai ir be paskyros. Visiems reikia tos pačios žaidimo versijos ir interneto.',
  'What is your name?': 'Koks tavo vardas?',
  'Type it at the top, so your friends can see who you are.': 'Įrašyk jį viršuje, kad draugai matytų, kas tu.',
  'Room': 'Kambarys',
  'Looking for the room': 'Ieškoma kambario',
  'Nobody answers. Check the code, and ask the host to keep the game open.': 'Niekas neatsako. Patikrink kodą ir paprašyk šeimininko neuždaryti žaidimo.',
  'No way through to the internet. Check your connection.': 'Nepavyksta prisijungti prie interneto. Patikrink ryšį.',
  'Cancel': 'Atšaukti',
  'No connection': 'Nėra ryšio',
  'You, the host': 'Tu, šeimininkas',
  'Host': 'Šeimininkas',
  'Here': 'Kambaryje',
  'Leave': 'Išeiti',
  'Send the code': 'Siųsti kodą',
  'Add a bot': 'Pridėti botą',
  'Waiting for somebody to join. You can also add bots.': 'Laukiama, kol kas nors prisijungs. Gali pridėti ir botų.',
  'One on one: the cards that move seats or need a third player are left out of the deck.': 'Vienas prieš vieną: kaladėje nėra kortų, kurios keičia vietas arba kurioms reikia trečio žaidėjo.',
  'A full table: the whole deck is in play, with the cards that change seats and the turn order.': 'Pilnas stalas: žaidžiama visa kalade, su kortomis, kurios keičia vietas ir eilę.',
  'The cards are on their way': 'Kortos jau pakeliui',
  'Waiting for the host to deal': 'Laukiama, kol šeimininkas išdalys',
  'A code has {0} letters and digits. The host sees it at the top of their screen.': 'Kodą sudaro {0} raidės ir skaičiai. Šeimininkas jį mato ekrano viršuje.',
  'Copied': 'Nukopijuota',
  'Paste it into a message to your friends.': 'Įklijuok į žinutę draugams.',
  'They come back to the list when you share a room again.': 'Į sąrašą grįš, kai vėl būsite viename kambaryje.',
  'Keep': 'Palikti',
  'Remove': 'Pašalinti',
  'Clockwise': 'Pagal laikrodžio rodyklę', 'Counterclockwise': 'Prieš laikrodžio rodyklę', 'Hits {0}': 'Taikys: {0}', 'Hits everyone': 'Taikys į visus', 'Spares only {0}': 'Saugus tik {0}', 'Search: name, type or effect': 'Ieškok: vardas, tipas, poveikis', 'Nothing found for “{0}”.': 'Pagal „{0}“ nieko nerasta.', 'Search all cards': 'Ieškoti tarp visų kortų',
  'History': 'Istorija', 'Your finished games, turn by turn': 'Baigti žaidimai, ėjimas po ėjimo', 'Random match': 'Laisvas žaidimas', 'With friends': 'Su draugais', 'On one phone': 'Vienu telefonu', '{0} won': 'Laimėjo {0}', 'Victory': 'Pergalė', 'Defeat': 'Pralaimėjimas',
  'Play a game to the end and it is kept here, turn by turn. Every result stays on this phone, and the last {0} games with all their moves.': 'Užbaik žaidimą, ir jis bus išsaugotas čia, ėjimas po ėjimo. Telefone lieka visi rezultatai, o paskutinių žaidimų, iki {0}, ir visi ėjimai.', 'Won': 'Laimėta', 'Lost': 'Pralaimėta', 'Win rate': 'Pergalių', 'Losses in a row': 'Pralaimėta iš eilės', 'Wins in a row': 'Laimėta iš eilės',
  '1 round': '1 raundas', '{0} rounds': n => `Raundų: ${n}`, 'Everyone’s life, move by move': 'Visų gyvybės po kiekvieno ėjimo', 'Harm': 'Žala', 'Your hardest blow came in round {0}: {1} life.': (a, b) => `Skaudžiausias smūgis – ${a} raunde: netekai ${livesG(b)}.`,
  'Your hand before this move': 'Tavo kortos prieš šį ėjimą', 'Hand before this move: {0}': 'Kortos prieš šį ėjimą: {0}', 'Empty': 'Tuščia', 'Move {0} of {1}': '{0} ėjimas iš {1}', 'Move': 'Ėjimas', 'Show this move': 'Parodyti šį ėjimą', 'Replay': 'Peržiūra', 'Full log': 'Visa eiga',
  'To the start': 'Į pradžią', 'One move back': 'Ėjimas atgal', 'One move on': 'Ėjimas pirmyn', 'To the end': 'Į pabaigą',
  'Guards': 'Ginasi', '<b>Guards:</b> shielded, and may answer again once the hex changes.': '<b>Ginasi:</b> turi skydą ir galės vėl atsakyti, kai kerai pasikeis.', 'If the hex changes after that, you may answer again.': 'Jei kerai po to pasikeis, galėsi vėl atsakyti.',
  'Darkness': 'Tamsa', 'It grows darker after every {0} rounds, so a full game cannot go on forever.': 'Temsta po kas {0} raundų, todėl pilnas žaidimas nesitęsia amžinai.',
  '<b>Darkness {0}.</b> Every hit is {1} harder, and everyone loses {2} life at the start of each round, but never their last.': (a, b, c) => `<b>Tamsa ${a}.</b> Kiekvienas smūgis ${b} stipresnis, o kiekvieno raundo pradžioje visi praranda ${livesA(c)}, tik ne paskutinę.`,
  'Tap a rival to see their open hand.': 'Paliesk varžovą ir pamatysi jo kortas.', 'Hold a rival to see their open hand first.': 'Palaikyk varžovą pirštu ir pirma pamatysi jo kortas.',
  'No match. As a guard it is destroyed, and you lose {0} life instead of {1}.': (a, b) => `Netinka. Panaudota skydui bus sunaikinta, ir prarasi ${lives(a)}, o ne ${b}.`, 'As a guard it blocks {0}.': 'Kaip skydas sulaiko {0}.', 'No rival has any cards to throw away.': 'Varžovai neturi kortų, kurias galėtų išmesti.',
  'No such switch on your phone?': 'Nerandi tokio jungiklio?', 'Look under Settings, Security and privacy, More security settings, Install unknown apps. If it is greyed out, switch off Auto Blocker on the same page first.': 'Ieškok čia: Nustatymai, Sauga ir privatumas, Daugiau saugos nustatymų, Diegti nežinomas programas. Jei jungiklis pilkas, pirma tame pačiame puslapyje išjunk „Auto Blocker“.', 'Look under Settings, Apps, Permissions, Special app access, Install unknown apps.': 'Ieškok čia: Nustatymai, Programos, Leidimai, Speciali prieiga, Diegti nežinomas programas.', 'Search the settings for “unknown apps”, or look under Apps, Special app access.': 'Nustatymų paieškoje įvesk „nežinomas“ arba ieškok čia: Programos, Speciali programų prieiga.',
  'Or update through the browser: it downloads the game, and you open the file. Your progress stays.': 'Arba atnaujink per naršyklę: ji atsiųs žaidimą, o tu atversi failą. Pažanga išliks.', 'Update through the browser': 'Atnaujinti per naršyklę', 'This phone:': 'Šis telefonas:',
  // souls, vows, hidden cards and nights
  'Choose one': 'Pasirink', 'Beat a boss to win one': 'Įveik valdovą ir gausi', 'Every boss you beat for the first time leaves you a charm.': 'Kiekvienas pirmą kartą įveiktas valdovas palieka tau talismaną.',
  'Her Burn travels with the hex. Aim it back at her with a Bolt, and she is the one who burns.': 'Jos Nudegimas keliauja kartu su kerais. Nutaikyk juos strėle atgal į ją, ir degs ji pati.',
  'With a smaller hand you match less often. Keep cards of different elements, and swap a useless one while the hex is still small.': 'Kai kortų mažiau, rečiau turi tinkamą. Laikyk skirtingų stichijų kortas, o netinkamą keisk, kol kerai dar maži.',
  'Small hexes die on his guard. Let one grow before it lands on him, or pierce him.': 'Silpni kerai sudūžta į jo skydą. Prieš smogdamas leisk jiems užaugti arba naudok dūrį.',
  'He takes a card at the start of every round, so use your best ones instead of saving them.': 'Kiekvieno raundo pradžioje jis pasiima kortą, todėl geriausias naudok, o ne taupyk.',
  'She outlasts small hits. Save up for big hexes, and stop her healing with Blight or Poisoned Cup.': 'Silpnus smūgius ji ištveria. Taupyk jėgas stipriems kerams, o jos gydymą stabdyk Maru arba Užnuodyta taure.',
  'You start every round exposed. Look at which element it is, and turn the hex away from it before it lands.': 'Kiekvieną raundą pradedi su silpnybe. Pažiūrėk, kokia tai stichija, ir nukreipk kerus nuo jos, kol jie nesuveikė.',
  'It has to fall twice, so keep a seal and a strong card for its second life. Read the next event before you commit.': 'Jis turi kristi du kartus, todėl antrajam jo gyvenimui pasilik antspaudą ir stiprią kortą. Prieš rizikuodamas perskaityk kitą įvykį.',
  'Hidden card found': 'Rasta slapta korta',
  'You wore down {0}% of its strength.': 'Įveikei {0} % jo jėgų.',
  'Closer than ever before.': 'Taip arti dar nebuvai.',
  'souls. You have {0} to spend on vows.': 'sielų. Įžadams dabar turi {0}.',
  'Swear a vow': 'Duoti įžadą',
  'Vows': 'Įžadai',
  'Hidden cards': 'Slaptos kortos',
  '{0} of {1} found': 'Rasta: {0} iš {1}',
  '{0} begins.': 'Prasideda {0}.',
  'You can carry two into a fight.': 'Į kovą gali neštis du.',
  'Beating bosses and earning campaign achievements pays souls. Vows make you stronger for good, in the campaign only. The bosses never get weaker.': 'Sielų gauni už įveiktus valdovus ir kampanijos pasiekimus. Įžadai sustiprina tave visam laikui, bet tik kampanijoje. Valdovai niekada nesilpnėja.',
  'Only winning pays souls. You can beat the same boss again for more.': 'Sielų duoda tik pergalės. Tą patį valdovą gali įveikti dar kartą ir gauti daugiau.',
  'Take all souls back and choose again': 'Atsiimti visas sielas ir rinktis iš naujo',
  'Choose again?': 'Rinktis iš naujo?',
  'Every soul comes back. You lose nothing.': 'Visos sielos grįš. Nieko neprarasi.',
  'Take them back': 'Atsiimti',
  'Each waits for somebody to solve its riddle in a boss fight. You carry one beside your hand, where nobody can steal it. It works once in a fight and counts as your arcana for the round.': 'Kiekviena laukia, kol kovoje su valdovu kas nors įmins jos mįslę. Vieną nešiesi šalia rankos, kur niekas jos nepavogs. Ji veikia kartą per kovą ir skaičiuojama kaip to raundo arkana.',
  'Fights lost here: {0}.': 'Čia pralaimėta kovų: {0}.',
  'At best you wore down {0}%.': 'Geriausiu atveju įveikei {0} % jėgų.',
  'Advice.': 'Patarimas.',
  'Every rival already has Blight.': 'Visi varžovai jau serga Maru.', 'No rival has any life to spare.': 'Nė vienas varžovas nebeturi atliekamų gyvybių.', 'Blight stops your healing.': 'Maras neleidžia tau gydytis.',
  'You have lost too little life for it.': 'Praradai per mažai gyvybių.',
  'You cast this hex yourself.': 'Šiuos kerus metei tu.',
  'The hex already aims only at whoever cast it.': 'Kerai jau taiko tik į tą, kas juos metė.',
  'Your power is awake already.': 'Tavo galia jau pabudusi.',
  'Hidden card, once in a fight': 'Slapta korta, kartą per kovą',
  'Your turn continues afterwards.': 'Po to tavo ėjimas tęsiasi.',
  'Play it': 'Žaisti',
  'They count in games with one person at the table. Campaign achievements also pay {0} souls each.': 'Skaičiuojami žaidimuose, kur prie stalo yra vienas žmogus. Už kiekvieną kampanijos pasiekimą dar gauni sielų: {0}.',
  '{0} souls': n => count(n, 'siela', 'sielos', 'sielų'), '{0} souls for winning': n => `Už pergalę: ${count(n, 'siela', 'sielos', 'sielų')}`,
  // menus
  'Sound and vibration': 'Garsas ir vibracija', 'On': 'Įjungta', 'Off': 'Išjungta', 'Bot speed': 'Botų greitis', 'Fast': 'Greitas', 'Relaxed': 'Ramus', 'Wait for my tap': 'Laukia paspaudimo', 'Language': 'Kalba', 'Settings': 'Nustatymai',
  'Cards': 'Kortos',
  '{0} different cards': n => count(n, 'skirtinga korta', 'skirtingos kortos', 'skirtingų kortų'), '{0} cards': n => count(n, 'korta', 'kortos', 'kortų'), '{0} quick puzzles': n => count(n, 'trumpas galvosūkis', 'trumpi galvosūkiai', 'trumpų galvosūkių'),
  'Every rule, by chapter': 'Visos taisyklės, suskirstytos', 'Choose a race': 'Pasirink rasę', 'Your hero': 'Tavo herojus', 'A surprise': 'Staigmena', 'Person': 'Žmogus', 'Bot': 'Botas', 'About {0} life each, and darker every {1} rounds': (n, k) => `Po maždaug ${livesA(n)}, kas ${k} raundus vis tamsiau`,
  'Standard': 'Įprastas',
  'Never': 'Niekada',
  'Every round': 'Kas raundą',
  'Every {0} rounds': 'Kas {0} raund.',
  'Starting life': 'Pradinės gyvybės',
  'Each race still adds or takes its own': 'Rasė vis tiek prideda arba atima savo',
  'Cards in hand': 'Kortos rankoje',
  'Everyone draws back up to this': 'Tiek kiekvienas pasipildo ranką',
  'Price of a swap': 'Keitimo kaina',
  'Life paid for a new card': 'Gyvybės už naują kortą',
  'Free': 'Nemokamai',
  'Strength of a new hex': 'Naujų kerų stiprumas',
  'Added to the power of the first card': 'Pridedama prie pirmos kortos stiprumo',
  'Longest strand': 'Ilgiausia gija',
  'The last card after which the hex lands': 'Po šitos kortos kerai suveikia',
  'The storm': 'Audra',
  'From then on every new hex is stronger': 'Nuo tada nauji kerai vis stipresni',
  'From round {0}': 'Nuo {0} raundo',
  'How often the whole game gets harder': 'Kaip dažnai visas žaidimas sunkėja',
  'Weight of the darkness': 'Tamsos svoris',
  'How much harder every hit gets each time': 'Kiek kaskart sustiprėja smūgiai',
  'How often a round has its own rule': 'Kaip dažnai raundas turi savo taisyklę',
  'Players': 'Žaidėjai',
  'The hex': 'Kerai',
  'How it gets harder': 'Kaip sunkėja',
  'Arcana and relics': 'Arkanos ir relikvijos',
  'The cards that are not spells': 'Kortos, kurios nėra burtai',
  'Race powers': 'Rasių galios',
  'They awaken at half life': 'Pabunda likus pusei gyvybių',
  'The storm or the darkness always stays. Without both, healing would keep a game going forever.': 'Audra arba tamsa visada lieka. Be abiejų gydymas tęstų žaidimą be galo.',
  'Back to the standard values': 'Grąžinti įprastas reikšmes',
  'Custom games do not count towards achievements or your wins.': 'Žaidimai savo taisyklėmis neįskaitomi į pasiekimus ir pergales.',
  'No arcana or relics': 'Be arkanų ir relikvijų',
  'No race powers': 'Be rasių galių',
  'Everything as in a full game.': 'Viskas kaip ilgame žaidime.',
  'Rules of the game': 'Žaidimo taisyklės',
  'Short': 'Trumpas',
  'Custom': 'Savas',
  'You set the rules yourself.': 'Taisykles nustatai tu.',
  'Custom game': 'Savos taisyklės',
  'for free': 'nemokamai',
  'Short game': 'Trumpas žaidimas', 'Less life, and the storm comes sooner': 'Mažiau gyvybių, audra ateina anksčiau', 'Extras': 'Priedai', 'Round events': 'Įvykiai', 'Every third round has its own rule': 'Kas trečias raundas turi savo taisyklę', 'Ghosts': 'Vaiduokliai', 'Fallen players keep haunting': 'Kritę žaidėjai toliau kenkia',
  'Healing': 'Gydymas', 'Protection': 'Apsauga', 'Stops healing': 'Prieš gydymą', 'Tricks': 'Gudrybės', 'Turn order': 'Ėjimų eilė', 'Seals': 'Antspaudai', 'All': 'Visos', 'Spells': 'Burtai', 'Rite': 'Apeiga',
  'No card fits all of these filters.': 'Nė viena korta neatitinka visų filtrų.', 'Clear the filters': 'Išvalyti filtrus', 'Clear': 'Išvalyti', 'Large': 'Didelės',
  '<b>Play it on</b> a hex of {0}, or on any {1}.': '<b>Tinka,</b> kai kerų stichija yra {0} arba forma yra {1}.', ' or ': ' arba ',
  '<b>On {0}:</b> it adds its number and sets off {1}. {2}': '<b>{0}:</b> korta prideda savo skaičių ir sukelia kibirkštį {1}. {2}', '<b>On {0}:</b> it subtracts its number.': '<b>{0}:</b> korta atima savo skaičių.',
  'Needs a hex on the table, so it cannot be played before the round is opened.': 'Reikia kerų ant stalo, todėl prieš pirmą raundo burtą žaisti negalima.', 'Only in the deck while three or more players are left.': 'Kaladėje būna tik tol, kol lieka bent trys žaidėjai.', 'Only in games of three or more, where seats matter. It is never dealt in the campaign.': 'Tik žaidimuose, kur yra bent trys žaidėjai ir vietos prie stalo svarbios. Kampanijoje jos nebūna.',
  '<b>In the deck:</b> this one and {0}, the same spell with power {1}.': '<b>Kaladėje:</b> ši ir {0}, toks pat burtas, kurio stiprumas {1}.', '<b>In the deck:</b> two copies.': '<b>Kaladėje:</b> dvi kortos.', '<b>In the deck:</b> only this one.': '<b>Kaladėje:</b> tik viena.',
  'Previous card': 'Ankstesnė korta', 'Next card': 'Kita korta', 'Back to the top': 'Į viršų',
  
  
  
  
  
  'What happened': 'Kas vyko', 'Once a game': 'Kartą per žaidimą', 'You also heal {0}. Your turn continues afterwards.': 'Dar pasigydysi {0}. Po to tavo ėjimas tęsis.', 'Use it now': 'Panaudoti dabar', 'Save it': 'Pasilikti',
};

// Names and card texts, in the same order as in engine.js.
const GEN = ['Ugnies', 'Vandens', 'Žemės', 'Oro', 'Šviesos', 'Šešėlio'];
const gen = name => GEN[E.ELEMENTS.findIndex(e => e.name === name)];
const DATA = {
  EVENTS: [['Kraujo mėnulis', `Žalos kerai kiekvieną auką sužeidžia ${R.moon} stipriau.`], ['Gyvasis šaltinis', 'Visas gydymas dvigubas.'], ['Apversti stalai', 'Visi atiduoda visas savo kortas kitam žaidėjui.'], ['Tylos menė', 'Niekas negali žaisti arkanų.'], ['Blogi ženklai', 'Apsaugų nėra. Kiekvienas turi kokią nors silpnybę.'], ['Trumpa dagtis', `Paskutinė yra ${R.fuse}-oji gija.`], ['Atviros kortos', 'Visų kortos atverstos. Paliesk žaidėją ir pamatysi jo ranką.'], ['Didžiosios svarstyklės', `Daugiausia gyvybių turintis žaidėjas iki ${R.level} iš jų atiduoda mažiausiai turinčiam.`], ['Atvirkščia naktis', 'Pradinis raundo burtas gydo ir iš pradžių taiko į tą, kas jį meta.']],
  BOSSES: [['Pelenų našlė', 'Kiekvienas jos žeidžiantis burtas dar ir nudegina.'], ['Skandintojas', 'Rankoje laikai 1 korta mažiau.'], ['Gargulija', `Kiekvieną raundą pradeda su skydu ${R.bossGuard}.`], ['Varnų karalius', 'Kiekvieno naujo raundo pradžioje jo varnos nuneša vieną kortą iš tavo rankos.'], ['Blyškioji abatė', `Kiekvieno raundo pradžioje pasigydo ${R.bossHeal}.`], ['Nakties motina', 'Kiekvieną raundą tu pradedi su silpnybe, o ji su apsauga.'], ['Hexwake', 'Įvykis vyksta kiekvieną raundą. Kritęs pirmą kartą, jis atsikelia su puse gyvybių.']],
  CHARMS: [['Našlės pelenai', `Tavo pradiniai raundo burtai ${R.charmOpen} stipresni.`], ['Juodasis perlas', 'Rankoje laikai 1 korta daugiau.'], ['Gargulijos šukė', `Kiekvieną raundą pradedi su skydu ${R.charmGuard}.`], ['Varno plunksna', 'Tavo rasės galia pabunda likus trims ketvirčiams gyvybių.'], ['Abatės ašara', `Kiekvieno raundo pradžioje pasigydai ${R.charmHeal}.`], ['Nakties šydas', 'Kiekvieną raundą pradedi su apsauga, niekada su silpnybe.'], ['Kerų karūna', `Pradedi su ${R.charmLife} gyvybių daugiau.`]],
  VOWS: [['Akmeninė širdis', `Už kiekvieną pakopą pradedi su ${R.vowLife} gyvybėmis daugiau.`], ['Geležinė sargyba', `Už kiekvieną pakopą raundą pradedi su skydu ${R.vowGuard}.`], ['Laukinis kraujas', `Už kiekvieną pakopą tavo rasės galia pagydo ${R.vowHeal} daugiau.`],
    ['Pirmas žodis', `Už kiekvieną pakopą tavo pradiniai raundo burtai ${R.vowOpen} stipresni.`], ['Paskutinė gynyba', `Kartą per kovą, kai turėtum kristi, išsilaikai su ${R.vowStand} gyvybėmis už kiekvieną pakopą.`], ['Dviguba priesaika', 'Į kovą nešiesi du talismanus.'], ['Gilios kišenės', 'Rankoje laikai 1 korta daugiau.']],
  NIGHTS: [['I naktis', 'Valdovai tokie, kokie yra.'], ['II naktis', 'Valdovai ir tarnai turi ketvirtadaliu daugiau gyvybių ir žaidžia kaip archimagai. Vieni kovoję valdovai atsiveda tarną.'], ['III naktis', `Valdovas kiekvieną raundą pradeda su ${R.nightGuard} stipresniu skydu.`], ['IV naktis', 'Valdovas rankoje laiko 1 korta daugiau.'], ['V naktis', `Valdovo burtai ${R.nightMight} stipresni.`]],
  SECRETS: [['Įkapės', `Paimk ${R.graveCards} papildomas kortas.`], ['Kraujo skola', 'Pasigydai trečdalį visų nuo kovos pradžios prarastų gyvybių.'], ['Juodasis veidrodis', `Prarask ${livesA(R.mirrorCost)}. Kerai dabar taiko tik į tą, kas juos metė.`], ['Juodosios mišios', 'Padvigubink kerų stiprumą, kad ir į ką jie taikytų.'],
    ['Antroji aušra', 'Tavo rasės galia pabunda dabar, kad ir kiek turi gyvybių, net jei ją jau panaudojai.'], ['Varno akis', 'Iki kovos pabaigos matai varžovų kortas.'], ['Naktis be mėnulio', 'Kerai išnyksta ir raundas baigiasi. Kitą pradedi tu.']],
  ELEMENTS: [['Ugnis'], ['Vanduo'], ['Žemė'], ['Oras'], ['Šviesa'], ['Šešėlis']],
  SHIELDS: [['Degantis skydas', `Kai kerai tau smogia, paskutinis juos metęs praranda ${livesA(R.shieldFire)}.`, `atsako ${R.shieldFire} žalos`], ['Gydantis skydas', `Iškart pasigydai ${R.shieldWater}.`, `pagydo ${R.shieldWater}`], ['Akmeninis skydas', `Sulaiko ${R.shieldEarth} daugiau.`, `${R.shieldEarth} stipresnis`], ['Plunksnų skydas', 'Iškart paimi naują kortą.', 'duoda kortą'], ['Šventas skydas', 'Nebeturi silpnybės, o kerų žymės tavęs neliečia.', 'stabdo žymes'], ['Alkanas skydas', `Iš paskutinio kerus metusio atimi ${livesA(R.shieldShadow)}.`, `atima ${R.shieldShadow} gyv.`]],
  SPARKS: [['Pliūpsnis', `Kerai sustiprėja dar ${R.flare}.`], ['Rūkas', `Pasigydai ${R.mist}.`], ['Tvirtovė', `Šiam raundui gauni skydą ${R.bulwark}.`], ['Gūsis', 'Prieš tave kerus keitęs žaidėjas netenka atsitiktinės kortos.'], ['Malonė', 'Nuo kerų nuvalomos senesnės žymės.'], ['Nusiurbimas', `Pavagi ${livesA(R.siphon)} iš prieš tave kerus keitusio žaidėjo.`]],
  FORMS: [['Strėlė', 'Nutaikyk kerus į bet kurį vieną žaidėją.'], ['Nova', 'Kerai dabar taiko į visus, išskyrus tave.'], ['Poslinkis', 'Visi taikiniai pasislenka per vieną vietą į pasirinktą pusę.'], ['Antplūdis', 'Ši korta skaičių keičia dvigubai.'], ['Virsmas', 'Žala virsta gydymu. Gydymas virsta žala.'], ['Žymė', 'Pririšk prie kerų papildomą blogybę.'],
    ['Grandinė', 'Visi, esantys šalia taikinių, irgi tampa taikiniais, tik ne tu.'], ['Dūris', 'Kol niekas nepakeitė šių kerų, apsauga ir skydas jų žalos nesustabdo.'], ['Dėlė', `Jei šis burtas liks paskutinis, pasigydysi pusę varžovams padarytos žalos.`], ['Teismas', 'Nutaikyk kerus į varžovą, kuris turi daugiausia gyvybių.'], ['Mainai', 'Susikeisk su varžovu vietomis ir prie stalo, ir po kerais.']],
  BRANDS: [['Nudegimas', `Kito raundo pradžioje aukos praranda dar ${livesA(R.burn)}.`], ['Šaltis', 'Visą kitą raundą aukos turi 1 korta mažiau.'], ['Šaknys', 'Kitą raundą aukos praleidžia pirmą atsakymą.'], ['Sklaida', `Aukos išmeta ${count(R.scatter, 'atsitiktinę kortą', 'atsitiktines kortas', 'atsitiktinių kortų')} ir pasipildo tik po kito savo ėjimo.`], ['Akinimas', 'Kitą raundą aukos žaidžia atverstomis kortomis.'], ['Siurbimas', `Paskutinis kerus pakeitęs žaidėjas pasigydo po ${R.drain} už kiekvieną auką.`]],
  ARCANA: [
    ['Antras kvėpavimas', `Pasigydai ${R.windBase} ir dar po 1 už kiekvieną kerų giją.`], ['Kraujo kaina', `Pasigydai ${R.priceHeal}. Kerai sustiprėja ${R.priceGrow}.`],
    ['Lėtas žydėjimas', `Pasigydai po ${R.bloom} kiekvieno iš kitų ${R.bloomRounds} raundų pradžioje. Baigiasi, jei kerai tave sužeidžia.`], ['Fenikso antspaudas', `Kai turėtum kristi, atsistoji su ${R.phoenix} gyvybėmis.`],
    ['Veidrodinė oda', 'Kai kerai tave sužeidžia, pusė žalos tenka paskutiniam juos pakeitusiam žaidėjui.'], ['Maras', 'Pasirink varžovą. Iki kito raundo pabaigos jis niekaip negali gydytis, o jo Žydėjimas nuvysta.'],
    ['Pavogta malonė', 'Kai kerai gydytų varžovą, tą gydymą gauni tu, o jis negauna nieko.'], ['Užnuodyta taurė', 'Kai kerai gydytų varžovą, jie jį sužeidžia per pusę tiek.'],
    ['Kraujo ryšys', 'Pasirink varžovą. Kiek gyvybių šį raundą kerai atims iš tavęs, tiek atims ir iš jo.'], ['Tyla', `Pasigydai ${R.hush}. Sudaužyk visų varžovų antspaudus ir už kiekvieną pasigydyk dar ${R.hush}.`],
    ['Išardymas', 'Ištrauk iš kerų 2 gijas, kad pabaiga nutoltų, ir nuvalyk žymes.'], ['Lemties varpas', 'Kerai priartėja prie pabaigos 2 gijomis, bet niekada netampa paskutine gija.'],
    ['Dešimtinė', `Atimk ${livesA(R.tithe)} iš varžovo, kuris jų turi daugiausia, ir pasiimk sau.`], ['Apvalantis lietus', `Nusiplauk visas blogybes, net Marą. Tada pasigydyk ${R.rain}.`],
    ['Šydas', `Prarask ${livesA(R.veil)} ir pasitrauk iš kerų. Jei jie taikė tik į tave, taikiniu tampa paskutinis juos pakeitęs žaidėjas.`], ['Dyglių apsiaustas', `Kai kerai tave sužeidžia, žala ${R.thorns} mažesnė, o paskutinis juos pakeitęs žaidėjas praranda ${livesA(R.thorns)}.`],
    ['Paskutinis atodūsis', `Kai kerai tave pribaigia, paskutinis juos pakeitęs žaidėjas praranda ${livesA(R.lastBreath)}.`], ['Prieš laikrodį', 'Iki raundo pabaigos eilė eina į priešingą pusę.'],
    ['Likimų mainai', 'Susikeisk ženklais su pasirinktu varžovu.'], ['Aidas', 'Pasiimk į ranką paskutinį į šiuos kerus mestą burtą.'],
    ['Atpirkimo ožys', 'Kerai ima taikyti dar ir į pasirinktą varžovą.'], ['Geležinė tyla', 'Iki raundo pabaigos varžovai negali žaisti arkanų.'],
    ['Laukinis likimas', 'Išmesk visą ranką ir paimk naują, 1 korta didesnę.'], ['Mirties rinkliava', `Iki raundo pabaigos kiekvienas pasuojantis varžovas praranda ${livesA(R.toll)}. Pribaigti ji negali.`],
    ['Spąstai', 'Pasirinktas varžovas šį raundą praleidžia kitą savo ėjimą.'], ['Ištrėmimas', 'Pasirinktas varžovas persėda į vietą prieš tave, todėl žais paskutinis.'],
    ['Pašaukimas', 'Pasirinktas varžovas persėda iškart po tavęs, todėl žais kitas.'], ['Karuselė', 'Visi varžovai atsitiktinai apsikeičia vietomis.'],
    ['Pagreitis', 'Po kito savo burto šį ėjimą iškart žaisi dar kartą.'], ['Pavogta karūna', 'Kitą raundą pradedi tu.'],
    ['Maro gydytojas', 'Visi varžovai išmeta savo kortas ir paima naujas.'], ['Prakeikta lėlė', 'Pasirink varžovą. Jis išmeta savo kortas ir paima naujas.'],
  ],
  POWERS: [['Liepsnojimas', `Kerai virsta Ugnimi ir sustiprėja ${R.immolate}.`], ['Atoslūgis', 'Visi, į kuriuos taikė kerai, tampa saugūs, o visi kiti tampa taikiniais.'], ['Tvirtybė', `Šiam raundui gauni skydą ${R.standFirm}.`], ['Išsprūdimas', 'Pasitrauk iš kerų ir savo vietoje palik pasirinktą varžovą.'], ['Išrišimas', 'Apversk kerus: žala virsta gydymu arba atvirkščiai. Žymės nuvalomos.'], ['Sutemos', 'Kitas tavo burtas šį ėjimą yra paskutinis. Niekas negalės į jį atsakyti.']],
};
const RACES = [
  ['Žarijonis', 'Pradedi su 12 gyvybių daugiau, o tavo Ugnies kortos stipresnės 2.', 'Vanduo tave žeidžia 1 stipriau.'],
  ['Mariūnas', 'Rankoje laikai 6 kortas.', 'Pradedi su 10 gyvybių mažiau, o Oras tave žeidžia 2 stipriau.'],
  ['Akmengimis', `Burtai tave žeidžia ${R.stoneSkin} silpniau.`, 'Niekada negali keisti kortos.'],
  ['Vėjasparnis', 'Tavo poslinkio kortos tinka bet kokiems kerams. Dvikovose ir kampanijoje, kur poslinkių nėra, tinka strėlės.', 'Pradedi su 14 gyvybių mažiau.'],
  ['Aušrininkas', `Pradedi su 1 gyvybe daugiau, o gydantys burtai tau duoda ${R.dawnHeal} daugiau.`, 'Šešėlis tave žeidžia 1 stipriau.'],
  ['Šešėlininkas', `Pradedi su 1 gyvybe daugiau. Pasigydai ${R.umbralHeal}, kai kerai padaro žalos, o paskutinė gija buvo tavo.`, 'Gydantys burtai tave gydo perpus silpniau.'],
];
const SPELLS = [
  ['Laužo šauklys', 'Feniksas', 'Pragaro vartai', 'Pragaro drakonas', 'Pelenų laikrodis', 'Demono kaukolė', 'Sukaustyta saulė', 'Pragaro kalavijas', 'Žarijų taurė', 'Liepsnų sostas', 'Pragaro sandoris'],
  ['Jūrų gyvatė', 'Krakenas', 'Nuskendęs varpas', 'Paskendęs karalius', 'Potvynių gralis', 'Leviatano kaukolė', 'Sukaustytas perlas', 'Gelmių giltinė', 'Skenduolio ranka', 'Gelmių angelas', 'Nuskendęs karstas'],
  ['Kapų giltinė', 'Kartuvių medis', 'Kapinių vartai', 'Pilkapio karalius', 'Neramus karstas', 'Kapų voras', 'Požemių baisūnas', 'Sargo kalavijas', 'Ranka iš kapo', 'Laidotuvių varpas', 'Pilkapio sandoris'],
  ['Audros varnas', 'Krintanti žvaigždė', 'Vėjų bokštas', 'Dangaus drakonas', 'Audrų laikrodis', 'Audros akis', 'Sukaustytas griaustinis', 'Dangaus šauklys', 'Vėtros nagai', 'Audros serafas', 'Vėjų narvas'],
  ['Aušros šauklys', 'Katedros žvaigždė', 'Dangaus durys', 'Saulės karūna', 'Šventasis gralis', 'Šventojo kaukolė', 'Katedros varpas', 'Šventųjų kalavijas', 'Auksinis voras', 'Auksinis arkangelas', 'Tuščias sostas'],
  ['Mėnulio giltinė', 'Juodoji žvaigždė', 'Vidurnakčio bokštas', 'Košmarų medis', 'Vidurnakčio laikrodis', 'Stebėtojas', 'Įkalinta siela', 'Nakties audėja', 'Vampyro karstas', 'Košmarų karūna', 'Vidurnakčio sandoris'],
];
const SPELLS_B = [   // the stronger copies
  ['Degantis serafas', 'Degantis medis', 'Žarijų bokštas', 'Pelenų karalius', 'Žarijų karstas', 'Demono gniaužtai'],
  ['Audros šauklys', 'Nuskendusi žvaigždė', 'Nugrimzdę vartai', 'Perlų karūna', 'Gelmių narvas', 'Bedugnės akis'],
  ['Kapų šauklys', 'Erškėčių žvaigždė', 'Kartuvių narvas', 'Samanų sostas', 'Duobkasio valanda', 'Pilkapio kaukolė'],
  ['Dangaus kalavijas', 'Debesų krakenas', 'Debesų sostas', 'Debesų karalius', 'Vėjų taurė', 'Audros kaukolė'],
  ['Auksinis varnas', 'Auksinis drakonas', 'Šventas sandoris', 'Paauksuotas karalius', 'Šventojo laikrodis', 'Visa reginti akis'],
  ['Vidurnakčio varnas', 'Košmarų drakonas', 'Vidurnakčio vartai', 'Košmarų karalius', 'Puolęs angelas', 'Košmarų kaukolė'],
];
const TWINS = ['Magmos drakonas', 'Kometos žvaigždė', 'Liepsnų karūna', 'Pragaro ugnies akis', 'Klampynės ąžuolas', 'Vėtros vartai', 'Ašarų laikrodis', 'Bedugnės krakenas', 'Kapų angelas', 'Kaulų bokštas', 'Dangaus grandinės', 'Giltinė vaiduoklė'];
const FEATS = [
  ['Iš pelenų', 'Įveik Pelenų našlę.'], ['Išblaškytos plunksnos', 'Įveik Varnų karalių.'], ['Kerų laužytojas', 'Įveik Hexwake.'], ['Greitas teismas', 'Įveik valdovą per 6 raundus ar greičiau.'], ['Nepaliestas', 'Įveik valdovą turėdamas daugiau gyvybių, nei pradėjai.'],
  ['Tiesiai į sostą', 'Įveik valdovą, kol jo tarnas dar stovi.'], ['Plikomis rankomis', 'Įveik antrą ar vėlesnį valdovą be talismano.'], ['Šeši herojai', 'Įveik valdovus visomis šešiomis rasėmis.'], ['Talismano nereikia', 'Įveik visus septynis valdovus be talismano.'],
  ['Paskutinis žodis', 'Nupink paskutinę giją, sužeisk ja varžovą ir pats nieko neprarask.'], ['Kaip malonu', 'Pasigydyk 12 ar daugiau kerais, kuriuos pavertei Virsmu.'], ['Užgesinta saulė', 'Užgesink 7 ar stipresnius kerus iki nulio.'], ['Silpnoji vieta', 'Pribaik varžovą stichija, kuri yra jo silpnybė.'],
  ['Du iškart', 'Vienais kerais pribaik du varžovus.'], ['Didžioji vagystė', 'Su Pavogta malone iškart gauk 10 ar daugiau gyvybių.'], ['Į sveikatą', 'Pribaik varžovą Užnuodyta taure.'], ['Grąžinta siuntėjui', 'Pribaik paskutinį kerų keitėją Veidrodine oda, Dyglių apsiaustu arba Paskutiniu atodūsiu.'],
  ['Nė įbrėžimo', 'Skydu visiškai sustabdyk 6 ar daugiau žalos.'], ['Sudaužyta tyla', 'Viena Tyla sudaužyk du antspaudus.'], ['Antras gyvenimas', 'Laimėk žaidimą, kuriame tave išgelbėjo Fenikso antspaudas.'], ['Per plauką', 'Laimėk turėdamas 5 gyvybes ar mažiau.'],
  ['Grynas pynimas', 'Laimėk nežaidęs nė vienos arkanos.'], ['Pilnas žydėjimas', 'Pasiek 100 gyvybių.'], ['Kataklizmas', 'Vienais kerais atimk iš varžovo 40 ar daugiau gyvybių.'],
  ['Pirma pergalė', 'Laimėk žaidimą.'], ['Patyręs', 'Laimėk 10 žaidimų.'], ['Kerų meistras', 'Laimėk 50 žaidimų.'], ['Pilnas stalas', 'Laimėk žaidimą, kuriame žaidžia penkiese.'], ['Pergudrauti', 'Laimėk prieš tris ar daugiau archimagų.'], ['Visų kraujų', 'Laimėk žaidimus visomis šešiomis rasėmis.'], ['Nakties sargyba', 'Laimėk 25 kovas su valdovais.'], ['Sielų sergėtojas', 'Surink 500 sielų.'], ['Davęs visus įžadus', 'Pasiek paskutinę kiekvieno įžado pakopą.'], ['Suvestos sąskaitos', 'Įveik valdovą, kuris tave jau nugalėjo tris kartus.'], ['Vis dar ant kojų', 'Laimėk kovą, kurioje tave išgelbėjo Paskutinė gynyba.'], ['Tik mirtingasis', 'Įveik Hexwake be jokio įžado ir talismano.'], ['Antroji naktis', 'Įveik Hexwake II naktį.'], ['Ilgiausia naktis', 'Įveik Hexwake V naktį.'], ['Pasirašyta ir užantspauduota', 'Sužeisk varžovą kerais, kurie neša tris žymes.'], ['Paslapčių saugotojas', 'Surask visas slaptas kortas.'], ['Visiškai pabudęs', 'Panaudok kiekvienos rasės galią.'],
];
const SKILL = [['Mokinys', 'Padaro nuoširdžių klaidų'], ['Žinovas', 'Pagalvoja, ką atsakysi'], ['Archimagas', 'Mato kelias gijas į priekį']];

const english = {};
export function setLang(to) {
  lang = to === 'lt' ? 'lt' : 'en';
  const put = (id, o, k, lt) => { const e = english[id + k] ??= o[k]; o[k] = lang === 'lt' ? lt : e; };
  for (const [set, rows] of Object.entries(DATA)) rows.forEach((r, i) => { put(set + i, E[set][i], 'name', r[0]); if (r[1]) put(set + i, E[set][i], 'text', r[1]); if (r[2]) put(set + i, E[set][i], 'short', r[2]); });
  RACES.forEach((r, i) => ['name', 'boon', 'flaw'].forEach((k, n) => put('RACE' + i, E.RACES[i], k, r[n])));
  E.SECRETS.forEach((c, i) => put('SECRET' + i, c, 'riddle', ['Grįžk pas tą, kuris tave palaidojo, ir palaidok jį.', 'Leisk žvakei sudegti iki dešimties ir vis tiek laimėk.', 'Leisk valdovui tau smogti ir susižeisti į tavo odą arba dyglius.', 'Vienas didis smūgis valdovui, dvidešimt penkių stiprumo.', 'Pažadink, kas miega tavo kraujyje, ir įveik tuo valdovą.', 'Varnų karalius mato kiekvieną ranką. Atimk jo akį.', 'Kovoje su valdovu gesink kerus, kol iš jų nieko neliks.'][i]));
  F.FEATS.forEach((f, i) => ['name', 'text'].forEach((k, n) => put('FEAT' + i, f, k, FEATS[i][n])));
  F.GROUPS.forEach((g, i) => put('GROUP', F.GROUPS, i, ['Kampanija', 'Gudrūs ėjimai', 'Svarbūs žingsniai'][i]));
  SKILL.forEach((r, i) => ['name', 'text'].forEach((k, n) => put('LEVEL' + i, LEVELS[i], k, r[n])));
  E.CARDS.forEach((c, i) => put('CARD' + i, c, 'name', c.twin !== undefined ? TWINS[c.twin] : E.isSpell(i) ? (i < 72 && i % 2 ? SPELLS_B : SPELLS)[c.el][c.form] : DATA.ARCANA[c.arcana][0]));
}
// "Water Bolt" / "Vandens strėlė"
export const spellName = c => c.el2 !== undefined ? lang === 'lt' ? `${GEN[c.el]} ir ${GEN[c.el2]} ${E.FORMS[c.form].name.toLowerCase()}` : `${E.ELEMENTS[c.el].name} and ${E.ELEMENTS[c.el2].name} ${E.FORMS[c.form].name}`
  : lang === 'lt' ? `${GEN[c.el]} ${E.FORMS[c.form].name.toLowerCase()}` : `${E.ELEMENTS[c.el].name} ${E.FORMS[c.form].name}`;

// One line for each event. `is(i, they, you)` picks the verb form, and names always stand in the nominative.
export function describeLT(e, { nm, Nm, is, cardName }) {
  const P = e.p === undefined ? '' : Nm(e.p), on = e.victim === undefined ? '' : nm(e.victim);
  switch (e.t) {
    case 'cast': return `${P} ${is(e.p, 'meta', 'meti')} kortą <b>${E.CARDS[e.card].name}</b>${e.rel === 'open' ? `. Kerų pradžia: ${e.to}` : ` ir ${{ fuel: is(e.p, 'sustiprina', 'sustiprini'), quench: is(e.p, 'gesina', 'gesini'), neutral: is(e.p, 'pakeičia', 'pakeiti') }[e.rel]} kerus, ${e.from} → ${e.to}`}.${e.target !== undefined ? ` ${P} ir ${nm(e.target)} apsikeičia vietomis.` : ''}`;
    case 'spark': return `<b>${E.SPARKS[e.el].name}:</b> ${[`kerai sustiprėja dar ${R.flare}`, `${nm(e.p)} ${is(e.p, 'pasigydo', 'pasigydai')} ${e.n}`, `${nm(e.p)} ${is(e.p, 'gauna', 'gauni')} skydą ${R.bulwark}`, `${on} ${is(e.victim, 'netenka', 'netenki')} kortos`, 'senesnės žymės nuvalytos', `${nm(e.p)} ${is(e.p, 'pavagia', 'pavagi')} ${livesA(e.n)}. Auka: ${on}`][e.el]}.`;
    case 'power': return `<b>${P}: pabunda galia ${E.POWERS[e.race].name}!</b> ${E.POWERS[e.race].text}${e.n ? ` ${P} ${is(e.p, 'pasigydo', 'pasigydai')} ${e.n}.` : ''}`;
    case 'pass': return e.guard !== undefined ? `${P} ${is(e.p, 'ginasi', 'giniesi')}. Skydu virsta ${cardName(e.guard)}: sulaiko ${e.stops}${e.healed ? `, pagydo ${e.healed}` : ''}${e.took ? `, atima ${livesA(e.took)}` : ''}.`
      : `${P} ${is(e.p, 'pasuoja', 'pasuoji')}.`;
    case 'swap': return `${P} ${is(e.p, 'sumoka', 'sumoki')} ${livesA(e.n)}, ${is(e.p, 'išmeta', 'išmeti')} kortą (${cardName(e.card)}) ir ${is(e.p, 'paima', 'paimi')} naują.`;
    case 'rooted': return `${P} ${is(e.p, 'praleidžia', 'praleidi')} ėjimą: laiko šaknys.`;
    case 'arcana': return E.ARCANA[e.id].kind === 'seal' ? `${P} ${is(e.p, 'padeda', 'padedi')} užverstą antspaudą.`
      : `${P} ${is(e.p, 'žaidžia', 'žaidi')} kortą <b>${E.ARCANA[e.id].name}</b>${e.n ? ` ir ${is(e.p, 'pasigydo', 'pasigydai')} ${e.n}` : ''}.${e.target !== undefined ? ` Taikinys: ${nm(e.target)}.` : ''}${e.id === E.ECHO ? ` Į ranką grįžta ${cardName(e.took)}.` : ''}${e.id === E.PLAGUE ? ' Visi varžovai gavo naujas kortas.' : e.id === E.DOLL ? ` ${is(e.target, 'Jo', 'Tavo')} kortos pakeistos naujomis.` : ''}`;
    case 'toll': return `Mirties rinkliava: ${nm(e.p)} ${is(e.p, 'praranda', 'prarandi')} ${livesA(e.n)}.`;
    case 'broken': return `Sudaužytas antspaudas (${nm(e.p)}). Tai buvo ${E.ARCANA[e.id].name}.`;
    case 'seal': return `<b>${E.ARCANA[e.id].name}</b> (${nm(e.p)}): ${{ [E.PHOENIX]: `${is(e.p, 'atsistoja', 'atsistoji')} su ${R.phoenix} gyvybėmis`, [E.MIRROR]: e.victim === e.p ? 'pusė žalos išnyksta' : `pusė žalos tenka kitam. Auka: ${on}`, [E.THIEF]: `gydymas pavogtas. Jis buvo skirtas: ${on}`, [E.CUP]: `gydymas virsta nuodais. Auka: ${on}`, [E.THORNS]: `žala ${R.thorns} mažesnė, o ${on} ${is(e.victim, 'praranda', 'prarandi')} ${livesA(R.thorns)}`, [E.BREATH]: `${on} ${is(e.victim, 'praranda', 'prarandi')} ${livesA(R.lastBreath)}` }[e.id]}.`;
    case 'fizzle': return `Kerai užgęsta. ${P} ${is(e.p, 'pasigydo', 'pasigydai')} ${e.n}.`;
    case 'brand': return `${P}: ${E.BRANDS[e.el].name}.`;
    case 'gain': return `${P} ${is(e.p, 'susigrąžina', 'susigrąžini')} ${livesA(e.n)}.`;
    case 'burn': return `${P} ${is(e.p, 'netenka', 'netenki')} ${livesG(e.n)} dėl nudegimo.`;
    case 'rest': return `${P} ${is(e.p, 'pasigydo', 'pasigydai')} ${e.n}.`;
    case 'steal': return `Varnos nuneša kortą. ${Nm(e.from)} ${is(e.from, 'netenka', 'netenki')}: ${cardName(e.card)}.`;
    case 'trim': return 'Liko tik du. Didesniam stalui skirtos kortos iškeliauja iš žaidimo.';
    case 'secret': return `${P} ${is(e.p, 'atskleidžia', 'atskleidi')} slaptą kortą <b>${E.SECRETS[e.id].name}</b>${e.n ? ` ir ${is(e.p, 'pasigydo', 'pasigydai')} ${e.n}` : ''}. ${E.SECRETS[e.id].text}`;
    case 'stand': return `<b>Paskutinė gynyba: ${nm(e.p)} ${is(e.p, 'išsilaiko', 'išsilaikai')}! Gyvybės: ${e.n}.</b>`;
    case 'rise': return `<b>${P} ${is(e.p, 'atsikelia', 'atsikeli')}! Gyvybės: ${e.n}.</b>`;
    case 'event': return `<b>${E.EVENTS[e.id].name}.</b> ${E.EVENTS[e.id].text}${e.n ? ` ${Nm(e.from)} ${is(e.from, 'atiduoda', 'atiduodi')} ${livesA(e.n)}. Gauna ${nm(e.to)}.` : ''}`;
    case 'dark': return e.fresh ? `<b>Nusileidžia tamsa (${e.step}).</b> Visi praranda ${livesA(e.n)}.` : `Tamsa iš visų atima ${livesA(e.n)}.`;
    case 'bloom': return `${P} ${is(e.p, 'pasigydo', 'pasigydai')} ${e.n} dėl žydėjimo.`;
    case 'cling': return `Nebūtų likę nė vieno, todėl ${nm(e.p)} ${is(e.p, 'išlieka', 'išlieki')} su 1 gyvybe.`;
    case 'fall': return `<b>${P} ${is(e.p, 'krinta', 'krenti')}.</b>`;
    case 'win': return `<b>${P} laimi žaidimą.</b>`;
    case 'haunt': return `${P} ${is(e.p, 'apverčia', 'apverti')} ženklą. ${Nm(e.target)}: ${e.kind === 'warded' ? 'apsauga' : 'silpnybė'} (${E.ELEMENTS[e.el].name}).`;
    case 'land': return e.hits.length ? `Kerai suveikia: ${e.hits.map(h => `${nm(h.p)} ${h.n > 0 ? '+' : ''}${h.n}`).join(', ')}.` : 'Kerai nieko nepaliečia.';
    case 'round': return `${e.n} raundas. ${Nm(e.leader)} ${is(e.leader, 'pradeda', 'pradedi')}.`;
  }
  return '';
}
