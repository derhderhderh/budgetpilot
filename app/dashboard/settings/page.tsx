"use client"

import { useAuth } from "@/lib/auth-context"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Crown, Check, Loader2 } from "lucide-react"
import { useState, useEffect } from "react"
import { useSearchParams } from "next/navigation"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { PREMIUM_FEATURES } from "@/lib/stripe"

export default function SettingsPage() {
  const { user, subscription, refreshSubscription } = useAuth()
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null)
  const searchParams = useSearchParams()

  useEffect(() => {
    // Check for success/cancel params
    if (searchParams.get("success")) {
      setMessage({ type: "success", text: "Successfully upgraded to Premium!" })
      refreshSubscription()
    } else if (searchParams.get("canceled")) {
      setMessage({ type: "error", text: "Upgrade canceled" })
    }
  }, [searchParams, refreshSubscription])

  const handleUpgrade = async () => {
    if (!user) return

    setLoading(true)
    try {
      const response = await fetch("/api/stripe/create-checkout-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.uid }),
      })

      const data = await response.json()

      if (data.url) {
        window.location.href = data.url
      } else {
        setMessage({ type: "error", text: "Failed to create checkout session" })
      }
    } catch (error) {
      console.error("[v0] Error upgrading:", error)
      setMessage({ type: "error", text: "An error occurred. Please try again." })
    } finally {
      setLoading(false)
    }
  }

  const handleManageSubscription = async () => {
    if (!user) return

    setLoading(true)
    try {
      const response = await fetch("/api/stripe/create-portal-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.uid }),
      })

      const data = await response.json()

      if (data.url) {
        window.location.href = data.url
      } else {
        setMessage({ type: "error", text: "Failed to open billing portal" })
      }
    } catch (error) {
      console.error("[v0] Error opening portal:", error)
      setMessage({ type: "error", text: "An error occurred. Please try again." })
    } finally {
      setLoading(false)
    }
  }

  const isPremium = subscription?.tier === "premium"

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-foreground mb-2">Settings</h1>
        <p className="text-muted-foreground">Manage your subscription and account settings</p>
      </div>

      {message && (
        <Alert variant={message.type === "error" ? "destructive" : "default"} className="mb-6">
          <AlertDescription>{message.text}</AlertDescription>
        </Alert>
      )}

      <div className="grid md:grid-cols-2 gap-6">
        {/* Free Tier Card */}
        <Card className="p-6 relative">
          <div className="mb-6">
            <h3 className="text-xl font-bold text-card-foreground mb-2">Free</h3>
            <div className="flex items-baseline gap-2 mb-4">
              <span className="text-3xl font-bold text-card-foreground">$0</span>
              <span className="text-muted-foreground">/month</span>
            </div>
            <p className="text-sm text-muted-foreground">Perfect for getting started</p>
          </div>

          <ul className="space-y-3 mb-6">
            <li className="flex items-start gap-2">
              <Check className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
              <span className="text-sm text-muted-foreground">50 AI categorizations/month</span>
            </li>
            <li className="flex items-start gap-2">
              <Check className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
              <span className="text-sm text-muted-foreground">Up to 3 budgets</span>
            </li>
            <li className="flex items-start gap-2">
              <Check className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
              <span className="text-sm text-muted-foreground">1 subscription detection/month</span>
            </li>
            <li className="flex items-start gap-2">
              <Check className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
              <span className="text-sm text-muted-foreground">2 AI insights/month</span>
            </li>
          </ul>

          {!isPremium && <div className="text-center text-sm text-primary font-medium">Current Plan</div>}
        </Card>

        {/* Premium Tier Card */}
        <Card className="p-6 relative border-2 border-primary">
          <div className="absolute -top-3 left-1/2 -translate-x-1/2">
            <div className="bg-primary text-primary-foreground px-3 py-1 rounded-full text-xs font-medium flex items-center gap-1">
              <Crown className="h-3 w-3" />
              Popular
            </div>
          </div>

          <div className="mb-6">
            <h3 className="text-xl font-bold text-card-foreground mb-2">Premium</h3>
            <div className="flex items-baseline gap-2 mb-4">
              <span className="text-3xl font-bold text-card-foreground">$9.99</span>
              <span className="text-muted-foreground">/month</span>
            </div>
            <p className="text-sm text-muted-foreground">Unlock the full power of BudgetPilot</p>
          </div>

          <ul className="space-y-3 mb-6">
            {PREMIUM_FEATURES.map((feature, index) => (
              <li key={index} className="flex items-start gap-2">
                <Check className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
                <span className="text-sm text-card-foreground">{feature}</span>
              </li>
            ))}
          </ul>

          {isPremium ? (
            <div className="space-y-2">
              <div className="text-center text-sm text-primary font-medium mb-2">Current Plan</div>
              <Button
                onClick={handleManageSubscription}
                disabled={loading}
                className="w-full bg-transparent"
                variant="outline"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Loading...
                  </>
                ) : (
                  "Manage Subscription"
                )}
              </Button>
            </div>
          ) : (
            <Button onClick={handleUpgrade} disabled={loading} className="w-full">
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Loading...
                </>
              ) : (
                <>
                  <Crown className="h-4 w-4 mr-2" />
                  Upgrade to Premium
                </>
              )}
            </Button>
          )}
        </Card>
      </div>

      {/* Account Information */}
      <Card className="p-6 mt-6">
        <h3 className="text-lg font-semibold text-card-foreground mb-4">Account Information</h3>
        <div className="space-y-3">
          <div>
            <p className="text-sm text-muted-foreground">Email</p>
            <p className="text-sm font-medium text-card-foreground">{user?.email}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Account Type</p>
            <p className="text-sm font-medium text-card-foreground capitalize">{subscription?.tier || "free"}</p>
          </div>
          {isPremium && subscription?.currentPeriodEnd && (
            <div>
              <p className="text-sm text-muted-foreground">Billing Period Ends</p>
              <p className="text-sm font-medium text-card-foreground">
                {new Date(subscription.currentPeriodEnd).toLocaleDateString()}
              </p>
            </div>
          )}
        </div>
      </Card>
    </div>
  )
}
