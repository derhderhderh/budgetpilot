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
    const userDoc = await getDoc(doc(db, "users", userId))

    if (!userDoc.exists()) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    const userData = userDoc.data()
    let customerId: string | undefined

    // Check if user already has a Stripe customer ID
    const subDoc = await getDoc(doc(db, "subscriptions", userId))
    if (subDoc.exists()) {
      customerId = subDoc.data().stripeCustomerId
    }

    // Create Stripe checkout session
    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      customer_email: customerId ? undefined : userData.email,
      client_reference_id: userId,
      payment_method_types: ["card"],
      mode: "subscription",
      line_items: [
        {
          price: process.env.STRIPE_PREMIUM_PRICE_ID,
          quantity: 1,
        },
      ],
      success_url: `${request.headers.get("origin")}/dashboard/settings?success=true`,
      cancel_url: `${request.headers.get("origin")}/dashboard/settings?canceled=true`,
      metadata: {
        userId: userId,
      },
    })

    return NextResponse.json({ sessionId: session.id, url: session.url })
  } catch (error: any) {
    console.error("[v0] Error creating checkout session:", error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
