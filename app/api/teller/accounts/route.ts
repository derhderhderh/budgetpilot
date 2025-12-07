import { NextResponse } from "next/server"
import { tellerRequest } from "@/lib/teller"

export async function POST(request: Request) {
  try {
    const { accessToken, userId } = await request.json()

    if (!accessToken || !userId) {
      return NextResponse.json({ error: "Access token and user ID are required" }, { status: 400 })
    }

    // Fetch accounts using Teller API
    const accounts = await tellerRequest("/accounts", {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    })

    return NextResponse.json({
      accounts,
      accessToken,
    })
  } catch (error) {
    console.error("Error fetching Teller accounts:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
