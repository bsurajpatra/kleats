const mysql = require('mysql2/promise');
const path = require('path');
const dotenv = require('dotenv');
const fs = require('fs');
const bcrypt = require('bcrypt');

dotenv.config({ path: path.join(__dirname, '../.env') });

const dbConfig = {
  host: process.env.mysql_host || '127.0.0.1',
  port: Number(process.env.mysql_port) || 3306,
  user: process.env.mysql_user || 'root',
  password: process.env.mysql_password || '',
  database: process.env.mysql_database || 'kleatsdatabase'
};

const CANTEENS_SEED = [
  {
    CanteenId: 1,
    username: 'adda',
    password: 'adda@123',
    CanteenName: 'KL Adda',
    email: 'adda@kleats.in',
    phone: '9876543201',
    Location: 'C-Block Ground Floor',
    fromTime: '08:00',
    ToTime: '22:00',
    prepTime: '15-20 mins',
    accessTo: 'ALL',
    isOpen: 1,
    poster: 'https://images.unsplash.com/photo-1554118811-1e0d58224f24?w=700&auto=format&fit=crop&q=80',
    upiId: 'kladda@upi',
    packingCharge: 10.00,
    telegramIds: '',
    telegramOrderNotify: 1
  },
  {
    CanteenId: 2,
    username: 'naturals',
    password: 'naturals@123',
    CanteenName: 'Naturals',
    email: 'naturals@kleats.in',
    phone: '9876543202',
    Location: 'C-Block 3rd Floor',
    fromTime: '08:30',
    ToTime: '21:30',
    prepTime: '10-15 mins',
    accessTo: 'ALL',
    isOpen: 1,
    poster: 'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=700&auto=format&fit=crop&q=80',
    upiId: 'naturals@upi',
    packingCharge: 10.00,
    telegramIds: '',
    telegramOrderNotify: 1
  },
  {
    CanteenId: 3,
    username: 'uspizza',
    password: 'uspizza@123',
    CanteenName: 'US Pizza',
    email: 'uspizza@kleats.in',
    phone: '9876543203',
    Location: 'F Block Ground Floor',
    fromTime: '10:00',
    ToTime: '22:00',
    prepTime: '20-25 mins',
    accessTo: 'ALL',
    isOpen: 1,
    poster: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=700&auto=format&fit=crop&q=80',
    upiId: 'uspizza@upi',
    packingCharge: 15.00,
    telegramIds: '',
    telegramOrderNotify: 1
  },
  {
    CanteenId: 4,
    username: 'rice&spice',
    password: 'rice&spice@123',
    CanteenName: 'Rice & Spice Restaurant',
    email: 'ricespice@kleats.in',
    phone: '9876543204',
    Location: 'E Block Ground Floor',
    fromTime: '09:00',
    ToTime: '21:30',
    prepTime: '15-20 mins',
    accessTo: 'ALL',
    isOpen: 1,
    poster: 'https://images.unsplash.com/photo-1552566626-52f8b828add9?w=700&auto=format&fit=crop&q=80',
    upiId: 'ricespice@upi',
    packingCharge: 10.00,
    telegramIds: '',
    telegramOrderNotify: 1
  },
  {
    CanteenId: 5,
    username: 'klmain',
    password: 'klmain@123',
    CanteenName: 'KL Main Canteen',
    email: 'klmain@kleats.in',
    phone: '9876543205',
    Location: 'Beside R Block',
    fromTime: '07:30',
    ToTime: '22:30',
    prepTime: '10-15 mins',
    accessTo: 'ALL',
    isOpen: 1,
    poster: 'https://images.unsplash.com/photo-1567521464027-f127ff144326?w=700&auto=format&fit=crop&q=80',
    upiId: 'klmain@upi',
    packingCharge: 10.00,
    telegramIds: '',
    telegramOrderNotify: 1
  }
];

