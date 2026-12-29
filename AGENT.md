# AGENT.md — working notes for whoever builds Crimson / Jarvis next

This file is kept up to date **with every build**: what changed, what's being worked on, what's known to be
broken, and how the owner likes to work. Read it first; add to the release log before every push.

## The owner (Vee) and how to work
- Phone: Samsung Galaxy S26 Ultra (Android 16 / One UI). Speaks to Jarvis by voice and types; makes typos and
  speech recognition mishears ("page slip" for payslip, "wprk", "habbits") — Jarvis must cope.
- **Never push without "build it".** A push to the branch starts the GitHub Actions build (`Build APK`,
  release tag `latest-build`). Commit locally, explain, wait for "build it". Then push, wait for the APK
  (check the version string in the manifest), and send it with SendUserFile.
- Branch: `ccr-e9fe99a2-a1bsw9` (repo `eldablos/trying`). No pull requests.
- Bump `versionCode` / `versionName` in `dashboard/build.gradle.kts` for each build the owner will install.
- Wants it "expert level", polished, conversational, and to *learn*; prefers waiting a few seconds over mistakes.
- Don't break the light (Tapo "Vee Room") or the heater (Philips Air+ "Bedroom") — test their paths carefully.
- When a hands job goes wrong the owner sends the **Hands log** (accessibility tree + steps): read it closely.

## Building and testing here
In a fresh container: Kotlin 2.3.0 compiler from GitHub releases; `android-all` 15 (Robolectric), junit 4.13.2, hamcrest 1.3 and
org.json from repo1.maven.org. Then stub `R` (ids gathered from `res/`) and LiteRT-LM, compile `src/main/java` against them,
compile `src/test/java` with `-Xfriend-paths=<main jar>`, and run JUnit. The full Gradle build needs `dl.google.com`.
A cold compile can take several minutes: run it in the background with a long timeout.
Real phrases the owner said go into `RealPhrasesTest` / `BatchTest` so they never regress.

## Map of Jarvis (dashboard/src/main/java/com/eldablos/crimson/launcher)
- `JarvisParser.kt` — rules: text → `Command`. Order matters (early rules win).
- `Jarvis.kt` — the brain stem: `answerNow` (pending answers, corrections, writing, habits, smart understanding,
  parse, follow-ons) → `finish` → `run(cmd)`. Replies are `Reply` (say, card, actions, `more` = an answer is
  coming later via `host.later`).
- `JarvisBrain.kt` — on-phone LLMs via LiteRT-LM: Gemma 4 E4B (talk + eyes), Qwen3 4B Thinking (plans),
  Qwen3 1.7B (quick interpret). `interpret`, `answer`, `reason`, `chat`, `create`, `write`, `see`, `pickControl`.
- **Smart understanding** (`translate`, on by default): unless `obvious()`, the brain maps the request to a
  command first, Jarvis does it with his own code and learns the wording (`worthLearning`: ≤12 words,
  `sensible()` checks habit names etc.). Light/heater commands the rules know go straight to the hands.
- `JarvisHands.kt` + `JarvisReaders.kt` — accessibility control. Tapo (home cards via `tapoCards`, light page),
  Air+ (`air*`), Samsung Clock (alarm wheels `clockWheels`). `JarvisRepair.kt` = brain-picked controls.
- `JarvisEar.kt` — "Hey Jarvis" (Vosk wake word) + overlay strip. `Speech.kt` — TTS (engine/voice choice).
- `Documents.kt` (docx/xlsx/pdf writers), `DocText.kt` (reading files), `ShareActivity.kt` (share to Jarvis).
- `Pay.kt`, `Shifts.kt`, `Uni.kt`, `Study.kt`, `Spending.kt`, `JarvisBackup.kt`, `JarvisProactive.kt`.

## Pay facts (match the owner's payslip)
£18/h = £12.71 basic + £5.29 TRONC (estimated). Fortnightly, anchored Mon 5 Oct 2026, paid the Friday after
(period end + 5 days). Tax code 918L, Week 1 basis, taxable pay floored to whole pounds. NI on basic only.
NEST pension 5% above £240/fortnight, relief at source (80% deducted). Thursday office 9–5 counts as paid.
Clock-in/out times are kept separately; the calendar only ever shows the planned rota.

## Crimson 2.0 — what the app is now (13 Nov 2026)
The launcher is GONE (battery, too much). The app is: the home-screen widgets (dashboard, glance, strip, arcade,
plus the new Money widget) and an AI assistant with its own icon. Same app id and prefs, so shifts, pay
settings, notes, habits and memory carried over. No wake word, no accessibility service, no background mic.

Packages (dashboard/src/main/java/com/eldablos/crimson):
- root — the old widgets, MainActivity (widget settings), RefreshJob (15-min refresh: weather, steps, Shifts/Uni
  calendar sync, weekly Backup, MoneyWidget.refresh, Reminders.arm), MusicListener (music row only now).
- `core/` — Shifts, Pay (`nextPaid`, `slipFor`, `span`, `slip`), Uni, Work (set shift + calendar sync, clock
  in/out, usual shifts), Memory (routine: set:lead / set:alarm_count / set:alarm_gap /
  set:commute / set:rate in prefs "jarvis"; facts "fact:<key>"), Lists (notes/habits/countdowns in prefs
  "deck"), Files, DocText, Documents, Travel (TfL), Spending, Backup, SysLog, Theme, Hud, Ui (code-built views).
- `money/` — MoneyWidget (ONE bitmap drawn in code + see-through tap areas whose layout weights must match
  `MoneyWidget.Size`; layouts widget_money{,_medium,_small}.xml), DayActivity (sheet over home: usual shifts,
  custom, day off, clocked times).
- `assistant/` — Gemini (REST, key in prefs "assistant", asks Google for the model list once a day and ranks
  Flash > Flash-Lite, rests a model on 429), Agent (tool loop ≤10 steps, raw model turns kept so thought
  signatures survive, `flatten` on a 400, history in files/assistant_chat.json), Tools (≈30 tools; every sum is
  app code), Reminders (+ReminderReceiver: exact alarms, Done/Snooze/1h, repeat, boot), LocalBrain (LiteRT
  Gemma fallback: one tool pick, tool's own words as the reply), AssistantActivity (chat UI), SettingsActivity.
Local compile: same as below but WITHOUT the vosk jars, output `out2.jar`; tests: AssistantTest, DocumentsTest
(core), WeatherTest, ArcadeTest, FormatTest, CalendarMonthTest. New R ids/layouts must be added to
scratchpad Rstub.kt. CI can't be read from here (GitHub MCP down), so validate XML by hand before pushing.
Owner's decisions: Gemini + Gemma backup; tap to talk; light/heater dropped; alarms like Jarvis (routine:
lead, count, gap) kept; reminders are notifications, not calendar; it must remember what it's told.

## Release log (newest first)

### Crimson 3.7 (code 106, not released yet) — photos get looked at again
- Groq swapped its picture model (Llama 4 to `qwen/qwen3.6-27b` and later); `Groq.sees` only knew the old names, so no photo ever reached Groq and all fell to Gemini's small free allowance. `Groq.lookers` now also tries models it
  hasn't heard of (one that can't see answers with an error). `<think>` text is cut; a refused `reasoning_effort` is dropped. At most 3 photos.
- Gemini: a Flash-Lite model always gets a turn, and one odd error no longer ends the search.
- The on-phone model never answers for a photo. "Try again" and Retry send the same photo again (`Agent.sent`). If nobody can look but the words say what the food is, it's worked out from those, and the card says so (`Plates`).
- More ways of saying it go straight to the food reader ("making this for dinner, will eat 35 of them"). A number of pieces is not a number of portions.
- Not checked against the live Groq: its site can't be reached from the build machine.

