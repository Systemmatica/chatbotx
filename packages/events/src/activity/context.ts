import { AsyncLocalStorage } from "node:async_hooks"
import type { ContactEventActor } from "@chatbotx.io/database/repositories"

/**
 * Who is performing the current request, for the contact activity log. The
 * builder sets it once per authenticated request (server action / oRPC
 * middleware), so every tag, field or assignment change made in that request
 * is attributed without threading a user id through each call site. Without
 * a context (worker jobs, channel webhooks) the change is the bot's.
 */
const activityActorStorage = new AsyncLocalStorage<ContactEventActor>()

const BOT_ACTOR: ContactEventActor = { type: "bot" }

export function runWithActivityActor<T>(
  actor: ContactEventActor,
  callback: () => T,
): T {
  return activityActorStorage.run(actor, callback)
}

export function getActivityActor(): ContactEventActor {
  return activityActorStorage.getStore() ?? BOT_ACTOR
}
