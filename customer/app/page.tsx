"use client"

import { useEffect, useMemo, useState } from "react"
import BottomNavigation from "@/components/bottom-navigation"
import LoadingScreen from "@/components/loading-screen"
import type { MenuItem } from "@/services/canteen-service"
import FoodItemCard from "@/components/food-item-card"
import { useAuth } from "@/hooks/use-auth"
import { useRouter } from "next/navigation"
import Footer from "@/components/footer"
import Logo from "@/components/logo"
import ThemeToggle from "@/components/theme-toggle"
import { motion } from "framer-motion"
import { Star, Utensils, Copy, Check, ArrowRight, CupSoda, Info, Flame, Sparkles } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import Image from "next/image"
import Link from "next/link"
import SearchBar from "@/components/search-bar"
import { isOpenNow, formatOperatingHours } from "@/lib/utils"
import LockOverlay from "@/components/lock-overlay"
import CartIcon from "@/components/cart-icon"

export interface FoodCategoryPlaceholder {
  name: string
  poster: string
  tag?: string
}

// Campus & Cafeteria Food Categories Placeholders with high-quality image links
const UNIVERSITY_CATEGORIES: FoodCategoryPlaceholder[] = [
  {
    name: "Biryani & Rice",
    poster: "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=500&auto=format&fit=crop&q=80",
    tag: "Bestseller",
  },
  {
    name: "Burgers & Sandwiches",
    poster: "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=500&auto=format&fit=crop&q=80",
    tag: "Hot & Quick",
  },
  {
    name: "Pizzas & Breads",
    poster: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=500&auto=format&fit=crop&q=80",
    tag: "Cheesy",
  },
  {
    name: "Rolls & Shawarmas",
    poster: "https://images.unsplash.com/photo-1626777552726-4a6b54c97e46?w=500&auto=format&fit=crop&q=80",
    tag: "Campus Fav",
  },
  {
    name: "South Indian Tiffins",
    poster: "https://images.unsplash.com/photo-1668236543090-82eba5ee5976?w=500&auto=format&fit=crop&q=80",
    tag: "Crispy Dosa",
  },
  {
    name: "North Indian Thali",
    poster: "https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=500&auto=format&fit=crop&q=80",
    tag: "Hearty Meal",
  },
  {
    name: "Maggi & Noodles",
    poster: "https://images.unsplash.com/photo-1612927601601-6638404737ce?w=500&auto=format&fit=crop&q=80",
    tag: "Late Night",
  },
  {
    name: "Chai & Coffee",
    poster: "https://images.unsplash.com/photo-1541167760496-1628856ab772?w=500&auto=format&fit=crop&q=80",
    tag: "Brewed Fresh",
  },
  {
    name: "Juices & Shakes",
    poster: "https://images.unsplash.com/photo-1553530666-ba11a7da3888?w=500&auto=format&fit=crop&q=80",
    tag: "Chilled",
  },
  {
    name: "Snacks & Chaat",
    poster: "https://images.unsplash.com/photo-1601050690597-df0568f70950?w=500&auto=format&fit=crop&q=80",
    tag: "Crispy Samosa",
  },
  {
    name: "Momos & Starters",
    poster: "https://images.unsplash.com/photo-1625246333195-78d9c38ad449?w=500&auto=format&fit=crop&q=80",
    tag: "Steamed & Hot",
  },
  {
    name: "Desserts & Ice Cream",
    poster: "https://images.unsplash.com/photo-1551024709-8f23befc6f87?w=500&auto=format&fit=crop&q=80",
    tag: "Sweet Treats",
  },
]

