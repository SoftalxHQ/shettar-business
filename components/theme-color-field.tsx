"use client"

import { useEffect, useState } from "react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { hexToRgb, parseThemeColor } from "@/lib/business-theme"

export function ThemeColorField({
  id,
  label,
  hint,
  value,
  onChange,
}: {
  id: string
  label: string
  hint?: string
  value: string
  onChange: (hex: string) => void
}) {
  const hex = parseThemeColor(value) || "#000000"
  const [text, setText] = useState(hex)

  useEffect(() => {
    setText(hex)
  }, [hex])

  const commit = (raw: string) => {
    const parsed = parseThemeColor(raw)
    if (parsed) {
      onChange(parsed)
      setText(parsed)
      return
    }
    setText(hex)
  }

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-xs text-slate-600">
        {label}
      </Label>
      <div className="flex items-center gap-2">
        <input
          id={`${id}-swatch`}
          type="color"
          value={hex}
          onChange={(e) => {
            const parsed = parseThemeColor(e.target.value)
            if (parsed) onChange(parsed)
          }}
          className="h-9 w-11 cursor-pointer rounded-md border border-slate-200 bg-white p-0.5"
        />
        <Input
          id={id}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onBlur={(e) => commit(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault()
              commit(text)
            }
          }}
          placeholder="#6366f1 or rgb(99, 102, 241)"
          className="h-9 flex-1 rounded-lg border-slate-200 font-mono text-xs"
        />
      </div>
      <p className="text-[11px] text-slate-500">
        {hint ? `${hint} ` : ""}
        RGB {hexToRgb(hex)}
      </p>
    </div>
  )
}
