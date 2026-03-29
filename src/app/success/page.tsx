"use client"

import { useEffect, useState } from "react"
import { useSearchParams, useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { siteConfig } from "@/lib/site.config"
import { Suspense } from "react"

function SuccessContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const sessionId = searchParams.get("session_id")
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading")

  useEffect(() => {
    if (!sessionId) {
      setStatus("error")
      return
    }

    fetch(`/api/verify-payment?session_id=${sessionId}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.success) {
          setStatus("success")
        } else {
          setStatus("error")
        }
      })
      .catch(() => setStatus("error"))
  }, [sessionId])

  if (status === "loading") {
    return (
      <div className="text-center space-y-2">
        <p className="text-lg font-medium">Confirming your payment...</p>
        <p className="text-muted-foreground text-sm">Just a moment</p>
      </div>
    )
  }

  if (status === "error") {
    return (
      <div className="text-center space-y-4">
        <p className="text-lg font-medium">Something went wrong</p>
        <p className="text-muted-foreground text-sm">
          Your payment may have gone through. Please contact support.
        </p>
        <Button variant="outline" onClick={() => router.push("/")}>
          Go back
        </Button>
      </div>
    )
  }

  return (
    <div className="text-center space-y-4">
      <div className="text-4xl">✓</div>
      <h1 className="text-2xl font-bold">You&apos;re all set!</h1>
      <p className="text-muted-foreground">
        You now have {siteConfig.generationsPaid} generations. Start creating LinkedIn posts that stop the scroll.
      </p>
      <Button size="lg" onClick={() => router.push("/")}>
        Start Generating →
      </Button>
    </div>
  )
}

export default function SuccessPage() {
  return (
    <main className="min-h-screen flex items-center justify-center px-4">
      <Suspense fallback={<p className="text-muted-foreground">Loading...</p>}>
        <SuccessContent />
      </Suspense>
    </main>
  )
}
