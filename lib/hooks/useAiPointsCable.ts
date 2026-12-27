"use client"

import { useEffect, useRef } from "react"
import { getAuthToken } from "@/lib/storage"
import { isUsableJwt, openCableWebSocket } from "@/lib/cable"
import { emitAiPointsBalanceChanged, type AiPointsBalance } from "@/lib/ai-points-api"

type Handler = (balance: AiPointsBalance) => void

export function useAiPointsCable(businessId: string | null, enabled = true, onUpdate?: Handler) {
  const onUpdateRef = useRef(onUpdate)
  onUpdateRef.current = onUpdate

  useEffect(() => {
    if (!enabled || !businessId || typeof window === "undefined") return

    const token = getAuthToken()
    if (!isUsableJwt(token)) return

    const identifier = JSON.stringify({
      channel: "AiPointsChannel",
      business_id: businessId,
    })

    const ws = openCableWebSocket(token)

    ws.onopen = () => {
      ws.send(JSON.stringify({ command: "subscribe", identifier }))
    }

    ws.onmessage = (ev) => {
      try {
        const frame = JSON.parse(ev.data as string)
        if (frame.type !== "message" || !frame.message) return
        const data = frame.message
        if (data.event !== "ai_points_updated" || !data.ai_points) return
        const balance = data.ai_points as AiPointsBalance
        emitAiPointsBalanceChanged(balance)
        onUpdateRef.current?.(balance)
      } catch {
        /* ignore */
      }
    }

    return () => {
      ws.close()
    }
  }, [businessId, enabled])
}