### Crimson 3.6 (code 105) — Jarvis can't say it did what it didn't
- Asked "did you count this twice?", the AI said it had added a second entry and made up a total. It hadn't been given the food tools (no food word in the question). Now: tools named in "[tool {…}]" notes stay available (`Groq.selectTools`), and
  an answer that claims a change when no tool ran is sent back once, then replaced with the truth (`Agent.claims`). `Brains.stub` stands in for the AI in tests.
- Portions are counted in code: the AI gives one portion, `Plates.times` reads "twice" and the app multiplies. The card shows "×2" and the calories each.
- `last_meal`: how often the last food is counted, read from the diary, and "same again" / "I had it twice". Common wordings skip the AI (`Quick`).
- Food photos: smaller upload, the careful look first, a quicker second try by itself. The prompt has usual calories per 100 g to check against.

### Crimson 3.5 (code 104) and Kitchen 1.1 (code 2) — receipts and food through Jarvis
3.4 was never built on its own: this holds its weather fix too.
- `core/Receipts`: one AI pass over the photo(s), any language, names in English; the sums, dates, currency (`Money.rate`: frankfurter.dev, then the ECB, then the last known) and warnings are done in code (`tidy`). `log` puts it in Spending once (`key`: date, time, total), food apart from household. Kitchen's own scanner calls the same reader (`KitchenLink` "receipt" and "bill").
- `core/Kitchen` talks to Kitchen's `Door` provider (same signing key both ways; needs the `<queries>` line). Events: food, receipt, weight, fix, undo; each has an id and counts once.
- Kitchen: `C.receive`/`C.report`/`C.run` in core.js are the only logic. `Inbox` keeps events until taken in; `Engine` runs core.js in an unseen WebView when the app is shut, or hands it to the open screens (`onInbox`), which always win over a background save.
- Diary in `S.ate`; own food replaces the planned dish (`OWN`); `C.aim` spreads what's left of the day over the meals to come; foods Kitchen didn't know are kept in `S.foods`.
- Jarvis tools: `scan_receipt`, `log_food`, `change_food`, `food_today`, `log_weight`. A photo sent with "receipt" (any wording in `Quick.isReceipt`) skips the chat AI.
- Groq models that can't see pictures are no longer sent any (they made things up).
- Food photos: `core/Plates` reads one (parts, grams, kcal, what it's unsure of), tool `log_food_photo` logs it; `Quick.isMeal` skips the chat AI. `change_food` with `which:'last'` fixes everything last logged ("I only had half").
- Shopping reminders: `add_reminder` with `near`. `assistant/NearShop` finds shops (OpenStreetMap, asked for with the place rounded to about 1 km, kept a month; if that fails, the phone's own place search) and
  `NearShopService` watches the location, with a notification, only while one is waiting. If no shop comes by, or location isn't allowed, it goes off at its time (20:00 unless said). The notification has Kitchen's shopping list.
- Kitchen: `about.js` describes our dishes; for others the AI writes one, once (`S.about`). Spices are shop items (`JARS`, ids start with j): recipes use them, they go on the list, stock runs down. Ours are read from the steps
  (`SEASONED`). They don't count towards which dishes are suggested or "you have everything".
- Untested off a real phone: the unseen WebView, real receipts and food photos through the AI, and real shops nearby (the map couldn't be reached from the build machine).

### 3.4 (code 103, never released on its own) — the weather follows you
- Before: "Use my location" was one reading, saved for good, from one source with no time limit. Now `weather/Where`: following is a setting (`place_follow`); looked up again whenever the weather is opened
  (at most every 5 min) and, if location is allowed all the time, with the half-hourly refresh. Asks all sources at once; readings older than 10 min or vaguer than 3 km don't win; moves only past 3 km. Stored to about 1 km.
- `weather/PlaceActivity`: tap the place name at the top of the weather. Follow me, search as you type, towns used before. The settings screen's search box is gone; its button opens this.
- Changing place drops the old forecast, and one still on its way is thrown away. `Forecast.zone`: hours and "today" are the place's own time.

### Crimson Kitchen 1.0 (new app, module `kitchen`, code 1) and Crimson 3.3 (code 102)
A cooking app (`com.eldablos.crimsonkitchen`, `CrimsonKitchen.apk`): suggestions, recipes, a week's plan, shopping by the pack, calories, food money. One portion, air fryer and pan, tiny fridge.
- The screens are web pages inside the app (`assets/www`): `data.js` (shop items `I`, dishes `R`, rateable foods `T`), `core.js` (all the thinking, no screens; tests: `node --test kitchen/src/test/js/core.test.js`,
  also run by the build), `app.js` (screens). `MainActivity` shows them in a locked-down WebView; `Phone` is what they can ask of it. Outside text always goes through `esc()`. `Web` lists the only addresses allowed.
- Dishes from TheMealDB (free test key "1"; a few a day, on foods you like) and from the AI become the same shape as ours (`meal`, `invented` -> `dish`): sums are always worked out here, foods rated No are refused, and
  invented meat dishes get a safety step added by code. Raw answers are what's saved, so better reading improves old ones too.
- Taste: ratings in `S.taste` (2 love, 1 OK, "f" fresh only, -1 no); `S.learn` is what it noticed (ate, swapped, loved, skipped), slowly fading. `guesses()` = might like / probably not.
- `rank()` marks a dish down for every new thing to buy: that's what keeps shops small. Work lunches travel, or are last night's dinner doubled; they're bought the day before (`need`).
- Reminders for a week ahead are worked out in `core.js` and handed to `Bells` (exact alarms; set again after a restart). The timer rings through Android, not the page. It must not use `setAlarmClock`: that would change the next alarm the widgets show.
- Personal numbers (weight, height, age) are asked for on first run and never in the code: this repository is public.
- Crimson side: `core/KitchenLink`, a provider only Kitchen with the same signing key may call: `status` (shifts, food money since payday), `spend` (once per id), `ask` (the AI; keys never leave Crimson). No layout or widget changes.
- Photos: Open Images, CC BY 2.0, credited in the app under You (`credits.js`).

### Crimson Clean 1.2 (code 3)
- Ticking never moves the list: rows are reused and only their ticks change (`show`), the bars above and below keep their size, and the background check only lays the list out again when it's really different (then keeps its place).
  Don't bring back `notifyDataSetChanged` on a tap, or fast scroll (its strip lay over the ticks).
- Tap anywhere ticks, hold opens. One tap ticks all that's recommended (`Sorter.recommended`: never favourites or anything that might matter). Ticking the last copy swaps instead of refusing (`Sorter.tap`).
- Copies: an app's own folder is kept before Downloads.

### Crimson Clean 1.1 (code 2)
- An app's page says what it is (`About`: a built-in list by package, else the app's own words) with a button to its shop page. Built in because the app has no internet.

### Crimson Clean 1.0 (new app, module `clean`, code 1)
A separate app (`com.eldablos.crimsonclean`, `CrimsonClean.apk`) that finds what the owner doesn't use. Shares no code with `dashboard`. **No internet permission: keep it that way.**
- Pure and tested: `Judge` (Remove / Your call / Keep, with reasons; money, sign-in, work, VPN, health and the like are never "Remove"), `Sorter` (each file offered once, only
  loss-free things ticked), `Looks` (near-identical and blurry; `BLUR` was measured on real photos), `Bin` (30 days, `.CrimsonCleanBin` on the phone's storage, own list inside).
- Phone side: `AppScan` (usage history, sizes, data, permissions, jobs like keyboard or live wallpaper), `FileScan` (walk, copies by size, ends, then SHA-256; photo prints kept in SQLite), `Scan` (runs it all; `remove` re-checks each file first).
- Nothing is saved between runs but the prints, Keep lists and app sizes: every start is a fresh check. Uninstalling goes through Android's own question, one by one (`SweepActivity`).

### 3.2 (code 101) — a plus in every folder
- `StripStore.rows`: the "+" always comes last, in a row of its own when the last is full (before, only in a part-filled row). None at 30 apps with no gaps.
- Folder setup fills a gap when all 30 spots are used, like Jarvis and the notification do.

### 3.1 (code 100) — earbud batteries
- Under the noise button (`noise_area`): L, R and case, only the ones in use. `Noise.read` opens a short line (`Link`) and takes the status the Buds send on
  connecting; no service, no lasting connection. When: they connect, a tap, phone unlocked, music starts or stops, every refresh. Case only when they report it.

### 3.0 (code 99) — a money plan for each payday
- `Budget.outlook` gives a `Plan` per payday: the one you're living on (if the plan had started by then), then the next six. Per-payday facts are
  keyed by the pay period's last day, so they survive a moved payday. `Budget.share(bill, end, setup)` decides what a bill takes from a payday:
  spread evenly, `parts` (1 or 2 paydays a month; a third payday is free of it), `forced` (skipped or named), one-offs shared up to their date,
  start/end, a later amount. A skipped monthly bill is made up on the next payday. `Goal.boosts`: extra savings on one payday.
- Owner pays rent from two paydays a month (not the one on 31 Dec).
- Main card (`widget_crimson`) redrawn, same size: panes of glass (`card_tile`), 44dp round month arrows, "Back to today" (and back by itself after an
  hour, `DashboardStore.monthOffset`), days as `cal_[today_work_pay_event]` pictures (work from the rota minus days off, paydays as really paid, dots
  for other events only), next hours from the cached Forecast (one fetch for both), shuffle/repeat lit when on. Days are sized to the card in the
  provider; under 500dp high the extras go.
- **Noise control button** (`Noise.kt`) on the music pane while Galaxy Buds are connected: each tap is the next of ANC, Ambient, Off. The owner wants
  only this button: no buds settings, batteries, or lasting connection or notification. It connects for a few seconds per tap. On the owner's phone the card is about 478x573dp, not the 366x439 older previews used.

### 2.9 (code 98) — savings goals in Jarvis, no keyboard on opening
- **Savings goals**: several now (prefs "savings"/"goals", one per line; 2.8's single "goal" is read and moved over). A panel on
  Jarvis's home and `SavingsActivity` (progress, history, add/take out, change, remove, new). Widget and payday reminder show the total.
- Goals keep up with real life: `Goal.answers` holds money by day (paydays, 0 = missed, and any day in between), `since` stops earlier
  paydays counting as missed. `savings_goal` takes add/on (late or in between), missed, share, saved; replies say old share → new share.
- **Payday can move, one at a time** (`Pay.movePayday`, `Setup.moved` by period end; `move_payday` tool, "Move payday" on the goals page and
  in Settings > Pay). Always use `Pay.payday(end, setup)`; `usualPayday` is the plain Friday. Everyday wordings are in `MoneyTalk` (pure, tested).
- **Catching up**: `Savings.catchUp` (usual share, how far behind, ways back over 1–3 paydays, the best one for what's spare); `Goal.catchBy`
  holds the choice, `from`/`had` restart "on track" when the amount or date changes. Shown on the goals page, after a missed payday, in the plan.
- **Money plan** (`core/Budget.kt`, `BudgetActivity`, `money_plan` tool, panel on Jarvis's home): pay − even share of bills − savings = to
  spend, split by your own amounts first and a suggested split for the rest; `Budget.tips` are the suggestions. Spent comes from `Spending`.
- Owner turned down: automatic backups, holiday £0 fix, back-to-work reminder, payday summary, "can I afford it?".
- The keyboard never opens by itself in Jarvis (owner asked twice): not from the bar, on coming back, or after attaching a file. Only a tap
  on the box, or a tile that starts a sentence (Remind me, Left till payday). `EXTRA_TYPE` exists but nothing on the home screen uses it.

### 2.8 (code 97) — alarm fix, shift changes by talking, Nory screenshots, savings, Arcade search
- **Ringing alarm** (`AlarmActivity.build`): the buttons take their room first and the dial gets the rest; sideways is two columns.
  Handles its own rotation (configChanges), so nothing restarts. Leaving it (Home, recents, screen off and on, unlock) sends
  `ACTION_SHOW`, which re-posts the notification: one row with Snooze and Stop (`notif_ringing.xml`), no expanding needed. Opening
  Crimson, Jarvis or Alarms while it rings goes to the alarm (`AlarmService.bringUp`). It never stops by itself for being left.
- **Shift changes** (`assistant/ShiftTalk.kt`, pure, tried before `Quick`): add, change, one end only, earlier/later, off, move, swap,
  several at once. Worked out against the real rota into one `set_shifts` call (one Undo). Two readings = null = the AI. Add new
  phrasings to `ShiftTalkTest`. `set_shifts` takes only what's different, plus `moved_from`; `remove_shifts` asks only above 7.
  The next fortnight's shifts are in the AI's prompt.
- **Nory screenshots** (`NoryShots.kt`): content-trigger job on MediaStore, file name only (Samsung adds the app's name); asks
  rota / payslip / neither. Nothing is sent to the AI until a button's tapped. Switch in Settings.
- **Payslip PDFs**: Nory downloads them as "payslip-Fortnightly (2).pdf"; the same job spots the name and asks Save and check / Not now.
  Read on the phone (`DocText.pdfText` + `Payslips.parse`), no AI unless that fails. Needs All files access to see downloads.
- **Payslip check**: `save_payslip` says how the paid hours compare with the shifts, and how many days weren't clocked.
- **Savings goal** (`core/Savings.kt`, tool `savings_goal`, `PayDay`): shared over the paydays left; shown in the corner of Money's
  payslip box; reminder on payday from 9:00 with Done / Skip. Only counts, can't move money.
- **Declined by the owner**: tube-aware alarms (they already leave extra time), rota by PDF or WhatsApp (it's a Nory screenshot), anything more in
  the Arcade (locked in as it is).
- Search button on the "LIBRARY · A–Z" line opens `ArcadeSearchActivity` (a sheet; widgets can't be typed into): keyboard up,
  most played first, narrows with each letter, tap or Enter plays straight away (owner agreed; in the widget a tap only selects).
- `ArcadeSearch.find` (pure): word starts, then initials (2+ letters), then inside (3+); typos (4+ letters) only when nothing else fits.

### 2.7 (code 96) — folders ask about new apps, misclick fix, faster Arcade, buds gone, one look, holidays
- **Owner's process**: plan first, wait for their go, then previews, and only push on "build it".
- **No new widgets**: the owner's home screen is full and must keep its layout. Put new things inside widgets they have
  (clock, folders, Arcade, Money, Jarvis bar; they don't use Glance).
- **Money**: the "now" panel (`money/Now.kt`, pure `moment()`, real views in `part_now.xml` so countdowns tick) replaced the payslip
  bars; header says which fortnight the payday is for; just two buttons, Clock in/out and Alarms. The owner
  said no to: copy last fortnight (shifts never repeat), Ask Jarvis (the bar is right below), Send rota (Jarvis files it).
- **Calendar**: `set_shifts` writes to the calendar there and then and only says "In your calendar" once it's checked.
- **Holiday** (`core/Holiday.kt`, prefs "holiday"; tool `set_holiday`, Quick, day sheet): work alarms, nudges and countdowns use
  `Holiday.working()` (the rota minus days off). Rota and the owner's own alarms are never touched. Holiday is
  paid: `Payslips.holidayPerDay` learns the pay per day off from payslips (never guess it); until then estimates leave it out.
- **Rounded frames**: Samsung clips every widget to a rounded corner, so `HudKit.frame` draws that radius (`corner()`); cut corners
  are only for in-app screens. Folder strips keep their old look. Clock has a soft shade behind the calendar only.
- The clock's music row always opens Spotify when nothing plays: the owner uses it as the Spotify button. Leave it.
- **Instant commands** (`assistant/Quick.kt`, `Agent.quick`): clocking, alarms, timers, "in N minutes" reminders, open app, next
  payslip with no AI. Only unambiguous wordings ("7:30" without am/pm goes to the AI). An error falls through to the AI.
- **Typing suggestions** (`Suggest`): your earlier requests first, then `COMMON`; "…" marks a gap to fill in.
- **Settings** is a hub of groups (`EXTRA_PAGE` opens one); `Page.kt` is the shared HUD page. `MemoryActivity` holds the facts.
- **Phone check-up** (`core/Checkup.kt`, `CheckupActivity`): read-only; the owner reads the report and shares it themselves.
- **One look**: clock and glance use `HudKit.panel` (via `WidgetTheme.panel`, drawn in theme colours, so not tinted);
  `Ui.button` and the folder sheet use `HudDrawable`. The Arcade keeps its own Spotlight look (owner's choice).
- Previews: render with Robolectric (native graphics) in a scratch copy of the project, not in the repo.
- **Buds feature removed** entirely (service, Bluetooth permission, both widgets' rows, settings): the owner uses Samsung's.
- **Folders (App Strips)**: `NewApps.kt` notices installs (receiver registered by `MusicListener`, which always runs;
  `RefreshJob` as back-up) and asks with a notification: two suggested folders (`rank`), All folders → `FolderActivity`
  (sheet; also sorts every unfiled app). Faint "+" in a strip's last row and its name open the setup. Jarvis: `organise_folder`.
- **Misclick (tap Gallery, get Notes)**: `OpenAppActivity.template` now has MULTIPLE_TASK. With NEW_TASK alone Android could
  bring back an earlier opener's task. Not reproducible off the phone: if it happens again, look there first.
- **Arcade speed**: apps, playtime, icon pack, icons and cards are cached (`Arcade.changed()` / `GameLooks.clear()` drop them);
  taps run on one worker thread and overtaken redraws are skipped. Banner text is laid out from the bottom so the title can't
  touch the facts; yellow/orange cards sink into plum, not olive.
- **Several alarms in one request**: `set_alarm` takes `count` + `every_minutes`, or `times`.
- Money: "28 Dec – 10 Jan", no "−£0", "No shifts yet" instead of £0. Clock widget text has shadows.
- `RefreshJob`: every step on its own, so one failure can't crash the app or stop the rest.
- Owner said NO to voice mode and side-key/quick-access shortcuts.
- The "LIGHT // VEE ROOM" widget is a separate app, Home Controls (branch `ccr-f6a525e0-saoig4`, another session's): don't push there.

### 2.6.1 (code 95) — clock times can always be changed
- Jarvis (GPT-OSS on Groq) told the owner a clock-in "can't be edited". New `Work.amend(date, in?, out?, clear)`: what isn't given stays (or comes from the rota); today with no clock-out just moves the running clock-in; validates 15 min–16 h (overnight allowed). Tool `set_clocked_times` (today by default, Undo, card with in/out/was), system prompt says never refuse, Groq routes words like clock/forgot/left at to it.
- Day sheet (today and past): "CLOCKED" section with separate Clocked in / Clocked out rows (single time pickers, "Still at work · add"), worked hours and pay, Clear.

### 2.6 (code 94) — Arcade "Spotlight" redesign (replaces the 2.5.1 console panel)
- Owner rejected a restyle; picked concept A (Spotlight) from two mock-ups (A Spotlight / B Orbit) and asked for it improved.
- `ArcadeHero.draw` (same contract): header "Arcade" + "N games · N new" (or "Turn on play stats ›" → UsageAccess); a banner in the selected game's own colour (`Arcade.vivid` of its accent → `Arcade.shade`), top-left light, the icon huge and faint tilted off the right edge, a diagonal sheen and a dark fade; icon in a glass frame, "CONTINUE/READY TO PLAY" chip, bold name, "3h 23m this fortnight · #1 · played 23h ago" with a playtime bar; white PLAY pill (label in the game's dark shade) and a glass "Surprise me" (Random). Then "JUMP BACK IN": four more of the most played (selected excluded) as cards in their colours with name, time played and a bar (Scene.playtimes, new). Proportional to the panel size.
- Game icons are always drawn exactly as they are (`Arcade.drawIcon`: no clipping, no frame): the owner wants each game to keep its own logo and tile.
- Library: `Arcade.cardBitmap` draws each game as a tinted card (gradient in its colour, light, hairline/white outline when selected with glow, icon with shadow, name, NEW badge, letter badge on the first game of each letter); the row's TextViews are hidden. 4 columns (3 when narrow, `columns()` /84dp). Panel/library 50/50. Label "LIBRARY · A–Z".

### 2.5.1 (code 93) — Arcade rebuilt
- `ArcadeHero.draw` rewritten from scratch (same Scene/Hit/Art contract, so taps and the provider are unchanged): HudKit frame (as Money/Ask), header "◆ ARCADE // N GAMES" with the hint or "TURN ON PLAY STATS" (UsageAccess hit), then two sections laid out in proportion to the real panel size (no more empty band on tall widgets): the selected game (icon in gold brackets with an accent glow, "▸ RESUME/READY", name, three readouts with fill bars, HudKit launch button + dice) vertically centred, and "◆ UP NEXT // MOST PLAYED" with six tiles and their names (selected one lit with an underline).
- Panel/grid split 58/42 → 46/54 (layout weights and PANEL_SHARE) so more games show; list header "◆ ALL GAMES // A–Z" styled to match (id arcade_all_label, span set in code).

### 2.5 (code 92) — Groq: a second free brain
- `assistant/Groq.kt`: OpenAI-compatible chat completions (api.groq.com/openai/v1), key in prefs "assistant"/"groq_key" (excluded from backups, kept on restore, like gemini_key). Models discovered from /models once a day and ranked: gpt-oss-120b, kimi-k2, llama-3.3-70b, llama-4-maverick, llama-4-scout, qwen3-32b, gpt-oss-20b, llama-3.1-8b (whisper/guard/tts/compound skipped); with a picture attached, models that see (llama-4) go first. Speaks Gemini's format to the app: `messages()` turns contents into chat messages (tool calls ↔ tool results matched by id or name order; pictures only to vision models; PDFs as their text via DocText.pdfText), `schema()` lowercases Gemini types, `Acc` rebuilds streamed text + tool calls into a Gemini-shaped reply (call ids kept so results map back). Free tier is tight on tokens/minute, so `selectTools()` sends the core tools plus keyword groups (alarms, pay, files…), tools already used in the chat, and file/payslip tools when something's attached; history trimmed to 14 turns, tool results cut to 3k chars. gpt-oss gets reasoning_effort low/medium; qwen3 none/default. 429 → rest for Groq's "try again in…" (else 1 h), 413 → 1 min, 5xx/timeout → 5 min, persisted ("groq_cool:<model>"); a garbled tool call (400) is retried once.
- `Brains.kt`: Groq first by default when there's a Groq key (setting "brain_first"); the other brain takes over on failure (quota, busy, too big), so both free allowances add up. Agent uses Brains for availability, generation, via label and abort.
- Without Gemini: read_file uses PDF text or a Groq vision model (PDF first page as a picture); web_search uses Groq Compound (`Groq.search`).
- Settings: Groq section (paste + test, get-key link, models in try order, remove), "Which brain first" when both keys exist. Home setup card points to Groq; a tip suggests adding the other key.
- Tests: GroqTest (ranking, schema, tool selection, message mapping, vision, stream assembly, retry-after, names). 57 total.

### 2.4 (code 91) — Jarvis keeps working in the background
- `assistant/AgentRunner` (process-level) runs each request on its own thread with `AgentService` (FGS type dataSync, "working on it" notification showing the current step, Stop action) keeping the process alive when the app's minimised or swiped away. Agent and Tools now take a Context (screens opened with NEW_TASK; background activity starts may be blocked by Android while the app isn't visible).
- The runner saves every step ("step" items with sid/running), card, kept partial text and the final answer to Chat as they happen; the chat screen attaches as `AgentRunner.Ui` in onResume (detaches in onPause), redraws from Chat (running steps get spinners keyed by sid) and follows live. Finished with no screen: a "Jarvis · done" notification (opens the chat with EXTRA_RESUME, which stops it starting a new chat). Yes/no questions wait up to 10 min (notification if the screen's closed); permissions asked while closed are asked on return.
- New chat on open is skipped while a request is running or when opened from those notifications.

### 2.3.2 (code 90) — replies no longer stall on swamped models
- Seen on 14 Nov: 3.8/3.7 Flash timing out (60 s read timeout, and a timeout counted as 503 so it was retried: up to 2 min per model) and free daily quota exhausted (429 cooled only 90 s, in memory).
- Now: everyday (non-deep) requests in Fast mode go Flash-Lite → flash-latest → full Flash (`Gemini.order(simple = true)`); read timeout 15 s (40 s deep/Smart), timeout = code 408, never retried; a quick 503 gets one retry after 0.8 s; rests persisted in prefs ("cool:<model>"): 429 → 1 h, 503/500/408 → 10 min, 404 → 24 h; 50 s budget for the whole reply. The chat shows "<model> busy · trying <next>" as a step.

### 2.3.1 (code 89) — Crimson Weather is back
- The launcher's Crimson Weather (WeatherView + WeatherArt, removed in 2.0) restored as `weather/WeatherActivity` (wallpaper theme, Hud.u = width/412, Back steps out of hour/day pages, its Samsung button opens the phone's weather app via OpenAppActivity). The clock widget's and glance widget's weather now open it instead of the Samsung app. `EXTRA_DAY` opens on a day's page.

### 2.3 (code 88) — Crimson's own alarm clock, owned by Jarvis
- Why: Samsung Clock's alarm provider needs `com.sec.android.app.clockpackage.permission.READ_ALARM/WRITE_ALARM`, protectionLevel **signature** (checked on the owner's S23 Ultra via Shizuku/aShell), so no app can edit Clock alarms. Crimson rings its own.
- `alarm/Alarms.kt`: list in **device-protected storage** ("alarms" prefs via createDeviceProtectedStorageContext) so `AlarmReceiver` (directBootAware, LOCKED_BOOT_COMPLETED) re-arms after Samsung's overnight auto-restart before unlock. Each alarm armed with `setAlarmClock` (status-bar icon, Doze-exempt). Work alarms: `planWork` (pure, tested) keeps one series per shift within 8 days (routine lead/count/gap copied from Memory into the device store), edits in place by (shift date, index), keeps user-switched-off ones off, removes them for days off; skipped dates; `auto` on by default (`wanted` dates when off). Own alarms: one-off or weekdays. `arm` tidies past one-offs and rings ones missed in the last 15 min (restart).
- `AlarmService` (FGS type systemExempted, fallback mediaPlayback): wakelock, STREAM_ALARM raised to the chosen volume (100% default, restored after), MediaPlayer USAGE_ALARM looping; fallbacks: chosen sound → default alarm → DEFAULT_ALARM_ALERT_URI → ringtone → ToneGenerator beeps. Vibration (USAGE_ALARM). Full-screen notification (channel alarm_ring) + Snooze/Stop actions. Rings `ringMinutes` (10) then auto-snoozes (max 3). `Alarms.rang` advances the list as soon as it starts.
- `AlarmActivity`: lock-screen alarm (showWhenLocked/turnScreenOn, directBootAware, reads only the service's state): time, label, shift, "alarm n of m", Snooze, Stop, "I'm up · skip the other n". Volume keys snooze; Back does nothing.
- `AlarmsActivity`: "Will it ring" checks (exact alarms, notifications, alarm channel, full-screen intent, battery unrestricted, Samsung never-sleeping tip, 10-second test), work alarms per shift (chips toggle, Skip day), own alarms (tap toggles, hold = retime/delete, + add with repeat days), settings (auto, routine, sound picker, volume, gradual, vibrate, snooze, ring length).
- Jarvis tools: set_work_alarms (turns auto on / wants a date), skip_work_alarms, set_alarm (own, optional days, Undo), list_alarms, cancel_alarm, show_alarms (opens AlarmsActivity). Work.changed, RefreshJob, Memory.setAlarmRoutine, boot → `Alarms.syncWork`.
- Linked: clock widget + glance widget show `Alarms.next` and open AlarmsActivity; Money widget day tiles show ⏰ for shifts with alarms; Jarvis glance "alarms set" and the evening heads-up use Crimson alarms. SysLog.add never throws (direct boot).
- Design (alarm/AlarmViews.kt, all Canvas): `ReactorClock` (60-tick dial, sweeping glow arc, dashed inner ring, alarm-series segments round the bottom, glowing time; breathing glow while ringing), `SlideToStop` (reactor knob dragged along a cut-corner track, springs back short of 86%), `ShiftTimeline` (alarms as evenly spaced diamonds, tap to toggle, labels alternate above/below, dashed break, gold LEAVE marker, SHIFT block), `HudSwitch`, `DayDots`. Ring screen: dial + "Shift 08:00–18:00" + three readouts parsed from the alarm's `brief` (Nudges.headsLine, stored at sync for direct boot, refreshed at ring time when unlocked) + big Snooze + slide to stop. Alarms screen: next alarm on the dial with countdown, one-line READY/⚠ banner with TEST, fixes only when needed, per-shift timelines, own alarms with switch and day letters.
- Alarms for anything: set_alarm takes a label, an optional date (a particular day) or repeat days; "remind me" stays a notification unless the owner says alarm/loud/ring. Alarms screen "+ Add" asks label, then Once / On a date / Repeat.
- "Alarm soon" notification (alarm/Upcoming.kt, channel alarm_soon, silent heads-up): `headsUp` minutes before each alarm (10 default; off/5/10/15/30/60), a second exact alarm per alarm (AlarmReceiver.SOON, request code 200000+id) or shown at once if already that close; once per alarm time (swiped stays gone); counts down; Dismiss (`Alarms.dismissNext`: this time only, repeating moves on, work stays off) and Skip all N for a work series. Cleared when it rings.
- Sound defaults to the phone's "Galaxy Bells" alarm tone (`Alarms.pickDefaultSound`, once, if no sound chosen) to match the owner's Samsung alarms. Volume: STREAM_ALARM raised to 100% while ringing (alarm stream ignores silent/vibrate mode and the ringer switches), restored after.
- Owner must delete the old "Work" alarms from Samsung Clock once, or both will ring.
- Tests: AlarmsTest (series times, move without duplicates, user-off kept, skipped/past, day-before for early shifts, nextAt, JSON round trip). 50 total.

### 2.2.2 (code 87) — taller day tiles, 9:00 times, clear dates
- FULL Money widget bands are now 215/60/130/130/220/140/105 (day rows taller; the payslip chart gave up the room). widget_money.xml weights match.
- Each day tile has a header strip (bold date + weekday letter, tick on the right, crimson rule under it) and the shift below as start over end in H:MM ("9:00 / 17:00"). Past days off keep a readable date.

### 2.2.1 (code 86) — readable shift times
- Money widget day tiles: date + weekday letter on the top line (tick on the right), the shift's start and end below on two lines in 15sp medium with a small rule between (was one line of 8sp mono). Off/Uni/+ centred below the date.

### 2.2 (code 85) — real payslips, rota screenshots, work nudges, Arcade-style widgets
- **Payslips** (core/Payslips.kt): Grind payslip format parsed from the PDF's words (`DocText.pdfText`, Android 15+ `PdfRenderer.Page.getTextContents`), else from the figures Gemini reads off it (`save_payslip` tool; `Payslip.checked` derives other pay/deductions so it adds up). Kept in prefs "payslips". `Pay.period` = the real payslip when saved, else the estimate. TRONC/hour for estimates = average of the last 3 payslips (beats the "£18 minus basic" guess). Student loan plan detected by matching the deduction (Plan 5 on the 6 Nov payslip) but NOT counted in estimates unless switched on in settings (`Payslips.loanOn`): the owner says the deduction is a payroll mistake. Slip has bonus/studentLoan/other(advance)/actual. Never commit a real payslip (it has the NI number and address); the test uses a made-up one.
- **Rota screenshots**: `set_shifts` takes worked_start/worked_end (the grey times beside Nory's green ticks → Shifts.actual) and days_off; card lists what changed ("was 9–15:30", "day off · removed"). System prompt explains the Nory layout. Home tile and Ask-widget "ROTA" chip open the photo picker and send it with the request (`pending` prompt in AssistantActivity).
- **Nudges** (assistant/Nudges.kt + NudgeReceiver): evening before a shift (default 20:00: times, leave-by, line status, rain, "set your alarms" → Clock app), "Clock in on Nory" 5 min before the start, "Clock out" at the end (Open Nory via OpenAppActivity label "Nory Team"; Clocked in/out buttons). One exact alarm for the next due nudge; re-armed from Work.changed, boot, time change. Settings toggles.
- **Left till payday**: `set_balance` tool + Spending.balance/left/perDay; Money widget shows "£X/DAY LEFT" until the next payday (spending logged since comes off).
- **Look**: core/HudKit.kt draws the Arcade console style (cut-corner frame with notch, fading grid, scanlines, hot corner marks, "◆ TITLE // SUB" mono labels, gold target brackets, launch button with reactor, slanted ghost buttons). Money and Ask widgets redrawn with it (same tap-area weights). Payslip history shows only periods with data: ✓ real (solid), ~ estimate (dashed). Ask widget shows "◆ JARVIS // ONLINE" and the next shift + payday; refreshed by RefreshJob and Work.changed. Chat screen uses HudDrawable (BACKDROP, CARD, INPUT, PRIMARY, OUTLINE, PILL_*), mono status line and section labels.
- Home tiles: Rota screenshot, Add a payslip, My pay, Left till payday, Remind me, Tube & weather. Alarm suggestions removed (the owner sets alarms himself).
- Tests: PayslipsTest (parse, one-word-per-line parse, plan 5, TRONC/hour, refusal, loan in estimates, nudge plan). 43 total.

### 2.1.3 (code 84) — opens on a new chat
- Every fresh open (onCreate without saved state and not from Recents, or onNewIntent from the icon/widgets/reminders while idle) archives the chat on screen (`Chat.archive`) and shows the home. Coming back from Recents or after the camera keeps the chat.
- Home shows "Recent chats" (last 3, tap to carry on; "See all ›" opens the ☰ history).

### 2.1.2 (code 83) — attach menus
- ＋ opens a sheet: Document (PDF/Word/Excel/PowerPoint/text/ODF mime list) or Any file; both allow picking several (up to 5).
- 📷 opens a sheet: Take a photo (ACTION_IMAGE_CAPTURE into a MediaStore row in Pictures/Crimson, no FileProvider or CAMERA permission; the row is deleted on cancel; the uri survives activity recreation) or Choose from gallery (photo picker, up to 5).

### 2.1.1 (code 82) — your messages showed only their time
- `maxWidth = (width * .8f)` inside a TextView `apply {}` read the TextView's own width (0), not the screen's, so user bubbles (and card row values) had zero width. Screen width is now `screenW`; never name a property `width` in an Activity that builds views with `apply`.

### 2.1 (code 81) — faster, remembers, redesigned chat
- Speed: Gemini replies stream (SSE `streamGenerateContent`); modes fast (default: `gemini-flash-latest` alias, then stable before preview, light thinking) / smart (newest, more thinking) / lite. A 503/500 retries once after 1.2s, then the model rests 10 min (previews were overloaded and retried on every message). Single self-spoken tool calls skip the second round trip. Status line shows the model; tap it to switch Fast/Smart; Settings has a Speed picker.
- Forgetting fix: the on-phone Gemma fallback now gets the last 8 turns (`Agent.transcript`); the system prompt says act first, ask later; set_work_alarms never asks for a date (no date = next shift).
- Chat redesign (AssistantActivity): home with greeting, weather, "Today at a glance" (next shift + whether alarms cover it, next payslip, reminders) and 6 shortcut tiles; orb with a spinning ring while working; live steps (spinner → tick, saved as "step" items); streaming text with a cursor; cards with green header, big figure, chips, note and split buttons incl. Undo (`Tools.undo` for shifts, reminders, calendar events); Copy / Retry / Read aloud (TTS, en-GB) + "model · time" under replies; Stop button; long-press your message to edit/copy; ✎ new chat archives to filesDir/chats (☰ history, 40 kept); 📷 photo picker; contextual suggestion chips from the tools used.
- Tests: `Gemini.order`, `Agent.transcript` (37 total).
- **2.0** — Launcher, Command Deck, rule-based Jarvis, wake word and hands removed (vosk/jna dependencies too).
  New: Crimson Money widget (full page: next payday, period progress, 14 tappable days with ‹ › fortnights,
  payslip lines, last 4 payslips, Clock in/out, Copy last fortnight, Ask AI) and its day sheet; the assistant
  app ("Jarvis", renameable) on Gemini with tools for shifts, pay, work alarms from the routine, alarms/timers,
  reminders (notifications), calendar, notes, habits, countdowns, spending, file search/read (PDFs and
  pictures read by Gemini), weather, tube, memory, documents, messages, apps, web search; on-phone Gemma
  fallback; settings (key, model mode, memory, pay, calendar, theme, permissions, backup, log).
  Crimson Ask widget (chat box: type / attach / mic; taller adds three quick questions); Money widget
  defaults to 4x5 so both fit a page. Pre-ship review fixes: tools with no parameters omit `parameters`
  (Gemini 400s on an empty object); MoneyWidget schedules RefreshJob; launch extras not replayed from Recents;
  attachments capped at 7 MB and Throwable caught; reminders can't double-ring ("rung" state, synchronized);
  history always ends on a model turn; assistant is singleTask; permission requests queued; Gemini key left
  out of backups and kept through restores; Shifts.sync synchronized; day off clears clocked times.
- **1.75** — Pop-outs everywhere on the deck (`Detail`/`DRow`, `pop()`, `drawDetail()`: a bottom sheet with a
  title, sub line, big figure, scrolling rows — `scrollDetail` takes the scroll — tappable rows and buttons;
  back, swipe, ✕ or a tap outside closes). Briefing card → the whole briefing (every line, each opening what
  it's about; Read it to me / Ask Jarvis). Now hero → the shift in full (length, pay, clocked, leave-by,
  alarm, each commute line with TfL's reason, other lines, hourly weather around the start, which payslip).
  Coming up / calendar day rows → event (when, length, where → maps, calendar, open in calendar,
  directions), uni, payday (every shift in the period, each opening, then the payslip lines), countdown
  (weeks, weekends left, remove). Money: payslip card → payslip; week bars → that week's shifts and pay;
  spending card/rows → items. Life: habit names → history (streak, 4 weeks, tick/untick, remove; the box
  still ticks); steps (7 days), battery (health, temperature, 2-hourly levels), screen time (top apps, tap to
  open). System: log rows → full entry with Copy.
  From the owner's log: "Hey Jarvis" heard at hey 1.00 / jarvis 1.00 was ignored as "wrong pace" (said quickly
  or with a pause) — with both ≥ .95 any pace 0.08–4 s counts (otherwise 0.2–2.6 s), and the log shows the
  pace; "jarvis" alone needs max(bar + .12, .85) (0.87 had just missed). TfL timed out at 10 s (planned works
  are slow): 12/20 s, then one retry at 15/30 s.
- **1.74** (includes 1.73) — Full check before a long gap, from an independent code review of 1.69–1.73:
  Ask bar sits above the keyboard and the navigation bar, header below the status bar (window insets; the app
  draws edge to edge so adjustResize does nothing). Deck reads storage/permissions/alarm/log at most once a
  second (`snapshot()`; System checks every 5 s) instead of every frame; one redraw timer (`tick`) so redraws
  can't stack; network re-read every 5 samples; Uni parsing no longer throws on empty data. Long-press can't
  fire through sheets, the header or the bars; swiping on the month grid changes month; swiping/back closes
  the quick-actions sheet (new-style picker replaces the old customise page for actions); opening the deck
  resets tabs/sheets/scroll; coin page returns to where you were; Copy last week asks first; shift edits
  refresh the pay; day sheet caps its rows to the screen. Payday: `Pay.nextPaid()` — between a period ending
  and its Friday the next payday is that period (it showed 20 Nov instead of 6 Nov), used by Jarvis's payday,
  his world, pay sums and the deck; "last week" on a Monday names the payslip those shifts are on. Jarvis:
  `fresh()` ignores placeholders/failures and same-kind requests (it could hijack the next search or file
  follow-up and set a wrong Teach); pay follow-ups only for pay-ish requests; Gemma KEEP with a known reading
  runs it directly; `keepWhen` only adds time words to time commands (never into a note); a file follow-up's
  new date replaces the old; "I had a long day" is chat even when Gemma agrees with the rules. Layout: payslip
  rows clear the ring, CPU caption and graph don't overlap, status/markets text fits, tick marks readable on
  every theme (`Theme.INK`).
- **1.73** — Deck System tab (5th tab): Performance (CPU GHz from /sys cpufreq with a live graph, thermal
  status, memory, storage, launcher memory, cores, uptime), Network (live down/up with graphs, connection,
  signal, VPN, data today), Battery (time left, temperature, health, voltage), Jarvis & access (brain, hands,
  Hey Jarvis, notifications, calendar, all files, usage access — each tappable to fix), Log, Device.
  `SysLog.kt`: the app's own log (last 200, prefs "syslog"): crashes (default uncaught handler, chained),
  brain failures / no model, TfL HTTP errors, every failed Jarvis reply (now and later). Shown on the System
  tab with the Hey Jarvis wake log; Show all / Copy / Clear. Ask for "copy the log" when debugging.
  Plan is now a full month calendar (`monthCard`: ‹ › months with a slide, today filled, markers per day —
  red bar shift, blue uni, white events, gold countdowns — and a key) with the chosen day below (`dayCard`:
  shift row opens the day sheet, uni, events, countdowns; + Add event opens the calendar app at 9:00, Add /
  Change shift). Shift entry moved to Money (week columns + sheet + Copy last week / Shift types / Calendar),
  under the payslip so changes show in the pay; shift edits drop the pay cache. Each tab keeps its scroll.
- **1.72** — Command Deck rebuilt from scratch (`DeckView.Board.deck()` and the tab functions after it; the old
  card drawing is only used by the coin page and ✎ customise now). Four tabs, Now · Plan · Money · Life
  (`deckTab`; tap or swipe left/right; back returns to Now; swipe right on Now closes). Fixed header (date line +
  title + ⚙) and tab bar; content scrolls under them (`clipTop` stops taps under the header); Ask bar fixed at
  the bottom: Jarvis orb (`onJarvis`), the Ask Claude text box (`input`), mic (`onVoice`).
  Now: a hero that changes with the day — on shift (elapsed, earned so far, clock in/out), next shift within
  24 h (countdown, alarm ✓ or "no alarm", your line's tube status, rain at the start; Set my alarms / Route),
  otherwise today (weather, next shift, next event); Light and Heater tiles that send commands to Jarvis
  (`onCommand` → `JarvisView.submit`); briefing with play; Coming up (events, uni, payday, countdowns); glance
  tiles; recent Claude questions. Plan: the week as day columns with shifts drawn by time (uni blue), ‹ ›
  weeks, calendar sync chip, tap a day → bottom sheet (shift types, custom times, day off, clocked times), week
  hours / before tax / payday, Copy last week, Shift types, Calendar; calendar list; countdowns. Money: next
  payslip ring (hours done of planned) with the full breakdown, week-by-week take-home, spending, markets.
  Life: habits (big ticks, 7-day dots), notes, focus, now playing, quick actions, steps/battery/screen time.
  Look: near-black, the theme's colour as one accent (`Hud.HOT/RED` through `Theme`; text on accents uses
  `Theme.on`), rounded glass, sentence-case type 12.5–46 sp, touch targets ≥ 44–50 dp.
- **1.71** — "How much will I get paid for next week?" went to Payday (whole period + tomorrow, from the last pay
  answer): the Payday rule now steps aside when a week is named, so it's `Hours("nextweek")`. "Only / just for
  next week" after a pay answer is that week alone (`payFollowUp`), not stretched. A week after the current pay
  period says which payslip it counts towards ("pay period 2 Nov to 15 Nov, paid Friday 20 November").
  Why Gemma missed it: `describe(guess)` gave it a bare "Payday", so it said KEEP. Guesses are now explained in
  words ("the whole current pay period's payslip … not one particular week"; "hours and pay for next week
  only"), KEEP is only for a reading that answers exactly what was asked including the day/week/month, and the
  prompt says to keep Vee's own time words. `keepWhen()`: a single DO line that dropped the day/week/month said
  gets it put back before the rules read it. Catalogue has "how much will I earn next week (that week only)".
  **Gemma first, properly** (`brainFirst` in `answerNow`): with the brain ready and Smart understanding on,
  only answers to his own questions (pending), corrections, routines, taught meanings, document edits and the
  heater's follow-up talk run before Gemma. The rules' pay/file follow-ups, `followOn`, chain `split`,
  `creative` and `habitSaid` now run *after* Gemma, in `understood()`'s fallback, when it can't place a request
  (KEEP with nothing parsed, or no valid DO). `obvious()` (instant, no Gemma) is down to yes/no/stop-type words,
  time/date/battery, maths, timers, your own words for notes/messages/spending, short light & heater commands
  and exact catalogue phrasings; anything with a writing cue always goes to Gemma. Gemma's world includes the
  last file search. Without the brain, the old rules-first order still applies (tests run that way).
- **1.70** — Found files open by tapping their name: `Row.tap` makes a card line a button (taller, › chevron,
  press highlight in `JarvisView.CardPanel`); the FILES card lists every match (up to 8), newest first among
  equals, "Your latest is …" for last/latest. Backups ("Jarvis memory…json") left out unless asked for.
  "Latest" no longer limits to 14 days (only "recent" does). "Find my last payslip (I downloaded) on my phone"
  is a file search. "It should be a pdf" / "the photo one" / "from last week" narrow the last search
  (`fileFollowUp`, 5 min). The brain's DO lines are checked with `asked()`: no MakeDoc unless you asked to
  make/convert/save as, no OpenApp unless you said open and the app exists (it had chained find + make a PDF +
  "open payslip" app). Lesson: never `open(p,'w').write(open(p).read())` in patch scripts — it empties the file.
- **1.69** — Command Deck visual redesign ("Stark HUD"): hero ring clock (seconds arc, gold day arc, tap → alarms)
  with date, mode and status chips (battery, network, VPN, DND, unread, next alarm); four quick tiles (next shift,
  sky, next payslip net + payday, habits) that open their card and scroll to it (`reveal`, `jumpTo`, `sectionTop`);
  Ask Claude always right under the tiles, never folded; "TODAY" (briefing + open cards) and "MODULES" (folded
  cards as a 2-column grid of tiles with live `summary`); glass `panel` (gradient edge), hex `glyph` badges in
  `title`, honeycomb backdrop from one cached tile (BitmapShader). Strips removed.
  Chat keeps up with the strip: `JarvisChat.watcher` hands every
  line to the open panel as it's said, so a "Hey Jarvis" exchange over the panel appears in the chat at once
  (before, it only showed on reopening). `JarvisChat.heard()` shows your words the moment they're heard, before
  the brain answers, and the stored line keeps that time so reopening never duplicates it. Command Deck visual
  redesign mocked up first (scratchpad mock/deck.html) and approved.
  Tube: tomorrow/future days always said "can't reach TfL" because `/Line/Mode/{modes}/Status/{from}/{to}` isn't
  a TfL route; future days now use `/Line/{all ids}/Status/{from}/to/{to}` (`Travel.url`), with each status's
  validity period shown ("Sat 7 – Sun 8 Nov"). "This week", "next week", "this weekend" = a span (corrected
  mid-sentence, the last one counts). "What are the six more" / "which other lines" lists every disrupted line;
  ALL N button. Tube commands are `obvious()` (the brain's rewording had dropped "tomorrow"). "Not today,
  tomorrow" / "no I meant next week" = follow-up. DO lines lose a trailing "(note)" before parsing.
  Repeat guard (`fresh()`): the same answer to a *different* question (word overlap < 50%) becomes "I'd only be
  repeating myself… say it another way and I'll learn it" (Pending.Teach), never a parrot.
- **1.68** — AI-first Jarvis. `translate()` → `JarvisBrain.route()`: every request that isn't instant goes to Gemma
  with the conversation (last 6 lines), `worldNow()` (time, today's/tomorrow's shift, clocked-in state, habits,
  notes, devices, last pay sum, pay period) and the rules' own reading; it answers DO: <command> lines (chains),
  KEEP, CHAT, ANSWER or WRITE. Each DO line is re-parsed by the rules and checked (`sensible`) before running;
  one line is learnt as a meaning. `CATALOGUE` lists every canonical command. `obvious()` = instant path: plain
  answers, your-own-words requests (notes, messages, spending), docs/files/deck, short light & heating commands,
  and exact canonical phrasings. New: file search (`Files.kt`, MediaStore, All files access, names/kinds/dates and
  text inside docx/xlsx/txt; FIND card with OPEN 1-3/SHARE), "read my deck" (`DeckView.deckText`), "my pay
  including <day>", "train my voice" (3 tries → learnt wake names + personal bar). Wake word: base bar 0.62,
  sound-alikes accepted after "hey" once trained, pace 0.25–2.2 s, "jarvis" alone if very clear, old bar reset.
  Hey Jarvis strip redesigned: STOP/TALK, REPEAT, OPEN, CLOSE keys, scan line. Command Deck: cards fold to
  one-line strips with live summaries (tap to open, hold the title to fold; quieter cards start folded).
  Air+ works from either screen: home card's own power toggle (`airHomePower`) or the heater's page; the home
  screen is told apart by Air+'s `dashboard_*` ids. Includes 1.67's clocking fixes.
- **1.67** (built into 1.68) — Clocking: "clocked out 18.15" takes the time (was only read after "at", so it
  logged 18:20); "clocked up/off" is clocking out; if you've already clocked in today, or the shift's within 45
  min of ending, "clocked in" is taken as clocking out (it had clocked in at 18:19 after an 18:00 finish). A
  clock-in under 30 min old doesn't count as the start, and a shift under 15 min or over 16 h is asked about,
  never logged (the mistaken 18:19 in had made 18:19–18:19 = "24 hours, £432").
- **1.66** — Pay follow-ups build on the last pay answer: "and with tomorrow's shift",
  "plus Sunday", "including my next shift", "so altogether" stretch the range and add it up as one (this month
  can't hold tomorrow when tomorrow is the 1st; payday answer also counts). Short follow-ups that lean on the
  conversation ("what about…", "so how much then", "with that") go to the brain with context instead of rules.
  Chained commands carry a day said once ("the weather tomorrow and am I working" → tomorrow's work too).
  Paid fortnightly, so pay asked without a week/month ("what's my pay", "how much have I made") is the pay
  period (19 Oct–1 Nov now; resets Mon 2 Nov), and week/month answers add a NEXT PAYSLIP line.
  "Hey Jarvis" stopped answering at 15% battery without saying so: now rests only at ≤8% (not charging), and
  the ongoing notification says "Jarvis is resting — battery 14%…" / "listening" as it changes. The wake
  word's adaptive strictness is capped at 0.86 so false starts can't make him deaf.
  Air+: the "My Devices" home screen (Bedroom card with its own Power, Auto and 34°C buttons and "Temperature
  around device") was taken for the heater's page (its card's Power button), so he never tapped the card when
  setting the temperature. `airHome()` now tells them apart; on home he taps the card once (again only after a
  few looks, so a second tap can't land on the page's history box).
- **1.65** — Phrase sweep (90 everyday phrases run through the parser, misses fixed): text-speak and typos
  ("tmrw", "tmr", "wat", "nxt", "lite", "switch of the light", "heating of", "ive"); "put the heater on 25" sets
  25°; "whats my take home this month" is pay; "whats my day like" is the morning brief; "countdown to my
  holiday on 3 March" creates it; "I had a long day", "work was busy", "I'm tired" are chat, not habit/shift.
  Pay questions as said: "how much am I supposed to get paid on my page slip",
  "from what I've earned already", "add tomorrow's shift to this" → next payslip estimate. "Page slip" etc.
  heard as payslip. Brain sees the last lines of the conversation (so "this"/"it" mean something) and may not
  borrow dates/places from examples (it had set a "Holiday 3 March" countdown). No brain reply may claim an
  action ("I have removed…"). "ok", "removed", "cool" are acknowledgements. AGENT.md started.
- **1.64** — Tapo: ignore off-screen copies of the card (Favorites tab at x −372 was being pressed), wait for the
  home screen to settle, never press the toggle twice (it switched the light on then off). Long sentences
  aren't a light's name; "use AI for this" can run a command.
- **1.63** — Samsung Clock: read the chosen time from the wheel's own box ("06, Hour"), fresh per alarm (had
  saved 04:59 for 05:00 and left 06:05 alone).
- **1.62** — Writing requests caught however long; "undo"/"you write it" while he waits for a note's words.
- **1.61** — Writes things for you (COPY / SEND / PDF / SAVE AS NOTE / ANOTHER ONE); birthdays said in passing
  remembered; "use AI for this"; long one-offs never learnt; "Noo" is no.
- **1.60** — Smart understanding; habits ticked by name ("tick off place orders for wprk"); no invented habit
  lessons; chat never claims actions; Clock "06, Hour" first fix.
- **1.59** — Self-repair, systems check, memory backup (weekly), proactive moments, morning brief, dated facts,
  payslip check, study mode, spending, document editing, reading files, shorter briefing; review fixes.
- **1.58** — Documents: Word, Excel, PDF.  **1.57** — Tapo home vs light page, Air+ wait fix.
- **1.56** — Talks back to remarks; voice text cleaned ("dot").  **1.55** — Voice engine picker, double-check.
- Earlier: 1.54 brains, 1.48 deck/uni, 1.32 UI, etc. (see `git log`).

## Phrase sweep
Before a build, run a batch of everyday phrases through `JarvisParser.parse` (a throwaway `Sweep.kt` in the
scratchpad) and fix anything that lands on the wrong command; put the fixed ones in `BatchTest`.

## Known issues / watch list
- "Hey Jarvis" not answering: check battery (rests at ≤8% unless charging), "only while charging" setting,
  the notification text, and "wake log" (shows heard/ignored and the confidence bar).
- Tapo and Air+ change their screens with updates: if a hands job fails, get the Hands log first.
- Samsung Clock wheel reading is new (1.63) — confirm alarms move correctly at 5:00–5:25.
- The brain's answers are only as good as the small on-phone models; keep rules for anything exact
  (pay, shifts, alarms, lights, heater) and let the brain interpret / write / chat.
- PDF reading uses Gemma's eyes on the first 3 pages only.

## Ideas not done yet
- Voice pitch/speed sliders. Brain-written edits for spreadsheets. Payslip photo → auto-update pay settings.
