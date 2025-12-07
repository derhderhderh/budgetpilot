"use client"

import { useEffect, useState } from "react"
import { useAuth } from "@/lib/auth-context"
import { getFirebaseDb } from "@/lib/firebase-client"
import { collection, query, where, getDocs, addDoc } from "firebase/firestore"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { TellerConnectButton } from "@/components/teller/teller-connect-button"
import { TrendingUp, LogOut, Building2, RefreshCw, Crown } from "lucide-react"
import Link from "next/link"
import type { TellerAccount, Transaction } from "@/lib/firebase"

export default function DashboardPage() {
  const { user, signOut, subscription } = useAuth()
  const [accounts, setAccounts] = useState<TellerAccount[]>([])
  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)

  useEffect(() => {
    if (user) {
      loadAccounts()
    }
  }, [user])

  const loadAccounts = async () => {
    if (!user) return

    try {
      const db = getFirebaseDb()
      const accountsQuery = query(collection(db, "tellerAccounts"), where("userId", "==", user.uid))
      const accountsSnapshot = await getDocs(accountsQuery)

      const accountsList: TellerAccount[] = []
      accountsSnapshot.forEach((doc) => {
        accountsList.push({ id: doc.id, ...doc.data() } as TellerAccount)
      })

      setAccounts(accountsList)
    } catch (error) {
      console.error("Error loading accounts:", error)
    } finally {
      setLoading(false)
    }
  }

  const handleTellerSuccess = async (accessToken: string, metadata: any) => {
    if (!user) return

    try {
      const response = await fetch("/api/teller/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accessToken, userId: user.uid }),
      })

      const data = await response.json()

      if (data.accounts && data.accounts.length > 0) {
        const db = getFirebaseDb()
        for (const account of data.accounts) {
          const accountRef = await addDoc(collection(db, "tellerAccounts"), {
            userId: user.uid,
            tellerAccessToken: accessToken,
            tellerAccountId: account.id,
            institutionName: account.institution?.name || "Bank",
            accountName: account.name,
            accountType: account.type,
            accountSubtype: account.subtype,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          })

          await syncTransactions(accessToken, account.id, accountRef.id)
        }

        await loadAccounts()
      }
    } catch (error) {
      console.error("Error handling Teller success:", error)
    }
  }

  const syncTransactions = async (accessToken: string, tellerAccountId: string, firestoreAccountId: string) => {
    if (!user) return

    setSyncing(true)
    try {
      const response = await fetch("/api/teller/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accessToken, accountId: tellerAccountId }),
      })

      const data = await response.json()

      if (data.transactions) {
        const db = getFirebaseDb()
        const batch = data.transactions.map(async (transaction: any) => {
          const transactionData: Omit<Transaction, "id"> = {
            userId: user.uid,
            accountId: firestoreAccountId,
            tellerTransactionId: transaction.id,
            amount: transaction.amount,
            date: transaction.date,
            merchantName: transaction.merchant,
            description: transaction.description,
            category: transaction.category || "Other",
            pending: transaction.status === "pending",
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          }

          await addDoc(collection(db, "transactions"), transactionData)
        })

        await Promise.all(batch)
      }
    } catch (error) {
      console.error("Error syncing transactions:", error)
    } finally {
      setSyncing(false)
    }
  }

  const handleSyncAll = async () => {
    for (const account of accounts) {
      await syncTransactions(account.tellerAccessToken, account.tellerAccountId, account.id)
    }
  }

  const isPremium = subscription?.tier === "premium"

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="h-8 w-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">Loading your dashboard...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center">
              <TrendingUp className="h-5 w-5 text-primary-foreground" />
            </div>
            <span className="text-xl font-bold text-card-foreground">BudgetPilot</span>
          </div>
          <div className="flex items-center gap-4">
            {!isPremium && (
              <Link href="/dashboard/settings">
                <Button variant="outline" size="sm">
                  <Crown className="h-4 w-4 mr-2" />
                  Upgrade
                </Button>
              </Link>
            )}
            {isPremium && (
              <div className="flex items-center gap-2 px-3 py-1 bg-primary/10 rounded-full">
                <Crown className="h-4 w-4 text-primary" />
                <span className="text-sm font-medium text-primary">Premium</span>
              </div>
            )}
            <Link href="/dashboard/settings">
              <Button variant="ghost" size="sm">
                Settings
              </Button>
            </Link>
            <span className="text-sm text-muted-foreground">Welcome, {user?.displayName || user?.email}</span>
            <Button variant="ghost" size="sm" onClick={signOut}>
              <LogOut className="h-4 w-4 mr-2" />
              Sign Out
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground mb-2">Dashboard</h1>
          <p className="text-muted-foreground">Manage your finances and track your spending</p>
        </div>

        {/* Navigation Cards */}
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <Link href="/dashboard/transactions">
            <Card className="p-6 hover:shadow-lg transition-shadow cursor-pointer">
              <div className="flex items-center gap-4">
                <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
                  <TrendingUp className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold text-card-foreground">Transactions</h3>
                  <p className="text-sm text-muted-foreground">View all</p>
                </div>
              </div>
            </Card>
          </Link>

          <Link href="/dashboard/budgets">
            <Card className="p-6 hover:shadow-lg transition-shadow cursor-pointer">
              <div className="flex items-center gap-4">
                <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
                  <TrendingUp className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold text-card-foreground">Budgets</h3>
                  <p className="text-sm text-muted-foreground">Manage budgets</p>
                </div>
              </div>
            </Card>
          </Link>

          <Link href="/dashboard/subscriptions">
            <Card className="p-6 hover:shadow-lg transition-shadow cursor-pointer">
              <div className="flex items-center gap-4">
                <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
                  <RefreshCw className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold text-card-foreground">Subscriptions</h3>
                  <p className="text-sm text-muted-foreground">Track recurring</p>
                </div>
              </div>
            </Card>
          </Link>

          <Link href="/dashboard/insights">
            <Card className="p-6 hover:shadow-lg transition-shadow cursor-pointer">
              <div className="flex items-center gap-4">
                <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
                  <TrendingUp className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold text-card-foreground">Insights</h3>
                  <p className="text-sm text-muted-foreground">AI recommendations</p>
                </div>
              </div>
            </Card>
          </Link>
        </div>

        {/* Connected Accounts Section */}
        <Card className="p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-xl font-semibold text-card-foreground mb-1">Connected Bank Accounts</h2>
              <p className="text-sm text-muted-foreground">
                {accounts.length === 0
                  ? "Connect your bank account to start tracking transactions"
                  : `${accounts.length} account${accounts.length === 1 ? "" : "s"} connected`}
              </p>
            </div>
            {accounts.length > 0 && (
              <Button onClick={handleSyncAll} disabled={syncing} variant="outline">
                {syncing ? (
                  <>
                    <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                    Syncing...
                  </>
                ) : (
                  <>
                    <RefreshCw className="h-4 w-4 mr-2" />
                    Sync All
                  </>
                )}
              </Button>
            )}
          </div>

          {accounts.length === 0 ? (
            <div className="text-center py-12">
              <div className="h-16 w-16 rounded-full bg-secondary flex items-center justify-center mx-auto mb-4">
                <Building2 className="h-8 w-8 text-muted-foreground" />
              </div>
              <p className="text-muted-foreground mb-6">No bank accounts connected yet</p>
              {user && <TellerConnectButton userId={user.uid} onSuccess={handleTellerSuccess} />}
            </div>
          ) : (
            <div className="space-y-4">
              {accounts.map((account) => (
                <div key={account.id} className="flex items-center justify-between p-4 border border-border rounded-lg">
                  <div className="flex items-center gap-4">
                    <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                      <Building2 className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <p className="font-medium text-card-foreground">{account.institutionName}</p>
                      <p className="text-sm text-muted-foreground">{account.accountName}</p>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => syncTransactions(account.tellerAccessToken, account.tellerAccountId, account.id)}
                    disabled={syncing}
                  >
                    <RefreshCw className="h-4 w-4 mr-2" />
                    Sync
                  </Button>
                </div>
              ))}

              <div className="pt-4 flex justify-center">
                {user && <TellerConnectButton userId={user.uid} onSuccess={handleTellerSuccess} />}
              </div>
            </div>
          )}
        </Card>
      </main>
    </div>
  )
}
