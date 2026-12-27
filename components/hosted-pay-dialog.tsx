"use client"

import { useEffect, useMemo, useState } from "react"
import { Copy, Monitor, Share2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { LoadingSpinner } from "@/components/ui/loading-spinner"
import {
  paymentLinkForCheckout,
  paymentQrSvg,
  type HostedCheckoutInit,
} from "@/lib/subscription-checkout"
import { unlockNotificationAudio } from "@/lib/notification-sound"

type HostedPayDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  checkout: HostedCheckoutInit | null
  title: string
  description?: string
  shareTitle: string
  shareText: string
  amountLabel: string
  feeLabel: string
  payingHere: boolean
  onPayHere: () => void
}

export function HostedPayDialog({
  open,
  onOpenChange,
  checkout,
  title,
  description = "Scan or send this link. This screen updates when Paystack confirms.",
  shareTitle,
  shareText,
  amountLabel,
  feeLabel,
  payingHere,
  onPayHere,
}: HostedPayDialogProps) {
  const [copied, setCopied] = useState(false)
  const paymentUrl = useMemo(() => {
    if (!checkout?.authorization_url) return null
    try {
      return paymentLinkForCheckout(checkout)
    } catch {
      return null
    }
  }, [checkout])
  const qrSvg = useMemo(() => (paymentUrl ? paymentQrSvg(paymentUrl) : ""), [paymentUrl])
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (open) unlockNotificationAudio()
  }, [open])

  useEffect(() => {
    if (!open || !checkout?.expires_at) return
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [open, checkout?.expires_at])

  const expiryLabel = useMemo(() => {
    if (!checkout?.expires_at) return null
    const expiresAt = new Date(checkout.expires_at).getTime()
    if (Number.isNaN(expiresAt)) return null
    const remainingMs = expiresAt - now
    if (remainingMs <= 0) return "This checkout has expired. Close and try again for a new link."
    const totalSec = Math.ceil(remainingMs / 1000)
    const minutes = Math.floor(totalSec / 60)
    const seconds = totalSec % 60
    return `Expires in ${minutes}:${String(seconds).padStart(2, "0")}`
  }, [checkout?.expires_at, now])

  const copyLink = async () => {
    if (!paymentUrl) return
    try {
      await navigator.clipboard.writeText(paymentUrl)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  const shareLink = async () => {
    if (!paymentUrl) return
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: shareTitle, text: shareText, url: paymentUrl })
        return
      } catch {
        /* user cancelled or share failed */
      }
    }
    window.open(
      `mailto:?subject=${encodeURIComponent(shareTitle)}&body=${encodeURIComponent(`${shareText}\n\n${paymentUrl}`)}`,
      "_self"
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <div className="space-y-1 text-sm">
          <p className="font-semibold text-slate-900">{amountLabel}</p>
          <p className="text-xs text-slate-500">Includes {feeLabel} card fee</p>
          {expiryLabel && <p className="text-sm font-bold text-slate-900">{expiryLabel}</p>}
        </div>

        {qrSvg && paymentUrl ? (
          <div className="mx-auto w-[min(16rem,100%)] rounded-2xl border border-slate-200 bg-white p-3">
            <div className="relative">
              <div
                className="[&>svg]:h-full [&>svg]:w-full"
                dangerouslySetInnerHTML={{ __html: qrSvg }}
              />
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white p-1.5 ring-2 ring-white">
                  <img
                    src="/brand-icon.png"
                    alt=""
                    className="h-full w-full rounded-full object-contain"
                  />
                </div>
              </div>
            </div>
          </div>
        ) : (
          <p className="text-sm text-amber-800">Checkout link is not ready. Close and try again.</p>
        )}

        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" className="flex-1" onClick={() => void copyLink()} disabled={!paymentUrl}>
            <Copy className="mr-1.5 h-3.5 w-3.5" />
            {copied ? "Copied" : "Copy link"}
          </Button>
          <Button type="button" variant="outline" size="sm" className="flex-1" onClick={() => void shareLink()} disabled={!paymentUrl}>
            <Share2 className="mr-1.5 h-3.5 w-3.5" />
            Send link
          </Button>
        </div>

        <Button type="button" className="w-full bg-indigo-600 hover:bg-indigo-700" onClick={() => { unlockNotificationAudio(); onPayHere() }} disabled={payingHere || !checkout}>
          {payingHere ? (
            <LoadingSpinner size={16} className="text-white" />
          ) : (
            <>
              <Monitor className="mr-1.5 h-4 w-4" />
              Pay on this computer
            </>
          )}
        </Button>
      </DialogContent>
    </Dialog>
  )
}
