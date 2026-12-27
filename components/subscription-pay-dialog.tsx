"use client"

import { HostedPayDialog } from "@/components/hosted-pay-dialog"
import type { HostedCheckoutInit } from "@/lib/subscription-checkout"

type SubscriptionPayDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  checkout: HostedCheckoutInit | null
  planTitle: string
  amountLabel: string
  feeLabel: string
  payingHere: boolean
  onPayHere: () => void
}

export function SubscriptionPayDialog({
  open,
  onOpenChange,
  checkout,
  planTitle,
  amountLabel,
  feeLabel,
  payingHere,
  onPayHere,
}: SubscriptionPayDialogProps) {
  return (
    <HostedPayDialog
      open={open}
      onOpenChange={onOpenChange}
      checkout={checkout}
      title={`Pay ${planTitle}`}
      shareTitle={`Shettar ${planTitle} subscription`}
      shareText={`Pay the ${planTitle} Shettar business subscription (${amountLabel}).`}
      amountLabel={amountLabel}
      feeLabel={feeLabel}
      payingHere={payingHere}
      onPayHere={onPayHere}
    />
  )
}
