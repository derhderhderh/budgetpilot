// Client-side Firebase initialization and auth helpers
import { initializeApp, getApps, type FirebaseApp } from "firebase/app"
import { getAuth, type Auth } from "firebase/auth"
import { getFirestore, type Firestore } from "firebase/firestore"
import { getFirebaseConfig } from "./firebase"

let app: FirebaseApp
let auth: Auth
let db: Firestore

// Initialize Firebase on the client side
export const initializeFirebase = () => {
  if (getApps().length === 0) {
    app = initializeApp(getFirebaseConfig())
    auth = getAuth(app)
    db = getFirestore(app)
  } else {
    app = getApps()[0]
    auth = getAuth(app)
    db = getFirestore(app)
  }

  return { app, auth, db }
}

// Get Firebase instances (initialize if needed)
export const getFirebaseAuth = () => {
  if (!auth) {
    initializeFirebase()
  }
  return auth
}

export const getFirebaseDb = () => {
  if (!db) {
    initializeFirebase()
  }
  return db
}
