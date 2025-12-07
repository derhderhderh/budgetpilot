"use client"

import { useEffect, useState } from "react"
import { useAuth } from "@/lib/auth-context"
import { getFirebaseDb } from "@/lib/firebase-client"
import { collection, query, where, getDocs, addDoc, deleteDoc, doc } from "firebase/firestore"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { ArrowLeft, RefreshCw, Loader2, Sparkles, Calendar, DollarSign, Trash2 } from "lucide-react"
import Link from "next/link"
import type { Subscription, Transaction } from "@/lib/firebase"

export default function SubscriptionsPage() {
  const { user } = useAuth()
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([])
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [loading, setLoading] = useState(true)
  const [detecting, setDetecting] = useState(false)

  useEffect(() => {
    if (user) {
      loadData()
    }
  }, [user])

  const loadData = async () => {
    if (!user) return

    try {
      const db = getFirebaseDb()

      // Load subscriptions
      const subscriptionsQuery = query(collection(db, "subscriptions"), where("userId", "==", user.uid))
      const subscriptionsSnapshot = await getDocs(subscriptionsQuery)
      const subscriptionsList: Subscription[] = []
      subscriptionsSnapshot.forEach((doc) => {
        subscriptionsList.push({ id: doc.id, ...doc.data() } as Subscription)
      })
      setSubscriptions(subscriptionsList)

      // Load transactions
      const transactionsQuery = query(collection(db, "transactions"), where("userId", "==", user.uid))
      const transactionsSnapshot = await getDocs(transactionsQuery)
      const transactionsList: Transaction[] = []
      transactionsSnapshot.forEach((doc) => {
        transactionsList.push({ id: doc.id, ...doc.data() } as Transaction)
      })
      setTransactions(transactionsList)
    } catch (error) {
      console.error("[v0] Error loading data:", error)
    } finally {
      setLoading(false)
    }
  }

  const detectSubscriptions = async () => {
    if (!user) return

    setDetecting(true)
    try {
      // Get last 90 days of expense transactions
      const ninetyDaysAgo = new Date()
      ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90)

      const recentTransactions = transactions.filter((t) => new Date(t.date) >= ninetyDaysAgo && t.amount > 0)

      const response = await fetch("/api/ai/detect-subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transactions: recentTransactions }),
      })

      const data = await response.json()

      if (data.subscriptions) {
        // Save detected subscriptions to Firestore
        const db = getFirebaseDb()

        for (const subscription of data.subscriptions) {
          // Check if subscription already exists
          const existingQuery = query(
            collection(db, "subscriptions"),
            where("userId", "==", user.uid),
            where("merchantName", "==", subscription.merchant),
          )
          const existingSnapshot = await getDocs(existingQuery)

          if (existingSnapshot.empty) {
            await addDoc(collection(db, "subscriptions"), {
              userId: user.uid,
              merchantName: subscription.merchant,
              amount: subscription.amount,
              frequency: subscription.frequency,
              nextBillingDate: subscription.nextBillingDate,
              category: subscription.category,
              transactionIds: subscription.transactionIds,
              confidence: subscription.confidence,
              createdAt: new Date().toISOString(),
            })
          }
        }

        await loadData()
      }
    } catch (error) {
      console.error("[v0] Error detecting subscriptions:", error)
    } finally {
      setDetecting(false)
    }
  }

  const deleteSubscription = async (subscriptionId: string) => {
    if (!user) return

    try {
      const db = getFirebaseDb()
      await deleteDoc(doc(db, "subscriptions", subscriptionId))
      await loadData()
    } catch (error) {
      console.error("[v0] Error deleting subscription:", error)
    }
  }

  const getTotalMonthly = () => {
    return subscriptions
      .map((sub) => {
        switch (sub.frequency) {
          case "weekly":
            return sub.amount * 4.33 // Average weeks per month
          case "monthly":
            return sub.amount
          case "quarterly":
            return sub.amount / 3
          case "yearly":
            return sub.amount / 12
          default:
            return sub.amount
        }
      })
      .reduce((sum, amount) => sum + amount, 0)
  }

  const getTotalYearly = () => {
    return subscriptions
      .map((sub) => {
        switch (sub.frequency) {
          case "weekly":
            return sub.amount * 52
          case "monthly":
            return sub.amount * 12
          case "quarterly":
            return sub.amount * 4
          case "yearly":
            return sub.amount
          default:
            return sub.amount * 12
        }
      })
      .reduce((sum, amount) => sum + amount, 0)
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="h-8 w-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">Loading subscriptions...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card sticky top-0 z-10">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center gap-4 mb-4">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/dashboard">
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Dashboard
              </Link>
            </Button>
          </div>
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-bold text-card-foreground">Subscriptions</h1>
            <Button onClick={detectSubscriptions} disabled={detecting || transactions.length === 0}>
              {detecting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Detecting...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 mr-2" />
                  Detect Subscriptions
                </>
              )}
            </Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        {/* Summary Cards */}
        {subscriptions.length > 0 && (
          <div className="grid md:grid-cols-3 gap-4 mb-8">
            <Card className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground mb-1">Active Subscriptions</p>
                  <p className="text-2xl font-bold text-card-foreground">{subscriptions.length}</p>
                </div>
                <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
                  <RefreshCw className="h-6 w-6 text-primary" />
                </div>
              </div>
            </Card>

            <Card className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground mb-1">Monthly Cost</p>
                  <p className="text-2xl font-bold text-card-foreground">${getTotalMonthly().toFixed(2)}</p>
                </div>
                <div className="h-12 w-12 rounded-lg bg-secondary flex items-center justify-center">
                  <DollarSign className="h-6 w-6 text-muted-foreground" />
                </div>
              </div>
            </Card>

            <Card className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground mb-1">Yearly Cost</p>
                  <p className="text-2xl font-bold text-card-foreground">${getTotalYearly().toFixed(2)}</p>
                </div>
                <div className="h-12 w-12 rounded-lg bg-secondary flex items-center justify-center">
                  <DollarSign className="h-6 w-6 text-muted-foreground" />
                </div>
              </div>
            </Card>
          </div>
        )}

        {/* Subscriptions List */}
        {subscriptions.length === 0 ? (
          <Card className="p-12 text-center">
            <RefreshCw className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-card-foreground mb-2">No Subscriptions Detected</h2>
            <p className="text-muted-foreground mb-6">
              Let AI analyze your transactions to automatically detect recurring subscriptions
            </p>
            <Button onClick={detectSubscriptions} disabled={detecting || transactions.length === 0}>
              <Sparkles className="h-4 w-4 mr-2" />
              {detecting ? "Detecting..." : "Detect Subscriptions"}
            </Button>
          </Card>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {subscriptions.map((subscription) => (
              <Card key={subscription.id} className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="text-lg font-semibold text-card-foreground">{subscription.merchantName}</h3>
                      {subscription.confidence >= 0.8 && (
                        <span className="inline-flex items-center gap-1 text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full">
                          <Sparkles className="h-3 w-3" />
                          {Math.round(subscription.confidence * 100)}%
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground">{subscription.category}</p>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => deleteSubscription(subscription.id)}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Amount</span>
                    <span className="text-lg font-semibold text-card-foreground">
                      ${subscription.amount.toFixed(2)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Frequency</span>
                    <span className="text-sm font-medium text-card-foreground capitalize">
                      {subscription.frequency}
                    </span>
                  </div>

                  <div className="pt-3 border-t border-border">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Calendar className="h-4 w-4" />
                      <span>
                        Next billing:{" "}
                        {new Date(subscription.nextBillingDate).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </span>
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </main>
    </div>
  )
}
