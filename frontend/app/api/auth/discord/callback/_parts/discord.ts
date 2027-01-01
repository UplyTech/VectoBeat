/** Asks Discord who it is. */
import { DISCORD_CLIENT_ID } from "@/lib/config"
import { persistUserProfile } from "@/lib/db"
import { apiClient } from "@/lib/api-client"
import { verifiedDiscordEmail } from "@/lib/discord-email"
import { readGuilds } from "@/lib/guild-rights"

/** Changes the code for the data of the account and keeps the profile. */
export const askDiscord = async (code: string, redirectTarget: string, verifier: string) => {
  const tokenData = await apiClient<any>("https://discord.com/api/oauth2/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
        client_id: DISCORD_CLIENT_ID,
        client_secret: process.env.DISCORD_CLIENT_SECRET || "",
        code,
        grant_type: "authorization_code",
        redirect_uri: redirectTarget,
        code_verifier: verifier,
      }),
  })

  const userData = await apiClient<any>("https://discord.com/api/users/@me", {
    headers: {
      Authorization: `Bearer ${tokenData.access_token}`,
    },
  })

  const guilds = readGuilds(
    await apiClient<unknown>("https://discord.com/api/users/@me/guilds", {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
      },
    }),
  )

  // Only a Discord-verified email is stored or passed on.
  const email = verifiedDiscordEmail(userData)

  // Persist user profile and guilds
  await persistUserProfile({
    id: userData.id,
    username: userData.username,
    displayName: userData.global_name || userData.username,
    discriminator: userData.discriminator,
    email,
    phone: userData.phone || null,
    avatar: userData.avatar,
    avatarUrl: userData.avatar
      ? `https://cdn.discordapp.com/avatars/${userData.id}/${userData.avatar}.${userData.avatar.startsWith("a_") ? "gif" : "png"}`
      : null,
    guilds,
    guildsAt: new Date().toISOString(),
  })

  return { token: tokenData.access_token as string, userData }
}
