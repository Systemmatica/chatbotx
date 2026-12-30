// @vitest-environment node

import { describe, expect, test, vi } from "vitest"
import { publicRouter } from "@/routers/public"

// Only route metadata is read, so keep the router import free of side effects
// (same stubs as public-spec-operations.test.ts).
vi.mock("@/middlewares/auth", () => ({
  authMiddleware: vi.fn(),
  workspaceAuthorizedMidddleware: vi.fn(),
}))

vi.mock("@chatbotx.io/database/client", () => {
  const proxy: unknown = new Proxy(() => proxy, { get: () => proxy })
  return { db: proxy, sql: proxy }
})

// External scripts call these token routes. Upstream serves some of them and
// the fork keeps the rest (features/*/api/public-fork.ts); a merge must not
// drop any method + path. The list is every token route of the last v1.4 build;
// `{}` stands for a path parameter, whose name may change.
const LEGACY_ROUTES = [
  "GET /v1/ai-agents",
  "GET /v1/analytics/contacts/by-dimension",
  "GET /v1/analytics/contacts/per-day",
  "GET /v1/analytics/contacts/summary",
  "GET /v1/analytics/messages/by-sender",
  "GET /v1/analytics/tags",
  "GET /v1/bot-fields",
  "POST /v1/bot-fields",
  "PUT /v1/bot-fields",
  "PUT /v1/bot-fields/bulk-update",
  "DELETE /v1/bot-fields/{}",
  "GET /v1/bot-fields/{}",
  "PUT /v1/bot-fields/{}",
  "GET /v1/broadcasts",
  "POST /v1/broadcasts",
  "GET /v1/broadcasts/{}",
  "PATCH /v1/broadcasts/{}",
  "GET /v1/broadcasts/{}/audience",
  "POST /v1/broadcasts/{}/cancel",
  "PUT /v1/broadcasts/{}/schedule",
  "GET /v1/broadcasts/{}/stats",
  "GET /v1/channels",
  "POST /v1/channels/api/delivery-status",
  "GET /v1/channels/api/me",
  "POST /v1/channels/api/messages",
  "POST /v1/channels/api/read",
  "POST /v1/channels/api/typing",
  "GET /v1/contacts",
  "POST /v1/contacts",
  "GET /v1/contacts/find-by-custom-field",
  "POST /v1/contacts/import",
  "DELETE /v1/contacts/{}",
  "GET /v1/contacts/{}",
  "PUT /v1/contacts/{}",
  "POST /v1/contacts/{}/auto-replies",
  "POST /v1/contacts/{}/block",
  "DELETE /v1/contacts/{}/custom-fields",
  "GET /v1/contacts/{}/custom-fields",
  "PUT /v1/contacts/{}/custom-fields",
  "DELETE /v1/contacts/{}/custom-fields/{}",
  "GET /v1/contacts/{}/custom-fields/{}",
  "POST /v1/contacts/{}/custom-fields/{}",
  "POST /v1/contacts/{}/flows",
  "GET /v1/contacts/{}/messages",
  "POST /v1/contacts/{}/messages",
  "GET /v1/contacts/{}/messages/{}",
  "GET /v1/contacts/{}/sequences",
  "POST /v1/contacts/{}/sequences",
  "DELETE /v1/contacts/{}/sequences/{}",
  "DELETE /v1/contacts/{}/tags",
  "GET /v1/contacts/{}/tags",
  "POST /v1/contacts/{}/tags",
  "POST /v1/contacts/{}/unblock",
  "POST /v1/contacts/{}/upsert",
  "GET /v1/conversations",
  "GET /v1/custom-fields",
  "POST /v1/custom-fields",
  "DELETE /v1/custom-fields/{}",
  "GET /v1/custom-fields/{}",
  "PUT /v1/custom-fields/{}",
  "GET /v1/error-logs",
  "GET /v1/external-webhooks",
  "POST /v1/external-webhooks",
  "DELETE /v1/external-webhooks/{}",
  "GET /v1/flows",
  "POST /v1/flows",
  "POST /v1/flows/import",
  "DELETE /v1/flows/{}",
  "GET /v1/flows/{}",
  "PATCH /v1/flows/{}",
  "PUT /v1/flows/{}/draft",
  "GET /v1/flows/{}/export",
  "PUT /v1/flows/{}/folder",
  "POST /v1/flows/{}/publish",
  "GET /v1/flows/{}/stats",
  "GET /v1/folders",
  "POST /v1/folders",
  "POST /v1/folders/move",
  "DELETE /v1/folders/{}",
  "PATCH /v1/folders/{}",
  "GET /v1/inboxes",
  "GET /v1/integrations",
  "GET /v1/keywords",
  "GET /v1/members",
  "GET /v1/members/{}",
  "GET /v1/ref-links",
  "POST /v1/ref-links",
  "DELETE /v1/ref-links/{}",
  "GET /v1/ref-links/{}",
  "PATCH /v1/ref-links/{}",
  "GET /v1/ref-links/{}/contacts",
  "GET /v1/ref-links/{}/stats",
  "GET /v1/saved-replies",
  "GET /v1/sequences",
  "POST /v1/sequences",
  "DELETE /v1/sequences/{}",
  "GET /v1/sequences/{}",
  "PATCH /v1/sequences/{}",
  "POST /v1/sequences/{}/steps",
  "DELETE /v1/sequences/{}/steps/{}",
  "PUT /v1/sequences/{}/steps/{}",
  "GET /v1/tags",
  "POST /v1/tags",
  "DELETE /v1/tags/{}",
  "GET /v1/tags/{}",
  "PUT /v1/tags/{}",
  "GET /v1/teams",
  "GET /v1/template-messages",
  "GET /v1/triggers",
  "POST /v1/triggers",
  "DELETE /v1/triggers/{}",
  "GET /v1/triggers/{}",
  "PATCH /v1/triggers/{}",
  "PUT /v1/triggers/{}/rules",
  "GET /v1/triggers/{}/stats",
  "GET /v1/webhooks",
  "POST /v1/webhooks",
  "DELETE /v1/webhooks/{}",
  "GET /v1/workspaces",
]

const PATH_PARAM = /\{[^}]+\}/g

type Route = { method?: string; path?: string }

const collectRoutes = (node: unknown, found: Set<string>): Set<string> => {
  if (!node || (typeof node !== "object" && typeof node !== "function")) {
    return found
  }
  const route = (node as { "~orpc"?: { route?: Route } })["~orpc"]?.route
  if (route) {
    found.add(`${route.method} ${route.path?.replace(PATH_PARAM, "{}")}`)
    return found
  }
  for (const child of Object.values(node)) {
    collectRoutes(child, found)
  }
  return found
}

describe("legacy public API routes", () => {
  const registered = collectRoutes(publicRouter, new Set())

  test.each(LEGACY_ROUTES)("%s is registered", (route) => {
    expect(registered).toContain(route)
  })
})
