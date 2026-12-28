package com.eldablos.crimsonclean

/** What apps are for, in a line. Built in, because this app can't use the internet; anything else has its shop page a tap away. */
object About {
    private val known: Map<String, String> = """
com.whatsapp|Messages, calls and groups over the internet.
com.whatsapp.w4b|WhatsApp for businesses, with a shop profile and quick replies.
org.telegram.messenger|Messages, big groups and channels, kept in the cloud.
org.thoughtcrime.securesms|Signal: private messages and calls.
com.facebook.orca|Messenger: chats and calls with people on Facebook.
com.facebook.katana|Facebook: posts, groups, events and Marketplace.
com.instagram.android|Photos, stories, reels and messages.
com.instagram.barcelona|Threads: short public posts, linked to Instagram.
com.zhiliaoapp.musically|TikTok: short videos.
com.snapchat.android|Photos and messages that disappear, plus stories.
com.twitter.android|X, formerly Twitter: short public posts and news.
com.reddit.frontpage|Reddit: communities and discussions on any subject.
com.pinterest|Ideas and pictures you can save to boards.
com.discord|Chat, voice and communities, popular with gamers.
com.linkedin.android|Work profiles, contacts and jobs.
com.viber.voip|Messages and calls over the internet.
com.skype.raider|Calls and messages. Microsoft closed Skype in 2025, so it no longer works as it did.
com.spotify.music|Music and podcasts, streamed or saved for offline.
com.google.android.apps.youtube.music|YouTube Music: songs, albums and music videos.
com.google.android.youtube|Videos of every kind.
com.soundcloud.android|Music and mixes uploaded by artists.
deezer.android.app|Music streaming, like Spotify.
com.apple.android.music|Apple's music streaming.
com.amazon.mp3|Amazon Music: songs and podcasts.
com.shazam.android|Listens to a song and tells you what it is.
com.sec.android.app.soundalive|Samsung's sound settings and equaliser.
com.netflix.mediaclient|Films and series, with a subscription.
com.disney.disneyplus|Disney, Marvel, Star Wars and more, with a subscription.
com.amazon.avod.thirdpartyclient|Prime Video: films and series from Amazon.
bbc.iplayer.android|BBC TV, live and catch-up.
air.ITVMobilePlayer|ITVX: ITV live and catch-up.
com.stremio.one|Brings films and series from different sources into one place.
com.plexapp.android|Plays films and music from your own computer or server.
tv.twitch.android.app|Live streams, mostly of games.
com.android.chrome|Google's web browser.
org.mozilla.firefox|Firefox web browser.
com.sec.android.app.sbrowser|Samsung Internet, a web browser.
com.opera.browser|Opera web browser.
com.brave.browser|A web browser that blocks ads and trackers.
com.microsoft.emmx|Microsoft's web browser, Edge.
com.duckduckgo.mobile.android|A private web browser and search.
com.google.android.apps.maps|Maps, directions and reviews of places.
com.waze|Driving directions with live traffic from other drivers.
com.citymapper.app.release|Public transport directions in cities.
com.what3words.android|Finds and shares exact spots using three words.
com.google.android.gm|Google's email app.
com.microsoft.office.outlook|Microsoft's email and calendar app.
com.google.android.apps.photos|Google's gallery, which can back your photos up online.
com.google.android.apps.docs|Google Drive: files stored online.
com.dropbox.android|Files stored online and shared between devices.
com.microsoft.skydrive|OneDrive: Microsoft's online storage. Samsung's Gallery can sync to it.
com.google.android.keep|Quick notes and lists.
com.microsoft.office.onenote|Microsoft's notebooks.
notion.id|Notes, lists and pages for work or home.
com.samsung.android.app.notes|Samsung's notes, including handwriting with the S Pen.
com.google.android.calendar|Google's calendar.
com.google.android.apps.authenticator2|Makes the sign-in codes some accounts ask for.
com.azure.authenticator|Microsoft's sign-in codes and approvals.
com.authy.authy|Makes sign-in codes, backed up to your phone number.
com.nordvpn.android|A VPN: hides your internet traffic and location.
com.openai.chatgpt|OpenAI's AI assistant.
com.anthropic.claude|Anthropic's AI assistant.
com.google.android.apps.bard|Gemini, Google's AI assistant.
com.microsoft.copilot|Microsoft's AI assistant.
ai.perplexity.app.android|AI search that answers with sources.
com.ubercab|Taxis and other rides.
com.ubercab.eats|Takeaways and groceries, delivered.
com.deliveroo.orderapp|Takeaways and groceries, delivered.
com.justeat.app.uk|Takeaways, delivered.
ee.mtakso.client|Bolt: taxis and scooters.
com.app.tgtg|Too Good To Go: cheap unsold food from shops and cafes.
com.amazon.mShop.android.shopping|Amazon shopping.
com.ebay.mobile|Buying and selling, new and used.
com.contextlogic.wish|Cheap shopping, often shipped from abroad.
com.einnovation.temu|Cheap shopping, often shipped from abroad.
com.zzkko|Shein: cheap clothes, often shipped from abroad.
com.alibaba.aliexpresshd|Cheap shopping, shipped from abroad.
fr.vinted|Buying and selling second-hand clothes.
com.depop|Buying and selling second-hand clothes.
com.asos.app|Clothes shopping.
com.paypal.android.p2pmobile|Paying online and sending money.
co.uk.getmondo|Monzo bank.
com.revolut.revolut|Revolut: accounts, cards and currency exchange.
com.starlingbank.android|Starling bank.
com.google.android.apps.walletnfcrel|Google Wallet: pay by phone, passes and tickets.
com.samsung.android.spay|Samsung Wallet: pay by phone, passes and tickets.
com.thetrainline|Train and coach times and tickets.
uk.gov.tfl.gotfl|TfL Go: London's live Tube map and journeys.
com.booking|Hotels and places to stay.
com.airbnb.android|Places to stay in people's homes.
net.skyscanner.android.main|Compares flight prices.
com.nhs.online.nhsonline|NHS App: GP appointments, prescriptions and records.
com.duolingo|Learn a language in short lessons.
com.strava|Records runs and rides and shares them.
com.myfitnesspal.android|Counts calories and food.
com.adobe.lrmobile|Adobe Lightroom: photo editing and a camera.
com.niksoftware.snapseed|Google's photo editor.
com.lemon.lvoverseas|CapCut: video editing.
com.canva.editor|Makes posters, posts and designs from templates.
com.slack|Work messages in channels.
com.microsoft.teams|Work chat and video meetings.
us.zoom.videomeetings|Video meetings.
com.google.android.apps.tachyon|Google Meet: video calls.
com.microsoft.office.word|Microsoft Word documents.
com.microsoft.office.excel|Microsoft Excel spreadsheets.
com.adobe.reader|Opens, signs and comments on PDFs.
com.tplink.iot|Tapo: controls TP-Link lights, plugs and cameras.
com.philips.ph.homecare|Air+: controls Philips air purifiers and heaters.
com.samsung.android.oneconnect|SmartThings: controls smart home devices and finds lost Samsung ones.
com.google.android.apps.chromecast.app|Google Home: controls speakers, lights and other smart devices.
com.amazon.dee.app|Alexa: sets up and controls Echo speakers and smart devices.
com.samsung.android.app.watchmanager|Galaxy Wearable: sets up and updates Samsung watches and earbuds.
com.sec.android.app.shealth|Samsung Health: steps, sleep and exercise.
com.samsung.android.voc|Samsung Members: help, checks and support for your phone.
com.samsung.android.arzone|AR Zone: AR emoji and camera effects.
com.samsung.android.app.tips|Samsung's tips on using your phone.
com.samsung.android.tvplus|Samsung TV Plus: free TV channels with adverts.
com.valvesoftware.android.steam.community|Steam: your PC games account, shop and sign-in codes.
com.mojang.minecraftpe|Build and explore worlds made of blocks.
com.roblox.client|Games made by other players.
com.king.candycrushsaga|Match-three sweets puzzle.
com.supercell.clashofclans|Build a village and raid others.
com.supercell.clashroyale|Quick card battles against other players.
com.supercell.brawlstars|Quick three-a-side shooting matches.
com.nianticlabs.pokemongo|Catch Pokémon by walking around.
com.innersloth.spacemafia|Among Us: find the impostor on your crew.
com.kiloo.subwaysurf|Run, jump and dodge trains.
com.eldablos.crimson|Your widgets, alarms, money, Arcade and Jarvis.
com.eldablos.crimsonicons|The icons your Crimson folders use.
com.eldablos.crimsonlive|Your Crimson live wallpaper.
""".trim().lines().associate { it.substringBefore('|') to it.substringAfter('|') }

    /** [own]: what the app says about itself, which few do. Null when there's nothing worth saying. */
    fun of(pkg: String, own: String?): String? = known[pkg] ?: own?.trim()?.takeIf { it.length in 12..400 }

    /** Its page in the shop it came from, or null if it isn't in one. */
    fun page(a: App): Pair<String, String>? = when (a.source) {
        "Play Store" -> "https://play.google.com/store/apps/details?id=${a.pkg}" to "com.android.vending"
        "Galaxy Store" -> "samsungapps://ProductDetail/${a.pkg}" to "com.sec.android.app.samsungapps"
        else -> null
    }
}
