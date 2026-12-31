import type { UiLanguage } from "./languages"
import es from "./messages/es.json"
import fr from "./messages/fr.json"
import it from "./messages/it.json"
import nl from "./messages/nl.json"
import pl from "./messages/pl.json"
import pt from "./messages/pt.json"
import tr from "./messages/tr.json"

/** Only for the server. A visitor loads the one language they read, from /api/i18n/<language>. */
export const MORE_CATALOGS: Partial<Record<UiLanguage, Record<string, string>>> = { es, fr, it, nl, pl, pt, tr }
