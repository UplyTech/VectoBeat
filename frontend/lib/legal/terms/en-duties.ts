/** Duties, content, liability and the end. */
import { p, type LegalSection } from "../types"
import { privacyMail } from "./shared"

export const EN_DUTIES: LegalSection[] = [
      {
        id: "unterstuetzen",
        title: "§ 9 Voluntary support",
        blocks: [
          p("Via \"Support us\" you can support VectoBeat with an amount of your choice. The payment is voluntary; you receive no service and no plan for it. We do not issue donation receipts."),
        ],
      },
      {
        id: "pflichten",
        title: "§ 10 User obligations",
        blocks: [
          p("(1) You use the service only within the law and Discord's terms. You are responsible for content you play through the bot and make available on your servers, especially with regard to copyright."),
          p("(2) Prohibited in particular: circumventing technical limits or protective measures, disrupting operation through automated mass requests, security testing without our written consent, reselling the service and spreading illegal content."),
          p("(3) Keep your access data secret and tell us if you notice misuse of your account."),
          p("(4) If third parties make claims against us because of an infringement you are responsible for, you indemnify us against these claims including reasonable legal defence costs."),
        ],
      },
      {
        id: "inhalte",
        title: "§ 11 Forum and comment content, moderation",
        blocks: [
          p("(1) You are responsible for your own posts. You grant us the simple, free right to publish your posts in the service while they are online."),
          p("(2) Illegal content, insults, harassment, spam, advertising without our consent and publishing other people's personal data are not allowed."),
          p(`(3) Anyone can report illegal content to ${privacyMail}. We review reports diligently and objectively and tell the reporting person our decision.`),
          p(
            `(4) In case of violations we may hide or delete posts, restrict features or suspend accounts (§ 15). We take severity, frequency and the fundamental rights of those involved into account. We tell you about a measure with reasons. You can object via ${privacyMail}; we will then review the decision again. Recourse to the courts remains open.`,
          ),
        ],
      },
      {
        id: "nutzungsrechte",
        title: "§ 12 Rights of use and source code",
        blocks: [
          p("(1) For the term of the contract you may use the service as intended. This right is simple and non-transferable."),
          p("(2) The VectoBeat source code is public and licensed under the Elastic License 2.0. Public operation of a copy needs a separate licence from UplyTech. Versions published before this change in January 2027 remain under the Apache License 2.0. The rights under these licences apply to the code; these terms do not restrict them. The licences do not cover the names and logos \"VectoBeat\" and \"UplyTech\"."),
          p("(3) You may use the APIs for your own servers and applications as far as your plan includes them. Keep API keys secret."),
          p("(4) We may use suggestions you send us via GitHub, the forum or support free of charge to improve the service. Code contributions on GitHub are licensed under the Apache License 2.0."),
        ],
      },
      {
        id: "gewaehrleistung",
        title: "§ 13 Warranty and updates",
        blocks: [
          p("(1) The statutory rights in case of defects apply, for consumers in particular Sections 327 et seq. BGB."),
          p("(2) We provide the updates needed to keep the service in conformity with the contract, including security updates. As the service runs on our servers, we install them ourselves."),
          p("(3) Please report defects via the support desk or by email."),
        ],
      },
      {
        id: "aenderungen-dienst",
        title: "§ 14 Changes to the service",
        blocks: [
          p("(1) We may change the service for a valid reason, in particular new technical requirements or interfaces of Discord or the sources, security, changes in the law or further development. Consumers incur no additional costs as a result. We inform you about changes clearly and comprehensibly."),
          p("(2) If a change affects your access to or use of a paid plan more than insignificantly, we inform you by email at least 30 days in advance about the features and timing of the change and about your rights. You can then end the contract free of charge within 30 days of receiving the information or of the change, whichever is later. We refund fees already paid for the time after that on a pro-rata basis."),
        ],
      },
      {
        id: "sperrung",
        title: "§ 15 Suspension",
        blocks: [
          p("(1) We may suspend your access fully or partly if there are concrete indications of a serious breach of § 10 or § 11, a threat to the security of the service or a payment delay of more than 14 days after a reminder. We choose the mildest suitable measure."),
          p("(2) We inform you about the suspension with reasons, as far as this does not endanger security. We lift the suspension once the reason no longer applies."),
        ],
      },
      {
        id: "haftung",
        title: "§ 16 Liability",
        blocks: [
          p("(1) We are liable without limitation for intent and gross negligence, for injury to life, body or health, under the Product Liability Act and where we have given a guarantee."),
          p("(2) For slight negligence we are liable only for breach of an essential contractual obligation, meaning an obligation whose fulfilment makes proper performance of the contract possible in the first place and on whose fulfilment you may regularly rely. In that case liability is limited to the damage foreseeable and typical for the contract at the time it was concluded."),
          p("(3) Otherwise liability is excluded. The limitations also apply to our vicarious agents."),
        ],
      },
      {
        id: "datenschutz",
        title: "§ 17 Data protection",
        blocks: [p("How we process personal data is described in the [privacy policy](/privacy?lang=en).")],
      },
      {
        id: "aenderungen-agb",
        title: "§ 18 Changes to these terms",
        blocks: [
          p("(1) We notify you by email of changes to these terms for existing paid contracts at least six weeks before they take effect. They only take effect if you agree. If you do not agree, the contract continues on the previous terms; either side may then cancel it in the ordinary way under § 7."),
          p("(2) For free use, the version published at the time applies from the moment you continue to use the service after the change. We point out significant changes in the panel."),
        ],
      },
      {
        id: "streitbeilegung",
        title: "§ 19 Dispute resolution",
        blocks: [p("We are neither willing nor obliged to take part in dispute resolution proceedings before a consumer arbitration board.")],
      },
      {
        id: "schluss",
        title: "§ 20 Final provisions",
        blocks: [
          p("(1) German law applies, excluding the UN Convention on Contracts for the International Sale of Goods. For consumers this choice of law applies only insofar as it does not deprive them of the protection of mandatory provisions of the state in which they have their habitual residence."),
          p("(2) For businesses only: if you are a merchant, a legal entity under public law or a special fund under public law, the place of jurisdiction for all disputes is our registered place of business. For consumers the statutory places of jurisdiction apply."),
          p("(3) If a provision is invalid, the remaining provisions stay valid. The statutory provision replaces the invalid one."),
        ],
      },
]
