// Firebase configuration and initialization
// This uses environment variables that will be set up in Vercel

export interface FirebaseConfig {
  apiKey: string
  authDomain: string
  projectId: string
  storageBucket: string
  messagingSenderId: string
  appId: string
}

// Firebase configuration from environment variables
export const getFirebaseConfig = (): FirebaseConfig => {
  return {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "",
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "",
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "",
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || "",
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "",
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "",
  }
}

// Type definitions for Firestore collections
export interface User {
  uid: string
  email: string
  displayName?: string
  createdAt: string
  updatedAt: string
  subscriptionStatus?: UserSubscription
}

export interface UserSubscription {
  userId: string
  tier: "free" | "premium"
  stripeCustomerId?: string
  stripeSubscriptionId?: string
  currentPeriodEnd?: string
  cancelAtPeriodEnd?: boolean
  aiCategorizationsUsed: number
  insightsUsed: number
  lastResetDate: string
  updatedAt: string
}

export interface TellerAccount {
  id: string
  userId: string
  tellerAccessToken: string
  tellerAccountId: string
  institutionName: string
  accountName: string
  accountType: string
  accountSubtype?: string
  createdAt: string
  updatedAt: string
}

export interface Transaction {
  id: string
  userId: string
  accountId: string
  tellerTransactionId?: string
  amount: number
  date: string
  merchantName?: string
  description: string
  category?: string
  aiCategory?: string
  aiConfidence?: number
  pending: boolean
  createdAt: string
  updatedAt: string
}

export interface Budget {
  id: string
  userId: string
  category: string
  amount: number
  period: "weekly" | "monthly" | "yearly"
  startDate: string
  endDate?: string
  aiGenerated: boolean
  createdAt: string
  updatedAt: string
}

export interface Subscription {
  id: string
  userId: string
  merchantName: string
  amount: number
  frequency: "weekly" | "monthly" | "quarterly" | "yearly"
  nextBillingDate: string
  category: string
  transactionIds: string[]
  confidence: number
  createdAt: string
  updatedAt: string
}

export interface Summary {
  id: string
  userId: string
  period: "weekly" | "monthly"
  startDate: string
  endDate: string
  totalIncome: number
  totalExpenses: number
  topCategories: Array<{ category: string; amount: number }>
  aiInsights: string
  recommendations: string[]
  createdAt: string
}
