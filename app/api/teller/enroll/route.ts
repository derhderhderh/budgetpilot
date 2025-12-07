import { NextResponse } from "next/server"
import { TELLER_CONFIG } from "@/lib/teller"

export async function POST(request: Request) {
  try {
    const { userId } = await request.json()

    if (!userId) {
      return NextResponse.json({ error: "User ID is required" }, { status: 400 })
    }

    // Create enrollment URL with Teller Connect
    // In production, you would generate a proper enrollment ID
    const enrollmentUrl = `https://teller.io/connect/setup?application_id=${TELLER_CONFIG.applicationId}&environment=${TELLER_CONFIG.environment}`

    return NextResponse.json({
      enrollmentUrl,
      applicationId: TELLER_CONFIG.applicationId,
    })
  } catch (error) {
    console.error("Error creating Teller enrollment:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
