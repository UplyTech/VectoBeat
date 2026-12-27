/** Answers of the bot about playlists, schedule, statistics and recap. */
export const LIBRARY_WORDS: Record<string, { en: string; de: string }> = {
  playlist_missing: { en: "This playlist no longer exists.", de: "Diese Playlist gibt es nicht mehr." },
  playlist_exists: { en: "There already is a playlist with this name.", de: "Es gibt schon eine Playlist mit diesem Namen." },
  playlist_changed: { en: "Somebody was faster and has changed this song. You now see the latest version.", de: "Jemand war schneller und hat dieses Lied geändert. Du siehst jetzt den neuesten Stand." },
  playlist_busy: { en: "Many people are editing at once. Please try again.", de: "Gerade ändern viele gleichzeitig. Bitte versuch es noch einmal." },
  playlist_limit: { en: "Your plan has room for 50 playlists. Delete one or switch to Pro.", de: "In deinen Plan passen 50 Playlists. Lösche eine oder wechsle zu Pro." },
  playlist_full: { en: "A playlist holds up to 2,000 songs.", de: "Eine Playlist fasst höchstens 2.000 Lieder." },
  link_unknown: { en: "This is neither a link of a music service nor a code. Copy the link of the playlist and paste it here.", de: "Das ist weder ein Link eines Musikdienstes noch ein Code. Kopiere den Link der Playlist und füge ihn hier ein." },
  link_is_song: { en: "This link leads to a single song. Add it inside a playlist.", de: "Dieser Link führt zu einem einzelnen Lied. Füge ihn in einer Playlist hinzu." },
  link_closed: { en: "The bot cannot open this playlist. It has to be public. Lists the service puts together for you alone stay closed too.", de: "Der Bot kann diese Playlist nicht öffnen. Sie muss öffentlich sein. Auch Listen, die der Dienst nur für dich zusammenstellt, bleiben zu." },
  link_slow: { en: "The music service took too long to answer. Try again in a moment.", de: "Der Musikdienst hat zu lange gebraucht. Versuch es gleich noch einmal." },
  source_missing: { en: "The bot cannot read playlists of this service at the moment.", de: "Playlists dieses Dienstes kann der Bot zurzeit nicht lesen." },
  code_unknown: { en: "This code is unknown or older than 30 days. Ask for a new one.", de: "Diesen Code gibt es nicht oder er ist älter als 30 Tage. Lass dir einen neuen geben." },
  evening_gone: { en: "The songs of this evening are no longer in the history.", de: "Die Lieder dieses Abends stehen nicht mehr im Verlauf." },
  may_not_write: { en: "The bot may not write in this channel. Give it “Send Messages” there.", de: "Der Bot darf in diesem Kanal nicht schreiben. Gib ihm dort „Nachrichten senden“." },
  text_channel_missing: { en: "Please choose a text channel.", de: "Bitte wähle einen Textkanal." },
  storage_unavailable: { en: "The bot cannot save anything right now. Try again in a moment.", de: "Der Bot kann gerade nichts speichern. Versuch es gleich noch einmal." },
}
