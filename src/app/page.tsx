"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { siteConfig } from "@/lib/site.config"

type Post = {
  label: string
  body: string
}

export default function Home() {
  const [topic, setTopic] = useState("")
  const [audience, setAudience] = useState("")
  const [tone, setTone] = useState("professional")
  const [posts, setPosts] = useState<Post[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [freeUsed, setFreeUsed] = useState(false)
  const [isPaid, setIsPaid] = useState(false)
  const [remaining, setRemaining] = useState<number | null>(null)
  const [copied, setCopied] = useState<string | null>(null)
  const [checkingOut, setCheckingOut] = useState(false)

  useEffect(() => {
    fetch("/api/generate")
      .then((r) => r.json())
      .then((d) => {
        setFreeUsed(d.freeUsed)
        setIsPaid(d.isPaid)
        setRemaining(d.remaining)
      })
  }, [])

  async function handleCheckout() {
    setCheckingOut(true)
    const res = await fetch("/api/checkout", { method: "POST" })
    const data = await res.json()
    if (data.url) {
      window.location.href = data.url
    } else {
      setCheckingOut(false)
    }
  }

  async function handleGenerate() {
    setError("")
    setPosts([])
    setLoading(true)

    const res = await fetch("/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ topic, audience, tone }),
    })

    const data = await res.json()
    setLoading(false)

    if (res.status === 403) {
      setFreeUsed(true)
      return
    }

    if (!res.ok) {
      setError("Something went wrong. Please try again.")
      return
    }

    setPosts(data.posts)
    setFreeUsed(true)
    if (data.remaining !== undefined) setRemaining(data.remaining)
  }

  function copyToClipboard(body: string, id: string) {
    navigator.clipboard.writeText(body)
    setCopied(id)
    setTimeout(() => setCopied(null), 2000)
  }

  const isDisabled = !topic.trim() || loading

  return (
    <main className="min-h-screen bg-white">

      {/* Hero */}
      <section className="bg-zinc-950 text-white">
        <div className="max-w-3xl mx-auto px-6 py-20 text-center">
          <Badge className="mb-6 bg-zinc-800 text-zinc-300 hover:bg-zinc-800 border-zinc-700 text-xs tracking-wide uppercase">
            Free to try — no signup required
          </Badge>
          <h1 className="text-5xl font-bold tracking-tight mb-5 leading-tight">
            {siteConfig.tagline}
          </h1>
          <p className="text-zinc-400 text-lg max-w-xl mx-auto leading-relaxed">
            {siteConfig.description}
          </p>
        </div>
      </section>

      {/* Generator */}
      <section className="max-w-2xl mx-auto px-6 py-14">
        <div className="space-y-7">

          <div className="space-y-2">
            <Label htmlFor="topic" className="text-sm font-semibold text-zinc-700">
              What do you want to post about?
            </Label>
            <Textarea
              id="topic"
              placeholder="e.g. I just closed my first $10k client after 6 months of freelancing"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              rows={3}
              className="resize-none text-sm bg-zinc-50 border-zinc-200 focus:border-zinc-400 focus:ring-0 placeholder:text-zinc-400"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="audience" className="text-sm font-semibold text-zinc-700">
              Who is your audience? <span className="text-zinc-400 font-normal">(optional)</span>
            </Label>
            <Textarea
              id="audience"
              placeholder="e.g. freelancers, startup founders, marketers"
              value={audience}
              onChange={(e) => setAudience(e.target.value)}
              rows={2}
              className="resize-none text-sm bg-zinc-50 border-zinc-200 focus:border-zinc-400 focus:ring-0 placeholder:text-zinc-400"
            />
          </div>

          <div className="space-y-2">
            <Label className="text-sm font-semibold text-zinc-700">Tone</Label>
            <Select value={tone} onValueChange={(v) => v && setTone(v)}>
              <SelectTrigger className="bg-zinc-50 border-zinc-200 text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="professional">Professional</SelectItem>
                <SelectItem value="casual">Casual</SelectItem>
                <SelectItem value="storytelling">Storytelling</SelectItem>
                <SelectItem value="bold">Bold &amp; Direct</SelectItem>
                <SelectItem value="inspirational">Inspirational</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {freeUsed && !isPaid && posts.length === 0 ? (
            <div className="rounded-xl border-2 border-dashed border-zinc-200 bg-zinc-50 p-8 text-center space-y-4">
              <p className="font-semibold text-zinc-900">You&apos;ve used your free generation</p>
              <p className="text-zinc-500 text-sm">
                Get {siteConfig.generationsPaid} more generations for a one-time payment of ${siteConfig.price}
              </p>
              <Button
                size="lg"
                className="w-full bg-zinc-900 hover:bg-zinc-700 text-white font-semibold"
                onClick={handleCheckout}
                disabled={checkingOut}
              >
                {checkingOut ? "Redirecting..." : `Unlock ${siteConfig.generationsPaid} Generations — $${siteConfig.price}`}
              </Button>
              <p className="text-xs text-zinc-400">Secure payment via Stripe · One-time, no subscription</p>
            </div>
          ) : (
            <Button
              size="lg"
              className="w-full bg-zinc-900 hover:bg-zinc-700 text-white font-semibold h-12 text-base"
              onClick={handleGenerate}
              disabled={isDisabled}
            >
              {loading ? "Generating..." : "Generate 3 LinkedIn Posts →"}
            </Button>
          )}

          {error && (
            <p className="text-red-500 text-sm text-center">{error}</p>
          )}
        </div>

        {isPaid && remaining !== null && (
          <p className="text-xs text-zinc-400 text-right mt-3">
            {remaining} generation{remaining !== 1 ? "s" : ""} remaining
          </p>
        )}

        {/* Results */}
        {posts.length > 0 && (
          <div className="mt-14 space-y-5">
            <h2 className="text-lg font-semibold text-zinc-900">Your 3 post variants</h2>
            {posts.map((post, i) => (
              <Card key={i} className="border-zinc-200 shadow-sm">
                <CardHeader className="pb-3 pt-5 px-5">
                  <div className="flex items-center justify-between">
                    <Badge variant="secondary" className="text-xs font-medium bg-zinc-100 text-zinc-700 hover:bg-zinc-100">
                      {post.label}
                    </Badge>
                    <button
                      onClick={() => copyToClipboard(post.body, `post-${i}`)}
                      className="text-xs text-zinc-400 hover:text-zinc-700 font-medium transition-colors"
                    >
                      {copied === `post-${i}` ? "Copied!" : "Copy"}
                    </button>
                  </div>
                </CardHeader>
                <CardContent className="px-5 pb-5">
                  <p className="text-sm whitespace-pre-wrap text-zinc-600 leading-relaxed">
                    {post.body}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Footer */}
      <footer className="border-t border-zinc-100 mt-10">
        <div className="max-w-2xl mx-auto px-6 py-6 text-xs text-zinc-400">
          <span>{siteConfig.name}</span>
        </div>
      </footer>
    </main>
  )
}
