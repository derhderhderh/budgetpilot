import { NextResponse } from "next/server"

export async function POST(request: Request) {
  try {
    const { transactions, period } = await request.json()

    if (!transactions || transactions.length === 0) {
      return NextResponse.json({ error: "Transactions are required" }, { status: 400 })
    }

    const apiKey = process.env.GOOGLE_GEMINI_API_KEY

    if (!apiKey) {
      console.error("[v0] Gemini API key not configured")
      return NextResponse.json({ error: "AI service not configured" }, { status: 500 })
    }

    // Prepare transaction summary
    const categorySpending: Record<string, number> = {}
    transactions.forEach((t: any) => {
      const category = t.aiCategory || t.category || "Other"
      if (t.amount > 0) {
        // Only count expenses
        categorySpending[category] = (categorySpending[category] || 0) + t.amount
      }
    })

    const prompt = `Based on the following spending data over the last ${period}, generate personalized budget recommendations for each category.

Current spending by category:
${Object.entries(categorySpending)
  .map(([category, amount]) => `- ${category}: $${amount.toFixed(2)}`)
  .join("\n")}

Provide realistic budget recommendations that:
1. Account for typical spending patterns
2. Allow for some flexibility
3. Encourage saving where possible
4. Are achievable and not too restrictive

Return ONLY a JSON object with this format:
{
  "budgets": [
    {
      "category": "Food & Dining",
      "recommendedAmount": 500,
      "reasoning": "Brief explanation"
    }
  ],
  "totalRecommended": 2500
}

Include budgets for all categories that had spending, plus any essential categories that might be missing.`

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
      return NextResponse.json({ error: "AI budget generation failed" }, { status: 500 })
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

    return NextResponse.json(result)
  } catch (error) {
    console.error("[v0] Error generating budgets:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
