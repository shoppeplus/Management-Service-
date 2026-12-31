export function cleanAvatarUrl(value) {
  const raw = typeof value === 'string' ? value.trim() : ''
  if (!raw || raw.length > 2000) return ''
  try {
    const parsed = new URL(raw)
    return parsed.protocol === 'https:' ? parsed.href : ''
  } catch {
    return ''
  }
}

export async function attachParticipantAvatars(graphApi, pageAccessToken, messages) {
  const avatarByParticipant = new Map()
  const participantIds = [...new Set(messages.map((item) => item.participantId))].slice(0, 30)
  await Promise.all(
    participantIds.map(async (participantId) => {
      try {
        const profile = await graphApi.requestGraph(participantId, pageAccessToken, {
          params: { fields: 'profile_pic' },
          timeoutMs: 4000,
        })
        const avatarUrl = cleanAvatarUrl(profile?.profile_pic)
        if (avatarUrl) avatarByParticipant.set(participantId, avatarUrl)
      } catch {
        // Optional profile picture lookup; fall back cleanly to initials.
      }
    }),
  )
  for (const item of messages) {
    const avatarUrl = avatarByParticipant.get(item.participantId)
    if (avatarUrl) item.participantAvatarUrl = avatarUrl
  }
}
