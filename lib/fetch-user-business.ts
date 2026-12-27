const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000").replace(/\/$/, "")
const AUTH_TOKEN_KEY = "shettar_auth_token"
const TTL_MS = 15_000

type CacheEntry = { at: number; data: Record<string, unknown> }

const cache = new Map<string, CacheEntry>()
const inflight = new Map<string, Promise<Record<string, unknown>>>()

function authHeaders(): HeadersInit {
  const token = typeof window !== "undefined" ? localStorage.getItem(AUTH_TOKEN_KEY) : null
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

function unwrap(data: Record<string, unknown>): Record<string, unknown> {
  const nested = data.business
  if (nested && typeof nested === "object" && !Array.isArray(nested)) {
    return nested as Record<string, unknown>
  }
  return data
}

/** One in-flight GET /user_businesses/:id shared by sidebar logo, verification, and agreement. */
export async function fetchUserBusinessShow(businessId: string): Promise<Record<string, unknown>> {
  const cached = cache.get(businessId)
  if (cached && Date.now() - cached.at < TTL_MS) return cached.data

  const pending = inflight.get(businessId)
  if (pending) return pending

  const promise = (async () => {
    const res = await fetch(`${API_URL}/api/v1/user_businesses/${businessId}?slim=1`, {
      headers: {
        ...authHeaders(),
        "X-Business-Id": businessId,
      },
    })
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>
    if (!res.ok) {
      throw new Error(
        (typeof data.error === "string" && data.error) ||
          (typeof data.message === "string" && data.message) ||
          "Failed to load business"
      )
    }
    const unwrapped = unwrap(data)
    cache.set(businessId, { at: Date.now(), data: unwrapped })
    return unwrapped
  })().finally(() => {
    inflight.delete(businessId)
  })

  inflight.set(businessId, promise)
  return promise
}

export function invalidateUserBusinessShow(businessId?: string | null) {
  if (businessId) {
    cache.delete(businessId)
    inflight.delete(businessId)
    return
  }
  cache.clear()
  inflight.clear()
}