function seedJsonFiles() {
  const dataDir = path.join(__dirname, '../Data');
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  // 1. KL Adda
  const addaData = {
    canteenId: 1,
    CanteenName: "KL Adda",
    Location: "C-Block Ground Floor",
    fromTime: "08:00",
    ToTime: "22:00",
    accessTo: "ALL",
    poster: "https://images.unsplash.com/photo-1554118811-1e0d58224f24?w=700&auto=format&fit=crop&q=80",
    packingCharge: 10,
    category: [
      {
        name: "Starters & Snacks",
        no_of_items: 2,
        poster: "https://images.unsplash.com/photo-1601050690597-df0568f70950?w=500&auto=format&fit=crop&q=80",
        startTime: "08:00",
        endTime: "22:00",
        isAvalable: true,
        avalableDays: [1, 2, 3, 4, 5, 6, 7],
        items: [1, 2]
      },
      {
        name: "Rolls & Sandwiches",
        no_of_items: 2,
        poster: "https://images.unsplash.com/photo-1626777552726-4a6b54c97e46?w=500&auto=format&fit=crop&q=80",
        startTime: "08:00",
        endTime: "22:00",
        isAvalable: true,
        avalableDays: [1, 2, 3, 4, 5, 6, 7],
        items: [3, 4]
      },
      {
        name: "Beverages",
        no_of_items: 1,
        poster: "https://images.unsplash.com/photo-1541167760496-1628856ab772?w=500&auto=format&fit=crop&q=80",
        startTime: "08:00",
        endTime: "22:00",
        isAvalable: true,
        avalableDays: [1, 2, 3, 4, 5, 6, 7],
        items: [5]
      }
    ],
    item: {
      "1": {
        ItemId: 1,
        ItemName: "Crispy Veg Manchurian",
        tags: ["veg", "chinese", "starter"],
        Description: "Crispy fried vegetable balls tossed in spicy garlic Chinese sauce",
        Price: 80,
        ava: true,
        ImagePath: "https://images.unsplash.com/photo-1625246333195-78d9c38ad449?w=500&auto=format&fit=crop&q=80",
        category: "Starters & Snacks",
        startTime: "08:00",
        endTime: "22:00",
        canteenId: 1
      },
      "2": {
        ItemId: 2,
        ItemName: "Peri Peri French Fries",
        tags: ["veg", "snacks", "fries"],
        Description: "Golden crispy potato fries sprinkled with spicy peri peri mix",
        Price: 60,
        ava: true,
        ImagePath: "https://images.unsplash.com/photo-1576107232684-1279f3908594?w=500&auto=format&fit=crop&q=80",
        category: "Starters & Snacks",
        startTime: "08:00",
        endTime: "22:00",
        canteenId: 1
      },
      "3": {
        ItemId: 3,
        ItemName: "Spicy Paneer Tikka Kathi Roll",
        tags: ["veg", "roll", "paneer"],
        Description: "Tandoori grilled paneer chunks wrapped in flaky paratha with mint mayo",
        Price: 85,
        ava: true,
        ImagePath: "https://images.unsplash.com/photo-1626777552726-4a6b54c97e46?w=500&auto=format&fit=crop&q=80",
        category: "Rolls & Sandwiches",
        startTime: "08:00",
        endTime: "22:00",
        canteenId: 1
      },
      "4": {
        ItemId: 4,
        ItemName: "Grilled Cheese Corn Sandwich",
        tags: ["veg", "sandwich", "cheese"],
        Description: "Toasted jumbo bread loaded with sweet corn, spices, and melted mozzarella",
        Price: 70,
        ava: true,
        ImagePath: "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=500&auto=format&fit=crop&q=80",
        category: "Rolls & Sandwiches",
        startTime: "08:00",
        endTime: "22:00",
        canteenId: 1
      },
      "5": {
        ItemId: 5,
        ItemName: "Fresh Cold Coffee",
        tags: ["veg", "beverage", "drinks"],
        Description: "Rich creamy cold coffee blended with espresso and chilled milk",
        Price: 50,
        ava: true,
        ImagePath: "https://images.unsplash.com/photo-1517701550927-30cf4ba1dba5?w=500&auto=format&fit=crop&q=80",
        category: "Beverages",
        startTime: "08:00",
        endTime: "22:00",
        canteenId: 1
      }
    }
  };
  fs.writeFileSync(path.join(dataDir, '1.json'), JSON.stringify(addaData, null, 2));

  // 2. Naturals
  const naturalsData = {
    canteenId: 2,
    CanteenName: "Naturals",
    Location: "C-Block 3rd Floor",
    fromTime: "08:30",
    ToTime: "21:30",
    accessTo: "ALL",
    poster: "https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=700&auto=format&fit=crop&q=80",
    packingCharge: 10,
    category: [
      {
        name: "Fresh Juices",
        no_of_items: 2,
        poster: "https://images.unsplash.com/photo-1553530666-ba11a7da3888?w=500&auto=format&fit=crop&q=80",
        startTime: "08:30",
        endTime: "21:30",
        isAvalable: true,
        avalableDays: [1, 2, 3, 4, 5, 6, 7],
        items: [6, 7]
      },
      {
        name: "Thick Shakes & Smoothies",
        no_of_items: 2,
        poster: "https://images.unsplash.com/photo-1572490122747-3968b75cc699?w=500&auto=format&fit=crop&q=80",
        startTime: "08:30",
        endTime: "21:30",
        isAvalable: true,
        avalableDays: [1, 2, 3, 4, 5, 6, 7],
        items: [8, 9]
      },
      {
        name: "Fruit Bowls & Desserts",
        no_of_items: 1,
        poster: "https://images.unsplash.com/photo-1551024709-8f23befc6f87?w=500&auto=format&fit=crop&q=80",
        startTime: "08:30",
        endTime: "21:30",
        isAvalable: true,
        avalableDays: [1, 2, 3, 4, 5, 6, 7],
        items: [10]
      }
    ],
    item: {
      "6": {
        ItemId: 6,
        ItemName: "Fresh Orange & Mosambi Juice",
        tags: ["veg", "juice", "citrus"],
        Description: "Freshly squeezed sweet orange and mosambi juice packed with Vitamin C",
        Price: 50,
        ava: true,
        ImagePath: "https://images.unsplash.com/photo-1553530666-ba11a7da3888?w=500&auto=format&fit=crop&q=80",
        category: "Fresh Juices",
        startTime: "08:30",
        endTime: "21:30",
        canteenId: 2
      },
      "7": {
        ItemId: 7,
        ItemName: "Watermelon Mint Cooler",
        tags: ["veg", "juice", "hydrating"],
        Description: "Refreshing chilled watermelon juice with a hint of fresh mint and lime",
        Price: 45,
        ava: true,
        ImagePath: "https://images.unsplash.com/photo-1589733955941-5eeaf752f6dd?w=500&auto=format&fit=crop&q=80",
        category: "Fresh Juices",
        startTime: "08:30",
        endTime: "21:30",
        canteenId: 2
      },
      "8": {
        ItemId: 8,
        ItemName: "Belgian Chocolate Shake",
        tags: ["veg", "shake", "chocolate"],
        Description: "Thick shake loaded with rich Belgian cocoa, fudge syrup, and vanilla ice cream",
        Price: 75,
        ava: true,
        ImagePath: "https://images.unsplash.com/photo-1572490122747-3968b75cc699?w=500&auto=format&fit=crop&q=80",
        category: "Thick Shakes & Smoothies",
        startTime: "08:30",
        endTime: "21:30",
        canteenId: 2
      },
      "9": {
        ItemId: 9,
        ItemName: "Oreo Crunch Thick Shake",
        tags: ["veg", "shake", "oreo"],
        Description: "Creamy vanilla shake crushed with crunchy Oreo cookies and choco drizzle",
        Price: 70,
        ava: true,
        ImagePath: "https://images.unsplash.com/photo-1572490122747-3968b75cc699?w=500&auto=format&fit=crop&q=80",
        category: "Thick Shakes & Smoothies",
        startTime: "08:30",
        endTime: "21:30",
        canteenId: 2
      },
      "10": {
        ItemId: 10,
        ItemName: "Exotic Fresh Fruit Bowl",
        tags: ["veg", "healthy", "fruit"],
        Description: "Cut seasonal fruits topped with pure honey, chia seeds, and mint leaves",
        Price: 60,
        ava: true,
        ImagePath: "https://images.unsplash.com/photo-1551024709-8f23befc6f87?w=500&auto=format&fit=crop&q=80",
        category: "Fruit Bowls & Desserts",
        startTime: "08:30",
        endTime: "21:30",
        canteenId: 2
      }
    }
  };
  fs.writeFileSync(path.join(dataDir, '2.json'), JSON.stringify(naturalsData, null, 2));

  // 3. US Pizza
  const usPizzaData = {
    canteenId: 3,
    CanteenName: "US Pizza",
    Location: "F Block Ground Floor",
    fromTime: "10:00",
    ToTime: "22:00",
    accessTo: "ALL",
    poster: "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=700&auto=format&fit=crop&q=80",
    packingCharge: 15,
    category: [
      {
        name: "Classic Pizzas",
        no_of_items: 2,
        poster: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=500&auto=format&fit=crop&q=80",
        startTime: "10:00",
        endTime: "22:00",
        isAvalable: true,
        avalableDays: [1, 2, 3, 4, 5, 6, 7],
        items: [11, 12]
      },
      {
        name: "Garlic Breads & Sides",
        no_of_items: 2,
        poster: "https://images.unsplash.com/photo-1573140247632-f8fd74997d5c?w=500&auto=format&fit=crop&q=80",
        startTime: "10:00",
        endTime: "22:00",
        isAvalable: true,
        avalableDays: [1, 2, 3, 4, 5, 6, 7],
        items: [13, 14]
      }
    ],
    item: {
      "11": {
        ItemId: 11,
        ItemName: "Farmhouse Supreme Veg Pizza",
        tags: ["veg", "pizza", "cheese"],
        Description: "Crispy 7-inch crust loaded with bell peppers, sweet corn, mushrooms, olives, and mozzarella",
        Price: 140,
        ava: true,
        ImagePath: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=500&auto=format&fit=crop&q=80",
        category: "Classic Pizzas",
        startTime: "10:00",
        endTime: "22:00",
        canteenId: 3
      },
      "12": {
        ItemId: 12,
        ItemName: "Barbecue Chicken Feast Pizza",
        tags: ["nonveg", "pizza", "chicken"],
        Description: "Loaded with smoky BBQ chicken chunks, red onions, jalapeños, and melted cheese blend",
        Price: 170,
        ava: true,
        ImagePath: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=500&auto=format&fit=crop&q=80",
        category: "Classic Pizzas",
        startTime: "10:00",
        endTime: "22:00",
        canteenId: 3
      },
      "13": {
        ItemId: 13,
        ItemName: "Cheese Stuffed Garlic Bread",
        tags: ["veg", "garlicbread", "side"],
        Description: "Baked garlic breadsticks stuffed with oozing mozzarella and seasoned with Italian herbs",
        Price: 90,
        ava: true,
        ImagePath: "https://images.unsplash.com/photo-1573140247632-f8fd74997d5c?w=500&auto=format&fit=crop&q=80",
        category: "Garlic Breads & Sides",
        startTime: "10:00",
        endTime: "22:00",
        canteenId: 3
      },
      "14": {
        ItemId: 14,
        ItemName: "Crispy Veg Nuggets (8 Pcs)",
        tags: ["veg", "nuggets", "starter"],
        Description: "Crunchy bite-sized potato and corn nuggets served with tangy cheesy dip",
        Price: 65,
        ava: true,
        ImagePath: "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=500&auto=format&fit=crop&q=80",
        category: "Garlic Breads & Sides",
        startTime: "10:00",
        endTime: "22:00",
        canteenId: 3
      }
    }
  };
  fs.writeFileSync(path.join(dataDir, '3.json'), JSON.stringify(usPizzaData, null, 2));

  // 4. Rice & Spice Restaurant
  const riceSpiceData = {
    canteenId: 4,
    CanteenName: "Rice & Spice Restaurant",
    Location: "E Block Ground Floor",
    fromTime: "09:00",
    ToTime: "21:30",
    accessTo: "ALL",
    poster: "https://images.unsplash.com/photo-1552566626-52f8b828add9?w=700&auto=format&fit=crop&q=80",
    packingCharge: 10,
    category: [
      {
        name: "North Indian Meals",
        no_of_items: 2,
        poster: "https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=500&auto=format&fit=crop&q=80",
        startTime: "09:00",
        endTime: "21:30",
        isAvalable: true,
        avalableDays: [1, 2, 3, 4, 5, 6, 7],
        items: [15, 16]
      },
      {
        name: "Biryani & Fried Rice",
        no_of_items: 2,
        poster: "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=500&auto=format&fit=crop&q=80",
        startTime: "09:00",
        endTime: "21:30",
        isAvalable: true,
        avalableDays: [1, 2, 3, 4, 5, 6, 7],
        items: [17, 18]
      }
    ],
    item: {
      "15": {
        ItemId: 15,
        ItemName: "Paneer Butter Masala Thali",
        tags: ["veg", "thali", "paneer"],
        Description: "Cottage cheese in rich tomato makhani gravy with 2 butter rotis, jeera rice, dal, and salad",
        Price: 130,
        ava: true,
        ImagePath: "https://images.unsplash.com/photo-1631452180519-c014fe946bc7?w=500&auto=format&fit=crop&q=80",
        category: "North Indian Meals",
        startTime: "09:00",
        endTime: "21:30",
        canteenId: 4
      },
      "16": {
        ItemId: 16,
        ItemName: "Butter Chicken with Butter Naan",
        tags: ["nonveg", "curry", "chicken"],
        Description: "Tender boneless chicken in buttery creamy gravy served with 2 warm butter naans",
        Price: 160,
        ava: true,
        ImagePath: "https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=500&auto=format&fit=crop&q=80",
        category: "North Indian Meals",
        startTime: "09:00",
        endTime: "21:30",
        canteenId: 4
      },
      "17": {
        ItemId: 17,
        ItemName: "Hyderabadi Chicken Dum Biryani",
        tags: ["nonveg", "biryani", "rice"],
        Description: "Aromatic long-grain basmati layered with spiced chicken, saffron, mint and fried onions",
        Price: 160,
        ava: true,
        ImagePath: "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=500&auto=format&fit=crop&q=80",
        category: "Biryani & Fried Rice",
        startTime: "09:00",
        endTime: "21:30",
        canteenId: 4
      },
      "18": {
        ItemId: 18,
        ItemName: "Veg Schezwan Fried Rice",
        tags: ["veg", "chinese", "rice"],
        Description: "Wok-tossed rice with crisp vegetables, spicy schezwan sauce, and spring onions",
        Price: 90,
        ava: true,
        ImagePath: "https://images.unsplash.com/photo-1612927601601-6638404737ce?w=500&auto=format&fit=crop&q=80",
        category: "Biryani & Fried Rice",
        startTime: "09:00",
        endTime: "21:30",
        canteenId: 4
      }
    }
  };
  fs.writeFileSync(path.join(dataDir, '4.json'), JSON.stringify(riceSpiceData, null, 2));

  // 5. KL Main Canteen
  const klMainData = {
    canteenId: 5,
    CanteenName: "KL Main Canteen",
    Location: "Beside R Block",
    fromTime: "07:30",
    ToTime: "22:30",
    accessTo: "ALL",
    poster: "https://images.unsplash.com/photo-1567521464027-f127ff144326?w=700&auto=format&fit=crop&q=80",
    packingCharge: 10,
    category: [
      {
        name: "South Indian Breakfast & Tiffins",
        no_of_items: 2,
        poster: "https://images.unsplash.com/photo-1668236543090-82eba5ee5976?w=500&auto=format&fit=crop&q=80",
        startTime: "07:30",
        endTime: "22:30",
        isAvalable: true,
        avalableDays: [1, 2, 3, 4, 5, 6, 7],
        items: [19, 20]
      },
      {
        name: "Quick Meals & Snacks",
        no_of_items: 2,
        poster: "https://images.unsplash.com/photo-1612927601601-6638404737ce?w=500&auto=format&fit=crop&q=80",
        startTime: "07:30",
        endTime: "22:30",
        isAvalable: true,
        avalableDays: [1, 2, 3, 4, 5, 6, 7],
        items: [21, 22]
      },
      {
        name: "Hot Chai & Filter Coffee",
        no_of_items: 1,
        poster: "https://images.unsplash.com/photo-1541167760496-1628856ab772?w=500&auto=format&fit=crop&q=80",
        startTime: "07:30",
        endTime: "22:30",
        isAvalable: true,
        avalableDays: [1, 2, 3, 4, 5, 6, 7],
        items: [23]
      }
    ],
    item: {
      "19": {
        ItemId: 19,
        ItemName: "Ghee Mysore Masala Dosa",
        tags: ["veg", "southindian", "dosa"],
        Description: "Crispy golden dosa roasted in pure desi ghee with spicy red chutney and potato masala",
        Price: 65,
        ava: true,
        ImagePath: "https://images.unsplash.com/photo-1668236543090-82eba5ee5976?w=500&auto=format&fit=crop&q=80",
        category: "South Indian Breakfast & Tiffins",
        startTime: "07:30",
        endTime: "22:30",
        canteenId: 5
      },
      "20": {
        ItemId: 20,
        ItemName: "Steamed Idli Vada Combo (2 Idli + 1 Vada)",
        tags: ["veg", "southindian", "tiffin"],
        Description: "Soft fluffy steamed idlis with crispy medu vada served with hot sambar and chutneys",
        Price: 50,
        ava: true,
        ImagePath: "https://images.unsplash.com/photo-1668236543090-82eba5ee5976?w=500&auto=format&fit=crop&q=80",
        category: "South Indian Breakfast & Tiffins",
        startTime: "07:30",
        endTime: "22:30",
        canteenId: 5
      },
      "21": {
        ItemId: 21,
        ItemName: "Special Cheese Butter Maggi",
        tags: ["veg", "maggi", "noodles"],
        Description: "Hot 2-minute Maggi tossed with corn, butter, green chilies, and melted mozzarella",
        Price: 50,
        ava: true,
        ImagePath: "https://images.unsplash.com/photo-1612927601601-6638404737ce?w=500&auto=format&fit=crop&q=80",
        category: "Quick Meals & Snacks",
        startTime: "07:30",
        endTime: "22:30",
        canteenId: 5
      },
      "22": {
        ItemId: 22,
        ItemName: "Steamed Chicken Momos (6 Pcs)",
        tags: ["nonveg", "momos", "starter"],
        Description: "Juicy chicken dumplings steamed fresh, served with fiery red chili garlic chutney",
        Price: 80,
        ava: true,
        ImagePath: "https://images.unsplash.com/photo-1625246333195-78d9c38ad449?w=500&auto=format&fit=crop&q=80",
        category: "Quick Meals & Snacks",
        startTime: "07:30",
        endTime: "22:30",
        canteenId: 5
      },
      "23": {
        ItemId: 23,
        ItemName: "Authentic South Indian Filter Coffee",
        tags: ["veg", "coffee", "hot"],
        Description: "Aromatic chicory blend freshly decocted and frothed with hot rich milk",
        Price: 25,
        ava: true,
        ImagePath: "https://images.unsplash.com/photo-1541167760496-1628856ab772?w=500&auto=format&fit=crop&q=80",
        category: "Hot Chai & Filter Coffee",
        startTime: "07:30",
        endTime: "22:30",
        canteenId: 5
      }
    }
  };
  fs.writeFileSync(path.join(dataDir, '5.json'), JSON.stringify(klMainData, null, 2));




  // canteenItems.json
  const canteenItems = {
    "1": [1, 2, 3, 4, 5],
    "2": [6, 7, 8, 9, 10],
    "3": [11, 12, 13, 14],
    "4": [15, 16, 17, 18],
    "5": [19, 20, 21, 22, 23]
  };
  fs.writeFileSync(path.join(dataDir, 'canteenItems.json'), JSON.stringify(canteenItems, null, 2));

  // itemsIndex.json
  const itemsIndex = {
    "1": "/Data/1.json",
    "2": "/Data/1.json",
    "3": "/Data/1.json",
    "4": "/Data/1.json",
    "5": "/Data/1.json",
    "6": "/Data/2.json",
    "7": "/Data/2.json",
    "8": "/Data/2.json",
    "9": "/Data/2.json",
    "10": "/Data/2.json",
    "11": "/Data/3.json",
    "12": "/Data/3.json",
    "13": "/Data/3.json",
    "14": "/Data/3.json",
    "15": "/Data/4.json",
    "16": "/Data/4.json",
    "17": "/Data/4.json",
    "18": "/Data/4.json",
    "19": "/Data/5.json",
    "20": "/Data/5.json",
    "21": "/Data/5.json",
    "22": "/Data/5.json",
    "23": "/Data/5.json"
  };
  fs.writeFileSync(path.join(dataDir, 'itemsIndex.json'), JSON.stringify(itemsIndex, null, 2));

  // category.json
  const categoryData = {
    Category: {
      "Starters & Snacks": {
        name: "Starters & Snacks",
        poster: "https://images.unsplash.com/photo-1601050690597-df0568f70950?w=500&auto=format&fit=crop&q=80",
        canteenId: [1, 5]
      },
      "Rolls & Sandwiches": {
        name: "Rolls & Sandwiches",
        poster: "https://images.unsplash.com/photo-1626777552726-4a6b54c97e46?w=500&auto=format&fit=crop&q=80",
        canteenId: [1]
      },
      "Fresh Juices": {
        name: "Fresh Juices",
        poster: "https://images.unsplash.com/photo-1553530666-ba11a7da3888?w=500&auto=format&fit=crop&q=80",
        canteenId: [2]
      },
      "Thick Shakes & Smoothies": {
        name: "Thick Shakes & Smoothies",
        poster: "https://images.unsplash.com/photo-1572490122747-3968b75cc699?w=500&auto=format&fit=crop&q=80",
        canteenId: [2]
      },
      "Classic Pizzas": {
        name: "Classic Pizzas",
        poster: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=500&auto=format&fit=crop&q=80",
        canteenId: [3]
      },
      "North Indian Meals": {
        name: "North Indian Meals",
        poster: "https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=500&auto=format&fit=crop&q=80",
        canteenId: [4]
      },
      "Biryani & Fried Rice": {
        name: "Biryani & Fried Rice",
        poster: "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=500&auto=format&fit=crop&q=80",
        canteenId: [4]
      },
      "South Indian Breakfast & Tiffins": {
        name: "South Indian Breakfast & Tiffins",
        poster: "https://images.unsplash.com/photo-1668236543090-82eba5ee5976?w=500&auto=format&fit=crop&q=80",
        canteenId: [5]
      },
      "Beverages": {
        name: "Beverages",
        poster: "https://images.unsplash.com/photo-1541167760496-1628856ab772?w=500&auto=format&fit=crop&q=80",
        canteenId: [1, 2, 5]
      }
    }
  };
  fs.writeFileSync(path.join(dataDir, 'category.json'), JSON.stringify(categoryData, null, 2));
  console.log('Canteen JSON data seeded successfully.');
}

