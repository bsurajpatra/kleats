"use client"

import type React from "react"
import { createContext, useContext, useEffect, useState } from "react"

export type UserRole = "student" | "staff" | "customer"

export type User = {
  id?: string | number
  userId?: string | number
  name: string
  email: string
  phoneNo?: string
  studentId?: string
  role?: UserRole
  DayOrHos?: string
}

type AuthContextType = {
  user: User | null
  login: (userData: User, token?: string) => void
  signup: (name: string, email: string, studentId: string, password?: string) => Promise<boolean>
  logout: () => void
  updateUser: (userData: Partial<User>) => void
  isAuthenticated: boolean
  isInitialized: boolean
  isCanteenOwner?: boolean
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  login: () => {},
  signup: async () => false,
  logout: () => {},
  updateUser: () => {},
  isAuthenticated: false,
  isInitialized: false,
  isCanteenOwner: false,
})

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isInitialized, setIsInitialized] = useState(false)

  // Load user from localStorage on mount
  useEffect(() => {
    try {
      const storedUser = localStorage.getItem("user")
      if (storedUser) {
        setUser(JSON.parse(storedUser))
      }
      setIsInitialized(true)
    } catch (error) {
      console.error("Failed to load user from localStorage", error)
      setIsInitialized(true)
    }
  }, [])

  // Save user to localStorage when it changes
  useEffect(() => {
    if (isInitialized) {
      try {
        if (user) {
          localStorage.setItem("user", JSON.stringify(user))
        } else {
          localStorage.removeItem("user")
        }
      } catch (error) {
        console.error("Failed to save user to localStorage", error)
      }
    }
  }, [user, isInitialized])

  const login = (userData: User, token?: string) => {
    if (token && typeof window !== "undefined") {
      localStorage.setItem("token", token)
      localStorage.setItem("auth_token", token)
    }
    setUser(userData)
  }

  const logout = () => {
    try {
      const token =
        (typeof window !== "undefined" && (localStorage.getItem("auth_token") || localStorage.getItem("token"))) ||
        undefined

      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"
      if (token) {
        const url = `${apiUrl.replace(/\/$/, "")}/api/User/auth/logout`
        fetch(url, {
          method: "GET",
          headers: { Authorization: token },
        }).catch(() => {})
      }
    } catch (e) {
    } finally {
      if (typeof window !== "undefined") {
        localStorage.removeItem("auth_token")
        localStorage.removeItem("token")
        localStorage.removeItem("user")
      }
      setUser(null)
    }
  }

  const updateUser = (userData: Partial<User>) => {
    if (user) {
      setUser({ ...user, ...userData })
    } else {
      setUser(userData as User)
    }
  }

  const signup = async (name: string, email: string, studentId: string, password?: string) => {
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"
      const res = await fetch(`${apiUrl.replace(/\/$/, "")}/api/User/auth/dev-login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, name }),
      })
      if (!res.ok) return false
      const data = await res.json()
      if (data.token) {
        login({ id: data.user.userId, name: data.user.name, email: data.user.email, role: "customer" }, data.token)
        return true
      }
      return false
    } catch {
      return false
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        login,
        signup,
        logout,
        updateUser,
        isAuthenticated: !!user,
        isInitialized,
        isCanteenOwner: false,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
