import Stripe from "stripe"

if (!process.env.STRIPE_SECRET_KEY) {
  throw new Error("STRIPE_SECRET_KEY is not set in environment variables")
}

export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
  apiVersion: "2024-12-18.acacia",
  typescript: true,
})

export const PREMIUM_PRICE_ID = process.env.STRIPE_PREMIUM_PRICE_ID || ""

export const PREMIUM_FEATURES = [
  "Unlimited AI-powered transaction categorization",
  "Advanced budget recommendations",
  "Unlimited subscription detection",
  "Detailed financial insights and reports",
  "Priority customer support",
  "Export transaction data",
]

export const FREE_TIER_LIMITS = {
  maxAiCategorizationsPerMonth: 50,
  maxBudgets: 3,
  maxSubscriptionDetections: 1,
  maxInsightsPerMonth: 2,
}
