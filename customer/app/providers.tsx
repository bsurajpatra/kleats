"use client"

import type React from "react"

import { CartProvider } from "@/hooks/use-cart"
import { FavoritesProvider } from "@/hooks/use-favorites"
import { OrdersProvider } from "@/hooks/use-orders"
import { AuthProvider } from "@/hooks/use-auth"
export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <CartProvider>
        <FavoritesProvider>
          <OrdersProvider>
            {children}
          </OrdersProvider>
        </FavoritesProvider>
      </CartProvider>
    </AuthProvider>
  )
}
