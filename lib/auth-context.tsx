"use client"

import type React from "react"

import { createContext, useContext, useEffect, useState } from "react"
import type { User as FirebaseUser } from "firebase/auth"
import { onAuthStateChanged, signOut as firebaseSignOut } from "firebase/auth"
import { getFirebaseAuth, getFirebaseDb } from "./firebase-client"
import { doc, getDoc } from "firebase/firestore"
import type { SubscriptionStatus } from "./types"

interface AuthContextType {
  user: FirebaseUser | null
  loading: boolean
  signOut: () => Promise<void>
  subscription: SubscriptionStatus | null
  refreshSubscription: () => Promise<void>
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  signOut: async () => {},
  subscription: null,
  refreshSubscription: async () => {},
})

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider")
  }
  return context
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<FirebaseUser | null>(null)
  const [loading, setLoading] = useState(true)
  const [subscription, setSubscription] = useState<SubscriptionStatus | null>(null)

  const loadSubscription = async (userId: string) => {
    try {
      const db = getFirebaseDb()
      const subDoc = await getDoc(doc(db, "subscriptions", userId))

      if (subDoc.exists()) {
        setSubscription(subDoc.data() as SubscriptionStatus)
      } else {
        // Default to free tier
        setSubscription({ tier: "free" })
      }
    } catch (error) {
      console.error("[v0] Error loading subscription:", error)
      setSubscription({ tier: "free" })
    }
  }

  useEffect(() => {
    const auth = getFirebaseAuth()
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setUser(user)
      if (user) {
        await loadSubscription(user.uid)
      } else {
        setSubscription(null)
      }
      setLoading(false)
    })

    return () => unsubscribe()
  }, [])

  const signOut = async () => {
    const auth = getFirebaseAuth()
    await firebaseSignOut(auth)
  }

  const refreshSubscription = async () => {
    if (user) {
      await loadSubscription(user.uid)
    }
  }

  return (
    <AuthContext.Provider value={{ user, loading, signOut, subscription, refreshSubscription }}>
      {children}
    </AuthContext.Provider>
  )
}
