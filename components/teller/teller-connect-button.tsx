"use client"

import { useCallback, useState } from "react"
import { Button } from "@/components/ui/button"
import { Loader2 } from "lucide-react"

interface TellerConnectButtonProps {
  userId: string
  onSuccess: (accessToken: string, metadata: any) => void
  onExit?: () => void
}

export function TellerConnectButton({ userId, onSuccess, onExit }: TellerConnectButtonProps) {
  const [loading, setLoading] = useState(false)

  const handleClick = useCallback(async () => {
    setLoading(true)

    try {
      // Get enrollment URL from our API
      const response = await fetch("/api/teller/enroll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      })

      const data = await response.json()

      if (data.enrollmentUrl) {
        // Open Teller Connect in a popup window
        const width = 500
        const height = 700
        const left = window.screen.width / 2 - width / 2
        const top = window.screen.height / 2 - height / 2

        const popup = window.open(
          data.enrollmentUrl,
          "TellerConnect",
          `width=${width},height=${height},left=${left},top=${top}`,
        )

        // Listen for messages from Teller Connect
        const messageHandler = (event: MessageEvent) => {
          // Verify the message is from Teller
          if (event.origin !== "https://teller.io") return

          if (event.data.type === "success") {
            // Access token is provided in the success callback
            const { accessToken, enrollment } = event.data

            // Close popup
            popup?.close()
            setLoading(false)

            // Call success callback
            onSuccess(accessToken, enrollment)

            // Remove event listener
            window.removeEventListener("message", messageHandler)
          } else if (event.data.type === "exit") {
            popup?.close()
            setLoading(false)
            onExit?.()
            window.removeEventListener("message", messageHandler)
          }
        }

        window.addEventListener("message", messageHandler)

        // Check if popup was closed manually
        const checkPopup = setInterval(() => {
          if (!popup || popup.closed) {
            clearInterval(checkPopup)
            setLoading(false)
            onExit?.()
            window.removeEventListener("message", messageHandler)
          }
        }, 1000)
      }
    } catch (error) {
      console.error("Error opening Teller Connect:", error)
      setLoading(false)
    }
  }, [userId, onSuccess, onExit])

  return (
    <Button onClick={handleClick} disabled={loading} size="lg">
      {loading ? (
        <>
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Connecting...
        </>
      ) : (
        "Connect Bank Account"
      )}
    </Button>
  )
}
