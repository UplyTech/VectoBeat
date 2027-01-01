/** The words of the licence page. What counts in the end is LICENSE and LICENSING.md in the repository. */
import type { Words } from "@/lib/i18n/translate"

type Point = { title: Words; body: Words }

export const CASES: Point[] = [
  { title: { en: "Reading and changing", de: "Lesen und ändern" }, body: { en: "Allowed for everybody, without asking. Suggestions for the code are welcome on GitHub.", de: "Darf jeder, ohne zu fragen. Vorschläge zum Code sind auf GitHub willkommen." } },
  { title: { en: "At home", de: "Zu Hause" }, body: { en: "No licence needed. The bot plays on one server, and the website answers on your computer and in your own network.", de: "Geht ohne Lizenz. Der Bot spielt auf einem Server, und die Website antwortet auf deinem Computer und im eigenen Netz." } },
  { title: { en: "In public", de: "Öffentlich" }, body: { en: "Needs a licence, also if you earn nothing with it. Without one, your copy stays in local mode.", de: "Braucht eine Lizenz, auch wenn du nichts daran verdienst. Ohne sie bleibt deine Kopie im lokalen Modus." } },
]

export const POINTS: Point[] = [
  { title: { en: "A quarter of the revenue", de: "Ein Viertel vom Umsatz" }, body: { en: "If you earn money with your copy, 25 percent of that revenue goes to UplyTech. If you earn nothing, you pay nothing.", de: "Verdienst du Geld mit deiner Kopie, gehen 25 Prozent dieses Umsatzes an UplyTech. Verdienst du nichts, zahlst du nichts." } },
  { title: { en: "Your own name", de: "Dein eigener Name" }, body: { en: "The name VectoBeat, the logo and the skull stay with us, and so do the services of UplyTech. Your copy gets a name and a look of its own.", de: "Der Name VectoBeat, das Logo und der Totenkopf bleiben bei uns, ebenso die Dienste von UplyTech. Deine Kopie bekommt einen eigenen Namen und ein eigenes Aussehen." } },
  { title: { en: "One licence, one project", de: "Eine Lizenz, ein Projekt" }, body: { en: "It belongs to your bot and your address. You may move to another server whenever you like, but nobody else can use it.", de: "Sie gehört zu deinem Bot und deiner Adresse. Auf einen anderen Server umziehen kannst du jederzeit, aber niemand sonst kann sie benutzen." } },
  { title: { en: "It keeps running", de: "Es läuft weiter" }, body: { en: "VectoBeat asks our licence server now and then. If that one is away, your copy goes on without limits.", de: "VectoBeat fragt ab und zu unseren Lizenzserver. Ist der einmal weg, läuft deine Kopie ohne Einschränkung weiter." } },
]

export const QUESTIONS = [
  { name: "income", label: { en: "Do you want to earn money with it?", de: "Möchtest du damit Geld verdienen?" }, options: [{ en: "No", de: "Nein" }, { en: "Yes", de: "Ja" }, { en: "Maybe later", de: "Vielleicht später" }] },
  { name: "size", label: { en: "For how many Discord servers?", de: "Für wie viele Discord-Server?" }, options: [{ en: "Up to 10", de: "Bis 10" }, { en: "10 to 100", de: "10 bis 100" }, { en: "More than 100", de: "Mehr als 100" }] },
  { name: "address", label: { en: "Address of your website", de: "Adresse deiner Website" }, placeholder: { en: "If you already have one", de: "Falls du schon eine hast" } },
]
