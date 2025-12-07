"use client"

import { useEffect, useState } from "react"
import { useAuth } from "@/lib/auth-context"
import { getFirebaseDb } from "@/lib/firebase-client"
import { collection, query, where, getDocs } from "firebase/firestore"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import {
  ArrowLeft,
  TrendingUp,
  TrendingDown,
  DollarSign,
  Sparkles,
  Loader2,
  Lightbulb,
  AlertTriangle,
  CheckCircle2,
  PieChart,
} from "lucide-react"
import Link from "next/link"
import type { Transaction, Budget, Subscription } from "@/lib/firebase"

interface AIInsight {
  summary: string
  insights: string[]
  recommendations: Array<{
    title: string
    description: string
    priority: "high" | "medium" | "low"
  }>
  savingsOpportunity: number
  totalIncome: number
  totalExpenses: number
  topCategories: Array<{ category: string; amount: number }>
}

export default function InsightsPage() {
  const { user } = useAuth()
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [budgets, setBudgets] = useState<Budget[]>([])
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([])
  const [insights, setInsights] = useState<AIInsight | null>(null)
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)

  useEffect(() => {
    if (user) {
      loadData()
    }
  }, [user])

  const loadData = async () => {
    if (!user) return

    try {
      const db = getFirebaseDb()

      // Load all data in parallel
      const [transactionsSnapshot, budgetsSnapshot, subscriptionsSnapshot] = await Promise.all([
        getDocs(query(collection(db, "transactions"), where("userId", "==", user.uid))),
        getDocs(query(collection(db, "budgets"), where("userId", "==", user.uid))),
        getDocs(query(collection(db, "subscriptions"), where("userId", "==", user.uid))),
      ])

      const transactionsList: Transaction[] = []
      transactionsSnapshot.forEach((doc) => {
        transactionsList.push({ id: doc.id, ...doc.data() } as Transaction)
      })
      setTransactions(transactionsList)

      const budgetsList: Budget[] = []
      budgetsSnapshot.forEach((doc) => {
        budgetsList.push({ id: doc.id, ...doc.data() } as Budget)
      })
      setBudgets(budgetsList)

      const subscriptionsList: Subscription[] = []
      subscriptionsSnapshot.forEach((doc) => {
        subscriptionsList.push({ id: doc.id, ...doc.data() } as Subscription)
      })
      setSubscriptions(subscriptionsList)
    } catch (error) {
      console.error("[v0] Error loading data:", error)
    } finally {
      setLoading(false)
    }
  }

  const generateInsights = async () => {
    setGenerating(true)
    try {
      // Get last 30 days of transactions
      const thirtyDaysAgo = new Date()
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)

      const recentTransactions = transactions.filter((t) => new Date(t.date) >= thirtyDaysAgo)

      const response = await fetch("/api/ai/generate-summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transactions: recentTransactions,
          budgets,
          subscriptions,
          period: "last 30 days",
        }),
      })

      const data = await response.json()

      if (data.summary) {
        setInsights(data)
      }
    } catch (error) {
      console.error("[v0] Error generating insights:", error)
    } finally {
      setGenerating(false)
    }
  }

  const getPriorityIcon = (priority: string) => {
    switch (priority) {
      case "high":
        return <AlertTriangle className="h-5 w-5 text-destructive" />
      case "medium":
        return <Lightbulb className="h-5 w-5 text-primary" />
      case "low":
        return <CheckCircle2 className="h-5 w-5 text-primary" />
      default:
        return <Lightbulb className="h-5 w-5 text-primary" />
    }
  }

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "high":
        return "border-destructive bg-destructive/5"
      case "medium":
        return "border-primary bg-primary/5"
      case "low":
        return "border-muted bg-muted/50"
      default:
        return "border-muted bg-muted/50"
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="h-8 w-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">Loading insights...</p>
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
            <h1 className="text-2xl font-bold text-card-foreground">AI Insights & Recommendations</h1>
            <Button onClick={generateInsights} disabled={generating || transactions.length === 0}>
              {generating ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 mr-2" />
                  Generate Insights
                </>
              )}
            </Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        {!insights ? (
          <Card className="p-12 text-center">
            <Sparkles className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-card-foreground mb-2">Get AI-Powered Financial Insights</h2>
            <p className="text-muted-foreground mb-6">
              Let AI analyze your spending patterns and provide personalized recommendations
            </p>
            <Button onClick={generateInsights} disabled={generating || transactions.length === 0} size="lg">
              <Sparkles className="h-4 w-4 mr-2" />
              {generating ? "Generating..." : "Generate Insights"}
            </Button>
          </Card>
        ) : (
          <div className="space-y-6">
            {/* Summary Cards */}
            <div className="grid md:grid-cols-4 gap-4">
              <Card className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">Income</p>
                    <p className="text-2xl font-bold text-primary">${insights.totalIncome.toFixed(2)}</p>
                  </div>
                  <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
                    <TrendingUp className="h-6 w-6 text-primary" />
                  </div>
                </div>
              </Card>

              <Card className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">Expenses</p>
                    <p className="text-2xl font-bold text-card-foreground">${insights.totalExpenses.toFixed(2)}</p>
                  </div>
                  <div className="h-12 w-12 rounded-lg bg-secondary flex items-center justify-center">
                    <TrendingDown className="h-6 w-6 text-muted-foreground" />
                  </div>
                </div>
              </Card>

              <Card className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">Net</p>
                    <p
                      className={`text-2xl font-bold ${insights.totalIncome - insights.totalExpenses >= 0 ? "text-primary" : "text-destructive"}`}
                    >
                      ${(insights.totalIncome - insights.totalExpenses).toFixed(2)}
                    </p>
                  </div>
                  <div className="h-12 w-12 rounded-lg bg-secondary flex items-center justify-center">
                    <DollarSign className="h-6 w-6 text-muted-foreground" />
                  </div>
                </div>
              </Card>

              <Card className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">Savings Opportunity</p>
                    <p className="text-2xl font-bold text-primary">${insights.savingsOpportunity.toFixed(2)}</p>
                  </div>
                  <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
                    <Sparkles className="h-6 w-6 text-primary" />
                  </div>
                </div>
              </Card>
            </div>

            {/* Financial Summary */}
            <Card className="p-6">
              <div className="flex items-center gap-2 mb-4">
                <Sparkles className="h-5 w-5 text-primary" />
                <h2 className="text-xl font-semibold text-card-foreground">Financial Summary</h2>
              </div>
              <p className="text-muted-foreground leading-relaxed">{insights.summary}</p>
            </Card>

            {/* Top Spending Categories */}
            <Card className="p-6">
              <div className="flex items-center gap-2 mb-4">
                <PieChart className="h-5 w-5 text-primary" />
                <h2 className="text-xl font-semibold text-card-foreground">Top Spending Categories</h2>
              </div>
              <div className="space-y-3">
                {insights.topCategories.map((category, index) => {
                  const percentage = (category.amount / insights.totalExpenses) * 100
                  return (
                    <div key={index}>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-medium text-card-foreground">{category.category}</span>
                        <span className="text-sm text-muted-foreground">
                          ${category.amount.toFixed(2)} ({percentage.toFixed(0)}%)
                        </span>
                      </div>
                      <div className="h-2 bg-secondary rounded-full overflow-hidden">
                        <div className="h-full bg-primary rounded-full" style={{ width: `${percentage}%` }} />
                      </div>
                    </div>
                  )
                })}
              </div>
            </Card>

            {/* Key Insights */}
            <Card className="p-6">
              <div className="flex items-center gap-2 mb-4">
                <Lightbulb className="h-5 w-5 text-primary" />
                <h2 className="text-xl font-semibold text-card-foreground">Key Insights</h2>
              </div>
              <ul className="space-y-3">
                {insights.insights.map((insight, index) => (
                  <li key={index} className="flex items-start gap-3">
                    <CheckCircle2 className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
                    <span className="text-muted-foreground leading-relaxed">{insight}</span>
                  </li>
                ))}
              </ul>
            </Card>

            {/* Recommendations */}
            <div>
              <h2 className="text-xl font-semibold text-foreground mb-4">Personalized Recommendations</h2>
              <div className="grid md:grid-cols-2 gap-4">
                {insights.recommendations.map((rec, index) => (
                  <Card key={index} className={`p-6 border-2 ${getPriorityColor(rec.priority)}`}>
                    <div className="flex items-start gap-4">
                      {getPriorityIcon(rec.priority)}
                      <div className="flex-1">
                        <h3 className="font-semibold text-card-foreground mb-2">{rec.title}</h3>
                        <p className="text-sm text-muted-foreground leading-relaxed">{rec.description}</p>
                        <div className="mt-3">
                          <span
                            className={`text-xs font-medium px-2 py-1 rounded-full ${
                              rec.priority === "high"
                                ? "bg-destructive/10 text-destructive"
                                : rec.priority === "medium"
                                  ? "bg-primary/10 text-primary"
                                  : "bg-muted text-muted-foreground"
                            }`}
                          >
                            {rec.priority.charAt(0).toUpperCase() + rec.priority.slice(1)} Priority
                          </span>
                        </div>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
