"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import BottomNavigation from "@/components/bottom-navigation"
import PageHeader from "@/components/page-header"
import { CANTEEN_NAMES, formatOrderDateTime } from "@/lib/utils"

type AnyOrder = Record<string, any>

export default function OrdersPage() {
  const router = useRouter()
  const [orders, setOrders] = useState<AnyOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    const run = async () => {
      try {
        setLoading(true)
        setError(null)
        const token =
          (typeof window !== "undefined" && (localStorage.getItem("auth_token") || localStorage.getItem("token"))) ||
          null
        if (!token) {
          router.push("/login")
          return
        }
        const base = (process.env.NEXT_PUBLIC_API_URL || "").replace(/\/$/, "")
        const url = `${base}/api/User/order/getOrders?requestOffset=0`
        const res = await fetch(url, {
          method: "GET",
          headers: {
            // Backend expects raw token (no Bearer prefix)
            Authorization: token,
          },
          cache: "no-store",
        })
        const text = await res.text()
        if (!res.ok) {
          throw new Error(text || `HTTP ${res.status}`)
        }
        let data: any
        try {
          data = JSON.parse(text)
        } catch {
          throw new Error("Invalid JSON response")
        }
        // Support multiple shapes: [..], { data: [...] }, { data: { items: [...] } }, { items: [...] }, { orders: [...] }
        let list: AnyOrder[] = []
        if (Array.isArray(data)) {
          list = data
        } else if (Array.isArray(data?.data)) {
          list = data.data
        } else if (Array.isArray(data?.data?.items)) {
          list = data.data.items
        } else if (Array.isArray(data?.items)) {
          list = data.items
        } else if (Array.isArray(data?.orders)) {
          list = data.orders
        }
        if (active) setOrders(list)
      } catch (e: any) {
        console.error("Failed to load orders", e)
        if (active) setError(e?.message || "Failed to load orders")
      } finally {
        if (active) setLoading(false)
      }
    }
    run()
    return () => {
      active = false
    }
  }, [router])

  const normalized = useMemo(() => orders.map(normalizeOrder), [orders])

  return (
    <div className="min-h-screen pb-16 page-transition">
      <PageHeader title="My Orders" />

      <div className="container px-4 py-6">
        {loading ? (
          <div className="text-center text-muted-foreground">Loading orders…</div>
        ) : error ? (
          <div className="rounded-md border p-4 text-sm text-red-600">{error}</div>
        ) : normalized.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-muted-foreground">No orders yet</CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {normalized.map((o) => (
              <Card
                key={o.id}
                className="cursor-pointer hover:shadow-sm transition-shadow"
                onClick={() => router.push(`/order/${encodeURIComponent(String(o.id))}`)}
              >
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base font-bold">Order #{o.id}</CardTitle>
                    {o.status && (
                      <Badge variant={o.status === "Completed" ? "default" : o.status === "Cancelled" ? "destructive" : "secondary"}>
                        {o.status}
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {o.date ? formatOrderDateTime(o.date) : ""}
                  </p>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-bold text-foreground">{o.canteenName}</p>
                      {typeof o.total === "number" && <p className="text-sm font-bold text-foreground">₹{o.total}</p>}
                    </div>
                    {o.itemsLabel && (
                      <p className="text-sm text-muted-foreground truncate" title={o.itemsLabel}>
                        {o.itemsLabel}
                      </p>
                    )}
                    <div className="pt-2 flex justify-end gap-2">
                      {o.canteenId && (
                        <Link href={`/canteen/${encodeURIComponent(String(o.canteenId))}`} onClick={(e) => e.stopPropagation()}>
                          <Button size="sm" variant="outline">Explore Canteen</Button>
                        </Link>
                      )}
                      <Button
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation()
                          router.push(`/order/${encodeURIComponent(String(o.id))}`)
                        }}
                      >
                        View Details
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      <BottomNavigation />
    </div>
  )
}

function normalizeOrder(src: AnyOrder) {
  const id = src.id ?? src.orderId ?? src.OrderId ?? src._id ?? src.pid ?? "-"
  const canteenId =
    src.canteenId ?? src.CanteenId ?? src.canteen_id ?? src.canteen?.id ?? src.canteen?.canteenId ?? null
  const rawCanteenName = src.canteenName ?? src.CanteenName ?? src.canteen?.name ?? src.canteen?.CanteenName ?? ""
  const canteenName = (rawCanteenName && rawCanteenName.trim() !== "Canteen")
    ? rawCanteenName
    : (canteenId && CANTEEN_NAMES[Number(canteenId)]) || "Campus Canteen"
  const date = src.createdAt ?? src.orderDate ?? src.OrderDate ?? src.orderTime ?? null
  let total = src.totalAmount ?? src.total ?? src.TotalAmount ?? null
  const status = src.status ?? src.orderStatus ?? src.OrderStatus ?? null

  const rawItems = src.items ?? src.orderItems ?? src.Items ?? []
  // Compute a total if missing
  if (total == null && Array.isArray(rawItems)) {
    try {
      const itemsTotal = rawItems.reduce((sum: number, it: any) => {
        const price = Number(it.Price ?? it.price ?? it.amount ?? 0)
        const qty = Number(it.Quantity ?? it.quantity ?? it.qty ?? 1)
        return sum + price * qty
      }, 0)
      const extras = Number(src.parcelPrice ?? src.deliveryFee ?? 0)
      total = Math.max(0, Math.round((itemsTotal + extras) * 100) / 100)
    } catch {}
  }
  const itemsLabel = Array.isArray(rawItems)
    ? rawItems
        .map((it: any) => {
          const name = it.name ?? it.itemName ?? it.ItemName ?? it.foodName ?? it.title ?? "Item"
          const qty = it.quantity ?? it.qty ?? it.Quantity ?? 1
          return `${name} (x${qty})`
        })
        .join(", ")
    : typeof rawItems === "string"
      ? rawItems
      : ""

  return { id, canteenId, canteenName, date, total, status, itemsLabel }
}
