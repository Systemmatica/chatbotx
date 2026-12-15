type FreshMessage = {
  id: string
  createdAt: Date | string
  text?: string | null
  messageType: string
  sourceId?: string | null
  sendError?: string | null
  clientId?: string | null
}

/**
 * Merges a refetched page of messages into the open chat: unknown ids are
 * added in time order, known ones take the server copy (edits, read ticks).
 * A message typed here and not yet confirmed by realtime is replaced by its
 * server copy instead of being shown twice.
 */
export const mergeFreshMessages = <M extends FreshMessage>(
  current: M[],
  fresh: M[],
): M[] => {
  const byId = new Map(current.map((m, i) => [m.id, i]))
  const result = [...current]
  let changed = false
  for (const message of fresh) {
    const index = byId.get(message.id)
    if (index !== undefined) {
      const local = result[index]
      if (JSON.stringify(local) !== JSON.stringify({ ...local, ...message })) {
        result[index] = {
          ...local,
          ...message,
          sendError: message.sendError ?? local.sendError,
        }
        changed = true
      }
      continue
    }
    const pending = result.findIndex(
      (m) =>
        m.clientId &&
        !m.sourceId &&
        m.messageType === "outgoing" &&
        m.text === message.text &&
        !fresh.some((f) => f.id === m.id),
    )
    if (message.messageType === "outgoing" && pending > -1) {
      result[pending] = { ...message, clientId: result[pending].clientId }
    } else {
      result.push(message)
    }
    changed = true
  }
  if (!changed) {
    return current
  }
  return result.sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  )
}
