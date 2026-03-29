import Stripe from "stripe"
import { NextResponse } from "next/server"
import { siteConfig } from "@/lib/site.config"

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!)

export async function POST() {
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    line_items: [
      {
        price_data: {
          currency: "usd",
          product_data: {
            name: `${siteConfig.name} — ${siteConfig.generationsPaid} Generations`,
            description: `Generate ${siteConfig.generationsPaid} cold email sets. One-time payment, no subscription.`,
          },
          unit_amount: siteConfig.price * 100, // cents
        },
        quantity: 1,
      },
    ],
    success_url: `${process.env.NEXT_PUBLIC_URL}/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${process.env.NEXT_PUBLIC_URL}/`,
  })

  return NextResponse.json({ url: session.url })
}
