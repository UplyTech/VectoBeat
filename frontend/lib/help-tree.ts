type Words = { en: string; de: string }
export type HelpAnswer = { text: Words; command?: string; link?: { href: string; label: Words } }
export type HelpNode = { question: Words; options: Array<{ label: Words; to: string }> } | { answer: HelpAnswer }

const guide = (slug: string, label: Words) => ({ href: `/guide/${slug}`, label })
const contact = { href: "#write", label: { en: "Write to us", de: "Schreib uns" } }

/** Questions that lead to a solution. Each option names the next entry. Checked in tests/help-tree.test.ts. */
export const HELP_TREE: Record<string, HelpNode> = {
  start: {
    question: { en: "What is it about?", de: "Worum geht es?" },
    options: [
      { label: { en: "I hear nothing", de: "Ich höre nichts" }, to: "sound" },
      { label: { en: "The bot does not react", de: "Der Bot reagiert nicht" }, to: "silent" },
      { label: { en: "The Control Panel does not work", de: "Das Control Panel geht nicht" }, to: "panel" },
      { label: { en: "Somebody keeps skipping my songs", de: "Jemand überspringt ständig meine Lieder" }, to: "skipping" },
      { label: { en: "Plan or payment", de: "Plan oder Zahlung" }, to: "money" },
    ],
  },
  sound: {
    question: { en: "Is the bot in your voice channel?", de: "Ist der Bot in deinem Sprachkanal?" },
    options: [
      { label: { en: "Yes", de: "Ja" }, to: "sound-there" },
      { label: { en: "No, it does not join", de: "Nein, er kommt nicht" }, to: "sound-away" },
      { label: { en: "It is in another channel", de: "Er ist in einem anderen Kanal" }, to: "sound-other" },
    ],
  },
  "sound-there": {
    question: { en: "Do the others hear it?", de: "Hören die anderen etwas?" },
    options: [
      { label: { en: "Yes, only I do not", de: "Ja, nur ich nicht" }, to: "only-me" },
      { label: { en: "No, nobody", de: "Nein, niemand" }, to: "nobody" },
    ],
  },
  "only-me": { answer: { text: { en: "Then it is your Discord. Right-click the bot in the voice channel, on a phone hold it, and turn the volume up. Check there that it is not muted for you.", de: "Dann liegt es an deinem Discord. Klick im Sprachkanal mit rechts auf den Bot, am Handy gedrückt halten, und dreh die Lautstärke auf. Sieh dort nach, ob er für dich stumm ist." } } },
  nobody: { answer: { text: { en: "The volume of the bot is probably at zero, or it may not speak. Set the volume first. If that does not help, /permissions shows which right is missing.", de: "Wahrscheinlich steht die Lautstärke des Bots auf null, oder er darf nicht sprechen. Stell zuerst die Lautstärke ein. Hilft das nicht, zeigt /permissions, welches Recht fehlt." }, command: "/volume 100", link: guide("no-sound", { en: "All steps", de: "Alle Schritte" }) } },
  "sound-away": { answer: { text: { en: "Join a voice channel first, the bot comes to where you are. If it still does not, it lacks a right. This command shows which one.", de: "Geh zuerst selbst in einen Sprachkanal, der Bot kommt dorthin, wo du bist. Kommt er trotzdem nicht, fehlt ihm ein Recht. Dieser Befehl zeigt, welches." }, command: "/permissions", link: { href: "/permissions", label: { en: "What the bot may do", de: "Was der Bot darf" } } } },
  "sound-other": { answer: { text: { en: "A bot can only be in one voice channel per server. Go to the others, or send it out and start again in your channel.", de: "Ein Bot kann je Server nur in einem Sprachkanal sein. Geh zu den anderen, oder schick ihn hinaus und fang in deinem Kanal neu an." }, command: "/disconnect" } },
  silent: {
    question: { en: "What does Discord show?", de: "Was zeigt Discord?" },
    options: [
      { label: { en: "The commands do not appear", de: "Die Befehle erscheinen nicht" }, to: "no-commands" },
      { label: { en: "“The application did not respond”", de: "„Die Anwendung reagiert nicht“" }, to: "no-answer" },
      { label: { en: "I may not use the command", de: "Ich darf den Befehl nicht benutzen" }, to: "no-right" },
      { label: { en: "The bot is grey, so offline", de: "Der Bot ist grau, also offline" }, to: "no-answer" },
    ],
  },
  "no-commands": { answer: { text: { en: "Close Discord completely and open it again, new commands often only appear then. Is the list still empty? Then invite the bot once more. Your settings stay.", de: "Schließ Discord ganz und öffne es neu, oft erscheinen neue Befehle erst dann. Ist die Liste immer noch leer? Dann lade den Bot noch einmal ein. Eure Einstellungen bleiben." }, link: guide("first-song", { en: "How to invite it", de: "So lädst du ihn ein" }) } },
  "no-answer": { answer: { text: { en: "The status page says whether the fault is on our side. If everything is green there, wait a minute and try again.", de: "Die Statusseite sagt dir, ob es an uns liegt. Ist dort alles grün, warte eine Minute und versuch es noch einmal." }, link: { href: "/status", label: { en: "Look at the status", de: "Status ansehen" } } } },
  "no-right": { answer: { text: { en: "Your server has a DJ role, and you do not have it. Ask somebody who runs the server. This command shows the DJ roles.", de: "Euer Server hat eine DJ-Rolle, und du hast sie nicht. Frag jemanden, der den Server leitet. Dieser Befehl zeigt die DJ-Rollen." }, command: "/dj show" } },
  panel: {
    question: { en: "What happens there?", de: "Was passiert dort?" },
    options: [
      { label: { en: "My server is missing", de: "Mein Server fehlt" }, to: "panel-server" },
      { label: { en: "I cannot sign in", de: "Ich kann mich nicht anmelden" }, to: "panel-login" },
      { label: { en: "It says the bot is away", de: "Da steht, der Bot ist weg" }, to: "no-answer" },
    ],
  },
  "panel-server": { answer: { text: { en: "You see servers on which you have the right “Manage Server” and on which VectoBeat is. Did you only get the right just now? Then sign out and in again.", de: "Du siehst Server, auf denen du das Recht „Server verwalten“ hast und auf denen VectoBeat ist. Hast du das Recht gerade erst bekommen? Dann melde dich einmal ab und wieder an." }, link: { href: "/control-panel", label: { en: "Open the Control Panel", de: "Control Panel öffnen" } } } },
  "panel-login": { answer: { text: { en: "Allow cookies for this page and try again, preferably without a private window. Does the second step ask for a code you no longer have? A backup code works too. Without one, write to us.", de: "Erlaube Cookies für diese Seite und versuch es noch einmal, am besten nicht im privaten Fenster. Fragt der zweite Schritt nach einem Code, den du nicht mehr hast? Ein Ersatzcode geht auch. Hast du keinen, schreib uns." }, link: contact } },
  skipping: { answer: { text: { en: "Choose a DJ role. From then on only people with this role may skip.", de: "Leg eine DJ-Rolle fest. Ab dann darf nur noch überspringen, wer diese Rolle hat." }, command: "/dj add-role", link: guide("dj-role", { en: "Step by step", de: "Schritt für Schritt" }) } },
  money: {
    question: { en: "What would you like to do?", de: "Was möchtest du tun?" },
    options: [
      { label: { en: "Cancel", de: "Kündigen" }, to: "cancel" },
      { label: { en: "Change the plan", de: "Plan wechseln" }, to: "change" },
      { label: { en: "I paid, but nothing changed", de: "Ich habe bezahlt, aber nichts ist passiert" }, to: "paid" },
    ],
  },
  cancel: { answer: { text: { en: "That works without signing in, with the button at the bottom of every page. You get a confirmation by email.", de: "Das geht ohne Anmeldung, über den Knopf unten auf jeder Seite. Du bekommst eine Bestätigung per E-Mail." }, link: { href: "/vertraege-kuendigen", label: { en: "Cancel contracts here", de: "Verträge hier kündigen" } } } },
  change: { answer: { text: { en: "In the Control Panel under Plan and billing. You see the new price before you confirm it.", de: "Im Control Panel unter Plan und Rechnung. Den neuen Preis siehst du, bevor du bestätigst." }, link: guide("plan", { en: "Step by step", de: "Schritt für Schritt" }) } },
  paid: { answer: { text: { en: "Please check first whether you chose the right server, a plan always belongs to one. If it is right, write to us with the name of the server. We answer questions about plans first.", de: "Sieh bitte zuerst nach, ob du den richtigen Server gewählt hast, ein Plan gehört immer zu einem. Stimmt er, schreib uns den Namen des Servers. Fragen zu Plänen beantworten wir zuerst." }, link: contact } },
}
