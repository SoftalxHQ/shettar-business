"use client"

import { useEffect, useRef } from "react"
import { useAppDispatch } from "@/lib/store/hooks"
import { applyRealtimeUpdate } from "@/lib/store/slices/adsSlice"
import { getAuthToken } from "@/lib/storage"
import { isUsableJwt, openCableWebSocket } from "@/lib/cable"

type AdsBalancePayload = {
  ads_balance: number
  lifetime_spend: number
}

export function useAdAnalyticsCable(
  businessId: string | null,
  enabled = true,
  onBalance?: (data: AdsBalancePayload) => void
) {
  const dispatch = useAppDispatch()
  const wsRef = useRef<WebSocket | null>(null)
  const onBalanceRef = useRef(onBalance)
  onBalanceRef.current = onBalance

  useEffect(() => {
    if (!enabled || !businessId || typeof window === "undefined") return

    const token = getAuthToken()
    if (!isUsableJwt(token)) return

    const ws = openCableWebSocket(token)
    wsRef.current = ws

    const identifier = JSON.stringify({
      channel: "AdAnalyticsChannel",
      business_id: businessId,
    })

    ws.onopen = () => {
      ws.send(JSON.stringify({ command: "subscribe", identifier }))
    }

    ws.onmessage = (ev) => {
      try {
        const frame = JSON.parse(ev.data as string)
        if (frame.type !== "message" || !frame.message) return
        const data = frame.message
        if (data.event === "ads_balance_updated") {
          dispatch(
            applyRealtimeUpdate({
              ads_balance: data.ads_balance,
              lifetime_spend: data.lifetime_spend,
            })
          )
          onBalanceRef.current?.({
            ads_balance: data.ads_balance,
            lifetime_spend: data.lifetime_spend,
          })
        }
        if (data.event === "stats_updated" && data.campaign_id) {
          dispatch(
            applyRealtimeUpdate({
              campaignId: data.campaign_id,
              impressions: data.impressions,
              clicks: data.clicks,
              spend: data.spend,
              roas: data.roas,
              ads_balance: data.ads_balance,
              lifetime_spend: data.lifetime_spend,
            })
          )
        }
        if (data.event === "booking_attributed" && data.campaign_id) {
          dispatch(
            applyRealtimeUpdate({
              campaignId: data.campaign_id,
              roas: data.roas,
            })
          )
        }
      } catch {
        /* ignore */
      }
    }

    return () => {
      ws.close()
      wsRef.current = null
    }
  }, [businessId, dispatch, enabled])
}
