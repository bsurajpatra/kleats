# KL Eats - Campus Food Ordering & Canteen Management Platform

KL Eats is a multi-tier, campus-scale food ordering and vendor fulfillment platform designed for university campuses. It allows students and campus staff to explore canteens, order food, and make online payments, while providing canteen vendors with a real-time order dashboard, menu management tools, and automated notifications via Telegram and WhatsApp.

---

## Architecture Overview

All client-to-backend communication is routed through a centralized **Nginx API Gateway** on port **8080**, which acts as a reverse proxy, rate limiter, and traffic router. The frontend applications communicate directly with users while targeting the gateway for all API requests.

```
                              ┌────────────────────────────────────────┐
                              │           Client Browsers              │
                              └──────────────────┬─────────────────────┘
                                                 │
                        ┌────────────────────────┴────────────────────────┐
                        │                                                 │
                        ▼                                                 ▼
             ┌─────────────────────┐                           ┌─────────────────────┐
             │ Customer Portal     │                           │ Canteen Portal      │
             │ Next.js 15 (React)  │                           │ Vite (React 18)     │
             │ Port: 3000          │                           │ Port: 5173          │
             └──────────┬──────────┘                           └──────────┬──────────┘
                        │                                                 │
                        │ API Calls (http://localhost:8080/api)           │ API Calls (http://localhost:8080/api)
                        └────────────────────────┬────────────────────────┘
                                                 │
                                                 ▼
                               ┌───────────────────────────────────┐
                               │     Nginx API Gateway             │
                               │     Port: 8080                    │
                               │  - Reverse Proxy (/api/ -> 5000)  │
                               │  - Health Checks (/gateway-health)│
                               │  - Rate Limiting (10 req/s, b=20) │
                               │  - Request Timing Logging         │
                               └─────────────────┬─────────────────┘
                                                 │
                                                 ▼
                               ┌───────────────────────────────────┐
                               │   Express.js Backend API          │
                               │   Host: 127.0.0.1:5000            │
                               │  - Auth (JWT, Google OAuth)       │
                               │  - CORS (3000 & 5173 whitelisted) │
                               │  - Order Logic & Cashfree Webhook │
                               │  - Telegram / WhatsApp Routing    │
                               └─────────┬───────────────┬─────────┘
                                         │               │
                        ┌────────────────┘               └────────────────┐
                        ▼                                                 ▼
             ┌─────────────────────┐                           ┌─────────────────────┐
             │ MySQL Database      │                           │ External Services   │
             │ Host: 127.0.0.1:3306│                           │ - Cashfree Payments │
             │ Database: kleats    │                           │ - Telegram Bot API  │
             └─────────────────────┘                           │ - Gmail SMTP        │
                                                               └─────────────────────┘
```

---

## Technology Stack

| Layer | Technology | Port | Description |
|---|---|---|---|
| **API Gateway** | Nginx for Windows | `8080` | Reverse proxy, rate limiting, request logging, and WebSocket support |
| **Customer App** | Next.js 15, React 18, Tailwind CSS | `3000` | Student ordering portal with cart, search, auth, and payment checkout |
| **Vendor App** | Vite, React 18, Tailwind CSS | `5173` | Canteen admin dashboard for live order tracking, menu, and sales reports |
| **Backend API** | Node.js, Express.js | `5000` | REST API, JWT auth, Cashfree integration, Telegram bot polling |
| **Database** | MySQL 8.0+ | `3306` | Relational store for users, canteens, categories, items, and orders |

---

## Directory Structure

```text
kleatsv2/
├── customer/                   # Next.js Customer Application (Port 3000)
│   ├── app/                    # App Router pages (login, canteens, cart, payment, orders)
│   ├── components/             # Reusable UI components (Radix UI, forms, cards)
│   ├── hooks/                  # React hooks (useAuth, useCart)
│   ├── lib/                    # API client and helper utilities
│   ├── .env                    # Customer environment variables
│   └── package.json
│
├── canteen/                    # Vite Vendor Management Dashboard (Port 5173)
│   ├── src/
│   │   ├── api/                # API service modules (auth, items, profile)
│   │   ├── components/         # Dashboard widgets, order cards, modal dialogs
│   │   ├── pages/              # Dashboard, Orders, Menu Management, Profile, Timings
│   │   └── App.jsx
│   ├── .env                    # Canteen environment variables
│   └── package.json
│
├── server/                     # Express.js REST API Backend (Port 5000)
│   ├── Config/                 # Database initialization and pool configuration
│   ├── Controller/             # Route controllers (User, Canteen, Admin, Explore, Telegram)
│   ├── MiddleWare/             # JWT authentication, role verification, rate limiting
│   ├── router/                 # Express route definitions
│   ├── Services/               # Business logic, Cashfree gateway, Telegram polling
│   ├── public/images/          # Uploaded and served canteen/item assets
│   ├── .env                    # Backend environment variables
│   ├── server.js               # Express application entry point
│   └── package.json
│
├── nginx/                      # Project-contained Nginx Gateway Configuration
│   ├── nginx.conf              # Reverse proxy rules, rate limiting, upstream definitions
│   └── mime.types              # MIME type definitions
│
├── gateway.bat                 # Windows CMD script to start, reload, test, and stop Nginx
├── gateway.ps1                 # PowerShell script for Nginx API Gateway lifecycle
└── README.md                   # Repository documentation
```