// Popular university cafeteria staples placeholders aligned with seeded campus canteens
const POPULAR_ITEMS_PLACEHOLDERS: MenuItem[] = [
  {
    id: 101,
    name: "Hyderabadi Chicken Dum Biryani",
    description: "Slow-cooked fragrant long-grain basmati with tender marinated chicken pieces, fresh mint, and spices. Served with raita & salan.",
    price: 160,
    canteen: "Rice & Spice Restaurant",
    canteenName: "Rice & Spice Restaurant",
    canteenId: "4",
    category: "Biryani & Rice",
    image: "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=500&auto=format&fit=crop&q=80",
    rating: 4.9,
    preparationTime: "10 mins",
    available: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: 102,
    name: "Special Cheese Butter Maggi",
    description: "Iconic campus favorite Maggi prepared with sautéed sweet corn, green chilies, extra dollop of Amul butter and molten mozzarella.",
    price: 50,
    canteen: "KL Main Canteen",
    canteenName: "KL Main Canteen",
    canteenId: "5",
    category: "Maggi & Noodles",
    image: "https://images.unsplash.com/photo-1612927601601-6638404737ce?w=500&auto=format&fit=crop&q=80",
    rating: 4.9,
    preparationTime: "5 mins",
    available: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: 103,
    name: "Crispy Double Cheese Veg Burger",
    description: "Golden fried seasoned potato & green pea patty topped with double melted cheddar, crunchy lettuce, and spicy chipotle mayo.",
    price: 75,
    canteen: "KL Adda",
    canteenName: "KL Adda",
    canteenId: "1",
    category: "Burgers & Sandwiches",
    image: "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=500&auto=format&fit=crop&q=80",
    rating: 4.7,
    preparationTime: "7 mins",
    available: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: 104,
    name: "Paneer Butter Masala Thali",
    description: "Rich cottage cheese simmered in buttery tomato makhani sauce with 2 hot butter rotis, fragrant jeera rice, dal, and pickled salad.",
    price: 130,
    canteen: "Rice & Spice Restaurant",
    canteenName: "Rice & Spice Restaurant",
    canteenId: "4",
    category: "North Indian Thali",
    image: "https://images.unsplash.com/photo-1631452180519-c014fe946bc7?w=500&auto=format&fit=crop&q=80",
    rating: 4.8,
    preparationTime: "12 mins",
    available: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: 105,
    name: "Spicy Paneer Tikka Kathi Roll",
    description: "Smoky tandoori paneer tossed with crunchy capsicum, onions, and tangy mint mayo wrapped tightly in a flaky golden paratha.",
    price: 85,
    canteen: "KL Adda",
    canteenName: "KL Adda",
    canteenId: "1",
    category: "Rolls & Shawarmas",
    image: "https://images.unsplash.com/photo-1626777552726-4a6b54c97e46?w=500&auto=format&fit=crop&q=80",
    rating: 4.8,
    preparationTime: "6 mins",
    available: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: 106,
    name: "Ghee Mysore Masala Dosa",
    description: "Crispy South Indian dosa roasted in pure desi ghee, layered with spicy garlic chutney and hot seasoned potato masala with sambar.",
    price: 65,
    canteen: "KL Main Canteen",
    canteenName: "KL Main Canteen",
    canteenId: "5",
    category: "South Indian Tiffins",
    image: "https://images.unsplash.com/photo-1668236543090-82eba5ee5976?w=500&auto=format&fit=crop&q=80",
    rating: 4.8,
    preparationTime: "8 mins",
    available: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: 107,
    name: "Farmhouse Supreme Veg Pizza",
    description: "Oven-baked 7-inch hand-tossed base loaded with rich herb sauce, crisp bell peppers, sweet corn, mushrooms, olives, and mozzarella.",
    price: 140,
    canteen: "US Pizza",
    canteenName: "US Pizza",
    canteenId: "3",
    category: "Pizzas & Breads",
    image: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=500&auto=format&fit=crop&q=80",
    rating: 4.7,
    preparationTime: "12 mins",
    available: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: 108,
    name: "Fresh Orange & Mosambi Juice",
    description: "Freshly squeezed sweet orange and mosambi juice packed with natural vitamin C and served chilled.",
    price: 50,
    canteen: "Naturals",
    canteenName: "Naturals",
    canteenId: "2",
    category: "Juices & Shakes",
    image: "https://images.unsplash.com/photo-1553530666-ba11a7da3888?w=500&auto=format&fit=crop&q=80",
    rating: 4.8,
    preparationTime: "4 mins",
    available: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: 109,
    name: "Belgian Chocolate Shake",
    description: "Thick luscious milkshake loaded with rich Belgian cocoa, fudge syrup, and creamy vanilla ice cream.",
    price: 75,
    canteen: "Naturals",
    canteenName: "Naturals",
    canteenId: "2",
    category: "Juices & Shakes",
    image: "https://images.unsplash.com/photo-1572490122747-3968b75cc699?w=500&auto=format&fit=crop&q=80",
    rating: 4.9,
    preparationTime: "5 mins",
    available: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
]

// 5 Campus Canteens seeded in Database
const SEEDED_CAMPUS_CANTEENS = [
  {
    canteenId: 1,
    CanteenName: "KL Adda",
    Location: "C-Block Ground Floor",
    fromTime: "08:00",
    ToTime: "22:00",
    poster: "https://images.unsplash.com/photo-1554118811-1e0d58224f24?w=700&auto=format&fit=crop&q=80",
  },
  {
    canteenId: 2,
    CanteenName: "Naturals",
    Location: "C-Block 3rd Floor",
    fromTime: "08:30",
    ToTime: "21:30",
    poster: "https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=700&auto=format&fit=crop&q=80",
  },
  {
    canteenId: 3,
    CanteenName: "US Pizza",
    Location: "F Block Ground Floor",
    fromTime: "10:00",
    ToTime: "22:00",
    poster: "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=700&auto=format&fit=crop&q=80",
  },
  {
    canteenId: 4,
    CanteenName: "Rice & Spice Restaurant",
    Location: "E Block Ground Floor",
    fromTime: "09:00",
    ToTime: "21:30",
    poster: "https://images.unsplash.com/photo-1552566626-52f8b828add9?w=700&auto=format&fit=crop&q=80",
  },
  {
    canteenId: 5,
    CanteenName: "KL Main Canteen",
    Location: "Beside R Block",
    fromTime: "07:30",
    ToTime: "22:30",
    poster: "https://images.unsplash.com/photo-1567521464027-f127ff144326?w=700&auto=format&fit=crop&q=80",
  },
]

function resolveImageUrl(path?: string | null) {
  if (!path) return "/placeholder.svg"
  const clean = path.trim().replace(/^\/+(https?:\/\/)/i, "$1")
  if (clean.startsWith("http://") || clean.startsWith("https://") || clean.startsWith("/")) return clean
  const base = (process.env.NEXT_PUBLIC_API_URL || "").replace(/\/$/, "")
  return `${base}/${clean}`
}

export default function Home() {
  const [isLoading, setIsLoading] = useState(() => {
    if (typeof window !== "undefined") {
      const hasLoadedBefore = sessionStorage.getItem("hasLoadedBefore")
      return !hasLoadedBefore
    }
    return true
  })
  const [locked, setLocked] = useState<boolean>(false)
  const [searchQuery, setSearchQuery] = useState("")

  const [canteens, setCanteens] = useState(SEEDED_CAMPUS_CANTEENS)
  const [categories] = useState<FoodCategoryPlaceholder[]>(UNIVERSITY_CATEGORIES)
  const [popularItems] = useState<MenuItem[]>(POPULAR_ITEMS_PLACEHOLDERS)
  const { isAuthenticated } = useAuth()
  const router = useRouter()
  const [copiedOffer, setCopiedOffer] = useState<number | null>(null)
  const [categoriesExpanded, setCategoriesExpanded] = useState(false)
  const [categoryCols, setCategoryCols] = useState(3)

  // Track viewport width to decide how many category tiles fit in one row
  useEffect(() => {
    const computeCols = () => {
      if (typeof window === "undefined") return 3
      const w = window.innerWidth
      if (w >= 768) return 6 // md and up
      if (w >= 640) return 4 // sm
      return 3 // base
    }
    const onResize = () => setCategoryCols(computeCols())
    setCategoryCols(computeCols())
    window.addEventListener("resize", onResize)
    return () => window.removeEventListener("resize", onResize)
  }, [])

  // Fetch real campus canteens from backend database
  useEffect(() => {
    let mounted = true
    const loadCanteens = async () => {
      try {
        const base = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || ""
        const cRes = await fetch(`${base}/api/explore/canteens`, { cache: "no-store" })
        if (cRes.ok) {
          const cJson = await cRes.json()
          if (cJson.code === 1 && Array.isArray(cJson.data) && cJson.data.length > 0) {
            const sorted = [...cJson.data].sort((a, b) => Number(a.canteenId) - Number(b.canteenId))
            if (mounted) setCanteens(sorted)
          }
        }
      } catch (e) {
        // Fall back gracefully
      }
    }
    loadCanteens()
    return () => {
      mounted = false
    }
  }, [])

  useEffect(() => {
    if (isLoading) {
      sessionStorage.setItem("hasLoadedBefore", "true")
      const timer = setTimeout(() => {
        setIsLoading(false)
      }, 1000)

      return () => clearTimeout(timer)
    }
  }, [isLoading])

  // Helper to copy coupon codes
  const copyCoupon = async (code: string, id: number) => {
    try {
      await navigator.clipboard.writeText(code)
      setCopiedOffer(id)
      setTimeout(() => setCopiedOffer(null), 1500)
    } catch (e) {
      console.error("Failed to copy coupon", e)
    }
  }

  if (isLoading) {
    return <LoadingScreen />
  }

  return (
    <>
      <LockOverlay open={locked} onUnlock={() => setLocked(false)} />
      <main className={`min-h-screen pb-24 page-transition ${locked ? "blur-sm pointer-events-none select-none" : ""}`}>
        {/* Top Bar */}
        <div className="sticky top-0 z-20 bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60 p-4 border-b">
          <div className="container mx-auto flex items-center justify-between">
            <Logo imgClassName="h-10 w-auto md:h-11" />
            <div className="hidden md:block md:w-1/3">
              <SearchBar value={searchQuery} onChange={setSearchQuery} placeholder="Search dishes, canteens, snacks..." />
            </div>
            <div className="hidden md:flex md:items-center md:gap-2">
              <ThemeToggle />
              {!isAuthenticated ? (
                <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                  <button
                    onClick={() => router.push("/login")}
                    className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-primary/90 transition-colors"
                  >
                    Login
                  </button>
                </motion.div>
              ) : (
                <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                  <button
                    onClick={() => router.push("/account")}
                    className="rounded-md bg-primary/10 px-4 py-2 text-sm font-medium text-primary hover:bg-primary/20 transition-colors"
                  >
                    My Account
                  </button>
                </motion.div>
              )}
            </div>
          </div>
        </div>

        {/* Hero Section */}
        <section className="relative overflow-hidden bg-gradient-to-b from-background via-background to-transparent">
          <div className="hero-bg-animation" />
          <div className="container px-4 pt-8 pb-6 md:pt-14 md:pb-10 relative z-10">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-10 items-center">
              <motion.div
                initial={{ opacity: 0, x: -40 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.6, ease: "easeOut" }}
              >
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-semibold mb-3">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Campus Food Ordering Made Effortless</span>
                </div>
                <h1 className="text-3xl md:text-4xl lg:text-5xl font-extrabold tracking-tight text-foreground leading-tight">
                  Hot meals & snacks from your favorite <span className="text-primary">canteens</span>
                </h1>
                <p className="mt-3 md:mt-4 text-muted-foreground text-sm md:text-base max-w-xl leading-relaxed">
                  Skip the long lines. Discover trending meals, quick snacks, refreshing drinks, and order in seconds.
                </p>
                <motion.div
                  className="mt-6 flex items-center gap-3"
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, ease: "easeOut", delay: 0.2 }}
                >
                  <Link href="/canteens" passHref>
                    <motion.button
                      whileHover={{ scale: 1.03 }}
                      whileTap={{ scale: 0.97 }}
                      className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-white text-sm font-semibold shadow-lg shadow-primary/25 hover:bg-primary/90 transition-all"
                    >
                      <Utensils className="h-4 w-4" />
                      Browse Canteens
                    </motion.button>
                  </Link>
                  <Link href="#popular" passHref>
                    <motion.button
                      whileHover={{ scale: 1.03 }}
                      whileTap={{ scale: 0.97 }}
                      className="inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-medium border bg-card/80 hover:bg-muted transition-colors"
                    >
                      <Flame className="h-4 w-4 text-amber-500" />
                      Explore Popular
                    </motion.button>
                  </Link>
                </motion.div>
              </motion.div>

              <div className="md:pl-4">
                <motion.div
                  className="flex gap-3 md:gap-4 overflow-x-auto no-scrollbar snap-x snap-mandatory sm:grid sm:grid-cols-2 sm:overflow-visible"
                  initial="hidden"
                  animate="visible"
                  variants={{
                    visible: {
                      transition: { staggerChildren: 0.1, delayChildren: 0.3 },
                    },
                  }}
                >
                  {/* Campus Special card */}
                  <motion.div
                    variants={{ hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0 } }}
                    className="rounded-2xl border bg-card/70 backdrop-blur-md overflow-hidden snap-start min-w-[85%] sm:min-w-0 shadow-sm hover:shadow-md transition-shadow"
                  >
                    <div className="flex items-center gap-3 p-4 bg-gradient-to-br from-primary/10 to-transparent">
                      <div className="h-10 w-10 rounded-xl bg-primary/15 text-primary flex items-center justify-center flex-shrink-0">
                        <Star className="h-5 w-5 fill-primary text-primary" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold leading-tight clamp-2">Campus Favorites</p>
                        <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">Freshly prepared meals rated top by students daily.</p>
                      </div>
                    </div>
                    <div className="p-3.5 pt-2 flex items-center justify-between border-t bg-card/30">
                      <Badge variant="secondary" className="uppercase tracking-wider text-[10px] font-semibold">Special</Badge>
                      <Link href="#popular" passHref>
                        <button className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium hover:bg-secondary transition-colors">
                          View menu
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      </Link>
                    </div>
                  </motion.div>

                  {/* Coupon card: GLUG Zero Gateway Fee */}
                  <motion.div
                    variants={{ hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0 } }}
                    className="rounded-2xl border bg-card/70 backdrop-blur-md overflow-hidden snap-start min-w-[85%] sm:min-w-0 shadow-sm hover:shadow-md transition-shadow"
                  >
                    <div className="flex items-center gap-3 p-4 bg-gradient-to-br from-primary/10 to-transparent">
                      <div className="h-10 w-10 rounded-xl bg-primary/15 text-primary flex items-center justify-center flex-shrink-0">
                        <Sparkles className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold leading-tight clamp-2">Zero Gateway Fees</p>
                        <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">Enter code GLUG to waive 100% gateway & processing fees.</p>
                      </div>
                    </div>
                    <div className="p-3.5 pt-2 flex items-center justify-between border-t bg-card/30">
                      <div className="flex items-center gap-1.5">
                        <Badge variant="secondary" className="uppercase tracking-wider text-[10px] font-bold font-mono px-2 py-0.5">
                          GLUG
                        </Badge>
                        <button
                          onClick={() => copyCoupon("GLUG", 200)}
                          className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium hover:bg-secondary transition-colors"
                          aria-label="Copy coupon GLUG"
                        >
                          {copiedOffer === 200 ? (<><Check className="h-3.5 w-3.5 text-green-500" />Copied</>) : (<><Copy className="h-3.5 w-3.5" />Copy</>)}
                        </button>
                      </div>
                      <Dialog>
                        <DialogTrigger
                          className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium hover:bg-secondary transition-colors"
                          aria-label="View details"
                        >
                          <Info className="h-3 w-3" />
                          <span>Terms</span>
                        </DialogTrigger>
                        <DialogContent className="sm:max-w-md">
                          <DialogHeader>
                            <DialogTitle>Zero Gateway Fees with GLUG</DialogTitle>
                            <DialogDescription>
                              Enter <strong>GLUG</strong> at checkout to completely waive the 3% online payment gateway & platform fee.
                            </DialogDescription>
                          </DialogHeader>
                          <div className="text-sm space-y-2">
                            <ul className="list-disc pl-5 space-y-1 text-muted-foreground text-xs leading-relaxed">
                              <li>100% waiver on gateway & transaction processing fees.</li>
                              <li>Valid on all payment modes including UPI, cards, and net banking.</li>
                              <li>Applicable across all campus canteens with no minimum order value.</li>
                            </ul>
                          </div>
                        </DialogContent>
                      </Dialog>
                    </div>
                  </motion.div>
                </motion.div>

                <Link href="#popular" className="block mt-3" aria-label="Go to Students' favorites">
                  <motion.div
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, ease: "easeOut" }}
                    className="rounded-xl border p-3.5 bg-card/60 backdrop-blur-sm flex items-center justify-between hover:bg-card/90 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-9 w-9 rounded-lg bg-amber-500/10 text-amber-600 flex items-center justify-center">
                        <Flame className="h-5 w-5 fill-amber-500 text-amber-500" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold">Today's Trending Dishes</p>
                        <p className="text-xs text-muted-foreground">Tap to view what other students are ordering</p>
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-muted-foreground" />
                  </motion.div>
                </Link>
              </div>
            </div>
          </div>
        </section>

        <div className="container px-4 py-6">
          <div className="md:hidden mb-6 flex items-center gap-2">
            <SearchBar value={searchQuery} onChange={setSearchQuery} placeholder="Search dishes, canteens, snacks..." />
            <ThemeToggle />
          </div>

          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.1 }}
            transition={{ staggerChildren: 0.1 }}
          >
            {/* Food Categories Section */}
            <motion.section
              className="mb-10"
              variants={{
                hidden: { opacity: 0, y: 30 },
                visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: "easeOut" } },
              }}
            >
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-xl md:text-2xl font-bold tracking-tight">Food Categories</h2>
                  <p className="text-xs text-muted-foreground mt-0.5">Explore by craving & meal type</p>
                </div>
                {!categoriesExpanded && categories.length > (categoryCols - 1) && (
                  <button
                    onClick={() => setCategoriesExpanded(true)}
                    className="text-xs font-semibold text-primary hover:underline flex items-center gap-1"
                  >
                    <span>View All ({categories.length})</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                )}
              </div>

              {!categoriesExpanded ? (
                <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
                  {categories.slice(0, Math.max(0, categoryCols - 1)).map((category) => (
                    <Link href={`/category/${encodeURIComponent(category.name)}`} key={category.name} className="group">
                      <motion.div
                        whileHover={{ y: -4, boxShadow: "0px 8px 24px rgba(0,0,0,0.08)" }}
                        transition={{ type: "spring", stiffness: 300 }}
                        className="h-full"
                      >
                        <Card className="overflow-hidden bg-card/60 backdrop-blur supports-[backdrop-filter]:bg-card/40 h-full border border-border/60 hover:border-primary/40 transition-colors">
                          <CardContent className="flex flex-col items-center justify-center p-3 text-center">
                            <div className="relative mb-2.5 h-14 w-14 rounded-full overflow-hidden shadow-inner ring-2 ring-primary/10 group-hover:ring-primary/40 transition-all">
                              <Image
                                src={resolveImageUrl(category.poster)}
                                alt={category.name}
                                fill
                                className="object-cover transition-transform duration-300 group-hover:scale-110"
                                sizes="56px"
                              />
                            </div>
                            <h3 className="text-xs font-semibold text-foreground truncate w-full group-hover:text-primary transition-colors">
                              {category.name}
                            </h3>
                            {category.tag && (
                              <span className="mt-1 text-[10px] text-muted-foreground font-medium truncate w-full">
                                {category.tag}
                              </span>
                            )}
                          </CardContent>
                        </Card>
                      </motion.div>
                    </Link>
                  ))}
                  
                  {/* View All button tile */}
                  <button onClick={() => setCategoriesExpanded(true)} aria-label="View all food categories" className="group text-left">
                    <motion.div
                      whileHover={{ y: -4, boxShadow: "0px 8px 24px rgba(0,0,0,0.08)" }}
                      transition={{ type: "spring", stiffness: 300 }}
                      className="h-full"
                    >
                      <Card className="overflow-hidden h-full border-dashed border-2 hover:border-primary/50 bg-secondary/5 transition-colors">
                        <CardContent className="flex flex-col items-center justify-center p-3 text-center h-[126px]">
                          <div className="mb-2 rounded-full bg-primary/10 text-primary p-2.5 group-hover:scale-110 transition-transform">
                            <Utensils className="h-5 w-5" />
                          </div>
                          <span className="text-xs font-semibold group-hover:text-primary transition-colors">View All</span>
                          <span className="text-[10px] text-muted-foreground">+{categories.length - (categoryCols - 1)} more</span>
                        </CardContent>
                      </Card>
                    </motion.div>
                  </button>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                    {categories.map((category) => (
                      <Link href={`/category/${encodeURIComponent(category.name)}`} key={category.name} passHref className="group">
                        <motion.div
                          whileHover={{ y: -4, boxShadow: "0px 8px 24px rgba(0,0,0,0.08)" }}
                          transition={{ type: "spring", stiffness: 300 }}
                          className="h-full"
                        >
                          <Card className="overflow-hidden bg-card/60 backdrop-blur supports-[backdrop-filter]:bg-card/40 h-full border border-border/60 hover:border-primary/40 transition-colors">
                            <CardContent className="flex flex-col items-center justify-center p-4 text-center">
                              <div className="relative mb-3 h-16 w-16 rounded-full overflow-hidden shadow-inner ring-2 ring-primary/10 group-hover:ring-primary/40 transition-all">
                                <Image
                                  src={resolveImageUrl(category.poster)}
                                  alt={category.name}
                                  fill
                                  className="object-cover transition-transform duration-300 group-hover:scale-110"
                                  sizes="64px"
                                />
                              </div>
                              <h3 className="text-xs sm:text-sm font-semibold text-foreground group-hover:text-primary transition-colors">
                                {category.name}
                              </h3>
                              {category.tag && (
                                <span className="mt-1 text-[10px] text-muted-foreground font-medium">
                                  {category.tag}
                                </span>
                              )}
                            </CardContent>
                          </Card>
                        </motion.div>
                      </Link>
                    ))}
                  </div>
                  <div className="mt-4 flex justify-center">
                    <button
                      onClick={() => setCategoriesExpanded(false)}
                      className="text-xs font-semibold text-primary hover:underline px-4 py-1.5 rounded-full border border-primary/20 hover:bg-primary/5 transition-colors"
                      aria-label="Show fewer categories"
                    >
                      Show less categories
                    </button>
                  </div>
                </>
              )}
            </motion.section>

            {/* Popular Items Section */}
            <motion.section
              className="mb-10 scroll-mt-16 md:scroll-mt-20"
              id="popular"
              variants={{
                hidden: { opacity: 0, y: 30 },
                visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: "easeOut" } },
              }}
            >
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-xl md:text-2xl font-bold tracking-tight">Popular on Campus</h2>
                  <p className="text-xs text-muted-foreground mt-0.5">Top-rated items loved by students</p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full bg-primary/10 text-primary font-medium">
                  <Star className="w-3.5 h-3.5 fill-primary" />
                  <span>Student Bestsellers</span>
                </span>
              </div>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {popularItems.slice(0, 6).map((item) => {
                  const normalized = { ...item, canteen: (item as any).canteen ?? item.canteenName }
                  return (
                    <motion.div
                      key={item.id}
                      whileHover={{ y: -4, boxShadow: "0px 10px 25px rgba(0,0,0,0.08)" }}
                      transition={{ type: "spring", stiffness: 300 }}
                    >
                      <FoodItemCard
                        item={normalized as any}
                        onAddToCart={(it: any) => {
                          const cid = (it as any).canteenId
                          const isNumeric = typeof cid === "number" || (typeof cid === "string" && /^\d+$/.test(cid))
                          router.push(isNumeric ? `/canteen/${cid}` : "/canteens")
                        }}
                      />
                    </motion.div>
                  )
                })}
              </div>
            </motion.section>

            {/* Campus Canteens Section */}
            <motion.section
              className="mb-8"
              id="canteens"
              variants={{
                hidden: { opacity: 0, y: 30 },
                visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: "easeOut" } },
              }}
            >
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-xl md:text-2xl font-bold tracking-tight">Campus Canteens</h2>
                  <p className="text-xs text-muted-foreground mt-0.5">Pick a cafeteria to explore its full live menu</p>
                </div>
                <Link href="/canteens" className="text-xs font-semibold text-primary hover:underline flex items-center gap-1">
                  <span>View All</span>
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
              <div className="flex gap-4 overflow-x-auto pb-2 no-scrollbar">
                {canteens.map((canteen) => {
                  const isLiveOpen = (canteen as any).isOpen !== false
                  const timeStatus = isOpenNow(canteen.fromTime, canteen.ToTime)
                  const open = isLiveOpen && timeStatus !== false
                  const closed = !open
                  return (
                    <Link href={`/canteen/${canteen.canteenId}`} key={canteen.canteenId} className="min-w-[300px] max-w-[300px] flex-shrink-0" passHref>
                      <motion.div
                        whileHover={{ y: -4, boxShadow: "0px 10px 25px rgba(0,0,0,0.08)" }}
                        transition={{ type: "spring", stiffness: 300 }}
                        className="h-full"
                      >
                        <Card className="overflow-hidden h-full border border-border/70 hover:border-primary/40 transition-colors">
                          <CardContent className="p-0">
                            <div className="relative h-40">
                              <Image
                                src={resolveImageUrl(canteen.poster)}
                                alt={canteen.CanteenName}
                                fill
                                className={`object-cover transition-transform duration-300 hover:scale-105 ${closed ? " grayscale opacity-70" : ""}`}
                                sizes="300px"
                              />
                              <Badge className={`absolute right-2 top-2 shadow-md ${open === true ? "bg-emerald-600 text-white" : "bg-muted text-foreground"}`}>
                                {!isLiveOpen ? "Paused" : open === true ? "Open Now" : "Closed"}
                              </Badge>
                            </div>
                            <div className="p-3.5">
                              <h3 className="text-base font-bold truncate text-foreground">{canteen.CanteenName}</h3>
                              {canteen.Location && (
                                <p className="text-xs text-muted-foreground truncate mt-0.5">{canteen.Location}</p>
                              )}
                              <div className="mt-2 flex items-center justify-between pt-2 border-t text-[11px] text-muted-foreground">
                                <span>{formatOperatingHours(canteen.fromTime, canteen.ToTime)}</span>
                                <span className="font-semibold text-primary">View Menu →</span>
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      </motion.div>
                    </Link>
                  )
                })}
                {/* View All Canteens card */}
                <Link href="/canteens" className="min-w-[240px] max-w-[240px] flex-shrink-0" aria-label="View all campus canteens">
                  <motion.div
                    whileHover={{ y: -4, boxShadow: "0px 10px 25px rgba(0,0,0,0.08)" }}
                    transition={{ type: "spring", stiffness: 300 }}
                    className="h-full"
                  >
                    <Card className="overflow-hidden h-full border-dashed border-2 hover:border-primary/50 bg-secondary/5 flex items-center justify-center transition-colors">
                      <CardContent className="h-full flex flex-col items-center justify-center p-6 text-center gap-3">
                        <div className="h-12 w-12 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                          <Utensils className="h-6 w-6" />
                        </div>
                        <div>
                          <p className="text-sm font-bold text-foreground">Explore All Canteens</p>
                          <p className="text-xs text-muted-foreground mt-0.5">Find food across all campus blocks</p>
                        </div>
                        <div className="flex items-center gap-1 text-xs font-semibold text-primary">
                          <span>See all</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                </Link>
              </div>
            </motion.section>
          </motion.div>
        </div>

        <Footer />
        <BottomNavigation />
        {isAuthenticated && <CartIcon />}
      </main>
    </>
  )
}
