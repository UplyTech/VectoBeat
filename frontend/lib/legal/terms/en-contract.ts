/** Contract, prices and how it ends. */
import { CONSUMER_CONTRACT_PHONE, OPEN, PANEL_HOST, providerLine } from "../company"
import { p, type LegalSection } from "../types"
import { supportMail } from "./shared"

export const EN_CONTRACT: LegalSection[] = [
      {
        id: "geltung",
        title: "§ 1 Scope and provider",
        blocks: [
          p(`(1) These terms apply to the VectoBeat Discord bot, the panel at ${PANEL_HOST}, the APIs, the forum and the blog (together the "service").`),
          p(`(2) The provider is ${providerLine("en")}, phone ${CONSUMER_CONTRACT_PHONE}, email ${supportMail} ("we"). Further details are in the [legal notice](/imprint?lang=en).`),
          p("(3) The service is aimed at consumers and businesses. A consumer is any natural person who concludes the contract for purposes that are predominantly neither commercial nor self-employed professional (Section 13 BGB). Rules that apply only to businesses are marked as such."),
          p("(4) Deviating terms of the customer do not apply. Discord's terms also apply, as the bot runs on its platform."),
        ],
      },
      {
        id: "leistungen",
        title: "§ 2 Services",
        blocks: [
          p("(1) The bot plays audio in Discord voice channels that our audio server fetches from publicly accessible third-party sources, plus queues, playlists and server settings. In the panel you manage your account, server settings and paid plans."),
          p("(2) The basic scope is free. Paid plans extend it. The scope is described on the [pricing page](/pricing) at the time of the order."),
          p("(3) Which tracks are available is decided by the third-party sources. We do not promise that a specific track or source is or stays available. We grant no rights to music."),
        ],
      },
      {
        id: "alter",
        title: "§ 3 Minimum age",
        blocks: [
          p("(1) You may use the free plan from the age of 16, provided you have also reached the minimum age Discord requires in your country."),
          p("(2) Only persons aged 18 or over can order paid plans. Before ordering you confirm that you are at least 18 years old."),
        ],
      },
      {
        id: "vertragsschluss",
        title: "§ 4 Conclusion of contract",
        blocks: [
          p("(1) For free use, the contract is concluded when you invite the bot to a server or sign in to the panel."),
          p(
            "(2) You order paid plans as follows: choose plan and billing cycle on the pricing page, confirm that you are at least 18 years old, request that we start before the withdrawal period ends, sign in with Discord, select a server, click \"Subscribe with obligation to pay\" and enter payment method and billing details on the order page of our payment provider Stripe. Right above the \"Subscribe\" button of the Stripe order page it says that clicking it places an order with obligation to pay. Up to the last step you can review and change all entries or cancel. By clicking \"Subscribe\" on Stripe's order page you make a binding offer.",
          ),
          p(
            "(3) The contract is concluded when the confirmation page appears. Right after that you receive a contract confirmation by email with the order details; these terms and the withdrawal notice with the model withdrawal form are attached as text files in the version valid at the time of your order.",
          ),
          p("(4) The contract languages are German and English. Both versions are binding. If they differ, the one that is more favourable to you applies."),
          p("(5) We store the contract text: your order details are kept by us and by Stripe. You can see plan, price and term in your account and in the Stripe customer portal, invoices there as well. We do not provide the terms in the version valid at conclusion of the contract for retrieval in the account; you receive them with the confirmation by email (para. 3). Please save or print these terms when you order."),
        ],
      },
      {
        id: "preise",
        title: "§ 5 Prices and payment",
        blocks: [
          p(`(1) The prices on the pricing page at the time of the order apply. ${OPEN.priceTaxEn}`),
          p("(2) The fee is due in advance for each billing period (month or year) and is collected via Stripe. The order page shows the available payment methods."),
          p("(3) If you change your plan in your account, Stripe's customer portal shows the new price and when it applies before you confirm."),
          p("(4) You receive invoices electronically."),
        ],
      },
      {
        id: "verfuegbarkeit",
        title: "§ 6 Availability and support",
        blocks: [
          p("(1) We fix faults as quickly as possible. We do not promise a specific availability. Outages at Discord or third-party sources are beyond our control. Your statutory rights in case of defects (§ 13) remain unaffected."),
          p("(2) The service may be interrupted briefly for maintenance. We announce longer planned maintenance in advance on our Discord server."),
          p(`(3) Support is available via the [support desk](/support-desk), the [contact form](/contact) and by email to ${supportMail}. We usually reply within 2 working days. Requests about paid plans are answered first.`),
        ],
      },
      {
        id: "laufzeit",
        title: "§ 7 Term and cancellation",
        blocks: [
          p("(1) Either side can end free use at any time, you for example by removing the bot from the server and asking us to delete your account."),
          p("(2) Monthly plans run for one month and renew for one month at a time unless you cancel by the end of the current month."),
          p(
            "(3) Yearly plans initially run for twelve months. If you do not cancel by the end of that term, the contract continues for an indefinite period and can then be cancelled at any time with one month's notice. From then on the plan is billed monthly at its monthly price. We refund fees paid in advance for the time after the contract ends on a pro-rata basis.",
          ),
          p(
            `(4) You can cancel with the button "Cancel contracts here" at the bottom of every page ([vectobeat.uplytech.de/vertraege-kuendigen](/vertraege-kuendigen?lang=en)), also without signing in, and in your account via Stripe's customer portal or by email to ${supportMail}. After you send a cancellation with the button, we show it with its content and the date and time of receipt so you can save or print it. Only the email address is required. We confirm receipt by email to that address right away. If the address belongs to a customer account or subscription with us, the email contains a link valid for 7 days: if you confirm the cancellation with it, we end running subscriptions that belong to this email address automatically at the end of the term and tell you the end date. The cancellation has been received when you sent it, also without this click; we then match it to your contract ourselves and confirm the date on which the contract ends.`,
          ),
          p("(5) The right to terminate for good cause remains unaffected."),
        ],
      },
      {
        id: "widerruf",
        title: "§ 8 Right of withdrawal",
        blocks: [p("Consumers have a right of withdrawal as set out in the [withdrawal notice](/widerrufsbelehrung?lang=en).")],
      },
]
