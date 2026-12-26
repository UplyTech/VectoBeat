"use client"

import { Mail, MessageSquare, Headphones, Github } from "lucide-react"
import { useState } from "react"
import { apiClient } from "@/lib/api-client"

/** Ways to reach the team, form without sign-in and house rules. Part of the support page. */
export function ContactSections() {
  const [form, setForm] = useState({ name: "", email: "", subject: "", message: "", topic: "", priority: "normal", company: "" })
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle")
  const [feedback, setFeedback] = useState<string | null>(null)

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!form.name || !form.email || !form.message || !form.topic || !form.priority) {
      setFeedback("Please fill in all required fields (including topic and priority).")
      setStatus("error")
      return
    }

    setStatus("loading")
    setFeedback(null)
    try {
      await apiClient<any>("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      })
      setStatus("success")
      setFeedback("Thank you for reaching out! We will get back to you as soon as possible.")
      setForm({ name: "", email: "", subject: "", message: "", topic: "", priority: "normal", company: "" })
    } catch (error) {
      console.error("Contact form failed:", error)
      setStatus("error")
      setFeedback(error instanceof Error ? error.message : "Something went wrong. Please try again.")
    }
  }

  const contactMethods = [
    {
      icon: MessageSquare,
      title: "Discord support server",
      description: "Get help from the community and the team, and meet other VectoBeat users",
      link: "https://discord.gg/RkZWWHW9hk",
      linkText: "Join Server",
    },
    {
      icon: Mail,
      title: "Email support",
      description: "For detailed inquiries and support tickets, reach out to our support team",
      link: "mailto:support@uplytech.de",
      linkText: "Send Email",
    },
    {
      icon: Github,
      title: "GitHub issues",
      description: "Report bugs, suggest features, and contribute to VectoBeat’s development",
      link: "https://github.com/UplyTech/VectoBeat/issues",
      linkText: "Visit GitHub",
    },
    {
      icon: Headphones,
      title: "Business inquiries",
      description: "For partnerships, sponsorships, and business opportunities",
      link: "mailto:support@uplytech.de",
      linkText: "Contact Sales",
    },
  ]

  return (
    <>
      {/* Contact Methods */}
      <section className="w-full py-20 px-4">
        <div className="max-w-6xl mx-auto">
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {contactMethods.map((method, i) => {
              const IconComponent = method.icon
              return (
                <a
                  key={i}
                  href={method.link}
                  target={method.link.startsWith("http") && !method.link.startsWith("mailto:") ? "_blank" : undefined}
                  rel={
                    method.link.startsWith("http") && !method.link.startsWith("mailto:")
                      ? "noopener noreferrer"
                      : undefined
                  }
                  className="rounded-lg border border-border/50 bg-card/30 p-6 hover:bg-card/50 hover:border-primary/30 transition-all group"
                >
                  <div className="mb-4 inline-flex p-3 bg-primary/10 group-hover:bg-primary/20 rounded-lg transition-colors">
                    <IconComponent size={24} className="text-primary" />
                  </div>
                  <h3 className="text-lg font-semibold mb-2">{method.title}</h3>
                  <p className="text-foreground/70 text-sm mb-4">{method.description}</p>
                  <span className="text-primary font-semibold text-sm group-hover:gap-2 inline-flex items-center gap-1 transition-all">
                    {method.linkText} →
                  </span>
                </a>
              )
            })}
          </div>
        </div>
      </section>

      {/* Support details (issue #55: no SLA, owner decision F11) */}
      <section className="w-full py-20 px-4 bg-card/30 border-y border-border">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-4xl font-bold mb-12 text-center">Response times by plan</h2>

          <div className="grid md:grid-cols-2 gap-6">
            {[
              {
                plan: "Standard Care (Free & Starter)",
                responseTime: "Usually within 2 working days",
                channel: "Email & Support Desk",
                sla: "Best effort, no guaranteed availability.",
              },
              {
                plan: "Priority Care (Pro, Growth, Scale & Enterprise)",
                responseTime: "Usually within 2 working days, paid plans first",
                channel: "Email & Support Desk",
                sla: "Answered before free-plan requests. No guaranteed availability.",
              },
            ].map((tier, i) => (
              <div key={i} className="rounded-lg border border-primary/30 bg-primary/5 p-6">
                <h3 className="text-lg font-semibold mb-4 text-primary">{tier.plan}</h3>
                <div className="space-y-3">
                  <div>
                    <p className="text-xs uppercase tracking-[0.3em] text-foreground/50">Response time</p>
                    <p className="font-semibold">{tier.responseTime}</p>
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-[0.3em] text-foreground/50">Support channels</p>
                    <p className="text-sm text-foreground/70">{tier.channel}</p>
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-[0.3em] text-foreground/50">Availability</p>
                    <p className="text-sm text-foreground/70">{tier.sla}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Issue Categories & Resolution Times */}
      <section className="w-full py-20 px-4">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-4xl font-bold mb-12">What we answer first</h2>

          <div className="grid md:grid-cols-2 gap-6">
            {[
              {
                category: "Critical Issues",
                priority: "P1",
                responseTime: "Usually within 2 working days, answered first",
                examples: ["Bot offline across regions", "Security or billing incidents", "Data integrity risks"],
              },
              {
                category: "High Priority",
                priority: "P2",
                responseTime: "Usually within 2 working days, answered first",
                examples: ["Severe performance degradation", "Automation not triggering", "Connection instability"],
              },
              {
                category: "Medium Priority",
                priority: "P3",
                responseTime: "Usually within 2 working days",
                examples: ["Intermittent playback issues", "Minor performance problems", "UI or workflow glitches"],
              },
              {
                category: "Low Priority",
                priority: "P4",
                responseTime: "Usually within 2 working days",
                examples: ["Feature requests", "Documentation improvements", "General inquiries"],
              },
            ].map((issue, i) => (
              <div key={i} className="rounded-lg border border-border/50 bg-card/30 p-6 hover:border-primary/30 transition-colors">
                <div className="flex items-start justify-between mb-4">
                  <h3 className="text-lg font-semibold">{issue.category}</h3>
                  <span className="text-sm font-semibold text-primary">{issue.priority}</span>
                </div>
                <div className="mb-4 p-3 bg-primary/10 rounded text-sm font-semibold text-primary">
                  Response: {issue.responseTime}
                </div>
                <p className="text-xs uppercase tracking-[0.3em] text-foreground/50 mb-2">Examples</p>
                <ul className="space-y-1">
                  {issue.examples.map((ex, j) => (
                    <li key={j} className="text-sm text-foreground/70">
                      • {ex}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Contact Form */}
      <section className="w-full py-20 px-4 bg-card/30 border-y border-border">
        <div className="max-w-2xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-4xl font-bold mb-4">Write to us without signing in</h2>
            <p className="text-foreground/70">The answer comes by email, usually within 2 working days.</p>
          </div>

          <form className="space-y-6" onSubmit={handleSubmit}>
            <div className="grid md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-semibold mb-2">Name</label>
                <input
                  type="text"
                  placeholder="Your name"
                  value={form.name}
                  onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                  className="w-full px-4 py-3 rounded-lg bg-background border border-border/50 text-foreground placeholder-foreground/50 focus:outline-none focus:border-primary/50 transition-colors"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-semibold mb-2">Email</label>
                <input
                  type="email"
                  placeholder="your@email.com"
                  value={form.email}
                  onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
                  className="w-full px-4 py-3 rounded-lg bg-background border border-border/50 text-foreground placeholder-foreground/50 focus:outline-none focus:border-primary/50 transition-colors"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold mb-2">Company (optional)</label>
              <input
                type="text"
                placeholder="Company or organization"
                value={form.company}
                onChange={(e) => setForm((prev) => ({ ...prev, company: e.target.value }))}
                className="w-full px-4 py-3 rounded-lg bg-background border border-border/50 text-foreground placeholder-foreground/50 focus:outline-none focus:border-primary/50 transition-colors"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold mb-2">Subject</label>
              <input
                type="text"
                placeholder="How can we help?"
                value={form.subject}
                onChange={(e) => setForm((prev) => ({ ...prev, subject: e.target.value }))}
                className="w-full px-4 py-3 rounded-lg bg-background border border-border/50 text-foreground placeholder-foreground/50 focus:outline-none focus:border-primary/50 transition-colors"
              />
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-semibold mb-2">Topic</label>
                <input
                  type="text"
                  placeholder="e.g. Billing, Incident, Feature request"
                  value={form.topic}
                  onChange={(e) => setForm((prev) => ({ ...prev, topic: e.target.value }))}
                  className="w-full px-4 py-3 rounded-lg bg-background border border-border/50 text-foreground placeholder-foreground/50 focus:outline-none focus:border-primary/50 transition-colors"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-semibold mb-2">Priority</label>
                <select
                  value={form.priority}
                  onChange={(e) => setForm((prev) => ({ ...prev, priority: e.target.value }))}
                  className="w-full px-4 py-3 rounded-lg bg-background border border-border/50 text-foreground focus:outline-none focus:border-primary/50 transition-colors"
                  required
                >
                  <option value="low">Low</option>
                  <option value="normal">Normal</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold mb-2">Message</label>
              <textarea
                placeholder="Tell us more..."
                rows={6}
                value={form.message}
                onChange={(e) => setForm((prev) => ({ ...prev, message: e.target.value }))}
                className="w-full px-4 py-3 rounded-lg bg-background border border-border/50 text-foreground placeholder-foreground/50 focus:outline-none focus:border-primary/50 transition-colors resize-none"
                required
              />
            </div>

            <button
              type="submit"
              disabled={status === "loading"}
              className="bg-primary text-primary-foreground hover:bg-primary/90 px-6 py-3 rounded-lg font-semibold transition-colors w-full disabled:opacity-60"
            >
              {status === "loading" ? "Sending" : "Send message"}
            </button>
            {feedback && (
              <p className={`text-sm ${status === "error" ? "text-destructive" : "text-foreground/70"}`}>{feedback}</p>
            )}
          </form>
        </div>
      </section>


      {/* Community Guidelines */}
      <section className="w-full py-20 px-4 bg-card/30 border-y border-border">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-4xl font-bold mb-12 text-center">Community guidelines</h2>

          <div className="space-y-6">
            {[
              {
                title: "Be respectful",
                content:
                  "Treat all community members with respect. Harassment, discrimination, and hate speech are not tolerated and will result in immediate removal.",
              },
              {
                title: "Stay on topic",
                content:
                  "Keep discussions relevant to VectoBeat, Discord bots, or music streaming. Off-topic discussions should be taken to appropriate channels.",
              },
              {
                title: "No spam or self-promotion",
                content:
                  "Avoid excessive self-promotion, spam links, or advertising. Genuine contributions to discussions are always welcome.",
              },
              {
                title: "Search before asking",
                content:
                  "Before posting a question, check if it’s already been answered in our documentation or FAQ sections.",
              },
              {
                title: "Provide context",
                content:
                  "When reporting issues, include error messages, steps to reproduce, and your server configuration for faster resolution.",
              },
              {
                title: "Respect privacy",
                content:
                  "Don’t share personal information or server details publicly. Use private channels for sensitive discussions.",
              },
            ].map((guideline, i) => (
              <div key={i} className="rounded-lg border border-border/50 bg-card/30 p-6 hover:border-primary/30 transition-colors">
                <h3 className="text-lg font-semibold mb-2">{guideline.title}</h3>
                <p className="text-foreground/70">{guideline.content}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  )
}