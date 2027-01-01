"use client"

/** The pages of the account. */
import type { PanelGroup } from "@/components/panel/shell"
import { User, Lock, Shield, Bell, CreditCard, Link2 as LinkIcon, SlidersHorizontal } from "lucide-react"

export const ACCOUNT_VIEWS: PanelGroup[] = [
  {
    label: "You",
    items: [
      { id: "profile", label: "Profile", Icon: User },
      { id: "settings", label: "Settings", Icon: SlidersHorizontal },
      { id: "linked", label: "Other accounts", Icon: LinkIcon },
      { id: "notifications", label: "Messages", Icon: Bell },
    ],
  },
  { label: "Plan", items: [{ id: "subscriptions", label: "Billing", Icon: CreditCard }] },
  {
    label: "Safety",
    items: [
      { id: "security", label: "Security", Icon: Lock },
      { id: "privacy", label: "Privacy", Icon: Shield },
    ],
  },
]

export const ACCOUNT_INTRO: Record<string, string> = {
  profile: "Name, contact and your public page.",
  settings: "Language, contact and your address for invoices.",
  linked: "Services that know what you listen to, and accounts for your public page.",
  notifications: "You decide what we may tell you, on your phone and by mail.",
  subscriptions: "Plans of your servers and their invoices.",
  security: "Second step at sign-in, spare codes and your devices.",
  privacy: "What others see, and your data to take away or delete.",
}
