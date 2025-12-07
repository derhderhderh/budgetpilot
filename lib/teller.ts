// Teller.io configuration and helper functions for server-side
// Teller is a free, developer-friendly alternative to Plaid

export const TELLER_CONFIG = {
  applicationId: process.env.TELLER_APPLICATION_ID || "",
  apiKey: process.env.TELLER_API_KEY || "",
  environment: (process.env.TELLER_ENV || "sandbox") as "sandbox" | "production",
}

// Teller API base URL
export const TELLER_API_URL =
  TELLER_CONFIG.environment === "sandbox" ? "https://api.teller.io" : "https://api.teller.io"

// Helper function to create Teller auth header
export function getTellerAuthHeader(): string {
  return `Basic ${Buffer.from(`${TELLER_CONFIG.apiKey}:`).toString("base64")}`
}

// Helper function to make Teller API requests
export async function tellerRequest(endpoint: string, options: RequestInit = {}) {
  const response = await fetch(`${TELLER_API_URL}${endpoint}`, {
    ...options,
    headers: {
      Authorization: getTellerAuthHeader(),
      "Content-Type": "application/json",
      ...options.headers,
    },
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: "Unknown error" }))
    throw new Error(`Teller API error: ${JSON.stringify(error)}`)
  }

  return response.json()
}
