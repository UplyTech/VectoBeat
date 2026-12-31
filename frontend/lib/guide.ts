import type { SceneId } from "@/components/blog/scenes"

type Words = { en: string; de: string }
export type GuidePictureName = "invite" | "voice" | "play" | "queue" | "rights" | "dj" | "saved"
export type GuideStep = { title: Words; body: Words; command?: string | Words; image?: string; picture?: GuidePictureName }
export type GuideArticle = { slug: string; title: Words; intro: Words; minutes: number; steps: GuideStep[]; after?: Words }

/** Picture on the overview and at the top of each article. */
export const GUIDE_SCENES: Record<string, SceneId> = {
  "first-song": "sofa",
  "no-sound": "sound",
  "dj-role": "locks",
  playlists: "shelf",
  "around-the-clock": "night",
  "control-panel": "mixer",
  "music-evening": "crowd",
  "quiz-karaoke": "karaoke",
  "groovy-rythm": "move",
  plan: "coins",
}

/** Help articles. One task each, in the order in which a new server needs them. */
export const GUIDE: GuideArticle[] = [
  {
    slug: "first-song",
    title: { en: "From the invite to the first song", de: "Von der Einladung zum ersten Lied" },
    intro: { en: "You need a Discord server on which you may add bots. Nothing else.", de: "Du brauchst einen Discord-Server, auf dem du Bots hinzufügen darfst. Mehr nicht." },
    minutes: 2,
    steps: [
      { title: { en: "Invite the bot", de: "Bot einladen" }, body: { en: "Press “Get it on my server” at the top of this page. Discord opens and asks for the server. Pick yours and press “Authorise”.", de: "Drück oben auf dieser Seite auf „Auf meinen Server holen“. Discord öffnet sich und fragt nach dem Server. Wähle deinen und drück auf „Autorisieren“." }, picture: "invite" },
      { title: { en: "Join a voice channel", de: "Sprachkanal betreten" }, body: { en: "Tap any voice channel on your server. The bot joins the channel you are in.", de: "Tippe auf irgendeinen Sprachkanal deines Servers. Der Bot kommt in den Kanal, in dem du bist." }, picture: "voice" },
      { title: { en: "Start a song", de: "Lied starten" }, body: { en: "Type this into a text channel, followed by a title or a link. Press Enter.", de: "Schreib das in einen Textkanal, dahinter einen Titel oder Link. Dann Enter." }, command: { en: "/play your favourite song", de: "/play dein lieblingslied" }, picture: "play" },
      { title: { en: "Add more", de: "Mehr hinzufügen" }, body: { en: "Every further /play goes to the end of the queue. This shows what is coming up:", de: "Jedes weitere /play kommt ans Ende der Warteschlange. So siehst du, was als Nächstes läuft:" }, command: "/queue", picture: "queue" },
    ],
    after: { en: "That was it. The rest of the guide is for when you want to change something.", de: "Das war's. Der Rest der Anleitung ist für später, wenn du etwas ändern willst." },
  },
  {
    slug: "no-sound",
    title: { en: "The bot is there, but I hear nothing", de: "Der Bot ist da, aber ich höre nichts" },
    intro: { en: "Three causes cover almost every case. Go through them in this order.", de: "Fast immer ist es eine von drei Ursachen. Geh sie in dieser Reihenfolge durch." },
    minutes: 3,
    steps: [
      { title: { en: "Check the rights", de: "Rechte prüfen" }, body: { en: "The bot needs “Connect” and “Speak” in your voice channel. This command shows what is missing.", de: "Der Bot braucht „Verbinden“ und „Sprechen“ in deinem Sprachkanal. Dieser Befehl zeigt, was fehlt." }, command: "/permissions", picture: "rights" },
      { title: { en: "Check the volume", de: "Lautstärke prüfen" }, body: { en: "Right-click the bot in the voice channel (hold it on a phone) and look at the slider. Then set the volume of the bot itself.", de: "Klick im Sprachkanal mit rechts auf den Bot (am Handy gedrückt halten) und sieh dir den Regler an. Stell danach die Lautstärke des Bots ein." }, command: "/volume 100" },
      { title: { en: "Reconnect", de: "Neu verbinden" }, body: { en: "Send the bot out and get it back.", de: "Schick den Bot hinaus und hol ihn zurück." }, command: "/disconnect" },
      { title: { en: "Look at the status", de: "Status ansehen" }, body: { en: "If the status page shows a fault, it is on our side. You then only have to wait.", de: "Zeigt die Statusseite eine Störung, liegt es an uns. Dann musst du nur warten." } },
    ],
    after: { en: "Still nothing? Send us the output of /voiceinfo on Discord, it helps us the most.", de: "Immer noch still? Schick uns auf Discord die Ausgabe von /voiceinfo, damit können wir am meisten anfangen." },
  },
  {
    slug: "dj-role",
    title: { en: "Decide who may skip", de: "Festlegen, wer überspringen darf" },
    intro: { en: "Without a DJ role everyone may do everything. That is fine among friends, not with 500 people.", de: "Ohne DJ-Rolle darf jeder alles. Unter Freunden ist das gut, bei 500 Leuten nicht." },
    minutes: 2,
    steps: [
      { title: { en: "Create a role", de: "Rolle anlegen" }, body: { en: "In Discord under Server settings, Roles. Or use one you already have, such as your moderators.", de: "In Discord unter Servereinstellungen, Rollen. Oder nimm eine, die du schon hast, etwa deine Mods." } },
      { title: { en: "Make it the DJ role", de: "Zur DJ-Rolle machen" }, body: { en: "From now on only this role may skip, stop, clear and sort.", de: "Ab jetzt darf nur noch diese Rolle überspringen, stoppen, leeren und sortieren." }, command: "/dj add-role", picture: "dj" },
      { title: { en: "See who did what", de: "Sehen, wer was getan hat" }, body: { en: "The bot lists the DJ roles and the latest actions.", de: "Der Bot zeigt die DJ-Rollen und die letzten Aktionen." }, command: "/dj show" },
    ],
    after: { en: "You want everyone to be a DJ again? /dj clear removes all DJ roles.", de: "Sollen wieder alle DJ sein? /dj clear entfernt alle DJ-Rollen." },
  },
  {
    slug: "playlists",
    title: { en: "Save a queue as a playlist", de: "Warteschlange als Playlist speichern" },
    intro: { en: "Good evenings are worth repeating. Playlists come with Starter and higher.", de: "Gute Abende darf man wiederholen. Playlists gibt es ab Starter." },
    minutes: 2,
    steps: [
      { title: { en: "Fill the queue", de: "Warteschlange füllen" }, body: { en: "Add songs one by one, or paste the link of a whole playlist.", de: "Füg Lieder einzeln hinzu oder den Link einer ganzen Playlist." }, command: "/play" },
      { title: { en: "Save it", de: "Speichern" }, body: { en: "Choose a short name, you will type it again.", de: "Nimm einen kurzen Namen, du tippst ihn noch öfter." }, command: "/playlist save friday", picture: "saved" },
      { title: { en: "Load it next time", de: "Beim nächsten Mal laden" }, body: { en: "First start any song with /play, so that the bot is in your channel. Then all saved songs come into the queue.", de: "Starte zuerst irgendein Lied mit /play, damit der Bot in deinem Kanal ist. Dann kommen alle gespeicherten Lieder in die Warteschlange." }, command: "/playlist load friday" },
      { title: { en: "Tidy up", de: "Aufräumen" }, body: { en: "This shows all playlists of your server.", de: "So siehst du alle Playlists deines Servers." }, command: "/playlist list" },
    ],
  },
  {
    slug: "around-the-clock",
    title: { en: "Let the music run all day", de: "Musik den ganzen Tag laufen lassen" },
    intro: { en: "For study rooms, waiting rooms and servers where someone is always around.", de: "Für Lernräume, Wartezimmer und Server, auf denen immer jemand da ist." },
    minutes: 2,
    steps: [
      { title: { en: "Repeat the queue", de: "Warteschlange wiederholen" }, body: { en: "When the last song ends, the first one starts again.", de: "Nach dem letzten Lied beginnt wieder das erste." }, command: "/loop Queue" },
      { title: { en: "Or let the bot carry on", de: "Oder den Bot weitermachen lassen" }, body: { en: "From Pro on: Autoplay adds songs by itself once the queue is empty.", de: "Ab Pro: Autoplay legt selbst Lieder nach, sobald die Warteschlange leer ist." }, command: "/profile set-autoplay" },
      { title: { en: "Keep the bot in an empty channel", de: "Den Bot im leeren Kanal behalten" }, body: { en: "From Starter on, switch on “Stay around the clock” in the Control Panel under “Sound and queue”. Otherwise the bot leaves when everybody has gone.", de: "Ab Starter schaltest du im Control Panel unter „Klang und Warteschlange“ „Rund um die Uhr bleiben“ ein. Sonst geht der Bot, wenn alle weg sind." } },
      { title: { en: "Set a pleasant volume", de: "Angenehme Lautstärke einstellen" }, body: { en: "It applies from the next start.", de: "Sie gilt ab dem nächsten Start." }, command: "/profile set-volume 40" },
    ],
  },
  {
    slug: "control-panel",
    title: { en: "Find your way around the Control Panel", de: "Sich im Control Panel zurechtfinden" },
    intro: { en: "Everything the commands can do, with buttons. Plus statistics, team and billing.", de: "Alles, was die Befehle können, mit Knöpfen. Dazu Statistik, Team und Rechnung." },
    minutes: 4,
    steps: [
      { title: { en: "Sign in", de: "Anmelden" }, body: { en: "With your Discord account. We only see your name, your picture and your servers.", de: "Mit deinem Discord-Konto. Wir sehen nur deinen Namen, dein Bild und deine Server." }, image: "panel-servers" },
      { title: { en: "Pick a server", de: "Server wählen" }, body: { en: "You see all servers that you manage. If the bot is missing on one, you invite it from here.", de: "Du siehst alle Server, die du verwaltest. Fehlt der Bot auf einem, lädst du ihn von hier aus ein." } },
      { title: { en: "Use the menu on the left", de: "Das Menü links nutzen" }, body: { en: "Music at the top, settings below, billing at the bottom. On a phone the menu is behind the button at the top left.", de: "Oben die Musik, darunter die Einstellungen, ganz unten die Rechnung. Am Handy steckt das Menü hinter dem Knopf oben links." }, image: "panel-player" },
    ],
  },
  {
    slug: "music-evening",
    title: { en: "Plan a music evening on Discord", de: "Einen Musikabend auf Discord planen" },
    intro: { en: "One voice channel, one big screen, and everybody adds songs.", de: "Ein Sprachkanal, ein großer Bildschirm, und alle legen Lieder nach." },
    minutes: 5,
    steps: [
      { title: { en: "Say when it starts", de: "Sagen, wann es losgeht" }, body: { en: "Create an event in Discord: tap the name of your server, then “Create event”, and choose the voice channel. Whoever is interested gets a reminder from Discord.", de: "Leg in Discord eine Veranstaltung an: Tippe auf den Namen deines Servers, dann auf „Event erstellen“, und wähle den Sprachkanal. Wer Interesse hat, bekommt von Discord eine Erinnerung." } },
      { title: { en: "Begin with a mix", de: "Mit einem Mix anfangen" }, body: { en: "At the beginning nobody wants to be the first. A mood fills the queue until the requests come.", de: "Am Anfang traut sich niemand. Eine Stimmung füllt die Warteschlange, bis die Wünsche kommen." }, command: "/mood" },
      { title: { en: "Put it on the big screen", de: "Auf den großen Bildschirm holen" }, body: { en: "Open the party view from the player in the Control Panel, on a television or a second monitor. It shows cover and lyrics.", de: "Öffne im Control Panel vom Player aus die Partyansicht, auf dem Fernseher oder einem zweiten Monitor. Sie zeigt Cover und Liedtext." } },
      { title: { en: "Let guests join in", de: "Gäste mitmachen lassen" }, body: { en: "If your server allows guests, the party view shows a code. Scanned with a phone, it opens the page of your server.", de: "Wenn euer Server Gäste erlaubt, zeigt die Partyansicht einen Code. Mit dem Handy gescannt öffnet er die Seite eures Servers." } },
      { title: { en: "Decide who may skip", de: "Festlegen, wer überspringen darf" }, body: { en: "With many people it helps if not everybody can press skip. A DJ role takes care of that.", de: "Bei vielen Leuten hilft es, wenn nicht jeder überspringen kann. Dafür gibt es die DJ-Rolle." }, command: "/dj add-role", picture: "dj" },
    ],
  },
  {
    slug: "quiz-karaoke",
    title: { en: "Music quiz and karaoke in the voice channel", de: "Musikquiz und Karaoke im Sprachkanal" },
    intro: { en: "Two games that need no preparation.", de: "Zwei Spiele, für die du nichts vorbereiten musst." },
    minutes: 3,
    steps: [
      { title: { en: "Start the quiz", de: "Quiz starten" }, body: { en: "The bot plays songs, everybody guesses with buttons. You choose the mood and between 3 and 15 rounds.", de: "Der Bot spielt Lieder an, alle raten per Knopf. Du wählst die Stimmung und zwischen 3 und 15 Runden." }, command: "/quiz start" },
      { title: { en: "Take your own songs", de: "Eigene Lieder nehmen" }, body: { en: "With the option “playlist” the quiz takes the songs of a playlist that is saved on your server.", de: "Mit der Angabe „playlist“ nimmt das Quiz die Lieder einer Playlist, die auf eurem Server gespeichert ist." }, command: "/quiz start playlist:friday" },
      { title: { en: "Sing along", de: "Mitsingen" }, body: { en: "While a song plays, the lyrics appear in the chat line by line. The same command ends it. Not every song has lyrics with times.", de: "Während ein Lied läuft, erscheint der Text Zeile für Zeile im Chat. Derselbe Befehl beendet es wieder. Nicht jedes Lied hat einen Text mit Zeiten." }, command: "/karaoke" },
    ],
    after: { en: "What was playing before the quiz goes on afterwards.", de: "Was vor dem Quiz lief, geht danach weiter." },
  },
  {
    slug: "groovy-rythm",
    title: { en: "An alternative to Groovy and Rythm", de: "Eine Alternative zu Groovy und Rythm" },
    intro: { en: "Both bots went offline in 2021. Rythm has come back since, as a different product. This is how you do the same things here.", de: "Beide Bots gingen 2021 offline. Rythm ist inzwischen zurück, als anderes Produkt. So machst du dasselbe hier." },
    minutes: 3,
    steps: [
      { title: { en: "Type what you always typed", de: "Tippen wie früher" }, body: { en: "Commands with an exclamation mark work, and so do the short forms p, s, q and np.", de: "Befehle mit Ausrufezeichen gehen, auch die Kurzformen p, s, q und np." }, command: { en: "!play your favourite song", de: "!play dein lieblingslied" }, picture: "play" },
      { title: { en: "Or with a slash", de: "Oder mit Schrägstrich" }, body: { en: "Discord then shows you what is possible while you type.", de: "Dann zeigt dir Discord beim Tippen, was möglich ist." }, command: "/play" },
      { title: { en: "Look at the queue in the browser", de: "Warteschlange im Browser ansehen" }, body: { en: "In the Control Panel you sort songs by hand, search and skip. That works on a phone too.", de: "Im Control Panel sortierst du Lieder von Hand, suchst und überspringst. Das geht auch am Handy." } },
      { title: { en: "Compare first", de: "Erst vergleichen" }, body: { en: "On the page “Compare music bots” there are nine questions that you can ask any bot, ours too.", de: "Auf der Seite „Musikbots vergleichen“ stehen neun Fragen, die du jedem Bot stellen kannst, auch unserem." } },
    ],
    after: { en: "VectoBeat has nothing to do with Groovy or Rythm. The names belong to their owners.", de: "VectoBeat hat mit Groovy und Rythm nichts zu tun. Die Namen gehören ihren Inhabern." },
  },
  {
    slug: "plan",
    title: { en: "Upgrade, change or cancel a plan", de: "Plan buchen, wechseln oder kündigen" },
    intro: { en: "A plan always belongs to one server, not to your account.", de: "Ein Plan gehört immer zu einem Server, nicht zu deinem Konto." },
    minutes: 3,
    steps: [
      { title: { en: "Choose a plan", de: "Plan aussuchen" }, body: { en: "On the pricing page press the button under Starter or Pro and choose the server.", de: "Drück auf der Preisseite den Knopf unter Starter oder Pro und wähle den Server." } },
      { title: { en: "Pay", de: "Bezahlen" }, body: { en: "Stripe opens. As soon as the payment has gone through, the new functions are there.", de: "Stripe öffnet sich. Sobald die Zahlung durch ist, sind die neuen Funktionen da." } },
      { title: { en: "Cancel", de: "Kündigen" }, body: { en: "In the Control Panel under Plan and billing. The plan then runs until the end of the period you have paid for.", de: "Im Control Panel unter Plan und Rechnung. Der Plan läuft dann bis zum Ende der bezahlten Zeit." }, image: "panel-plan" },
    ],
  },
]

export const findArticle = (slug: string) => GUIDE.find((article) => article.slug === slug)
