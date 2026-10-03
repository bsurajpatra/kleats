export interface MenuItem {
  id: number
  name: string
  description?: string
  price: number
  image?: string
  category?: string
  canteenId?: string | number
  canteenName?: string
  canteen?: string
  available?: boolean
  rating?: number
  preparationTime?: string
  ingredients?: string[]
  nutritionInfo?: any
  createdAt?: string
  updatedAt?: string
}

export interface Canteen {
  id: string | number
  name: string
  location?: string
  image?: string
  isOpen?: boolean
  rating?: number
  deliveryTime?: string
}
