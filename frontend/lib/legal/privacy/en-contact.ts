/** Payments, contact, forum and mails. */
import { p, ul, type LegalSection } from "../types"
import { privacyMail } from "./shared"

export const EN_CONTACT: LegalSection[] = [
  {
    id: "zahlungen",
    title: "7. Paid plans and support payments (Stripe)",
    blocks: [
      p(
        "Paid plans and voluntary payments via \"Support us\" are processed by Stripe Payments Europe, Ltd., Ireland. You enter payment data, billing address and, where applicable, your VAT ID on Stripe's pages. From Stripe we receive name, email address, address, customer number and subscription and payment status, but no full card or account data. We ask for no phone number when you order and pass none to Stripe.",
      ),
      ul(
        "Purpose: concluding the contract, payment, invoice, tax obligations.",
        "Legal basis: Art. 6(1)(b) GDPR; for retention Art. 6(1)(c) GDPR in conjunction with Section 147 AO and Section 14b UStG.",
        "Stripe processes data partly as our processor and partly as an independent controller, for example for fraud prevention. Stripe may transfer data to Stripe, Inc. in the USA. Stripe's notice: [stripe.com/privacy](https://stripe.com/privacy)",
        "Retention: invoices and accounting records 8 years; other contract data (plan, server, term, status) 3 years from the end of the year in which the contract ended (limitation period, §§ 195, 199 BGB).",
      ),
      p("When you order, we also store that and when you confirmed that you are at least 18 years old, and when you requested that we start before the withdrawal period ends."),
      p("If you cancel with the button \"Cancel contracts here\", we store your details (email address and, if given, name, Discord ID, contract, kind of and reason for the cancellation, requested end date) with the time of receipt and forward them to our support. We send a confirmation of receipt without the details you typed in to the email address you entered. If the address belongs to an account with us or to a customer at Stripe (for this we compare it with our accounts and at Stripe), it contains a confirmation link (valid for 7 days, stored by us only as a check value). If you click it, we look for running subscriptions with this email address in our records and at Stripe, end them at the end of the term and send the end date to this address and to a different account address. If the cancellation names an account with us (Discord ID or email address), we send the stored account address a short notice with reference and time of receipt, so nobody can cancel for someone else's account unnoticed (Art. 6(1)(c) GDPR in conjunction with Section 312k BGB). Retention: 3 years from the end of the year in which the cancellation was received."),
    ],
  },
  {
    id: "kontakt",
    title: "8. Contact and support",
    blocks: [
      p("If you write to us via the contact form, the support desk, the chat in the Control Panel, the command /ticket on Discord or email, we process your details (name, email address, message, company if given) and our replies. For the chat and on Discord we also store your Discord ID and the server it is about. Questions from Discord are answered by our bot in a private message."),
      p("State of the bot: only if you agree, we store with your question whether the bot is connected and playing on the server, the volume and the number of listeners and of songs in the queue. Titles and names are not included (Art. 6(1)(a) GDPR)."),
      p("Looking into the Control Panel of a server: our support can ask for it as part of a ticket. Visible are settings, DJ roles and what is playing, only after somebody who manages the server has allowed it for a chosen time. We store requests, decisions and every look with name and time; the people who manage the server see this in the Control Panel, can end it at any time and can switch off requests altogether (Art. 6(1)(a) and (f) GDPR). Retention: 12 months."),
      p("Bot around the clock: if you ask for this for a free server, we store the server ID, server name, your Discord ID and your reason in order to decide (Art. 6(1)(b) GDPR). Retention: as long as it is granted, otherwise 12 months."),
      ul(
        "Legal basis: Art. 6(1)(b) GDPR if it concerns a contract; otherwise Art. 6(1)(f) GDPR (answering your request).",
        "Retention: 12 months after the last message; if it concerns a contract, 3 years from the end of the year of the last message. Requests about invoices, payments, refunds, subscriptions or plans, cancellation and withdrawal count as contract-related, in the support desk the topic \"Billing\".",
      ),
      p("Concierge and success pod requests (Enterprise plan): we store server, plan, your contact details, your description, status, assignee and notes. Retention: 12 months after the last activity."),
      p("Contact person for Enterprise servers: our team enters the name, email address and Discord name of the contact person and escalation notes; everyone with panel access to the server can see them. Legal basis: Art. 6(1)(b) GDPR. We delete the entry once the server no longer has a paid plan and the entry has not been changed for 12 months."),
    ],
  },
  {
    id: "forum",
    title: "9. Forum, community and public profile",
    blocks: [
      p("Forum posts, ideas, suggested playlists and blog comments are public together with your display name. Your profile is hidden until you show it. We ask you once after your first sign-in; without an answer it stays hidden (Art. 25(2) GDPR). You can show or hide it at any time in your profile."),
      ul(
        "Legal basis: Art. 6(1)(b) GDPR.",
        "Moderation: we store reports, warnings, bans and appeals with reason, time and the moderators involved (Art. 6(1)(c) GDPR in conjunction with Art. 16 to 18 DSA, and Art. 6(1)(f) GDPR).",
        "Retention: posts until you delete them or your account; moderation data 12 months after the measure; an appeal is deleted together with its measure.",
        "Forum log: we store actions in the forum (post created, edited, deleted or moderated) with the Discord ID, name and role of the person acting, so that abuse can be traced (Art. 6(1)(f) GDPR). Retention: 12 months.",
        "Permission to write: before you write, our bot asks Discord whether you are on our Discord server. We store the answer, the names of your roles that are highlighted there, and when you agreed to the forum rules. The role names stand next to your posts.",
        "Checking texts: if a text contains a word from our list, or several people report it, it is only visible once a person has looked at it. If a text is removed, the bot tells you the reason in a private message. We do not pass on who reported something.",
        "Connection to Discord: our bot also publishes questions from the forum on our Discord server. It takes answers from the threads there into the forum, without your name and without your Discord ID (Art. 6(1)(f) GDPR; our interest is that everybody can find solutions). We show your name only with your consent, given with the button in the thread (Art. 6(1)(a) GDPR). With \"Not in the forum\" you object to this. If you delete a message on Discord, we delete it in the forum too. The bot takes no messages from other channels.",
        "Votes and reviews: for ideas and playlists we store your vote with your Discord ID, so that everybody votes only once; only the sum is public. We store reviews with the name you enter and whether VectoBeat was on one of your servers when you sent it. We show them only with your consent; you can delete yours on the page \"Reviews\".",
        "Achievements, points and friends: with your Discord ID we store achievements, the points account with every booking, exchanged Pro days and confirmed friendships. Music achievements only come about if you have switched on your personal music statistics; if you switch them off, we delete these achievements and their points. We calculate the achievements of a server from sums that do not refer to individual people.",
        "Rankings: on your server and among friends who have both agreed you only appear with your music statistics switched on. You only get into the ranking over all servers if you also consent to that (Art. 6(1)(a) GDPR); the switch is in your profile.",
        "Profile: we store cover, colour, order and favourite songs until you change them or delete your account. We draw the record sleeves ourselves, no other site is contacted for them.",
        "Server of the month and listening party: we store the Discord ID of whoever signs up a server together with the server ID, its name and the details given, until the sign-up is taken back. A server is only shown after it was chosen and only with this consent.",
        "Testing and start month: we store the Discord ID and name of whoever signs up as a tester together with the server ID, its name and the optional wish, until the sign-up is taken back on the page “Test with us” or the account is deleted. We only show the name with consent. For the start month we store the server ID, its name, the period and the Discord ID of the person who took it; that Discord ID goes when the account is deleted.",
        "Translations: if you suggest a text on the page \"Translate\", we store it with your Discord ID in order to check it (Art. 6(1)(f) GDPR). We show your name on the list of helpers only with your consent, which you can withdraw there at any time. We delete declined suggestions after 12 months. Accepted ones stay part of the website and the bot, without name and Discord ID after you delete your account.",
        "Sign-up as a translator: if you sign up for a language, we store your Discord ID, the name you give, the language, what you write about why you would like to help, and our decision with its date and message, in order to handle the sign-up and to open the translators' workspace for you (Art. 6(1)(b) GDPR). We show your name on the page \"Translate\" only with your consent (Art. 6(1)(a) GDPR), which you can withdraw there at any time. Retention: until you take the sign-up back or delete your account; if we decline it or end the cooperation, 90 days from that decision.",
      ),
    ],
  },
  {
    id: "emails",
    title: "10. Emails and newsletter",
    blocks: [
      p(
        "We send service emails such as the welcome message, security warnings and ticket replies to perform the contract or to protect your account (Art. 6(1)(b) and (f) GDPR). All emails go out through our own mail server on the server named in section 3, without any further provider.",
      ),
      p(
        "We send the newsletter only with your consent (Art. 6(1)(a) GDPR). On Fridays it lists the articles that have appeared in the blog since the last issue; if there were none, no email is sent. From time to time we also use it to write about new features, events, maintenance or outages. After you sign up we send you an email with a confirmation link. You only receive the newsletter once you use it (double opt-in). We store your email address, optionally your name, the time of sign-up, when the confirmation email was sent and when you confirmed, so we can prove your consent (Art. 7(1) GDPR). Every newsletter email contains an unsubscribe link; unsubscribing deletes your address from the list. You can also unsubscribe by email to " +
          privacyMail +
          ". Unconfirmed sign-ups are deleted after 30 days.",
      ),
      p(
        "If you want, we send you an email when somebody answers your question in the forum or when one of your ideas is done. Both are off until you switch them on (Art. 6(1)(a) GDPR). We store since when they are on. You can switch them off in your profile or with the link in each of these emails.",
      ),
      p(
        "We only send messages to your device (web push) if you switch them on in your account and your browser allows it (Art. 6(1)(a) GDPR, Section 25(1) TDDDG): your song is next, a planned evening begins, the bot is offline or back, support has answered. For each device we store, in encrypted form, the address and keys your browser creates for this, and also browser and system, language, your choices, the chosen servers and the time of the last message. The service of your browser delivers them (Google, Mozilla, Apple or Microsoft). It sees that a message arrives but cannot read the encrypted content. If you switch everything off, remove the device or delete the account, we delete the entry at once; the same happens when the service reports that the device no longer exists.",
      ),
      p(
        "As long as paid plans cannot be bought yet, you can use the button \"Tell me when it starts\". You then get one single email once sales begin. This, too, happens only with your consent (Art. 6(1)(a) GDPR). If you are signed in, we use the email address of your account that Discord has verified and store your Discord ID with it; otherwise the entry only counts once you use the link in our confirmation email. We also store your language and the times of entry and confirmation. You can withdraw with the same button while signed in, with the link in the email, or by email to " +
          privacyMail +
          ". We delete the entry after the email has been sent, at the latest after 12 months; unconfirmed entries after 30 days.",
      ),
    ],
  },
  {
    id: "reichweite",
    title: "11. Audience measurement (consent only)",
    blocks: [
      p(
        "If you choose \"Accept\" in the banner, we record for each page view: the page without parameters, the referring page without parameters, country, browser identifier, time and, instead of your IP address, a value computed from it with a secret key (HMAC-SHA256). It lets us count distinct visitors without storing the address. The measurement runs on our server; no third parties are involved.",
      ),
      ul(
        "Legal basis: Art. 6(1)(a) GDPR and Section 25(1) TDDDG.",
        "Retention: 14 months.",
        "Withdrawal: at any time via \"Privacy settings\" at the bottom of every page or in your account under \"Privacy\". If you are signed in, we also store your choice in the account so it applies on all devices.",
      ),
    ],
  },
]
