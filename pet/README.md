# Blipkin

A free virtual pet for Android with smooth, high-resolution art drawn entirely in code. It hatches in your phone, lives in real time, learns from how
you treat it, grows into one of 18 forms and has babies that take after both parents.

No ads, no purchases, no accounts. It goes online only when you press **Check for updates** in Settings, and only to fetch new game files.

## Install

On your phone, open this repo's **Releases** page, download `Blipkin.apk` from **Blipkin (latest build)** and open it.
Android asks you to allow installs from your browser the first time. After that, use Settings, **Check for updates**.

Releasing: raise the version in `build.gradle.kts`, then run `node pet/tools/stamp.mjs "What is new"`.

## The idea

The original keychain pets worked because the pet needed *you*, on its schedule. Blipkin keeps that and adds a mind:

- **It decides for itself.** Every few seconds it weighs up its needs, personality, mood, habits, the room and the weather.
- **It learns from you.** Teach any word to mean any trick by praising the right guess. Praise a dance and it dances more;
  scold it and it stops. It picks up words you use, remembers your name and what you like, and shifts its bedtime to suit your hours.
- **It has an inner life.** It dreams about things that really happened (tap the cloud to look), draws them in crayon for the
  fridge, waters your plants if you raised it well, and has friends who drop by.
- **It starts things.** High fives, hiccups that need curing, an itch to find, staring contests, hide and seek with ten places to look and a run for it if you are slow, sometimes all the way to the village.
  It learns which ones you answer, and those become your rituals.
- **It is yours to dress and decorate.** 59 things to wear in six places (head, face, neck, body, hands, carry), most in ten colours, some only
  for certain ages: nappies for babies, walking sticks for elders. Every room has its own walls, floor and furniture, and you see it before you buy it.
- **Every age is a chapter.** Children ask big questions and remember your answers. Teenagers have a mood a day. Elders tell stories made of
  what really happened, wait for you before they go, and become a star over the garden that leaves the next egg a gift.
- **There is a village.** Seven neighbours with their own hours, tastes and secrets, who remember you and notice what you wear. Three errands
  a day, five shops to go inside (each with a small job: bake, pour, sort, listen, pose), a street that dresses up for Christmas, New Year and
  Pumpkin Night (`js/shops.js`, `js/season.js`), a game of tag, and a weekend market that buys what you grow (`js/town.js`).
- **Its home is real to it.** Tap almost any object and the pet goes to see. Left alone, it uses them by itself.
- **It is an individual.** Coat, pattern, voice, favourite foods and six personality traits come from its genes, and are passed on.

## What there is to do

| | |
| --- | --- |
| **Care** | Feed, scrub and rinse, brush, toilet training, medicine, lights out, lullabies |
| **Touch** | Stroke, tickle, pick up, toss (gently), shake the phone, throw a ball, blow bubbles, tease with a feather |
| **Talk** | Type or speak. Tell it things about you and it remembers, asks back, and can be corrected. The ? shows all it knows |
| **Together** | Hide and seek, duets (tap along when it sings its own songs), butterflies, digging, gifts |
| **Cook** | Mix two ingredients, keep time over the pot, and fill a cookbook of 22 dishes |
| **Play** | Beat Bop, Fruit Drop, Cloud Hop, Echo Song, and Mind Reader, which predicts your rock-paper-scissors moves |
| **Grow** | Garden with nine crops, solo expeditions with postcards that ask your advice, real steps earn coins, 12 outfits, wallpapers and floors |
| **Family** | Invite friends over, swap friend codes, have an egg together, retire to the meadow, keep an album of ancestors |
| **Special days** | New Year fireworks you launch yourself, meteor nights, weekly birthdays and more |
| **Housemate** | A second pet that plays, argues, makes up and grows up beside the first. Sharing is learned from your praise |
| **Walks** | Lead your pet through four places, sneak up on 16 wild creatures, take a photo at the end |
| **Playdates** | Friends follow you from room to room. Keepy-uppy, dancing, races and snacks |
| **Mischief** | A different kind in every room. A fair thumbs down teaches manners |
| **Story** | A nine-page star map that unfolds over days and fills the garden sky |
| **Decorate** | Furniture the pet actually uses, rugs, quilts, wallpaper, floors |
| **Collect** | 18 forms (3 secret), 3 rare coats, 29 trophies, 102 house secrets, 16 keepsakes it finds for you, a fridge full of drawings |
| **On your phone** | Home-screen widget and notifications that match what is really happening |

**Classic** mode can end in loss after days of neglect (never in under a day). **Gentle** mode never takes a pet except by old age.
A **Babysitter** switch pauses everything for holidays.

## Life cycle

Egg, baby (1 hour), child (to day 2), teen (to day 5), adult (to day 18), elder (to roughly day 21 to 32, longer with good care).
What it becomes depends on what you did together (clever, fit, charming or wild) and how many calls went unanswered.

## Pacing

Made for a few short visits a day over three to four weeks, not one long sitting.

- Closeness and character have a daily limit, so they build over days. Reaching full closeness takes more than a week.
- A trick takes about 16 tries to teach, usually between 10 and 26.
- The first six minigames each day pay in full, then a quarter. Playing also tires the pet.
- Every behaviour has a rest time (`REST` in `main.js`), so nothing becomes a tic. Keepsakes arrive at most twice a day.
- The limits are in `DAILY` and `PAID_GAMES` in `sim.js`.

## How it is built

- `src/main/assets/game/` is the game: plain JavaScript and canvas, no libraries, no build step. Open `index.html` through any web server to play in a browser.
  - `sim.js` life rules, genetics, forecasting. `brain.js` decisions, learning, speech. `data.js` all content and prices.
  - `art.js` draws every creature, food and icon from shapes. `world.js` rooms, sky and weather. `actor.js` movement. `party.js` special days and the star map. `backup.js` backup codes. `mate.js` the housemate. `talk.js` understanding and remembering what you tell it. `nook.js` bed and hiding places. `ages.js` big questions, teenage moods, elder stories and the goodbye. `nook.js` the bed and the hiding places. `meal.js` what each food does, candles and catching dropped snacks. `touch.js` everything in the house you can poke. `booth.js` the photo booth. `walk.js` walks, wild creatures and photos. `guest.js` playdates. `start.js` the first five minutes. `web.js` and `sw.js` the browser version for iPhones. `moments.js` shared moments and furniture. `games.js` minigames. `audio.js` synthesised sound.
  - `main.js` loop, input, saving. `ui.js` panels.
- `src/main/java/` is a small Kotlin shell: save file, alarms, notifications, widget, vibration, shake, steps, speech.
- The simulation is deterministic, so on leaving the app it plays the next 36 hours forward and schedules alarms for the moments that matter. An hourly job reads the same plan in case the phone dropped an alarm. Nothing else runs in the background.

```
./gradlew :pet:assembleDebug        # build the APK
node --test pet/test/*.test.js      # test the rules, including whole simulated lifetimes
```

What is planned next: [ROADMAP.md](ROADMAP.md).

Font: Jersey 15 (SIL Open Font License, `assets/game/fonts/OFL.txt`).
