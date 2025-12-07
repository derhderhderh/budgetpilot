import { NextResponse } from "next/server"

export async function POST(request: Request) {
  try {
    const { transactions } = await request.json()

    if (!transactions || transactions.length === 0) {
      return NextResponse.json({ error: "Transactions are required" }, { status: 400 })
    }

    const apiKey = process.env.GOOGLE_GEMINI_API_KEY

    if (!apiKey) {
      console.error("[v0] Gemini API key not configured")
      return NextResponse.json({ error: "AI service not configured" }, { status: 500 })
    }

    // Group transactions by merchant
    const merchantGroups: Record<string, any[]> = {}
    transactions.forEach((t: any) => {
      const merchant = t.merchantName || t.description
      if (!merchantGroups[merchant]) {
        merchantGroups[merchant] = []
      }
      merchantGroups[merchant].push(t)
    })

    // Find potential recurring patterns
    const potentialSubscriptions = Object.entries(merchantGroups)
      .filter(([_, txns]) => txns.length >= 2) // At least 2 transactions
      .map(([merchant, txns]) => {
        const amounts = txns.map((t: any) => t.amount)
        const dates = txns.map((t: any) => new Date(t.date).getTime())
        const avgAmount = amounts.reduce((a, b) => a + b, 0) / amounts.length

        // Calculate average days between transactions
        const sortedDates = dates.sort((a, b) => a - b)
        const intervals: number[] = []
        for (let i = 1; i < sortedDates.length; i++) {
          intervals.push((sortedDates[i] - sortedDates[i - 1]) / (1000 * 60 * 60 * 24))
        }
        const avgInterval = intervals.length > 0 ? intervals.reduce((a, b) => a + b, 0) / intervals.length : 0

        return {
          merchant,
          avgAmount: avgAmount.toFixed(2),
          avgInterval: Math.round(avgInterval),
          transactionCount: txns.length,
          transactionIds: txns.map((t: any) => t.id),
        }
      })
      .filter((sub) => sub.avgInterval >= 20 && sub.avgInterval <= 90) // Filter for monthly-ish patterns

    if (potentialSubscriptions.length === 0) {
      return NextResponse.json({ subscriptions: [] })
    }

    // Use AI to verify and categorize subscriptions
    const prompt = `Analyze these potential recurring transactions and identify which are likely subscriptions or recurring bills.

Potential subscriptions:
${potentialSubscriptions
  .map(
    (sub) =>
      `- ${sub.merchant}: $${sub.avgAmount}, every ${sub.avgInterval} days (${sub.transactionCount} transactions)`,
  )
  .join("\n")}

For each one that appears to be a real subscription:
1. Determine the billing frequency (weekly, monthly, quarterly, yearly)
2. Calculate the next billing date based on the average interval
3. Categorize it (streaming, software, utilities, etc.)
4. Provide a confidence score (0-1)

Return ONLY a JSON object with this format:
{
  "subscriptions": [
    {
      "merchant": "Netflix",
      "amount": 15.99,
      "frequency": "monthly",
      "category": "Entertainment",
      "confidence": 0.95
    }
  ]
}

Only include entries you're confident are actual subscriptions. Exclude one-time purchases or irregular transactions.`

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: prompt,
                },
              ],
            },
          ],
        }),
      },
    )

    const data = await response.json()

    if (!response.ok) {
      console.error("[v0] Gemini API error:", data)
      return NextResponse.json({ error: "AI subscription detection failed" }, { status: 500 })
    }

    // Parse the AI response
    const aiText = data.candidates?.[0]?.content?.parts?.[0]?.text

    if (!aiText) {
      return NextResponse.json({ subscriptions: [] })
    }

    // Extract JSON from the response
    const jsonMatch = aiText.match(/\{[\s\S]*\}/)
    if (!jsonMatch) {
      return NextResponse.json({ subscriptions: [] })
    }

    const result = JSON.parse(jsonMatch[0])

    // Enrich with transaction IDs
    const enrichedSubscriptions = result.subscriptions.map((sub: any) => {
      const matching = potentialSubscriptions.find((p) => p.merchant === sub.merchant)
      return {
        ...sub,
        transactionIds: matching?.transactionIds || [],
        nextBillingDate: calculateNextBillingDate(sub.frequency),
      }
    })

    return NextResponse.json({ subscriptions: enrichedSubscriptions })
  } catch (error) {
    console.error("[v0] Error detecting subscriptions:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

function calculateNextBillingDate(frequency: string): string {
  const now = new Date()

  switch (frequency) {
    case "weekly":
      now.setDate(now.getDate() + 7)
      break
    case "monthly":
      now.setMonth(now.getMonth() + 1)
      break
    case "quarterly":
      now.setMonth(now.getMonth() + 3)
      break
    case "yearly":
      now.setFullYear(now.getFullYear() + 1)
      break
  }

  return now.toISOString()
}
