import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// Determine if current time is within a start-end time window.
// Supports formats like "HH:mm" or "H:mm" and "H:mm AM/PM".
// Returns true if open, false if closed, and null if timing is unknown/invalid.
export function isOpenNow(fromTime?: string | null, toTime?: string | null): boolean | null {
  const start = (fromTime || "").trim()
  const end = (toTime || "").trim()
  if (!start || !end) return null

  const parseTime = (t: string) => {
    const ampmMatch = t.match(/^\s*(\d{1,2}):(\d{2})\s*(AM|PM)\s*$/i)
    let hours: number, minutes: number
    if (ampmMatch) {
      hours = parseInt(ampmMatch[1], 10) % 12
      if (ampmMatch[3].toUpperCase() === "PM") hours += 12
      minutes = parseInt(ampmMatch[2], 10)
    } else {
      const match = t.match(/^\s*(\d{1,2}):(\d{2})\s*$/)
      if (!match) return NaN
      hours = parseInt(match[1], 10)
      minutes = parseInt(match[2], 10)
    }
    return hours * 60 + minutes
  }

  const startMin = parseTime(start)
  const endMin = parseTime(end)
  if (isNaN(startMin) || isNaN(endMin)) return null

  const now = new Date()
  const nowMin = now.getHours() * 60 + now.getMinutes()

  // Handle overnight windows (e.g., 22:00 - 06:00)
  if (startMin <= endMin) {
    return nowMin >= startMin && nowMin <= endMin
  } else {
    return nowMin >= startMin || nowMin <= endMin
  }
}

// Convert "HH:mm", "H:mm", "HH:mm:ss" or "H:mm AM/PM" to standard 12-hour format e.g. "8:00 AM", "10:00 PM"
export function formatTime12(timeStr?: string | null): string {
  if (!timeStr) return ""
  const t = timeStr.trim()
  if (!t) return ""
  const ampmMatch = t.match(/^\s*(\d{1,2}):(\d{2})\s*(AM|PM)\s*$/i)
  if (ampmMatch) {
    const h = parseInt(ampmMatch[1], 10)
    const m = ampmMatch[2]
    const period = ampmMatch[3].toUpperCase()
    return `${h}:${m} ${period}`
  }
  const match = t.match(/^\s*(\d{1,2}):(\d{2})(?::\d{2})?\s*$/)
  if (!match) return t
  let h = parseInt(match[1], 10)
  const m = match[2]
  const period = h >= 12 ? "PM" : "AM"
  h = h % 12
  if (h === 0) h = 12
  return `${h}:${m} ${period}`
}

// Format operating hours for display: e.g. "8:00 AM - 10:00 PM"
export function formatOperatingHours(fromTime?: string | null, toTime?: string | null): string {
  const start = formatTime12(fromTime)
  const end = formatTime12(toTime)
  if (start && end) return `${start} - ${end}`
  if (start) return `Opens at ${start}`
  if (end) return `Closes at ${end}`
  return "Timings available inside"
}

// Coupon feature flags (client-safe; NEXT_PUBLIC_ is inlined at build time)
export const FREECANE_ENABLED = (process.env.NEXT_PUBLIC_FREECANE_ENABLED ?? "true").toLowerCase() !== "false"

export const CANTEEN_NAMES: Record<number, string> = {
  1: "KL Adda",
  2: "Naturals",
  3: "US Pizza",
  4: "Rice & Spice Restaurant",
  5: "KL Main Canteen",
}

export function formatOrderDateTime(val?: string | null): string {
  if (!val) return "—"
  const str = String(val).trim()
  if (!str) return "—"
  if (/^\d{1,2}:\d{2}(\s*(AM|PM))?$/i.test(str)) {
    return formatTime12(str)
  }
  const safeVal = str.includes(" ") && !str.includes("T") ? str.replace(" ", "T") : str
  const d = new Date(safeVal)
  if (isNaN(d.getTime())) return str
  
  const datePart = d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })
  const timePart = d.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  })
  return `${datePart} at ${timePart}`
}
