import { getAuthToken } from "@/lib/storage"
import { isUsableJwt, openCableWebSocket } from "@/lib/cable"

export type SubscriptionCableEvent = {
  event: string
  business_id: string
  subscription?: Record<string, unknown>
  at?: string
}

type Handler = (event: SubscriptionCableEvent) => void

let sharedSocket: WebSocket | null = null
let sharedBusinessId: string | null = null
let sharedToken: string | null = null
const eventHandlers = new Set<Handler>()

function notifyHandlers(event: SubscriptionCableEvent) {
  eventHandlers.forEach((handler) => {
    try {
      handler(event)
    } catch {
      /* ignore */
    }
  })
}

function teardownSocket() {
  if (!sharedSocket) return
  const ws = sharedSocket
  const businessId = sharedBusinessId
  sharedSocket = null
  sharedBusinessId = null
  if (businessId) {
    try {
      const identifier = JSON.stringify({
        channel: "BusinessSubscriptionChannel",
        business_id: businessId,
      })
      ws.send(JSON.stringify({ command: "unsubscribe", identifier }))
    } catch {
      /* */
    }
  }
  try {
    ws.close()
  } catch {
    /* */
  }
}

function ensureSocket(businessId: string) {
  const token = getAuthToken()
  if (!isUsableJwt(token) || !businessId) return

  if (
    sharedSocket &&
    sharedBusinessId === businessId &&
    sharedToken === token &&
    (sharedSocket.readyState === WebSocket.OPEN || sharedSocket.readyState === WebSocket.CONNECTING)
  ) {
    return
  }

  teardownSocket()
  sharedBusinessId = businessId
  sharedToken = token

  const identifier = JSON.stringify({
    channel: "BusinessSubscriptionChannel",
    business_id: businessId,
  })

  const ws = openCableWebSocket(token)
  sharedSocket = ws

  ws.onopen = () => {
    ws.send(JSON.stringify({ command: "subscribe", identifier }))
  }

  ws.onmessage = (ev) => {
    try {
      const data = JSON.parse(ev.data as string)
      if (data.type === "ping" || data.type === "confirm_subscription") return
      if (data.message && typeof data.message === "object") {
        notifyHandlers(data.message as SubscriptionCableEvent)
      }
    } catch {
      /* ignore malformed frames */
    }
  }

  ws.onclose = () => {
    if (sharedSocket !== ws) return
    sharedSocket = null
    if (eventHandlers.size > 0 && getAuthToken() === sharedToken && sharedBusinessId) {
      window.setTimeout(() => {
        if (eventHandlers.size > 0 && sharedBusinessId) ensureSocket(sharedBusinessId)
      }, 3000)
    }
  }
}

export function subscribeBusinessSubscriptionChannel(businessId: string, handler: Handler) {
  eventHandlers.add(handler)
  ensureSocket(businessId)
  return () => {
    eventHandlers.delete(handler)
    if (eventHandlers.size === 0) teardownSocket()
  }
}
