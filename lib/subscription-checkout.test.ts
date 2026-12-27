import { describe, expect, it } from "vitest"
import { paymentLinkForCheckout, paymentQrSvg } from "@/lib/subscription-checkout"

describe("subscription checkout payment link", () => {
  it("encodes the Paystack authorization URL, not the STRSUB reference", () => {
    const url = "https://checkout.paystack.com/abc123"
    const link = paymentLinkForCheckout({
      reference: "STRSUBABCD12",
      target_amount: 90000,
      charge_amount: 91320,
      paystack_fee: 1320,
      email: "desk@hotel.test",
      authorization_url: url,
    })
    expect(link).toBe(url)
    expect(link).not.toContain("STRSUB")

    const svg = paymentQrSvg(link)
    expect(svg).toContain("<svg")
    expect(svg.toLowerCase()).not.toContain("strsubabcd12")
  })

  it("rejects checkout payloads without a hosted URL", () => {
    expect(() =>
      paymentLinkForCheckout({
        reference: "STRSUBABCD12",
        target_amount: 90000,
        charge_amount: 91320,
        paystack_fee: 1320,
        email: "desk@hotel.test",
      })
    ).toThrow(/checkout URL/i)
  })

  it("encodes ads and AI hosted URLs, not ADS/AIP references", () => {
    const adsUrl = "https://checkout.paystack.com/ads123"
    expect(
      paymentLinkForCheckout({
        reference: "ADS1234ABCD",
        target_amount: 10000,
        charge_amount: 10253.81,
        paystack_fee: 253.81,
        email: "desk@hotel.test",
        authorization_url: adsUrl,
      })
    ).toBe(adsUrl)

    const aiUrl = "https://checkout.paystack.com/ai123"
    expect(
      paymentLinkForCheckout({
        reference: "AIP1234ABCD",
        target_amount: 500,
        charge_amount: 507.61,
        paystack_fee: 7.61,
        email: "desk@hotel.test",
        authorization_url: aiUrl,
      })
    ).toBe(aiUrl)
  })
})
