import { NextResponse } from "next/server"
import { tellerRequest } from "@/lib/teller"

export async function POST(request: Request) {
  try {
    const { accessToken, accountId } = await request.json()

    if (!accessToken || !accountId) {
      return NextResponse.json({ error: "Access token and account ID are required" }, { status: 400 })
    }

    // Fetch transactions for a specific account
    const transactions = await tellerRequest(`/accounts/${accountId}/transactions`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    })

    // Transform Teller transactions to our format
    const formattedTransactions = transactions.map((txn: any) => ({
      id: txn.id,
      accountId: txn.account_id,
      amount: Math.abs(Number.parseFloat(txn.amount)),
      date: txn.date,
      description: txn.description,
      merchant: txn.details?.counterparty?.name || txn.description,
      type: Number.parseFloat(txn.amount) < 0 ? "debit" : "credit",
      status: txn.status,
      category: txn.details?.category || "uncategorized",
    }))

    return NextResponse.json({
      transactions: formattedTransactions,
    })
  } catch (error) {
    console.error("Error syncing Teller transactions:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
