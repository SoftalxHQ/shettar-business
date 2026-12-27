import qrcode from "qrcode-generator"

export type HostedCheckoutInit = {
  reference: string
  reference_code?: string
  plan?: string
  target_amount: number
  charge_amount: number
  paystack_fee: number
  email: string
  metadata?: Record<string, unknown>
  authorization_url?: string
  access_code?: string
  expires_at?: string
  reused?: boolean
}

export type SubscriptionCheckoutInit = HostedCheckoutInit

/** Paystack hosted checkout URL for QR / copy-link. Never the STRSUB / ADS / AIP reference alone. */
export function paymentLinkForCheckout(init: HostedCheckoutInit): string {
  const url = init.authorization_url?.trim()
  if (!url) {
    throw new Error("Paystack checkout URL is missing")
  }
  return url
}

export function paymentQrSvg(url: string): string {
  const qr = qrcode(0, "H")
  qr.addData(url)
  qr.make()
  return qr.createSvgTag({ cellSize: 4, margin: 1, scalable: true })
}