---

## Key Features

### Customer Experience (`customer/`)
- **Campus Canteen Discovery:** Browse all active university canteens, real-time operating hours, delivery times, and packaging fees.
- **Dynamic Category & Search:** Instant filtering across food categories (Breakfast, Meals, Beverages, Snacks) with availability toggles.
- **Authentication:** Student login via Google OAuth 2.0 or OTP verification.
- **Shopping Cart & Checkout:** Persistent multi-item cart calculation with canteen-specific packaging charges.
- **Payment Gateway:** Seamless Cashfree integration (sandbox and production modes) with real-time signature verification.
- **Order Tracking:** Live order history with status progression (`PAID` -> `ACCEPTED` -> `PREPARING` -> `DELIVERED`).

### Canteen Management (`canteen/`)
- **Live Orders Queue:** Sound-notified incoming orders with instant status actions (`Accept`, `Ready`, `Delivered`, `Reject`).
- **Menu Management:** Add, edit, toggle availability (`in stock` / `out of stock`), and delete items with image upload support.
- **Live Sales Analytics:** Metrics on today's revenue, order counts, monthly totals, and top-selling items.
- **Profile & Schedule:** Configure opening/closing timings, slot schedules, and vendor contact profiles.
- **Receipt Generation:** Export order reports and invoices directly to PDF using `jspdf` and `jspdf-autotable`.

### Backend & Integrations (`server/`)
- **Telegram Bot Automation:** Push notifications to canteen managers with interactive Telegram buttons to accept/reject orders directly from chat.
- **Cashfree Webhook Handler:** Secure raw payload signature validation for asynchronous payment completion.
- **Security & CORS:** Whitelisted origin filtering (`localhost:3000` and `localhost:5173`), HTTP-only cookies, Helmet headers, and bcrypt password hashing.

---

## Environment Configuration

Each tier maintains its own dedicated `.env` file. Ensure these are configured before starting the applications:

### 1. Customer Frontend (`customer/.env`)
```env
NEXT_PUBLIC_API_URL=http://localhost:8080/api
NEXT_PUBLIC_GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
NEXT_PUBLIC_GOOGLE_REDIRECT_URI=http://localhost:3000/login
NEXT_PUBLIC_LOCK=0
NEXT_PUBLIC_CASHFREE=TRUE
NEXT_PUBLIC_CASHFREE_MODE=sandbox
NEXT_PUBLIC_FREECANE_ENABLED=false
```

### 2. Canteen Frontend (`canteen/.env`)
```env
VITE_API_URL=http://localhost:8080/api
```

### 3. Backend Server (`server/.env`)
```env
PORT=5000
NODE_ENV=development
ALLOWED_ORIGINS=http://localhost:3000,http://localhost:5173
PUBLIC_BASE_URL="http://localhost:5000"
API_BASE_URL=http://localhost:5000

# JWT & Security
SECRET_KEY=your_generated_secret_key_here

# Database
mysql_host=127.0.0.1
mysql_port=3306
mysql_user=root
mysql_password=your_database_password
mysql_database=kleatsdatabase

# Cashfree Payments
CASHFREE=TRUE
CASHFREE_ENV=sandbox
CASHFREE_APP_ID=TEST_YOUR_APP_ID
CASHFREE_SECRET=cfsk_ma_test_YOUR_SECRET
CASHFREE_API_VERSION=2022-09-01
CASHFREE_RETURN_BASE_URL=http://localhost:3000
CASHFREE_NOTIFY_BASE_URL=http://localhost:5000

# Telegram Bot
BOT_TOKEN=your_telegram_bot_token
TELEGRAM_DEBUG=true

# Email Notifications (SMTP)
NODE_HOST=smtp.gmail.com
NODE_PORT=587
NODE_MAIL=your_email@gmail.com
NODE_PASSWORD=your_gmail_app_password
```

---

## Getting Started

### Prerequisites
- **Node.js:** v18.x or v20.x
- **Nginx for Windows:** Installed at `C:\nginx`
- **MySQL Server:** v8.0+ running on `127.0.0.1:3306`

