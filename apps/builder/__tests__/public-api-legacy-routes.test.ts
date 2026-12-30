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
// drop any method + path.
const LEGACY_ROUTES = [
  "GET /v1/analytics/contacts/by-dimension",
  "GET /v1/analytics/contacts/per-day",
  "GET /v1/analytics/contacts/summary",
  "GET /v1/analytics/messages/by-sender",
  "GET /v1/analytics/tags",
  "GET /v1/broadcasts",
  "POST /v1/broadcasts",
  "PATCH /v1/broadcasts/{idOrName}",
  "POST /v1/broadcasts/{idOrName}/cancel",
  "PUT /v1/broadcasts/{idOrName}/schedule",
  "GET /v1/broadcasts/{idOrName}/stats",
  "GET /v1/contacts/{identifier}/sequences",
  "POST /v1/contacts/{identifier}/sequences",
  "DELETE /v1/contacts/{identifier}/sequences/{sequenceId}",
  "GET /v1/flows",
  "POST /v1/flows",
  "POST /v1/flows/import",
  "GET /v1/flows/{id}",
  "PATCH /v1/flows/{id}",
  "DELETE /v1/flows/{id}",
  "PUT /v1/flows/{id}/draft",
  "GET /v1/flows/{id}/export",
  "PUT /v1/flows/{id}/folder",
  "POST /v1/flows/{id}/publish",
  "GET /v1/flows/{id}/stats",
  "GET /v1/folders",
  "POST /v1/folders",
  "POST /v1/folders/move",
  "PATCH /v1/folders/{id}",
  "DELETE /v1/folders/{id}",
  "GET /v1/ref-links",
  "POST /v1/ref-links",
  "GET /v1/ref-links/{id}",
  "PATCH /v1/ref-links/{id}",
  "DELETE /v1/ref-links/{id}",
  "GET /v1/ref-links/{id}/contacts",
  "GET /v1/ref-links/{id}/stats",
  "GET /v1/sequences",
  "POST /v1/sequences",
  "GET /v1/sequences/{id}",
  "POST /v1/sequences/{id}/steps",
  "PUT /v1/sequences/{id}/steps/{stepId}",
  "DELETE /v1/sequences/{id}/steps/{stepId}",
  "GET /v1/teams",
  "GET /v1/triggers",
  "POST /v1/triggers",
  "GET /v1/triggers/{id}",
  "PATCH /v1/triggers/{id}",
  "DELETE /v1/triggers/{id}",
  "PUT /v1/triggers/{id}/rules",
  "GET /v1/triggers/{id}/stats",
]

type Route = { method?: string; path?: string }

const collectRoutes = (node: unknown, found: Set<string>): Set<string> => {
  if (!node || (typeof node !== "object" && typeof node !== "function")) {
    return found
  }
  const route = (node as { "~orpc"?: { route?: Route } })["~orpc"]?.route
  if (route) {
    found.add(`${route.method} ${route.path}`)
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
