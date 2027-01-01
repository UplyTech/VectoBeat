/** Address of the public profile. */

export const shareUrlOf = ({ profileSettings, profileMeta, formData }: {
  profileSettings: { displayName: string; headline: string; bio: string; location: string; website: string; handle: string; }
  profileMeta: { username: string; displayName: string; avatarUrl: string | null; }
  formData: { email: string; username: string; phone: string; discordId: string; }
}) => {
  const profileShareSlug = (profileSettings.handle || profileMeta.username || formData.discordId || "").trim()
  const profileShareBase =
    typeof window !== "undefined"
      ? window.location.origin
      : process.env.NEXT_PUBLIC_URL || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000")
  const profileShareUrl = profileShareSlug
    ? `${profileShareBase.replace(/\/$/, "")}/profile/${profileShareSlug}`
    : ""

  return profileShareUrl
}
