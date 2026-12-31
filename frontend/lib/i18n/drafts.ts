import es from "./drafts/es.json"
import fr from "./drafts/fr.json"
import it from "./drafts/it.json"
import nl from "./drafts/nl.json"
import pl from "./drafts/pl.json"
import pt from "./drafts/pt.json"
import tr from "./drafts/tr.json"

/** Prepared texts that nobody has checked. They do not count for anything until somebody of the team accepts them. */
export const DRAFTS: Partial<Record<string, Record<string, string>>> = { es, fr, it, nl, pl, pt, tr }
