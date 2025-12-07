import { NextResponse } from "next/server"

export async function POST(request: Request) {
  try {
    const { transactions, budgets, subscriptions, period } = await request.json()

    if (!transactions || transactions.length === 0) {
      return NextResponse.json({ error: "Transactions are required" }, { status: 400 })
    }

    const apiKey = process.env.GOOGLE_GEMINI_API_KEY

    if (!apiKey) {
      console.error("[v0] Gemini API key not configured")
      return NextResponse.json({ error: "AI service not configured" }, { status: 500 })
    }

    // Calculate summary statistics
    const totalIncome = transactions
      .filter((t: any) => t.amount < 0)
      .reduce((sum: number, t: any) => sum + Math.abs(t.amount), 0)

    const totalExpenses = transactions
      .filter((t: any) => t.amount > 0)
      .reduce((sum: number, t: any) => sum + t.amount, 0)

    const categorySpending: Record<string, number> = {}
    transactions
      .filter((t: any) => t.amount > 0)
      .forEach((t: any) => {
        const category = t.aiCategory || t.category || "Other"
        categorySpending[category] = (categorySpending[category] || 0) + t.amount
      })

    const topCategories = Object.entries(categorySpending)
      .sort(([, a], [, b]) => (b as number) - (a as number))
      .slice(0, 5)
      .map(([category, amount]) => ({ category, amount }))

    const totalSubscriptionCost =
      subscriptions?.reduce((sum: number, sub: any) => {
        switch (sub.frequency) {
          case "weekly":
            return sum + sub.amount * 4.33
          case "monthly":
            return sum + sub.amount
          case "quarterly":
            return sum + sub.amount / 3
          case "yearly":
            return sum + sub.amount / 12
          default:
            return sum + sub.amount
        }
      }, 0) || 0

    const prompt = `Generate a personalized financial summary and actionable recommendations based on the following data for the ${period}:

**Financial Overview:**
- Total Income: $${totalIncome.toFixed(2)}
- Total Expenses: $${totalExpenses.toFixed(2)}
- Net: $${(totalIncome - totalExpenses).toFixed(2)}
- Number of Transactions: ${transactions.length}

**Top Spending Categories:**
${topCategories.map((cat) => `- ${cat.category}: $${cat.amount.toFixed(2)}`).join("\n")}

**Subscriptions:**
- Active Subscriptions: ${subscriptions?.length || 0}
- Monthly Subscription Cost: $${totalSubscriptionCost.toFixed(2)}

**Budgets:**
${budgets && budgets.length > 0 ? budgets.map((b: any) => `- ${b.category}: $${b.amount.toFixed(2)} ${b.period}`).join("\n") : "No budgets set"}

Provide:
1. A concise summary of financial health (2-3 sentences)
2. 3-5 specific, actionable recommendations to improve financial health
3. Key insights about spending patterns
4. Suggestions for areas to reduce spending

Return ONLY a JSON object with this format:
{
  "summary": "Brief financial health summary...",
  "insights": [
    "Your spending on Food & Dining increased by 15% this month",
    "You've successfully stayed within budget for Transportation",
    "Your savings rate is currently 10% of income"
  ],
  "recommendations": [
    {
      "title": "Reduce dining expenses",
      "description": "Consider meal planning to save $200/month",
      "priority": "high"
    }
  ],
  "savingsOpportunity": 350.50
}`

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
      return NextResponse.json({ error: "AI summary generation failed" }, { status: 500 })
    }

    // Parse the AI response
    const aiText = data.candidates?.[0]?.content?.parts?.[0]?.text

    if (!aiText) {
      return NextResponse.json({ error: "Invalid AI response" }, { status: 500 })
    }

    // Extract JSON from the response
    const jsonMatch = aiText.match(/\{[\s\S]*\}/)
    if (!jsonMatch) {
      return NextResponse.json({ error: "Could not parse AI response" }, { status: 500 })
    }

    const result = JSON.parse(jsonMatch[0])

    return NextResponse.json({
      ...result,
      totalIncome,
      totalExpenses,
      topCategories,
    })
  } catch (error) {
    console.error("[v0] Error generating summary:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