---

### Step 1: Database Setup
1. Create a database named `kleatsdatabase` in MySQL:
   ```sql
   CREATE DATABASE kleatsdatabase;
   ```
2. Initialize tables and seed sample data:
   ```bash
   cd server
   node Config/init_db.js
   ```

---

### Step 2: Start the Nginx API Gateway (Port 8080)
From the project root directory, run the gateway control script:

```cmd
# Start the Gateway
.\gateway.bat

# Or using PowerShell
.\gateway.ps1 -Action start
```

Verify that the gateway is running:
```cmd
.\gateway.bat status
```
Expected output:
```json
{"status":"gateway-running"}
```

---

### Step 3: Start the Backend Server (Port 5000)
Open a new terminal:
```bash
cd server
npm install
npm run dev
```
The server will bind to `127.0.0.1:5000` and start Telegram background polling.

Verify backend routing via the gateway:
```bash
curl http://localhost:8080/api/health
```

---

### Step 4: Start the Canteen Portal (Port 5173)
Open a new terminal:
```bash
cd canteen
npm install
npm run dev
```
Access the vendor dashboard at: [http://localhost:5173](http://localhost:5173)

---

### Step 5: Start the Customer Portal (Port 3000)
Open a new terminal:
```bash
cd customer
npm install
npm run dev
```
Access the student ordering portal at: [http://localhost:3000](http://localhost:3000)

---

## API Gateway Operations

The project uses `gateway.bat` (or `gateway.ps1`) to interact with Nginx without needing to navigate outside the workspace:

| Command | Purpose |
|---|---|
| `.\gateway.bat` | Starts Nginx in the background with `nginx/nginx.conf` |
| `.\gateway.bat test` | Validates Nginx syntax (`nginx -t`) |
| `.\gateway.bat reload` | Applies configuration changes with zero downtime (`nginx -s reload`) |
| `.\gateway.bat status` | Queries `http://localhost:8080/gateway-health` |
| `.\gateway.bat stop` | Gracefully stops the Nginx background process |

---

## Key API Endpoints

All requests are proxied via `http://localhost:8080`:

| Method | Endpoint | Description | Auth Required |
|---|---|---|---|
| `GET` | `/gateway-health` | Gateway health probe | None |
| `GET` | `/api/health` | Backend server & DB probe | None |
| `GET` | `/api/explore/canteens` | List all available campus canteens | None |
| `GET` | `/api/explore/canteen/:id/items` | Fetch menu items for a canteen | None |
| `POST` | `/api/User/auth/login` | Student login / authentication | None |
| `GET` | `/api/User/auth/get-user-data` | Current authenticated user profile | Bearer Token / Cookie |
| `POST` | `/api/User/order/create` | Place new order with Cashfree checkout | Bearer Token |
| `POST` | `/cashfree/webhook` | Asynchronous payment verification webhook | Signature Header |
| `POST` | `/api/Canteen/auth/login` | Vendor portal authentication | None |
| `GET` | `/api/Canteen/order/paid` | Active incoming paid orders queue | Canteen Token |
| `PATCH`| `/api/Canteen/order/:id/status` | Update order state (`ACCEPTED`, `DELIVERED`)| Canteen Token |
| `PATCH`| `/api/Canteen/item/updateData` | Update item pricing, stock (`ava`), details | Canteen Token |

---

## Security & Best Practices

1. **Gateway Boundary:** No frontend traffic or database ports are exposed directly. All external API traffic enters through Nginx on port `8080`.
2. **CORS Enforcement:** The backend strictly verifies the client `Origin` header against `ALLOWED_ORIGINS` (`http://localhost:3000,http://localhost:5173`). Wildcards (`*`) are disabled, ensuring safe credential and cookie transmission.
3. **Local Binding:** The Node.js Express server listens strictly on `127.0.0.1`, shielding port 5000 from direct external network exposure.
4. **Multi-Tier Rate Limiting:** Built-in Nginx leaky bucket rate limiting protects against abuse while maintaining high throughput for browsing:
   - **Auth & Login Tier:** `10 req/min` (burst: 5) to prevent credential brute-forcing.
   - **Checkout & Payment Tier:** `30 req/min` (burst: 10) to prevent duplicate checkout spam.
   - **Explore & Menu Browsing Tier:** `30 req/sec` (burst: 40) for high-traffic browsing.
   - **General API Tier:** `15 req/sec` (burst: 25) for general backend interactions.
   - **Preflight Exemption:** CORS `OPTIONS` requests are exempt from rate limiting to prevent client-side CORS failures.
   - **Custom JSON 429 Responses:** Returns structured JSON with CORS headers instead of raw HTML error pages.

---

## License

This project is developed for KL University campus food management. All rights reserved.

