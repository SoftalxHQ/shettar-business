"use client"

import { useEffect } from "react"
import { applyBusinessTheme, loadAndApplyBusinessTheme } from "@/lib/business-theme"

export function BusinessThemeApplier({ businessId }: { businessId: string | null }) {
  useEffect(() => {
    if (!businessId) {
      applyBusinessTheme(null)
      return
    }
    void loadAndApplyBusinessTheme(businessId).catch(() => {
      /* keep cached theme if the show request fails */
    })
  }, [businessId])

  return null
}
