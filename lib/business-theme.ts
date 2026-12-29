import { fetchUserBusinessShow } from "@/lib/fetch-user-business"

export const DEFAULT_BUSINESS_THEME = {
  primary: "#6366f1",
  secondary: "#eef2ff",
  background: "#ffffff",
} as const

export type BusinessThemeColors = {
  primary: string
  secondary: string
  background: string
}

export type BusinessTheme = BusinessThemeColors & {
  backgroundImageUrl?: string | null
  authBackgroundImageUrl?: string | null
}

const cachePrefix = "shettar_biz_theme_"

function storageKey(businessId: string) {
  return `${cachePrefix}${businessId}`
}

export function parseThemeColor(value: string): string | null {
  const raw = value.trim()
  if (!raw) return null
  if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(raw)) {
    const hex = raw.slice(1)
    if (hex.length === 3) {
      return `#${hex
        .split("")
        .map((c) => c + c)
        .join("")
        .toLowerCase()}`
    }
    return `#${hex.toLowerCase()}`
  }
  const rgb = raw.match(/^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*[\d.]+)?\s*\)$/i)
  if (!rgb) return null
  const [r, g, b] = rgb.slice(1, 4).map((n) => Number(n))
  if ([r, g, b].some((n) => n < 0 || n > 255)) return null
  return `#${[r, g, b].map((n) => n.toString(16).padStart(2, "0")).join("")}`
}

export function hexToRgb(hex: string): string {
  const parsed = parseThemeColor(hex)
  if (!parsed) return ""
  const n = parsed.slice(1)
  const r = parseInt(n.slice(0, 2), 16)
  const g = parseInt(n.slice(2, 4), 16)
  const b = parseInt(n.slice(4, 6), 16)
  return `rgb(${r}, ${g}, ${b})`
}

function luminance(hex: string): number {
  const parsed = parseThemeColor(hex)
  if (!parsed) return 1
  const n = parsed.slice(1)
  const toLin = (c: number) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  const r = toLin(parseInt(n.slice(0, 2), 16))
  const g = toLin(parseInt(n.slice(2, 4), 16))
  const b = toLin(parseInt(n.slice(4, 6), 16))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrastForeground(hex: string): string {
  return luminance(hex) > 0.45 ? "#0f172a" : "#ffffff"
}

export function isDefaultBusinessTheme(theme: BusinessTheme): boolean {
  return (
    parseThemeColor(theme.primary) === DEFAULT_BUSINESS_THEME.primary &&
    parseThemeColor(theme.secondary) === DEFAULT_BUSINESS_THEME.secondary &&
    parseThemeColor(theme.background) === DEFAULT_BUSINESS_THEME.background &&
    !theme.backgroundImageUrl &&
    !theme.authBackgroundImageUrl
  )
}

export function themeFromBusinessPayload(data: Record<string, unknown> | null | undefined): BusinessTheme {
  const raw = data?.ui_theme
  const colors = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}
  const image = typeof data?.theme_background_url === "string" ? data.theme_background_url : null
  const authImage = typeof data?.theme_auth_background_url === "string" ? data.theme_auth_background_url : null
  return {
    primary: parseThemeColor(String(colors.primary || "")) || DEFAULT_BUSINESS_THEME.primary,
    secondary: parseThemeColor(String(colors.secondary || "")) || DEFAULT_BUSINESS_THEME.secondary,
    background: parseThemeColor(String(colors.background || "")) || DEFAULT_BUSINESS_THEME.background,
    backgroundImageUrl: image,
    authBackgroundImageUrl: authImage,
  }
}

export function readCachedBusinessTheme(businessId: string): BusinessTheme | null {
  if (typeof window === "undefined") return null
  try {
    const raw = window.localStorage.getItem(storageKey(businessId))
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<BusinessTheme>
    return {
      primary: parseThemeColor(String(parsed.primary || "")) || DEFAULT_BUSINESS_THEME.primary,
      secondary: parseThemeColor(String(parsed.secondary || "")) || DEFAULT_BUSINESS_THEME.secondary,
      background: parseThemeColor(String(parsed.background || "")) || DEFAULT_BUSINESS_THEME.background,
      backgroundImageUrl: parsed.backgroundImageUrl || null,
      authBackgroundImageUrl: parsed.authBackgroundImageUrl || null,
    }
  } catch {
    return null
  }
}

export function writeCachedBusinessTheme(businessId: string, theme: BusinessTheme) {
  if (typeof window === "undefined") return
  try {
    if (isDefaultBusinessTheme(theme)) {
      window.localStorage.removeItem(storageKey(businessId))
      return
    }
    window.localStorage.setItem(
      storageKey(businessId),
      JSON.stringify({
        primary: theme.primary,
        secondary: theme.secondary,
        background: theme.background,
        backgroundImageUrl: theme.backgroundImageUrl || null,
        authBackgroundImageUrl: theme.authBackgroundImageUrl || null,
      })
    )
  } catch {
    /* quota / private mode */
  }
}

