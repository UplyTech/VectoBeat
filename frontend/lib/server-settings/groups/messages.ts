/** Options for messages, members and the name. */
import type { ServerFeatureGroup } from "./option"

export const MESSAGE_GROUPS: ServerFeatureGroup[] = [
  {
    id: "messages",
    title: "What the bot writes",
    description: "Its messages in the text channel.",
    options: [
      {
        key: "playerMessage",
        label: "Player messages",
        description: "How many messages show the current song.",
        type: "select",
        choices: [
          { value: "one", label: "One that updates itself" },
          { value: "per_song", label: "One per song" },
          { value: "on_request", label: "Only on request" },
        ],
      },
      {
        key: "chatNotes",
        label: "Other notes",
        description: "For example “That was the last song”. Answers to commands always come.",
        type: "select",
        choices: [
          { value: "important", label: "Only when something goes wrong" },
          { value: "all", label: "All of them" },
          { value: "none", label: "None" },
        ],
      },
      {
        key: "botTone",
        label: "Tone",
        description: "How the bot talks.",
        type: "select",
        choices: [
          { value: "casual", label: "Casual" },
          { value: "matter-of-fact", label: "Matter-of-fact" },
          { value: "skull", label: "Skull, with humour" },
        ],
      },
      {
        key: "eveningSummary",
        label: "End of an evening",
        description: "After at least five songs.",
        type: "select",
        choices: [
          { value: "summary", label: "Summary" },
          { value: "goodbye", label: "Short goodbye" },
          { value: "silent", label: "Nothing" },
        ],
      },
      {
        key: "achievementNotice",
        label: "New achievements",
        description: "Where the bot tells people what they have won.",
        type: "select",
        choices: [
          { value: "private", label: "Private message to the person" },
          { value: "channel", label: "In the music channel" },
          { value: "silent", label: "Nothing" },
        ],
      },
    ],
  },
  {
    id: "members",
    title: "Page for members",
    description: "A simple page where people from your server see what is playing.",
    options: [
      {
        key: "memberAccess",
        label: "What members may do there",
        description: "Only people who are on your Discord server get in.",
        type: "select",
        choices: [
          { value: "none", label: "Nothing, the page is off" },
          { value: "look", label: "Look only" },
          { value: "take_part", label: "Request songs and vote" },
        ],
      },
    ],
  },
  {
    id: "region",
    title: "Region",
    description: "Where the music is played from.",
    options: [
      {
        key: "lavalinkRegion",
        label: "Server region",
        description: "All music plays from our server in Germany. There are no other regions.",
        type: "select",
        minTier: "enterprise",
        choices: [
          { value: "auto", label: "Automatic" },
          { value: "eu", label: "Europe (Germany)" },
        ],
      },
    ],
  },
  {
    id: "branding",
    title: "Commands and messages",
    description: "How people call the bot and how its messages look.",
    options: [
      {
        key: "prefixEnabled",
        label: "Commands as a chat message",
        description: "For example !play. The bot reads messages for this.",
        type: "boolean",
      },
      {
        key: "customPrefix",
        label: "Character in front",
        description: "This is how a command begins in a chat message.",
        type: "text",
        minTier: "starter",
        placeholder: "!",
        maxLength: 5,
      },
      {
        key: "brandingAccentColor",
        label: "Colour",
        description: "The stripe next to songs. Warnings keep their own colour.",
        type: "color",
        minTier: "starter",
      },
      {
        key: "playerLight",
        label: "Light in the player",
        description: "The ground behind the record, here and in the party view.",
        type: "select",
        choices: [
          { value: "cover", label: "Colours of the cover" },
          { value: "accent", label: "Always the colour of this server" },
        ],
      },
      {
        key: "whiteLabelBranding",
        label: "Without VectoBeat",
        description: "Our name disappears from all messages.",
        type: "boolean",
        minTier: "enterprise",
      },
    ],
  },
]
