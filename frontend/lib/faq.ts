export type FaqEntry = { question: string; answer: string }

/** All frequent questions, once. Shown on /support-desk; other pages link there. */
export const FAQ_GROUPS: Array<{ title: string; items: FaqEntry[] }> = [
  {
    title: "Plans and payment",
    items: [
      {
        question: "Is there a free plan?",
        answer:
          "Yes. The Free plan includes the Discord bot, the essential music sources, a queue of up to 100 tracks and the Support Desk. Paid plans add playlists, automation, exports and white-label options.",
      },
      {
        question: "Can I change or cancel my plan anytime?",
        answer:
          "Yes. Upgrades apply immediately, downgrades take effect at the end of the billing cycle, and you cancel in the Control Panel without a penalty.",
      },
      {
        question: "Which payment methods do you accept?",
        answer:
          "Prices are in euros. Stripe processes credit and debit cards, SEPA Direct Debit, Apple Pay and Google Pay. Enterprise invoices can be paid by bank transfer.",
      },
    ],
  },
  {
    title: "Bot and Control Panel",
    items: [
      {
        question: "How fast does VectoBeat respond?",
        answer:
          "The current response time is on the Statistics page. It comes straight from the bot, which runs on an EU-hosted Lavalink v4 cluster with automatic failover.",
      },
      {
        question: "How good is the sound?",
        answer:
          "Discord sends music as Opus, for every bot. From Pro on, songs keep all their treble. In Free and Starter the bot takes some of it away, so the sound is softer. With Enterprise the music comes from a server in your region.",
      },
      {
        question: "What can I automate?",
        answer:
          "From Pro on, playlists start at a set time, double songs disappear from the queue, and the bot continues with songs that fit when the queue is empty. The API and events for your own programs come with Pro as well.",
      },
      {
        question: "Is there an API?",
        answer:
          "Yes. The Developer page lists the REST routes, webhook events and the plan each one needs, with examples for Node.js and Python.",
      },
    ],
  },
  {
    title: "Privacy and help",
    items: [
      {
        question: "What do you store about our community?",
        answer:
          "Aggregated numbers such as page views, install counts and plan status, with hashed IP addresses. You export or delete your data in your account under Privacy.",
      },
      {
        question: "Can admins see who changed something?",
        answer:
          "Yes. Sensitive actions such as queue clears, plan changes and forum moderation are logged with Discord ID and time. You review and export the log in the Control Panel.",
      },
      {
        question: "What do I do if something breaks?",
        answer:
          "Open a ticket on this page or write to support@uplytech.de. We usually reply within 2 working days and answer requests about paid plans first.",
      },
    ],
  },
]