async function resetDatabase() {
  console.log('Connecting to MySQL server with user:', dbConfig.user, 'host:', dbConfig.host);

  // 1. Connect to MySQL root to ensure database exists
  const rootConn = await mysql.createConnection({
    host: dbConfig.host,
    port: dbConfig.port,
    user: dbConfig.user,
    password: dbConfig.password
  });

  await rootConn.query(`CREATE DATABASE IF NOT EXISTS \`${dbConfig.database}\`;`);
  console.log(`Database ${dbConfig.database} ensured.`);
  await rootConn.end();

  // 2. Connect to the application database
  const db = await mysql.createConnection(dbConfig);

  // 3. Drop legacy / old tables for a clean slate
  console.log('Cleaning up existing tables...');
  await db.query(`SET FOREIGN_KEY_CHECKS = 0;`);
  await db.query(`DROP TABLE IF EXISTS orders;`);
  await db.query(`DROP TABLE IF EXISTS canteenadmins;`);
  await db.query(`DROP TABLE IF EXISTS items;`);
  await db.query(`DROP TABLE IF EXISTS categories;`);
  await db.query(`DROP TABLE IF EXISTS canteen;`);
  await db.query(`DROP TABLE IF EXISTS otptable;`);
  await db.query(`DROP TABLE IF EXISTS OtpTable;`);
  await db.query(`DROP TABLE IF EXISTS user;`);
  await db.query(`DROP TABLE IF EXISTS users;`);
  await db.query(`SET FOREIGN_KEY_CHECKS = 1;`);

  // 4. Create fresh tables
  await db.query(`
    CREATE TABLE users (
      userId INT AUTO_INCREMENT PRIMARY KEY,
      googleId VARCHAR(255) NULL,
      name VARCHAR(255) NOT NULL,
      email VARCHAR(255) UNIQUE NOT NULL,
      phoneNo VARCHAR(50) NULL,
      role VARCHAR(50) DEFAULT 'student',
      DayOrHos VARCHAR(50) NULL,
      StudentId VARCHAR(50) NULL,
      EmpId VARCHAR(50) NULL,
      password VARCHAR(255) NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);
  console.log('Clean table `users` created.');

  await db.query(`
    INSERT INTO users (userId, name, email, phoneNo, role, DayOrHos, StudentId)
    VALUES (1, 'Student User', 'student@kluniversity.in', '9876543210', 'student', 'Hosteler', '2100030000')
    ON DUPLICATE KEY UPDATE name=VALUES(name);
  `);

  await db.query(`
    CREATE TABLE canteen (
      CanteenId INT PRIMARY KEY,
      username VARCHAR(100) UNIQUE NULL,
      password VARCHAR(255) NOT NULL,
      CanteenName VARCHAR(255) NOT NULL,
      email VARCHAR(255) NULL,
      phone VARCHAR(50) NULL,
      Location VARCHAR(255),
      fromTime VARCHAR(50) DEFAULT '08:00',
      ToTime VARCHAR(50) DEFAULT '22:00',
      prepTime VARCHAR(50) DEFAULT '15-20 mins',
      accessTo VARCHAR(50) DEFAULT 'ALL',
      isOpen TINYINT(1) DEFAULT 1,
      poster VARCHAR(255) DEFAULT '/images/canteens/kl_adda.png',
      upiId VARCHAR(100) NULL,
      packingCharge DECIMAL(10,2) DEFAULT 10.00,
      telegramIds TEXT NULL,
      telegramOrderNotify TINYINT(1) DEFAULT 1
    );
  `);
  console.log('Clean table `canteen` created.');

  // 5. Seed Canteens and Admin Logins
  for (const c of CANTEENS_SEED) {
    const hashedPassword = (c.password.startsWith('$2a$') || c.password.startsWith('$2b$')) ? c.password : bcrypt.hashSync(c.password, 10);
    await db.query(`
      INSERT INTO canteen (
        CanteenId, username, password, CanteenName, email, phone, Location, 
        fromTime, ToTime, prepTime, accessTo, isOpen, poster, upiId, 
        packingCharge, telegramIds, telegramOrderNotify
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        username = VALUES(username),
        password = VALUES(password),
        CanteenName = VALUES(CanteenName),
        email = VALUES(email),
        phone = VALUES(phone),
        Location = VALUES(Location),
        fromTime = VALUES(fromTime),
        ToTime = VALUES(ToTime),
        prepTime = VALUES(prepTime),
        accessTo = VALUES(accessTo),
        isOpen = VALUES(isOpen),
        poster = VALUES(poster),
        upiId = VALUES(upiId),
        packingCharge = VALUES(packingCharge),
        telegramIds = VALUES(telegramIds),
        telegramOrderNotify = VALUES(telegramOrderNotify);
    `, [
      c.CanteenId,
      c.username,
      hashedPassword,
      c.CanteenName,
      c.email || null,
      c.phone || null,
      c.Location,
      c.fromTime,
      c.ToTime,
      c.prepTime || '15-20 mins',
      c.accessTo,
      c.isOpen !== undefined ? c.isOpen : 1,
      c.poster,
      c.upiId || null,
      c.packingCharge !== undefined ? c.packingCharge : 10.00,
      c.telegramIds || '',
      c.telegramOrderNotify !== undefined ? c.telegramOrderNotify : 1
    ]);
  }
  console.log('5 Canteens and Admin Logins seeded into database.');

  await db.query(`
    CREATE TABLE canteenadmins (
      canteen_id INT PRIMARY KEY,
      whatsapp_Number VARCHAR(50),
      telegram_id VARCHAR(100)
    );
  `);
  console.log('Clean table `canteenadmins` created.');

  await db.query(`
    CREATE TABLE categories (
      categoryId INT AUTO_INCREMENT PRIMARY KEY,
      canteenId INT NOT NULL,
      name VARCHAR(100) NOT NULL,
      poster VARCHAR(255) NULL,
      startTime VARCHAR(10) DEFAULT '08:00',
      endTime VARCHAR(10) DEFAULT '22:00',
      isAvailable TINYINT(1) DEFAULT 1,
      availableDays JSON NULL,
      no_of_items INT DEFAULT 0,
      UNIQUE KEY uq_canteen_category (canteenId, name)
    );
  `);
  console.log('Clean table `categories` created.');

  await db.query(`
    CREATE TABLE items (
      itemId INT AUTO_INCREMENT PRIMARY KEY,
      canteenId INT NOT NULL,
      category VARCHAR(100) DEFAULT 'General',
      itemName VARCHAR(255) NOT NULL,
      description TEXT NULL,
      price DECIMAL(10,2) NOT NULL DEFAULT 0,
      isAvailable TINYINT(1) DEFAULT 1,
      imagePath VARCHAR(255) NULL,
      startTime VARCHAR(10) DEFAULT '08:00',
      endTime VARCHAR(10) DEFAULT '22:00',
      tags JSON NULL
    );
  `);
  console.log('Clean table `items` created.');

  await db.query(`
    CREATE TABLE orders (
      orderId INT AUTO_INCREMENT PRIMARY KEY,
      transactionId VARCHAR(128) UNIQUE,
      userId INT,
      canteenId INT,
      items JSON,
      orderType VARCHAR(50) DEFAULT 'dinein',
      parcelPrice DECIMAL(10,2) DEFAULT 0,
      paymentStatus VARCHAR(50) DEFAULT 'PENDING',
      status VARCHAR(50) DEFAULT 'pending',
      orderTime TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      deliveryTime DATETIME,
      coupons JSON
    );
  `);
  console.log('Clean table `orders` created.');

  await db.query(`
    CREATE TABLE OtpTable (
      id INT AUTO_INCREMENT PRIMARY KEY,
      email VARCHAR(255) NOT NULL,
      otp VARCHAR(255) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);
  console.log('Clean table `OtpTable` created.');

  // Seed JSON files
  seedJsonFiles();

  await db.end();
  console.log('Database tables cleaned and 5 campus canteens successfully seeded!');
}

resetDatabase().catch(err => {
  console.error('Database reset error:', err);
  process.exit(1);
});
