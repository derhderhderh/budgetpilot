"use client"

import { useEffect, useState } from "react"
import { useAuth } from "@/lib/auth-context"
import { getFirebaseDb } from "@/lib/firebase-client"
import { collection, query, where, getDocs, orderBy, limit, doc, updateDoc } from "firebase/firestore"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  ArrowLeft,
  Search,
  Filter,
  TrendingDown,
  TrendingUp,
  DollarSign,
  Calendar,
  Sparkles,
  Loader2,
} from "lucide-react"
import Link from "next/link"
import type { Transaction } from "@/lib/firebase"
import { TRANSACTION_CATEGORIES } from "@/lib/types"

export default function TransactionsPage() {
  const { user } = useAuth()
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [filteredTransactions, setFilteredTransactions] = useState<Transaction[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [categoryFilter, setCategoryFilter] = useState("all")
  const [categorizingAll, setCategorizingAll] = useState(false)

  useEffect(() => {
    if (user) {
      loadTransactions()
    }
  }, [user])

  useEffect(() => {
    // Filter transactions based on search and category
    let filtered = transactions

    if (searchQuery) {
      filtered = filtered.filter(
        (t) =>
          t.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
          t.merchantName?.toLowerCase().includes(searchQuery.toLowerCase()),
      )
    }

    if (categoryFilter !== "all") {
      filtered = filtered.filter((t) => t.aiCategory === categoryFilter || t.category === categoryFilter)
    }

    setFilteredTransactions(filtered)
  }, [searchQuery, categoryFilter, transactions])

  const loadTransactions = async () => {
    if (!user) return

    try {
      const db = getFirebaseDb()
      const transactionsQuery = query(
        collection(db, "transactions"),
        where("userId", "==", user.uid),
        orderBy("date", "desc"),
        limit(100),
      )

      const transactionsSnapshot = await getDocs(transactionsQuery)

      const transactionsList: Transaction[] = []
      transactionsSnapshot.forEach((doc) => {
        transactionsList.push({ id: doc.id, ...doc.data() } as Transaction)
      })

      setTransactions(transactionsList)
      setFilteredTransactions(transactionsList)
    } catch (error) {
      console.error("[v0] Error loading transactions:", error)
    } finally {
      setLoading(false)
    }
  }

  const categorizeTransaction = async (transaction: Transaction) => {
    if (!user) return

    try {
      const response = await fetch("/api/ai/categorize-transaction", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          description: transaction.description,
          merchantName: transaction.merchantName,
          amount: transaction.amount,
        }),
      })

      const data = await response.json()

      if (data.category) {
        // Update transaction in Firestore
        const db = getFirebaseDb()
        await updateDoc(doc(db, "transactions", transaction.id), {
          aiCategory: data.category,
          aiConfidence: data.confidence,
          updatedAt: new Date().toISOString(),
        })

        // Update local state
        setTransactions((prev) =>
          prev.map((t) =>
            t.id === transaction.id
              ? {
                  ...t,
                  aiCategory: data.category,
                  aiConfidence: data.confidence,
                }
              : t,
          ),
        )
      }
    } catch (error) {
      console.error("[v0] Error categorizing transaction:", error)
    }
  }

  const categorizeAll = async () => {
    setCategorizingAll(true)

    const uncategorized = transactions.filter((t) => !t.aiCategory)

    for (const transaction of uncategorized) {
      await categorizeTransaction(transaction)
      // Add a small delay to avoid rate limiting
      await new Promise((resolve) => setTimeout(resolve, 500))
    }

    setCategorizingAll(false)
  }

  const getTotalIncome = () => {
    return filteredTransactions.filter((t) => t.amount < 0).reduce((sum, t) => sum + Math.abs(t.amount), 0)
  }

  const getTotalExpenses = () => {
    return filteredTransactions.filter((t) => t.amount > 0).reduce((sum, t) => sum + t.amount, 0)
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="h-8 w-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">Loading transactions...</p>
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
          <h1 className="text-2xl font-bold text-card-foreground">Transactions</h1>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        {/* Summary Cards */}
        <div className="grid md:grid-cols-3 gap-4 mb-8">
          <Card className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground mb-1">Total Income</p>
                <p className="text-2xl font-bold text-primary">${getTotalIncome().toFixed(2)}</p>
              </div>
              <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
                <TrendingUp className="h-6 w-6 text-primary" />
              </div>
            </div>
          </Card>

          <Card className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground mb-1">Total Expenses</p>
                <p className="text-2xl font-bold text-destructive">${getTotalExpenses().toFixed(2)}</p>
              </div>
              <div className="h-12 w-12 rounded-lg bg-destructive/10 flex items-center justify-center">
                <TrendingDown className="h-6 w-6 text-destructive" />
              </div>
            </div>
          </Card>

          <Card className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground mb-1">Net</p>
                <p className="text-2xl font-bold text-card-foreground">
                  ${(getTotalIncome() - getTotalExpenses()).toFixed(2)}
                </p>
              </div>
              <div className="h-12 w-12 rounded-lg bg-secondary flex items-center justify-center">
                <DollarSign className="h-6 w-6 text-muted-foreground" />
              </div>
            </div>
          </Card>
        </div>

        {/* Filters and Actions */}
        <Card className="p-4 mb-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search transactions..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>

            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="w-full md:w-[200px]">
                <Filter className="h-4 w-4 mr-2" />
                <SelectValue placeholder="Filter by category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {TRANSACTION_CATEGORIES.map((cat) => (
                  <SelectItem key={cat.name} value={cat.name}>
                    {cat.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Button onClick={categorizeAll} disabled={categorizingAll} variant="outline">
              {categorizingAll ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Categorizing...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 mr-2" />
                  Categorize All
                </>
              )}
            </Button>
          </div>
        </Card>

        {/* Transactions List */}
        <Card className="overflow-hidden">
          {filteredTransactions.length === 0 ? (
            <div className="p-12 text-center">
              <DollarSign className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground">
                {transactions.length === 0
                  ? "No transactions yet. Connect a bank account to start tracking."
                  : "No transactions match your filters."}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {filteredTransactions.map((transaction) => {
                const category =
                  TRANSACTION_CATEGORIES.find((c) => c.name === (transaction.aiCategory || transaction.category)) ||
                  TRANSACTION_CATEGORIES[TRANSACTION_CATEGORIES.length - 1]

                return (
                  <div key={transaction.id} className="p-4 hover:bg-secondary/50 transition-colors">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4 flex-1">
                        <div className={`h-10 w-10 rounded-lg bg-secondary flex items-center justify-center`}>
                          <DollarSign className={`h-5 w-5 ${category.color}`} />
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <p className="font-medium text-card-foreground">
                              {transaction.merchantName || transaction.description}
                            </p>
                            {transaction.aiCategory && (
                              <span className="inline-flex items-center gap-1 text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full">
                                <Sparkles className="h-3 w-3" />
                                AI
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-4 text-sm text-muted-foreground">
                            <span className="flex items-center gap-1">
                              <Calendar className="h-3 w-3" />
                              {new Date(transaction.date).toLocaleDateString()}
                            </span>
                            <span className={category.color}>{transaction.aiCategory || transaction.category}</span>
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <p
                          className={`text-lg font-semibold ${
                            transaction.amount < 0 ? "text-primary" : "text-card-foreground"
                          }`}
                        >
                          {transaction.amount < 0 ? "+" : "-"}${Math.abs(transaction.amount).toFixed(2)}
                        </p>
                        {!transaction.aiCategory && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => categorizeTransaction(transaction)}
                            className="mt-1"
                          >
                            <Sparkles className="h-3 w-3 mr-1" />
                            Categorize
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </Card>
      </main>
    </div>
  )
}
