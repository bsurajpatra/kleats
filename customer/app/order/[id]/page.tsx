"use client"

import { useEffect, useMemo, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import Link from "next/link"
import Image from "next/image"
import { ArrowLeft, Clock, MapPin, Store, Receipt } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { useToast } from "@/hooks/use-toast"
import BottomNavigation from "@/components/bottom-navigation"
import { CANTEEN_NAMES, formatOrderDateTime } from "@/lib/utils"

type OrderItem = {
  id: number | string
  itemId?: number
  name: string
  ItemName?: string
  price: number
  Price?: number
  quantity: number
  Quantity?: number
  description?: string
  image?: string | null
  ImagePath?: string | null
  packaging?: boolean
}

type OrderDetails = {
  id: number | string
  orderId: number | string
  transactionId?: string
  canteenId?: number | string
  canteenName?: string
  canteenLocation?: string
  canteenPoster?: string | null
  orderTime?: string
  deliveryTime?: string
  orderType?: "dinein" | "pickup" | string
  paymentStatus?: string
  status?: string
  items: OrderItem[]
  subtotal?: number
  parcelPrice?: number
  coupons?: string[]
  grandTotal?: number
  totalAmount?: number
}

export default function OrderDetailsPage() {
  const params = useParams()
  const router = useRouter()
  const { toast } = useToast()

  const orderId = (params?.id as string) || ""
  const [order, setOrder] = useState<OrderDetails | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isReceiptOpen, setIsReceiptOpen] = useState(false)

  const baseUrl = useMemo(() => (process.env.NEXT_PUBLIC_API_URL || "").replace(/\/$/, ""), [])

  useEffect(() => {
    let mounted = true
    const fetchOrder = async () => {
      if (!orderId) return
      setLoading(true)
      setError(null)
      try {
        const token =
          typeof window !== "undefined"
            ? localStorage.getItem("auth_token") || localStorage.getItem("token")
            : null

        if (!token) {
          router.push(`/login?returnTo=/order/${encodeURIComponent(orderId)}`)
          return
        }

        const res = await fetch(`${baseUrl}/api/User/order/details/${encodeURIComponent(orderId)}`, {
          method: "GET",
          headers: {
            Authorization: token,
          },
          cache: "no-store",
        })

        if (!res.ok) {
          // Fallback: query /getOrders and find by id
          const fallbackRes = await fetch(`${baseUrl}/api/User/order/getOrders?requestOffset=0`, {
            headers: { Authorization: token },
            cache: "no-store",
          })
          if (fallbackRes.ok) {
            const json = await fallbackRes.json()
            const items = Array.isArray(json?.data?.items)
              ? json.data.items
              : Array.isArray(json?.data)
              ? json.data
              : Array.isArray(json?.items)
              ? json.items
              : []
            const found = items.find(
              (o: any) =>
                String(o.orderId) === String(orderId) ||
                String(o.id) === String(orderId) ||
                String(o.transactionId) === String(orderId)
            )
            if (found && mounted) {
              const parsedItems = (Array.isArray(found.items) ? found.items : []).map((it: any) => ({
                id: it.itemId || it.id || Math.random(),
                name: it.ItemName || it.name || "Item",
                price: Number(it.Price || it.price || 0),
                quantity: Number(it.Quantity || it.quantity || 1),
                image: it.ImagePath || it.image || null,
                packaging: Boolean(it.packaging || found.orderType === "pickup"),
              }))
              const sub = parsedItems.reduce((acc: number, cur: any) => acc + cur.price * cur.quantity, 0)
              const parcel = Number(found.parcelPrice || 0)
              const parsedCanteenName =
                (found.canteenName && found.canteenName.trim() !== "Canteen")
                  ? found.canteenName
                  : (found.canteenId ? CANTEEN_NAMES[Number(found.canteenId)] : "Campus Canteen")
              setOrder({
                id: found.orderId || found.id || orderId,
                orderId: found.orderId || found.id || orderId,
                transactionId: found.transactionId,
                canteenId: found.canteenId,
                canteenName: parsedCanteenName,
                canteenLocation: found.canteenLocation || found.Location || "",
                orderTime: found.orderTime || found.createdAt,
                deliveryTime: found.deliveryTime,
                orderType: found.orderType || "dinein",
                paymentStatus: found.paymentStatus || "CHARGED",
                status: found.status || "Confirmed",
                items: parsedItems,
                subtotal: sub,
                parcelPrice: parcel,
                grandTotal: sub + parcel,
                totalAmount: sub + parcel,
              })
              setLoading(false)
              return
            }
          }
          throw new Error(`Order #${orderId} not found`)
        }

        const json = await res.json()
        if (json.code !== 1 || !json.data) {
          throw new Error(json.message || "Failed to load order details")
        }

        if (mounted) {
          const d = json.data
          const parsedCanteenName =
            (d.canteenName && d.canteenName.trim() !== "Canteen")
              ? d.canteenName
              : (d.canteenId ? CANTEEN_NAMES[Number(d.canteenId)] : "Campus Canteen")
          setOrder({
            ...d,
            canteenName: parsedCanteenName,
          })
        }
      } catch (err: any) {
        console.error("Order details fetch failed:", err)
        if (mounted) {
          setError(err?.message || "Unable to load order details")
        }
      } finally {
        if (mounted) setLoading(false)
      }
    }

    fetchOrder()
    return () => {
      mounted = false
    }
  }, [orderId, baseUrl, router])

  const resolveItemImage = (path?: string | null) => {
    if (!path) return "/placeholder.svg"
    if (path.startsWith("http://") || path.startsWith("/")) return path
    return `${baseUrl}/${path}`
  }

  if (loading) {
    return (
      <div className="min-h-screen pb-16 page-transition">
        <div className="sticky top-0 z-10 flex items-center bg-background p-4 shadow-sm">
          <Link href="/orders" className="mr-2">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <h1 className="text-xl font-bold">Order Details</h1>
        </div>
        <div className="container px-4 py-6 text-center text-muted-foreground">
          Loading order details…
        </div>
        <BottomNavigation />
      </div>
    )
  }

  if (error || !order) {
    return (
      <div className="min-h-screen pb-16 page-transition">
        <div className="sticky top-0 z-10 flex items-center bg-background p-4 shadow-sm">
          <Link href="/orders" className="mr-2">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <h1 className="text-xl font-bold">Order Details</h1>
        </div>
        <div className="container px-4 py-6 space-y-4">
          <div className="rounded-md border p-4 text-sm text-red-600">
            {error || "Order not found"}
          </div>
          <Link href="/orders">
            <Button variant="outline">Back to My Orders</Button>
          </Link>
        </div>
        <BottomNavigation />
      </div>
    )
  }

  const isPickup = order.orderType === "pickup"
  const resolvedCanteenName =
    (order.canteenName && order.canteenName.trim() !== "Canteen")
      ? order.canteenName
      : (order.canteenId ? CANTEEN_NAMES[Number(order.canteenId)] : null) || "Campus Canteen"

  const formattedOrderTime = formatOrderDateTime(order.orderTime)
  const formattedPickupTime = order.deliveryTime ? formatOrderDateTime(order.deliveryTime) : null

  const subtotal = Number(order.subtotal || order.items.reduce((sum, it) => sum + (it.price || it.Price || 0) * (it.quantity || it.Quantity || 1), 0))
  const packagingCost = Number(order.parcelPrice || 0)
  const grandTotal = Number(order.grandTotal || order.totalAmount || subtotal + packagingCost)

  const statusVariant =
    order.status === "Completed" ? "default" : order.status === "Cancelled" ? "destructive" : "secondary"

  return (
    <div className="min-h-screen pb-16 page-transition">
      {/* Sticky Top Header */}
      <div className="sticky top-0 z-10 flex items-center bg-background p-4 shadow-sm">
        <Link href="/orders" className="mr-2">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <h1 className="text-xl font-bold">Order Details</h1>
      </div>

      <div className="container px-4 py-6 space-y-6">
        {/* Order Status & Info Card */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg font-bold">Order #{order.orderId || order.id}</CardTitle>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="text-xs font-semibold">
                  {isPickup ? "Takeaway (Packaged)" : "Dine-in"}
                </Badge>
                {order.status && (
                  <Badge variant={statusVariant} className="text-xs capitalize font-semibold">
                    {order.status}
                  </Badge>
                )}
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {/* Canteen Row */}
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-foreground">{resolvedCanteenName}</p>
                {order.canteenLocation && (
                  <p className="text-xs text-muted-foreground mt-0.5">{order.canteenLocation}</p>
                )}
              </div>
              {order.canteenId && (
                <Link href={`/canteen/${encodeURIComponent(String(order.canteenId))}`}>
                  <Button size="sm" variant="outline">
                    Explore Canteen
                  </Button>
                </Link>
              )}
            </div>

            {/* Timings & Schedule: Transparent row aligned leftmost & rightmost */}
            <div className="flex items-center justify-between text-xs text-muted-foreground pt-1">
              <span>Order Placed: {formattedOrderTime}</span>
              <span>Target {isPickup ? "Pickup" : "Dining"}: {formattedPickupTime || "As soon as ready"}</span>
            </div>
          </CardContent>
        </Card>

        {/* Ordered Items Card */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Items Ordered</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {order.items.map((item, idx) => (
              <div key={idx} className="flex items-start gap-3">
                <div className="relative h-14 w-14 overflow-hidden rounded-md bg-muted/30 flex-shrink-0">
                  <Image
                    src={resolveItemImage(item.image || item.ImagePath)}
                    alt={item.name || item.ItemName || "Item"}
                    fill
                    className="object-cover"
                  />
                </div>
                <div className="flex-1 flex justify-between gap-2">
                  <div>
                    <h3 className="font-medium text-sm leading-tight">{item.name || item.ItemName}</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      ₹{item.price || item.Price} × {item.quantity || item.Quantity || 1}
                    </p>
                    {item.packaging && (
                      <span className="text-[11px] text-muted-foreground">Packaging included</span>
                    )}
                  </div>
                  <p className="font-medium text-sm">
                    ₹{(item.price || item.Price || 0) * (item.quantity || item.Quantity || 1)}
                  </p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Order Summary & Billing Breakdown */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Order Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span>Subtotal</span>
              <span>₹{subtotal}</span>
            </div>

            {packagingCost > 0 && (
              <div className="flex items-center justify-between text-sm">
                <span>Packaging</span>
                <span>₹{packagingCost}</span>
              </div>
            )}

            {Array.isArray(order.coupons) && order.coupons.length > 0 && (
              <div className="flex items-center justify-between text-sm text-muted-foreground">
                <span>Coupons Applied</span>
                <span>{order.coupons.join(", ")}</span>
              </div>
            )}

            <Separator className="my-2" />

            <div className="flex items-center justify-between font-medium">
              <span>Total Paid</span>
              <span>₹{grandTotal}</span>
            </div>

            {order.transactionId && (
              <div className="pt-2 text-xs text-muted-foreground flex items-center justify-between">
                <span>Transaction Ref:</span>
                <span className="font-mono">{order.transactionId}</span>
              </div>
            )}
          </CardContent>

          <CardFooter className="flex gap-2">
            <Button variant="outline" className="w-full" onClick={() => setIsReceiptOpen(true)}>
              <Receipt className="mr-2 h-4 w-4" />
              Print Receipt
            </Button>
            {order.canteenId && (
              <Link href={`/canteen/${encodeURIComponent(String(order.canteenId))}`} className="w-full">
                <Button className="w-full">Order Again</Button>
              </Link>
            )}
          </CardFooter>
        </Card>
      </div>

      {/* Printable Receipt Dialog */}
      <Dialog open={isReceiptOpen} onOpenChange={setIsReceiptOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-center font-bold text-lg">KL-Eats Digital Receipt</DialogTitle>
            <DialogDescription className="text-center text-xs">
              KL Deemed to be University Campus Cafeteria
            </DialogDescription>
          </DialogHeader>

          <div className="p-4 rounded-md bg-muted/40 border border-dashed font-mono text-xs space-y-3">
            <div className="text-center border-b pb-2">
              <p className="font-bold text-sm">{resolvedCanteenName}</p>
              {order.canteenLocation && (
                <p className="text-[10px] text-muted-foreground">{order.canteenLocation}</p>
              )}
              <p className="text-[10px] text-muted-foreground mt-1">Order Ref: #{order.orderId || order.id}</p>
              <p className="text-[10px] text-muted-foreground">Order Placed: {formattedOrderTime}</p>
              {formattedPickupTime && (
                <p className="text-[10px] text-muted-foreground">
                  Target {isPickup ? "Pickup" : "Dining"}: {formattedPickupTime}
                </p>
              )}
            </div>

            <div className="space-y-1.5 border-b pb-2">
              {order.items.map((it, i) => (
                <div key={i} className="flex justify-between">
                  <span>{it.name || it.ItemName} x{it.quantity || it.Quantity || 1}</span>
                  <span>₹{(it.price || it.Price || 0) * (it.quantity || it.Quantity || 1)}</span>
                </div>
              ))}
              {packagingCost > 0 && (
                <div className="flex justify-between text-muted-foreground">
                  <span>Takeaway Packaging</span>
                  <span>₹{packagingCost}</span>
                </div>
              )}
            </div>

            <div className="flex justify-between font-bold text-sm pt-1">
              <span>GRAND TOTAL</span>
              <span>₹{grandTotal}</span>
            </div>

            <div className="text-[10px] text-center text-muted-foreground pt-2 border-t">
              <p>Payment Mode: Online PG</p>
              <p>Status: {order.paymentStatus || order.status || "PAID"}</p>
              {order.transactionId && <p className="truncate">Txn: {order.transactionId}</p>}
              <p className="mt-1 font-sans">Thank you for ordering with KL-Eats!</p>
            </div>
          </div>

          <div className="flex justify-end gap-2 mt-2">
            <Button variant="outline" size="sm" onClick={() => setIsReceiptOpen(false)}>
              Close
            </Button>
            <Button size="sm" onClick={() => window.print()}>
              Print
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <BottomNavigation />
    </div>
  )
}
