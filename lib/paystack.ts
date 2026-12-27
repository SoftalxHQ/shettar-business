/** Paystack card fee — gross charge so the platform receives the target amount after fees. */

export type PaystackCardFeeBreakdown = {
  target_amount: number
  charge_amount: number
  paystack_fee: number
}

export function calculatePaystackCardFee(targetAmount: number): PaystackCardFeeBreakdown {
  const target = Math.max(0, Number(targetAmount) || 0)
  let gross: number
  if (target < 2500) {
    gross = target / (1 - 0.015)
  } else {
    gross = (target + 100) / (1 - 0.015)
    if (gross - target > 2000) gross = target + 2000
  }
  gross = Math.round(gross * 100) / 100
  const fee = Math.round((gross - target) * 100) / 100
  return { target_amount: target, charge_amount: gross, paystack_fee: fee }
}

export type PaystackInitResponse = {
  reference: string
  target_amount: number
  charge_amount: number
  paystack_fee: number
  email: string
  metadata: Record<string, unknown>
  authorization_url?: string
  access_code?: string
  expires_at?: string
}

type PaystackTransactionCallbacks = {
  callback?: (response: { reference: string }) => void
  onSuccess?: (response: { reference: string }) => void
  onClose?: () => void
  onCancel?: () => void
}

type PaystackPopupInstance = {
  resumeTransaction?: (accessCode: string, callbacks?: PaystackTransactionCallbacks) => void
  newTransaction?: (options: {
    key: string
    email: string
    amount: number
    ref?: string
    metadata?: Record<string, unknown>
    channels?: string[]
    onSuccess?: (response: { reference: string }) => void
    onCancel?: () => void
  }) => void
}

declare global {
  interface Window {
    PaystackPop?: {
      setup: (options: {
        key: string
        email: string
        amount: number
        ref: string
        metadata?: Record<string, unknown>
        channels?: string[]
        onClose?: () => void
        callback?: (response: { reference: string }) => void
      }) => { openIframe: () => void }
      resumeTransaction?: (accessCode: string, callbacks?: PaystackTransactionCallbacks) => void
    } & (new () => PaystackPopupInstance)
  }
}

function onPaidHandler(options: {
  onSuccess: (reference: string) => void | Promise<void>
}) {
  return (response: { reference: string }) => {
    void options.onSuccess(response.reference)
  }
}

function resumeInlinePaystack(
  accessCode: string,
  options: {
    onClose?: () => void
    onSuccess: (reference: string) => void | Promise<void>
  }
): boolean {
  const Pop = window.PaystackPop
  if (!Pop) return false
  const onPaid = onPaidHandler(options)
  const callbacks: PaystackTransactionCallbacks = {
    callback: onPaid,
    onSuccess: onPaid,
    onClose: options.onClose,
    onCancel: options.onClose,
  }

  try {
    if (typeof Pop === "function") {
      const popup = new Pop()
      if (typeof popup.resumeTransaction === "function") {
        popup.resumeTransaction(accessCode, callbacks)
        return true
      }
    }
  } catch {
    /* fall through */
  }

  try {
    if (typeof Pop.resumeTransaction === "function") {
      Pop.resumeTransaction(accessCode, callbacks)
      return true
    }
  } catch {
    return false
  }

  return false
}

/** Open the already-initialized Paystack checkout in-app. Never leaves the window. */
export function resumePaystackHostedCheckout(
  init: PaystackInitResponse,
  options: {
    email?: string
    onClose?: () => void
    onSuccess: (reference: string) => void | Promise<void>
  }
): void {
  const accessCode = init.access_code?.trim()
  if (accessCode && resumeInlinePaystack(accessCode, options)) {
    return
  }

  openPaystackCardCheckout(init, {
    email: options.email || init.email,
    onClose: options.onClose,
    onSuccess: options.onSuccess,
  })
}

export function openPaystackCardCheckout(
  init: PaystackInitResponse,
  options: {
    email: string
    onClose?: () => void
    onSuccess: (reference: string) => void | Promise<void>
  }
) {
  const key = process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY
  if (!key) {
    throw new Error("Paystack is not configured. Set NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY.")
  }
  const Pop = window.PaystackPop
  if (!Pop) {
    throw new Error("Paystack is still loading. Please try again in a moment.")
  }

  const chargeAmount = init.charge_amount || init.target_amount
  const amount = Math.round(chargeAmount * 100)
  const onPaid = onPaidHandler(options)

  if (typeof Pop === "function") {
    const popup = new Pop()
    if (typeof popup.newTransaction === "function") {
      popup.newTransaction({
        key,
        email: options.email || init.email,
        amount,
        ref: init.reference,
        metadata: init.metadata,
        channels: ["card", "bank", "ussd", "bank_transfer"],
        onSuccess: onPaid,
        onCancel: options.onClose,
      })
      return
    }
  }

  if (typeof Pop.setup !== "function") {
    throw new Error("Paystack checkout is not available in this window.")
  }

  const handler = Pop.setup({
    key,
    email: options.email || init.email,
    amount,
    ref: init.reference,
    metadata: init.metadata,
    channels: ["card", "bank", "ussd", "bank_transfer"],
    onClose: options.onClose,
    callback: onPaid,
  })
  handler.openIframe()
}
