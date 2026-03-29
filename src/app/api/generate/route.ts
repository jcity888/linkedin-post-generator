import Anthropic from "@anthropic-ai/sdk"
import { NextRequest, NextResponse } from "next/server"
import { siteConfig } from "@/lib/site.config"
import { cookies } from "next/headers"
import { Ratelimit } from "@upstash/ratelimit"
import { Redis } from "@upstash/redis"

const client = new Anthropic()
const redis = Redis.fromEnv()

const FREE_COOKIE = "free_used"
const PAID_TOKEN_COOKIE = "paid_token"

// Allow 1 free generation per IP per 24 hours
const ratelimit = new Ratelimit({
  redis,
  limiter: Ratelimit.fixedWindow(1, "24 h"),
  prefix: "linkedin-post:free",
})

export async function POST(req: NextRequest) {
  const cookieStore = await cookies()
  const paidToken = cookieStore.get(PAID_TOKEN_COOKIE)?.value

  // Paid user path
  if (paidToken) {
    const tokenData = await redis.get<{ email: string; remaining: number }>(`token:${paidToken}`)

    if (!tokenData || tokenData.remaining <= 0) {
      return NextResponse.json({ error: "free_limit_reached" }, { status: 403 })
    }

    const body = await req.json()
    const { topic, audience, tone } = body

    if (typeof topic !== "string" || topic.trim() === "") {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 })
    }
    if (typeof tone !== "string" || tone.trim() === "") {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 })
    }

    const posts = await generatePosts(topic, audience ?? "", tone)
    if (!posts) return NextResponse.json({ error: "Generation failed" }, { status: 500 })

    await redis.set(`token:${paidToken}`, { ...tokenData, remaining: tokenData.remaining - 1 })

    return NextResponse.json({ posts, remaining: tokenData.remaining - 1 })
  }

  // Free user path — check cookie then IP
  const freeUsed = cookieStore.get(FREE_COOKIE)?.value === "true"
  if (freeUsed) {
    return NextResponse.json({ error: "free_limit_reached" }, { status: 403 })
  }

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "anonymous"
  const { success } = await ratelimit.limit(ip)
  if (!success) {
    return NextResponse.json({ error: "free_limit_reached" }, { status: 403 })
  }

  const body = await req.json()
  const { topic, audience, tone } = body

  if (typeof topic !== "string" || topic.trim() === "") {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 })
  }
  if (typeof tone !== "string" || tone.trim() === "") {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 })
  }

  const posts = await generatePosts(topic, audience ?? "", tone)
  if (!posts) return NextResponse.json({ error: "Generation failed" }, { status: 500 })

  const response = NextResponse.json({ posts })
  response.cookies.set(FREE_COOKIE, "true", {
    httpOnly: true,
    maxAge: 60 * 60 * 24 * 365,
    path: "/",
  })

  return response
}

export async function GET() {
  const cookieStore = await cookies()
  const freeUsed = cookieStore.get(FREE_COOKIE)?.value === "true"
  const paidToken = cookieStore.get(PAID_TOKEN_COOKIE)?.value

  let remaining = null
  if (paidToken) {
    const tokenData = await redis.get<{ email: string; remaining: number }>(`token:${paidToken}`)
    remaining = tokenData?.remaining ?? 0
  }

  return NextResponse.json({
    freeUsed,
    freeGenerations: siteConfig.freeGenerations,
    isPaid: !!paidToken,
    remaining,
  })
}

async function generatePosts(topic: string, audience: string, tone: string) {
  const audienceLine = audience.trim() ? `Target audience: ${audience}` : ""

  const prompt = `You are an expert LinkedIn content writer. Generate exactly 3 distinct LinkedIn post variants based on the inputs below.

Topic: ${topic}
${audienceLine}
Tone: ${tone}

Rules:
- Each post must have a strong opening hook (first line is everything on LinkedIn)
- Keep posts between 100–200 words
- Use short paragraphs and line breaks for readability — no walls of text
- Each variant should use a meaningfully different angle or hook style
- Do not use hashtags
- Do not number the variants — use a short descriptive label like "Story", "Insight", "Bold Take"
- End each post with a simple engaging question or call to action

Format your response as valid JSON only, no markdown, no explanation. Use this exact structure:
{
  "posts": [
    {
      "label": "Story",
      "body": "post body here"
    },
    {
      "label": "Insight",
      "body": "post body here"
    },
    {
      "label": "Bold Take",
      "body": "post body here"
    }
  ]
}`

  try {
    const message = await client.messages.create({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 1500,
      messages: [{ role: "user", content: prompt }],
    })

    const content = message.content[0]
    if (content.type !== "text") return null

    const cleaned = content.text.replace(/^```json\s*/i, "").replace(/```\s*$/i, "").trim()
    const parsed = JSON.parse(cleaned)
    return parsed.posts
  } catch (err) {
    console.error("Generation error:", err)
    return null
  }
}
