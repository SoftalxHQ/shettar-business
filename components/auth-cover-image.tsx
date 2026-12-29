"use client"

import { useEffect, useMemo } from "react"
import { applyCachedBusinessTheme, readCachedBusinessTheme } from "@/lib/business-theme"

export const DEFAULT_AUTH_COVER_IMAGE =
  "https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&q=80&w=1920"

function cssUrl(value: string) {
  return value.replace(/["')]/g, "")
}

export function AuthCoverImage({ businessId }: { businessId?: string | null }) {
  const id = (businessId || "").trim()

  useEffect(() => {
    if (id) applyCachedBusinessTheme(id)
  }, [id])

  const src = useMemo(() => {
    if (!id) return DEFAULT_AUTH_COVER_IMAGE
    return readCachedBusinessTheme(id)?.authBackgroundImageUrl || DEFAULT_AUTH_COVER_IMAGE
  }, [id])

  return (
    <div
      className="absolute inset-0 bg-cover bg-center"
      style={{ backgroundImage: `url("${cssUrl(src)}")` }}
    />
  )
}
