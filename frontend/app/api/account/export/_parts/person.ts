/** Profile, servers, contact and address. */
import type { Book } from "./book"

/** Profile, servers, contact and address. */
export const drawPerson = ({ gen, say, yesNo, formatDate, userData, storedProfile }: Book) => {
  // 1. User Profile
  gen.drawSectionTitle(say("Profile", "Profil"))
  gen.drawKeyValue("Discord ID", userData.profile?.discordId)
  gen.drawKeyValue(say("Username", "Benutzername"), userData.profile?.username)
  gen.drawKeyValue(say("Display name", "Anzeigename"), userData.profile?.displayName)
  gen.drawKeyValue(say("Role", "Rolle"), userData.role?.role)
  gen.drawKeyValue(say("Joined", "Beigetreten"), formatDate(userData.profile?.lastSeen)) // Using lastSeen as proxy if createdAt missing
  gen.drawKeyValue(say("Last seen", "Zuletzt gesehen"), formatDate(userData.profile?.lastSeen))
  gen.drawKeyValue(say("Avatar URL", "Profilbild (URL)"), userData.profile?.avatarUrl ?? storedProfile?.avatarUrl ?? "-")
  gen.drawKeyValue(say("Servers", "Server"), userData.profile?.guildCount?.toString() ?? "0")
  gen.drawKeyValue(say("Welcome mail sent", "Willkommensmail"), userData.profile?.welcomeSentAt ? formatDate(userData.profile.welcomeSentAt) : say("No", "Nein"))

  // 1b. Discord Guilds
  if (storedProfile?.guilds && storedProfile.guilds.length > 0) {
    gen.drawSectionTitle(say("Discord servers (saved copy)", "Discord-Server (gespeicherte Kopie)"))
    const rows = storedProfile.guilds.map(g => [
      g.name.substring(0, 30) + (g.name.length > 30 ? "..." : ""),
      g.id,
      g.isAdmin ? "Admin" : say("Member", "Mitglied"),
      yesNo(g.hasBot)
    ])
    gen.drawTable(["Name", "ID", say("Role", "Rolle"), say("Bot present", "Bot da")], rows, [175, 150, 90, 80])
  }

  // 2. Contact Information
  gen.drawSectionTitle(say("Contact details", "Kontaktdaten"))

  const email = storedProfile?.email ?? userData.contact?.email ?? "-"
  const phone = storedProfile?.phone ?? userData.contact?.phone ?? "-"

  const stripeId = userData.contact?.stripeCustomerId ??
    userData.subscriptions?.find((s: any) => s.stripeCustomerId)?.stripeCustomerId ??
    "-"



  gen.drawKeyValue(say("Email", "E-Mail"), email)
  gen.drawKeyValue(say("Phone", "Telefon"), phone)
  gen.drawKeyValue(say("Stripe customer ID", "Stripe-Kundennummer"), stripeId)

  // 2b. Address (from Preferences)
  if (userData.preferences && (userData.preferences.addressStreet || userData.preferences.addressCountry)) {
    gen.drawSectionTitle(say("Address", "Adresse"))
    const street = [userData.preferences.addressStreet, userData.preferences.addressHouseNumber].filter(Boolean).join(" ")
    const city = [userData.preferences.addressPostalCode, userData.preferences.addressCity].filter(Boolean).join(" ")

    gen.drawKeyValue(say("Street", "Straße"), street)
    gen.drawKeyValue(say("City", "Ort"), city)
    gen.drawKeyValue(say("State", "Bundesland"), userData.preferences.addressState)
    gen.drawKeyValue(say("Country", "Land"), userData.preferences.addressCountry)
  }

  // 3. Profile Details
  if (userData.settings) {
    gen.drawSectionTitle(say("Profile settings", "Profileinstellungen"))
    gen.drawKeyValue(say("Handle", "Profiladresse"), userData.settings.handle)
    gen.drawKeyValue(say("Profile name", "Profilname"), userData.settings.profileName)
    gen.drawKeyValue(say("Headline", "Kurzbeschreibung"), userData.settings.headline)
    gen.drawKeyValue(say("Location", "Standort"), userData.settings.location)
    gen.drawKeyValue("Website", userData.settings.website)

    if (userData.settings.bio) {
      gen.checkPageBreak(40)
      gen.drawKeyValue(say("Bio", "Über mich"), userData.settings.bio.substring(0, 100) + (userData.settings.bio.length > 100 ? "..." : ""))
    }
  }
}
