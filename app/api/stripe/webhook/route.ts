import { type NextRequest, NextResponse } from "next/server"
import { stripe } from "@/lib/stripe"
import { getFirebaseDb } from "@/lib/firebase-client"
import { doc, setDoc, getDoc } from "firebase/firestore"
import type Stripe from "stripe"

export async function POST(request: NextRequest) {
  const body = await request.text()
  const signature = request.headers.get("stripe-signature")

  if (!signature) {
    return NextResponse.json({ error: "No signature" }, { status: 400 })
  }

  let event: Stripe.Event

  try {
    event = stripe.webhooks.constructEvent(body, signature, process.env.STRIPE_WEBHOOK_SECRET!)
  } catch (err: any) {
    console.error("[v0] Webhook signature verification failed:", err.message)
    return NextResponse.json({ error: err.message }, { status: 400 })
  }

  const db = getFirebaseDb()

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session
        const userId = session.metadata?.userId || session.client_reference_id

        if (!userId) {
          console.error("[v0] No user ID in session metadata")
          break
        }

        // Get the subscription
        const subscription = await stripe.subscriptions.retrieve(session.subscription as string)

        // Update or create subscription document
        await setDoc(
          doc(db, "subscriptions", userId),
          {
            userId,
            tier: "premium",
            stripeCustomerId: session.customer as string,
            stripeSubscriptionId: subscription.id,
            currentPeriodEnd: new Date(subscription.current_period_end * 1000).toISOString(),
            cancelAtPeriodEnd: subscription.cancel_at_period_end,
            aiCategorizationsUsed: 0,
            insightsUsed: 0,
            lastResetDate: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
          { merge: true },
        )

        break
      }

      case "customer.subscription.updated": {
        const subscription = event.data.object as Stripe.Subscription

        // Find user by customer ID
        const customerId = subscription.customer as string
        const db = getFirebaseDb()

        // Search for user with this customer ID
        const subscriptionsRef = doc(db, "subscriptions", customerId)
        const subDoc = await getDoc(subscriptionsRef)

        if (subDoc.exists()) {
          await setDoc(
            subscriptionsRef,
            {
              currentPeriodEnd: new Date(subscription.current_period_end * 1000).toISOString(),
              cancelAtPeriodEnd: subscription.cancel_at_period_end,
              tier: subscription.status === "active" ? "premium" : "free",
              updatedAt: new Date().toISOString(),
            },
            { merge: true },
          )
        }

        break
      }

      case "customer.subscription.deleted": {
        const subscription = event.data.object as Stripe.Subscription
        const customerId = subscription.customer as string

        const subscriptionsRef = doc(db, "subscriptions", customerId)
        const subDoc = await getDoc(subscriptionsRef)

        if (subDoc.exists()) {
          await setDoc(
            subscriptionsRef,
            {
              tier: "free",
              stripeSubscriptionId: null,
              currentPeriodEnd: null,
              cancelAtPeriodEnd: false,
              updatedAt: new Date().toISOString(),
            },
            { merge: true },
          )
        }

        break
      }
    }

    return NextResponse.json({ received: true })
  } catch (error: any) {
    console.error("[v0] Error processing webhook:", error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
