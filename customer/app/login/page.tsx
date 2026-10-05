"use client"

import type React from "react"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import Image from "next/image"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { ArrowLeft } from "lucide-react"
import { useSearchParams } from "next/navigation"

export default function LoginPage() {
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")
  const searchParams = useSearchParams()
  const codeHandledRef = useRef(false)

  // Build Google OAuth URL on demand to ensure window is available
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID
  const configuredRedirect = process.env.NEXT_PUBLIC_GOOGLE_REDIRECT_URI
  const hasClientId = !!clientId

  const googleAuthUrl = useMemo(() => {
    const base = "https://accounts.google.com/o/oauth2/v2/auth"
    const redirectUri = configuredRedirect
      ? configuredRedirect
      : typeof window !== "undefined"
        ? `${window.location.origin}/login`
        : ""

    const params = new URLSearchParams({
      client_id: clientId || "",
      redirect_uri: redirectUri,
      response_type: "code",
      scope: "openid email profile",
      prompt: "consent",
      access_type: "offline",
    })
    return `${base}?${params.toString()}`
  }, [clientId, configuredRedirect])

  const startGoogleLogin = useCallback(() => {
    setError("")
    if (!hasClientId) {
      setError("Google OAuth is not configured. Please set NEXT_PUBLIC_GOOGLE_CLIENT_ID.")
      return
    }
    // Preserve return URL across the OAuth roundtrip
    try {
      const rt = searchParams?.get("returnTo")
      if (rt) sessionStorage.setItem("postLoginReturnTo", rt)
    } catch {}
    window.location.href = googleAuthUrl
  }, [googleAuthUrl, hasClientId, searchParams])

  // Handle OAuth callback (?code=...)
  useEffect(() => {
    const err = searchParams?.get("error")
    const errDesc = searchParams?.get("error_description")
    if (err) {
      setError(
        errDesc ||
          (err === "redirect_uri_mismatch"
            ? "Redirect URI mismatch. Ensure NEXT_PUBLIC_GOOGLE_REDIRECT_URI and Google Console settings match."
            : `OAuth error: ${err}`),
      )
      console.error(`OAuth error: ${err} - ${errDesc || "No description provided"}`)
      return
    }

    const code = searchParams?.get("code")
    if (!code) return
    if (codeHandledRef.current) return
    codeHandledRef.current = true

    const doAuth = async () => {
      setIsLoading(true)
      setError("")
      try {
        const base = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000").replace(/\/$/, "")
        const fullUrl = `${base}/api/User/auth/login-oauth`

        const controller = new AbortController()
        const timeoutId = setTimeout(() => controller.abort(), 30000)

        let res: Response

        try {
          res = await fetch(fullUrl, {
            method: "POST",
            headers: { 
              "Content-Type": "application/json", 
              "Accept": "application/json"
            },
            body: JSON.stringify({ code }),
            signal: controller.signal,
            cache: "no-cache",
          })
        } catch (fetchErr: any) {
          console.error(`Fetch error: ${fetchErr?.message || "Unknown error"}`)
          throw new Error(`OAuth request failed: ${fetchErr?.message || "Network error"}`)
        } finally {
          clearTimeout(timeoutId)
        }

        if (!res.ok) {
          const text = await res.text().catch(() => "")
          console.error(`OAuth login failed (${res.status}):`, text)
          throw new Error(`OAuth login failed (${res.status})${text ? `: ${text}` : ""}`)
        }

        const data: {
          message: string
          user: { userId: number; name: string; email: string }
          token: string
        } = await res.json()

        if (!data.token) {
          throw new Error("Authentication failed: No token received")
        }

        try {
          localStorage.setItem("token", data.token)
          localStorage.setItem("auth_token", data.token)

          const normalizedUser = {
            id: String(data.user.userId),
            name: data.user.name,
            email: data.user.email,
            role: "customer",
          }
          localStorage.setItem("user", JSON.stringify(normalizedUser))
        } catch (storageErr) {
          console.error("Failed to store authentication data:", storageErr)
          throw new Error("Failed to complete authentication: Storage error")
        }

        let returnTo = searchParams?.get("returnTo") || "/"
        if (returnTo === "/") {
          try {
            const stored = sessionStorage.getItem("postLoginReturnTo")
            if (stored) returnTo = stored
            sessionStorage.removeItem("postLoginReturnTo")
          } catch {}
        }
        const sep = returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : ""
        window.location.replace(`/complete-profile${sep}`)
      } catch (err: any) {
        console.error(err)
        setError(err?.message || "An error occurred. Please try again.")
        setIsLoading(false)
      }
    }

    void doAuth()
  }, [searchParams])

  return (
    <div className="container flex min-h-screen flex-col items-center justify-center px-4 py-8">
      <Link href="/" className="absolute left-4 top-4 flex items-center text-sm text-muted-foreground">
        <ArrowLeft className="mr-1 h-4 w-4" />
        Back to Home
      </Link>

      <div className="mx-auto w-full max-w-md">
        <div className="mb-6 text-center">
          <div className="mx-auto flex items-center justify-center">
            <Image
              src="/KL-eats.png"
              alt="KL-Eats"
              width={280}
              height={120}
              className="h-28 w-auto object-contain"
              priority
            />
          </div>
          <p className="text-muted-foreground text-sm mt-1">Secure Google Sign-In</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Welcome Back!</CardTitle>
            <CardDescription>Sign in with your Google account</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button
              onClick={startGoogleLogin}
              className="w-full flex items-center justify-center gap-3 py-5 text-base font-medium"
              disabled={isLoading}
              variant="default"
            >
              <svg className="h-5 w-5 bg-white rounded-full p-0.5 flex-shrink-0" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
              <span>{isLoading ? "Signing in..." : "Continue with Google"}</span>
            </Button>
            <div className="flex justify-between">
              <p className="text-xs text-muted-foreground">We never store your password.</p>
            </div>
          </CardContent>
          <CardFooter className="flex flex-col">
            <p className="mt-2 text-center text-sm">
              Don&apos;t have an account? You can create one during Google sign-in.
            </p>
          </CardFooter>
        </Card>
      </div>
    </div>
  )
}
