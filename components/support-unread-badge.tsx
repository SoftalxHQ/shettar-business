"use client"

import { useEffect, useRef, useState } from "react"
import { api } from "@/lib/api-client"
import {
  shouldRefreshSupportStats,
  subscribeSupportUserFeed,
  type SupportCableEvent,
} from "@/lib/support-cable"

interface SupportStats {
  unread?: number
}

let statsInflight: Promise<number> | null = null
let statsCached: { at: number; unread: number } | null = null
const STATS_TTL_MS = 4_000

function fetchSupportUnread(force = false): Promise<number> {
  if (!force && statsCached && Date.now() - statsCached.at < STATS_TTL_MS) {
    return Promise.resolve(statsCached.unread)
  }
  if (statsInflight) return statsInflight
  statsInflight = api
    .getBusinessData<SupportStats>("/api/v1/support_tickets/stats")
    .then((stats) => {
      const unread = stats.unread ?? 0
      statsCached = { at: Date.now(), unread }
      return unread
    })
    .finally(() => {
      statsInflight = null
    })
  return statsInflight
}

/** Unread support-message count pill for the sidebar Support nav item. */
export function SupportUnreadBadge() {
  const [unread, setUnread] = useState(0)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    let cancelled = false

    const fetchUnread = async (force = false) => {
      try {
        const next = await fetchSupportUnread(force)
        if (!cancelled) setUnread(next)
      } catch {
        /* keep the previous count on transient failures */
      }
    }

    const scheduleFetch = () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
      debounceRef.current = setTimeout(() => {
        void fetchUnread(true)
      }, 300)
    }

    void fetchUnread()

    const subscription = subscribeSupportUserFeed((event: SupportCableEvent) => {
      if (shouldRefreshSupportStats(event)) scheduleFetch()
    })

    return () => {
      cancelled = true
      if (debounceRef.current) clearTimeout(debounceRef.current)
      subscription.unsubscribe()
    }
  }, [])

  if (unread <= 0) return null

  return (
    <span className="ml-auto min-w-5 h-5 px-1.5 rounded-full bg-red-500 text-white text-xs font-bold flex items-center justify-center">
      {unread > 9 ? "9+" : unread}
    </span>
  )
}
