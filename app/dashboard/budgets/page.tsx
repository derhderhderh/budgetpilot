"use client"

import { useEffect, useState } from "react"
import { useAuth } from "@/lib/auth-context"
import { getFirebaseDb } from "@/lib/firebase-client"
import { collection, query, where, getDocs, addDoc, deleteDoc, doc } from "firebase/firestore"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { ArrowLeft, Plus, Trash2, Sparkles, TrendingUp, AlertCircle, Loader2 } from "lucide-react"
import Link from "next/link"
import type { Budget, Transaction } from "@/lib/firebase"
import { TRANSACTION_CATEGORIES } from "@/lib/types"
import { Progress } from "@/components/ui/progress"

export default function BudgetsPage() {
  const { user } = useAuth()
  const [budgets, setBudgets] = useState<Budget[]>([])
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [loading, setLoading] = useState(true)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [generating, setGenerating] = useState(false)

  // Form state
  const [category, setCategory] = useState("")
  const [amount, setAmount] = useState("")
  const [period, setPeriod] = useState<"weekly" | "monthly" | "yearly">("monthly")

  useEffect(() => {
    if (user) {
      loadData()
    }
  }, [user])

  const loadData = async () => {
    if (!user) return

    try {
      const db = getFirebaseDb()

      // Load budgets
      const budgetsQuery = query(collection(db, "budgets"), where("userId", "==", user.uid))
      const budgetsSnapshot = await getDocs(budgetsQuery)
      const budgetsList: Budget[] = []
      budgetsSnapshot.forEach((doc) => {
        budgetsList.push({ id: doc.id, ...doc.data() } as Budget)
      })
      setBudgets(budgetsList)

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

  const createBudget = async () => {
    if (!user || !category || !amount) return

    try {
      const db = getFirebaseDb()
      const now = new Date()
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)

      await addDoc(collection(db, "budgets"), {
        userId: user.uid,
        category,
        amount: Number.parseFloat(amount),
        period,
        startDate: startOfMonth.toISOString(),
        aiGenerated: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      })

      // Reset form and reload
      setCategory("")
      setAmount("")
      setIsCreateOpen(false)
      await loadData()
    } catch (error) {
      console.error("[v0] Error creating budget:", error)
    }
  }

  const deleteBudget = async (budgetId: string) => {
    if (!user) return

    try {
      const db = getFirebaseDb()
      await deleteDoc(doc(db, "budgets", budgetId))
      await loadData()
    } catch (error) {
      console.error("[v0] Error deleting budget:", error)
    }
  }

  const generateAIBudgets = async () => {
    if (!user) return

    setGenerating(true)
    try {
      // Get last 30 days of transactions
      const thirtyDaysAgo = new Date()
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)

      const recentTransactions = transactions.filter(
        (t) => new Date(t.date) >= thirtyDaysAgo && t.amount > 0, // Only expenses
      )

      const response = await fetch("/api/ai/generate-budgets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transactions: recentTransactions,
          period: "30 days",
        }),
      })

      const data = await response.json()

      if (data.budgets) {
        // Create AI-generated budgets
        const db = getFirebaseDb()
        const now = new Date()
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)

        for (const budget of data.budgets) {
          await addDoc(collection(db, "budgets"), {
            userId: user.uid,
            category: budget.category,
            amount: budget.recommendedAmount,
            period: "monthly",
            startDate: startOfMonth.toISOString(),
            aiGenerated: true,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          })
        }

        await loadData()
      }
    } catch (error) {
      console.error("[v0] Error generating budgets:", error)
    } finally {
      setGenerating(false)
    }
  }

  const getSpendingForBudget = (budget: Budget) => {
    const startDate = new Date(budget.startDate)
    const endDate = new Date(startDate)

    // Calculate end date based on period
    if (budget.period === "weekly") {
      endDate.setDate(endDate.getDate() + 7)
    } else if (budget.period === "monthly") {
      endDate.setMonth(endDate.getMonth() + 1)
    } else if (budget.period === "yearly") {
      endDate.setFullYear(endDate.getFullYear() + 1)
    }

    // Sum transactions in this period for this category
    return transactions
      .filter((t) => {
        const transactionDate = new Date(t.date)
        const matchesCategory = t.aiCategory === budget.category || t.category === budget.category
        const inDateRange = transactionDate >= startDate && transactionDate <= endDate
        return matchesCategory && inDateRange && t.amount > 0 // Only expenses
      })
      .reduce((sum, t) => sum + t.amount, 0)
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="h-8 w-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">Loading budgets...</p>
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
            <h1 className="text-2xl font-bold text-card-foreground">Budget Management</h1>
            <div className="flex gap-2">
              <Button onClick={generateAIBudgets} disabled={generating || transactions.length === 0} variant="outline">
                {generating ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4 mr-2" />
                    AI Budgets
                  </>
                )}
              </Button>

              <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
                <DialogTrigger asChild>
                  <Button>
                    <Plus className="h-4 w-4 mr-2" />
                    Create Budget
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Create New Budget</DialogTitle>
                    <DialogDescription>Set a spending limit for a specific category</DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="category">Category</Label>
                      <Select value={category} onValueChange={setCategory}>
                        <SelectTrigger id="category">
                          <SelectValue placeholder="Select category" />
                        </SelectTrigger>
                        <SelectContent>
                          {TRANSACTION_CATEGORIES.filter((c) => c.name !== "Income").map((cat) => (
                            <SelectItem key={cat.name} value={cat.name}>
                              {cat.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="amount">Budget Amount</Label>
                      <Input
                        id="amount"
                        type="number"
                        placeholder="500"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        min="0"
                        step="0.01"
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="period">Period</Label>
                      <Select value={period} onValueChange={(v: any) => setPeriod(v)}>
                        <SelectTrigger id="period">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="weekly">Weekly</SelectItem>
                          <SelectItem value="monthly">Monthly</SelectItem>
                          <SelectItem value="yearly">Yearly</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <Button onClick={createBudget} className="w-full" disabled={!category || !amount}>
                      Create Budget
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        {budgets.length === 0 ? (
          <Card className="p-12 text-center">
            <TrendingUp className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-card-foreground mb-2">No Budgets Yet</h2>
            <p className="text-muted-foreground mb-6">
              Create budgets to track your spending or let AI generate personalized recommendations
            </p>
            <div className="flex gap-4 justify-center">
              <Button onClick={generateAIBudgets} disabled={generating || transactions.length === 0}>
                <Sparkles className="h-4 w-4 mr-2" />
                Generate AI Budgets
              </Button>
              <Button variant="outline" onClick={() => setIsCreateOpen(true)} className="bg-transparent">
                <Plus className="h-4 w-4 mr-2" />
                Create Manual Budget
              </Button>
            </div>
          </Card>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {budgets.map((budget) => {
              const spent = getSpendingForBudget(budget)
              const percentage = (spent / budget.amount) * 100
              const isOverBudget = percentage > 100

              return (
                <Card key={budget.id} className="p-6">
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="text-lg font-semibold text-card-foreground">{budget.category}</h3>
                        {budget.aiGenerated && (
                          <span className="inline-flex items-center gap-1 text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full">
                            <Sparkles className="h-3 w-3" />
                            AI
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground capitalize">{budget.period}</p>
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => deleteBudget(budget.id)}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>

                  <div className="space-y-2 mb-4">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Spent</span>
                      <span className={`font-semibold ${isOverBudget ? "text-destructive" : "text-card-foreground"}`}>
                        ${spent.toFixed(2)} / ${budget.amount.toFixed(2)}
                      </span>
                    </div>
                    <Progress value={Math.min(percentage, 100)} className="h-2" />
                    <div className="flex items-center justify-between text-xs">
                      <span className={isOverBudget ? "text-destructive" : "text-muted-foreground"}>
                        {percentage.toFixed(0)}% used
                      </span>
                      {isOverBudget && (
                        <span className="flex items-center gap-1 text-destructive">
                          <AlertCircle className="h-3 w-3" />
                          Over budget
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="pt-4 border-t border-border">
                    <p className="text-sm text-muted-foreground">${(budget.amount - spent).toFixed(2)} remaining</p>
                  </div>
                </Card>
              )
            })}
          </div>
        )}
      </main>
    </div>
  )
}