export function clearCachedBusinessTheme(businessId: string) {
  if (typeof window === "undefined") return
  try {
    window.localStorage.removeItem(storageKey(businessId))
  } catch {
    /* ignore */
  }
}

/** Host + path only — S3/ActiveStorage signatures change on every API response. */
function stableMediaKey(url: string | null | undefined): string {
  if (!url) return ""
  try {
    const parsed = new URL(url)
    return `${parsed.host}${parsed.pathname}`
  } catch {
    return url.split("?")[0]
  }
}

function reuseCachedMediaUrl(cached: string | null | undefined, next: string | null | undefined): string | null {
  if (!next) return null
  if (cached && stableMediaKey(cached) === stableMediaKey(next)) return cached
  return next
}

function setVar(el: HTMLElement, name: string, value: string) {
  if (el.style.getPropertyValue(name) === value) return
  el.style.setProperty(name, value)
}

function clearVar(el: HTMLElement, name: string) {
  el.style.removeProperty(name)
}

export function applyBusinessTheme(theme: BusinessTheme | null) {
  if (typeof document === "undefined") return
  const root = document.documentElement
  if (!theme || isDefaultBusinessTheme(theme)) {
    root.removeAttribute("data-business-theme")
    ;[
      "--primary",
      "--primary-foreground",
      "--secondary",
      "--secondary-foreground",
      "--background",
      "--ring",
      "--sidebar-primary",
      "--sidebar-primary-foreground",
      "--color-primary",
      "--color-secondary",
      "--color-secondary-foreground",
      "--color-ring",
      "--color-sidebar-primary",
      "--app-shell-bg",
      "--app-shell-image",
    ].forEach((name) => clearVar(root, name))
    root.style.removeProperty("accent-color")
    return
  }

  const primaryFg = contrastForeground(theme.primary)
  const secondaryFg = contrastForeground(theme.secondary)
  root.setAttribute("data-business-theme", "custom")
  setVar(root, "--primary", theme.primary)
  setVar(root, "--primary-foreground", primaryFg)
  setVar(root, "--secondary", theme.secondary)
  setVar(root, "--secondary-foreground", secondaryFg)
  setVar(root, "--background", theme.background)
  setVar(root, "--ring", theme.primary)
  setVar(root, "--sidebar-primary", theme.primary)
  setVar(root, "--sidebar-primary-foreground", primaryFg)
  setVar(root, "--color-primary", theme.primary)
  setVar(root, "--color-secondary", theme.secondary)
  setVar(root, "--color-secondary-foreground", secondaryFg)
  setVar(root, "--color-ring", theme.primary)
  setVar(root, "--color-sidebar-primary", theme.primary)
  root.style.setProperty("accent-color", theme.primary)
  setVar(root, "--app-shell-bg", theme.background)
  if (theme.backgroundImageUrl) {
    const wash = `color-mix(in srgb, ${theme.background} 78%, transparent)`
    setVar(
      root,
      "--app-shell-image",
      `linear-gradient(${wash}, ${wash}), url("${theme.backgroundImageUrl}")`
    )
  } else {
    clearVar(root, "--app-shell-image")
  }
}

export function applyCachedBusinessTheme(businessId: string) {
  applyBusinessTheme(readCachedBusinessTheme(businessId))
}

function themesEqual(a: BusinessTheme, b: BusinessTheme): boolean {
  return (
    a.primary === b.primary &&
    a.secondary === b.secondary &&
    a.background === b.background &&
    stableMediaKey(a.backgroundImageUrl) === stableMediaKey(b.backgroundImageUrl) &&
    stableMediaKey(a.authBackgroundImageUrl) === stableMediaKey(b.authBackgroundImageUrl)
  )
}

function withStableMediaUrls(cached: BusinessTheme | null, server: BusinessTheme): BusinessTheme {
  if (!cached) return server
  return {
    ...server,
    backgroundImageUrl: reuseCachedMediaUrl(cached.backgroundImageUrl, server.backgroundImageUrl),
    authBackgroundImageUrl: reuseCachedMediaUrl(cached.authBackgroundImageUrl, server.authBackgroundImageUrl),
  }
}

export function persistAndApplyBusinessTheme(businessId: string, theme: BusinessTheme) {
  applyBusinessTheme(theme)
  writeCachedBusinessTheme(businessId, theme)
}

export function syncBusinessThemeFromServer(businessId: string, data: Record<string, unknown>) {
  const serverTheme = withStableMediaUrls(readCachedBusinessTheme(businessId), themeFromBusinessPayload(data))
  const cached = readCachedBusinessTheme(businessId)
  if (cached && themesEqual(cached, serverTheme)) return
  persistAndApplyBusinessTheme(businessId, serverTheme)
}

export async function loadAndApplyBusinessTheme(businessId: string) {
  applyCachedBusinessTheme(businessId)
  const data = await fetchUserBusinessShow(businessId)
  syncBusinessThemeFromServer(businessId, data)
}
