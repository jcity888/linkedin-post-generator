import Stripe from "stripe"
import { NextRequest, NextResponse } from "next/server"
import { Redis } from "@upstash/redis"
import { randomUUID } from "crypto"
import { siteConfig } from "@/lib/site.config"

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!)
const redis = Redis.fromEnv()

const PAID_TOKEN_COOKIE = "paid_token"

export async function GET(req: NextRequest) {
  const sessionId = req.nextUrl.searchParams.get("session_id")

  if (!sessionId) {
    return NextResponse.json({ error: "Missing session_id" }, { status: 400 })
  }

  // Verify payment with Stripe
  const session = await stripe.checkout.sessions.retrieve(sessionId)

  if (session.payment_status !== "paid") {
    return NextResponse.json({ error: "Payment not completed" }, { status: 402 })
  }

  // Check if we already issued a token for this session (idempotency)
  const existingToken = await redis.get<string>(`session:${sessionId}`)
  if (existingToken) {
    const response = NextResponse.json({ success: true })
    response.cookies.set(PAID_TOKEN_COOKIE, existingToken, {
      httpOnly: true,
      maxAge: 60 * 60 * 24 * 365 * 2, // 2 years
      path: "/",
    })
    return response
  }

  // Issue a new token
  const token = randomUUID()
  const email = session.customer_details?.email ?? "unknown"

  // Store token with generation count
  await redis.set(`token:${token}`, { email, remaining: siteConfig.generationsPaid })

  // Map session → token so we don't double-issue
  await redis.set(`session:${sessionId}`, token)

  const response = NextResponse.json({ success: true })
  response.cookies.set(PAID_TOKEN_COOKIE, token, {
    httpOnly: true,
    maxAge: 60 * 60 * 24 * 365 * 2, // 2 years
    path: "/",
  })

  return response
}
