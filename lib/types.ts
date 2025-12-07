// Shared type definitions for the application

export interface TransactionCategory {
  name: string
  icon: string
  color: string
}

export const TRANSACTION_CATEGORIES: TransactionCategory[] = [
  { name: "Food & Dining", icon: "utensils", color: "text-orange-500" },
  { name: "Transportation", icon: "car", color: "text-blue-500" },
  { name: "Shopping", icon: "shopping-bag", color: "text-purple-500" },
  { name: "Entertainment", icon: "film", color: "text-pink-500" },
  { name: "Bills & Utilities", icon: "file-text", color: "text-yellow-500" },
  { name: "Healthcare", icon: "heart", color: "text-red-500" },
  { name: "Travel", icon: "plane", color: "text-cyan-500" },
  { name: "Income", icon: "trending-up", color: "text-green-500" },
  { name: "Other", icon: "more-horizontal", color: "text-gray-500" },
]

export interface SpendingByCategory {
  category: string
  amount: number
  percentage: number
  transactionCount: number
}

export interface MonthlyTrend {
  month: string
  income: number
  expenses: number
  net: number
}

export type SubscriptionTier = "free" | "premium"

export interface SubscriptionStatus {
  tier: SubscriptionTier
  stripeCustomerId?: string
  stripeSubscriptionId?: string
  currentPeriodEnd?: string
  cancelAtPeriodEnd?: boolean
}
