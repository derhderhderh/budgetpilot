import { NextResponse } from "next/server"

export async function POST(request: Request) {
  try {
    const { description, merchantName, amount } = await request.json()

    if (!description) {
      return NextResponse.json({ error: "Description is required" }, { status: 400 })
    }

    const apiKey = process.env.GOOGLE_GEMINI_API_KEY

    if (!apiKey) {
      console.error("[v0] Gemini API key not configured")
      return NextResponse.json({ error: "AI service not configured" }, { status: 500 })
    }

    // Call Gemini API to categorize transaction
    const prompt = `Categorize this financial transaction into one of these categories: Food & Dining, Transportation, Shopping, Entertainment, Bills & Utilities, Healthcare, Travel, Income, Other.

Transaction details:
- Description: ${description}
- Merchant: ${merchantName || "Unknown"}
- Amount: ${amount}

Return ONLY a JSON object with this format:
{
  "category": "category name",
  "confidence": 0.95
}

The confidence should be a number between 0 and 1 indicating how confident you are in this categorization.`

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
      return NextResponse.json({ error: "AI categorization failed" }, { status: 500 })
    }

    // Parse the AI response
    const aiText = data.candidates?.[0]?.content?.parts?.[0]?.text

    if (!aiText) {
      return NextResponse.json({ error: "Invalid AI response" }, { status: 500 })
    }

    // Extract JSON from the response (remove markdown code blocks if present)
    const jsonMatch = aiText.match(/\{[\s\S]*\}/)
    if (!jsonMatch) {
      return NextResponse.json({ error: "Could not parse AI response" }, { status: 500 })
    }

    const result = JSON.parse(jsonMatch[0])

    return NextResponse.json({
      category: result.category,
      confidence: result.confidence,
    })
  } catch (error) {
    console.error("[v0] Error categorizing transaction:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
