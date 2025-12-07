import { type NextRequest, NextResponse } from "next/server"
import { stripe } from "@/lib/stripe"
import { getFirebaseDb } from "@/lib/firebase-client"
import { doc, getDoc } from "firebase/firestore"

export async function POST(request: NextRequest) {
  try {
    const { userId } = await request.json()

    if (!userId) {
      return NextResponse.json({ error: "User ID is required" }, { status: 400 })
    }

    const db = getFirebaseDb()
    const subDoc = await getDoc(doc(db, "subscriptions", userId))

    if (!subDoc.exists() || !subDoc.data().stripeCustomerId) {
      return NextResponse.json({ error: "No subscription found" }, { status: 404 })
    }

    const customerId = subDoc.data().stripeCustomerId

    // Create portal session
    const session = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: `${request.headers.get("origin")}/dashboard/settings`,
    })

    return NextResponse.json({ url: session.url })
  } catch (error: any) {
    console.error("[v0] Error creating portal session:", error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
