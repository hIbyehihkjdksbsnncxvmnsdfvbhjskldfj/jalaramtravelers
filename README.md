# 🚖 JALARAM TRAVELERS
> *"Your Trusted Travel Partner"*

A production-grade, fully dynamic, full-stack taxi booking and travel management system built with **React 18 (Vite)**, **Node.js (Express)**, and **MySQL**.

---

## 📋 Table of Contents
1. [Overview & Key Features](#-overview--key-features)
2. [Tech Stack](#-tech-stack)
3. [Project Directory Structure](#-project-directory-structure)
4. [Storage & Document Security Architecture](#-storage--document-security-architecture)
5. [Prerequisites & System Requirements](#-prerequisites--system-requirements)
6. [Database Architecture & Schema](#-database-architecture--schema)
7. [Quick Start & Installation Guide](#-quick-start--installation-guide)
8. [Admin Authentication & Session Management](#-admin-authentication--session-management)
9. [Business Workflows & Rules](#-business-workflows--rules)
10. [WhatsApp Click-to-Chat Integration](#-whatsapp-click-to-chat-integration)
11. [API Reference & Security](#-api-reference--security)
12. [Testing & Quality Assurance](#-testing--quality-assurance)
13. [Troubleshooting Guide](#-troubleshooting-guide)

---

## 🌟 Overview & Key Features

### 🚗 Customer Portal
- **Zero Registration Barrier**: Customers can search, browse, and book rides instantly without mandatory account creation or password management.
- **Unique Vehicle Model Grouping**: Fleet catalog groups vehicles by brand and model. If multiple physical vehicles of the same model exist (e.g. multiple BMW X7s or Innova Crystas with different registration numbers), customers see a single, clean representative card with category pricing and seating specifications.
- **Dynamic Seating Capacity Enforcement**:
  - Automatically loads vehicle seating capacity from the database when a vehicle is selected.
  - Dynamically constraints the Passenger dropdown to valid options (1 to vehicle capacity).
  - Automatically resets passenger count if the customer switches to a smaller vehicle (e.g. switching from a 7-seat SUV with 6 passengers to a 4-seat sedan automatically caps at 4).
  - Strict frontend and backend API validation rejects booking requests exceeding vehicle capacity.
- **Transparent Per-KM Pricing**: Displays per-km tariffs and driver allowances without deceptive or confusing estimated booking sums.
- **Instant WhatsApp Dispatch**: Generates clean, formatted booking summaries with Click-to-Chat and Copy Message options.
- **Customer Inquiry Desk**: Contact form inquiries are saved directly to MySQL for admin review.

### 🛡️ Admin Management Dashboard
- **Browser-Session-Based Authentication**:
  - Secure admin login using Bearer token authentication stored in `sessionStorage`.
  - Session persists seamlessly across page reloads (F5 / Ctrl+R) and dashboard route transitions.
  - Session terminates automatically when the browser window or session is closed.
  - Explicit Logout button terminates the session immediately.
  - Public Admin Login page maintains clean spacing with no exposed default credentials.
- **Live Operations Dashboard**: Real-time KPI statistics for Total, Pending, Confirmed, Rejected, Completed, and Cancelled bookings, along with live fleet and driver availability counts.
- **Double Booking & Overlap Prevention**:
  - When confirming a booking, the admin selects from active, available drivers.
  - Backend uses database transactions and date range overlap checks (`booking_date` to `end_date`) to prevent overlapping trips for physical vehicles and drivers.
  - Assigns an available physical vehicle with its specific registration number.
- **Dynamic Driver Trip Inspector**: View active assigned trip details for drivers currently on duty.
- **Fleet Management (CRUD)**: Manage vehicle categories, registration numbers, per-km rates, seating capacities, and exterior/gallery image uploads.
- **Driver Management (CRUD)**: Manage driver records, phone numbers, license numbers, public photos, and confidential verification documents.
- **Inquiry Management**: Review customer inquiries, mark statuses (New, Read, Replied), and manage customer feedback.

---

## 🛠️ Tech Stack

| Tier | Technologies |
|---|---|
| **Frontend** | React 18, Vite 5, React Router v6, Axios, Tailwind CSS, Lucide Icons |
| **Backend** | Node.js, Express 4, JWT (`jsonwebtoken`), Multer, Helmet, CORS, Express-Rate-Limit, Dotenv |
| **Database** | MySQL 5.7+ / 8.0+ / MariaDB via `mysql2/promise` connection pool |

---

## 📁 Project Directory Structure

```
jalaram-travelers/
├── .gitignore                          # Ignores dependencies, builds, .env, and private uploads
├── package.json                        # Root workspace scripts runner
├── README.md                           # Project documentation
├── database/
│   ├── schema.sql                      # DDL schema for 5 relational tables, keys, and indexes
│   ├── seed.sql                        # Seed data (admin, taxis, drivers, sample bookings)
│   └── backups/                        # Database dumps and pre-cleanup metadata
├── client/                             # Frontend React + Vite application
│   ├── public/                         # Public web assets (favicon.svg, robots.txt)
│   ├── src/
│   │   ├── assets/                     # Packaged static vectors (logo.svg)
│   │   ├── components/
│   │   │   ├── common/                 # Navbar, Footer, Badge, Modal, Skeletons
│   │   │   ├── customer/               # CarCard, HeroSection, Services, WhyChooseUs
│   │   │   └── admin/                  # Sidebar, Header, StatCard, Modals
│   │   ├── context/
│   │   │   ├── AuthContext.jsx         # Browser-session admin auth & state restoration
│   │   │   └── ToastContext.jsx        # Notification toast manager
│   │   ├── hooks/                      # Custom reusable React hooks
│   │   │   ├── useDocumentTitle.js     # Tab title synchronization
│   │   │   ├── useDebounce.js          # Search input debouncing
│   │   │   └── index.js
│   │   ├── layouts/
│   │   │   ├── MainLayout.jsx          # Public customer layout
│   │   │   └── AdminLayout.jsx         # Protected admin layout
│   │   ├── pages/
│   │   │   ├── customer/               # Home, About, Cars, Booking, Success, Contact, Tariff
│   │   │   └── admin/                  # Login, Dashboard, Bookings, Cars, Drivers, Contact, Profile
│   │   ├── services/
│   │   │   └── api.js                  # Axios client with session auth interceptors
│   │   ├── utils/                      # formatters.js (currency, dates, getImageUrl), whatsapp.js
│   │   ├── App.jsx                     # Application route definitions
│   │   ├── main.jsx                    # React entrypoint
│   │   └── index.css                   # Global styles & Tailwind utilities
│   ├── vite.config.js                  # Vite configuration & dev proxy
│   ├── tailwind.config.js
│   └── package.json
└── server/                             # Backend Node.js + Express application
    ├── config/
    │   └── db.js                       # MySQL2 pool configuration & auto-init logic
    ├── models/                         # Database query abstraction layer
    │   ├── Taxi.js                     # Vehicle fleet queries & seat checks
    │   ├── Driver.js                   # Driver profiles & trip assignments
    │   ├── Booking.js                  # Booking queries & overlap validations
    │   ├── Admin.js                    # Admin credentials & sessions
    │   ├── ContactMessage.js           # Customer inquiries
    │   └── index.js                    # Barrel export
    ├── controllers/
    │   ├── authController.js           # Admin login, token verification, credential updates
    │   ├── taxiController.js           # Fleet CRUD & image uploads
    │   ├── driverController.js         # Driver CRUD & duty assignments
    │   ├── bookingController.js        # Booking lifecycle & date overlap checks
    │   ├── contactController.js        # Contact message management
    │   ├── dashboardController.js      # Aggregated metrics & analytics
    │   └── documentController.js       # Authenticated private document streamer
    ├── middleware/
    │   ├── authMiddleware.js           # requireAdmin token verification guard
    │   ├── uploadMiddleware.js         # Multer dynamic multi-category file router
    │   └── errorMiddleware.js          # Global error handling & 404 handler
    ├── routes/
    │   ├── authRoutes.js               # /api/auth
    │   ├── taxiRoutes.js               # /api/taxis
    │   ├── driverRoutes.js             # /api/drivers
    │   ├── bookingRoutes.js            # /api/bookings
    │   ├── contactRoutes.js            # /api/contact
    │   ├── dashboardRoutes.js          # /api/dashboard
    │   └── documentRoutes.js           # /api/documents (Admin protected)
    ├── utils/
    │   ├── dateUtils.js                # Date range arithmetic & overlap checks
    │   ├── validators.js               # Indian mobile, date, passenger validation
    │   └── whatsapp.js                 # WhatsApp confirmation message formatter
    ├── uploads/                        # Public static media assets
    │   ├── vehicles/                   # Vehicle photographs & gallery images (.gitkeep)
    │   └── drivers/                    # Approved driver profile photos (.gitkeep)
    ├── private_uploads/                # Protected confidential files (NEVER static)
    │   ├── identity_documents/         # Driver Aadhaar / ID proofs (.gitkeep)
    │   └── licence_documents/          # Driver commercial driving licences (.gitkeep)
    ├── backups/                        # File and document pre-cleanup archives
    ├── app.js                          # Express app configuration & middleware mounts
    ├── server.js                       # Server bootloader & placeholder generator
    ├── test-suite.js                   # 84-test backend test suite
    ├── test-driver-availability.js     # 13-test driver availability & overlap suite
    ├── live-e2e-test.js                # 30-test end-to-end integration suite
    └── package.json
```

---

## 🔒 Storage & Document Security Architecture

### Public Uploads (`server/uploads/`)
- **`server/uploads/vehicles/`**: Contains vehicle exterior, interior, and gallery photographs.
- **`server/uploads/drivers/`**: Contains approved public chauffeur profile photos shown to customers.
- **Serving Mechanism**: Served via `express.static('uploads')` with relative paths stored in MySQL (e.g. `vehicles/dzire.jpg`, `drivers/rajesh.jpg`).
- **Frontend Resolution**: Resolved via `getImageUrl(path)` to `http://localhost:5000/uploads/<path>`.

### Private Uploads (`server/private_uploads/`)
- **`server/private_uploads/identity_documents/`**: Holds sensitive driver government ID proofs (Aadhaar, Voter ID, Passport).
- **`server/private_uploads/licence_documents/`**: Holds driver commercial driving licence scans.
- **Zero Static Leakage**: `server/private_uploads` is **strictly excluded** from Express static middleware (`express.static`). Direct public URL attempts (e.g. `http://localhost:5000/private_uploads/...`) return **404 Not Found**.
- **Authenticated Streaming API**:
  ```http
  GET /api/documents/:category/:filename
  Authorization: Bearer <admin-session-token>
  ```
  - Unauthenticated requests receive **401 Unauthorized**.
  - `:category` is restricted to `identity_documents` or `licence_documents`.
  - Filenames are sanitized via `path.basename()` to prevent directory traversal (`../`) attacks.

---

## ⚙️ Prerequisites & System Requirements

- **Node.js**: `v18.0.0` or higher (tested on Node.js v24)
- **npm**: `v9.0.0` or higher
- **MySQL Server**: `v5.7` / `v8.0` or MariaDB (via native MySQL, XAMPP, or Docker)

---

## 🗄️ Database Architecture & Schema

The application uses **5 core relational tables** in the `jalaram_travelers` database:

1. **`admins`**: Administrator credentials and account metadata.
   - `admin_id` (PK, INT AUTO_INCREMENT), `username` (VARCHAR(50) UNIQUE), `password` (VARCHAR(255)), `created_at` (TIMESTAMP).
2. **`taxis`**: Fleet vehicle inventory.
   - `taxi_id` (PK, INT AUTO_INCREMENT), `taxi_name`, `vehicle_number` (UNIQUE), `brand`, `model`, `seats` (INT), `price_per_km` (DECIMAL(10,2)), `image` (VARCHAR(255)), `gallery` (TEXT JSON array), `availability` (ENUM 'Available','Unavailable'), `status` (ENUM 'Active','Inactive'), `created_at`.
3. **`drivers`**: Professional drivers.
   - `driver_id` (PK, INT AUTO_INCREMENT), `driver_name`, `phone` (VARCHAR(15)), `license_number` (VARCHAR(50) UNIQUE), `address`, `driver_photo`, `availability`, `status`, `created_at`.
4. **`bookings`**: Customer ride reservations.
   - `booking_id` (PK, INT AUTO_INCREMENT), `taxi_id` (FK $\rightarrow$ `taxis`), `driver_id` (FK $\rightarrow$ `drivers`, NULLable), `customer_name`, `phone`, `booking_date` (DATE), `end_date` (DATE NULLable), `booking_time` (TIME), `pickup_location`, `drop_location`, `trip_type` (ENUM 'One Way','Round Trip'), `passengers` (INT), `distance_km`, `total_amount`, `special_request`, `status` (ENUM 'Pending','Confirmed','Rejected','Completed','Cancelled'), `rejection_reason`, `admin_note`, `created_at`.
5. **`contact_messages`**: Customer inquiry messages.
   - `message_id` (PK, INT AUTO_INCREMENT), `name`, `phone`, `message`, `status` (ENUM 'New','Read','Replied'), `created_at`.

### Automatic Schema & Seed Setup
The backend automatically creates the database and initializes missing tables on boot. To manually import:
```bash
mysql -u root -p < database/schema.sql
mysql -u root -p < database/seed.sql
```

---

## 🚀 Quick Start & Installation Guide

### 1. Configure Environment Variables
Create `server/.env` with your local settings:
```env
PORT=5000
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=jalaram_travelers
JWT_SECRET=jalaram_travelers_jwt_super_secret_key_2026
CLIENT_URL=http://localhost:5173
WHATSAPP_NUMBER=919316052905
UPLOAD_DIR=uploads
NODE_ENV=development
```

### 2. Install Dependencies
```bash
# Install root, server, and client dependencies
npm run install:all

# Or install individually:
cd server && npm install
cd ../client && npm install
```

### 3. Start Backend & Frontend
You can run both concurrently or in separate terminals:
```bash
# Terminal 1: Backend Server (starts on http://localhost:5000)
npm run server

# Terminal 2: Frontend Client (starts on http://localhost:5173)
npm run client
```

---

## 🔐 Admin Authentication & Session Management

- **Login URL**: `http://localhost:5173/admin/login`
- **Default Username**: `admin`
- **Default Password**: `admin123`
- **Session Architecture**:
  - Session tokens are stored strictly in `sessionStorage` (never in permanent `localStorage`).
  - AuthContext restores authentication before protected admin views render, preventing flash redirects.
  - Page refreshes (F5 or Ctrl+R) maintain the active session.
  - Closing the browser tab/session terminates the authentication state.

---

## 🔄 Business Workflows & Rules

1. **Customer Booking**:
   - Customer selects vehicle category; passenger capacity is locked to vehicle capacity.
   - Booking submitted with status `Pending` and `driver_id = NULL`.
   - Customer receives Booking ID and formatted WhatsApp dispatch link.
2. **Admin Confirmation & Overlap Prevention**:
   - Admin views pending trips in `/admin/bookings`.
   - Admin assigns an available driver and confirms the booking.
   - Transactional update sets `booking.status = 'Confirmed'`, assigns `driver_id`, and marks both vehicle and driver as `Unavailable` for overlapping dates.
3. **Trip Completion**:
   - Admin marks trip as `Completed`.
   - Assets are atomically released back to `Available`.
4. **Rejection & Cancellation**:
   - Admin enters rejection reason (`status = 'Rejected'`).
   - If a confirmed trip is cancelled (`status = 'Cancelled'`), assigned assets are immediately freed.

---

## 💬 WhatsApp Click-to-Chat Integration

WhatsApp click-to-chat links encode clean, URL-safe booking summaries:
- **New Booking Message**: Dispatched by customer with pickup, destination, travel date, time, passenger count, and booking reference ID.
- **Confirmation Message**: Sent to customer with assigned vehicle model, vehicle registration number, driver name, and driver contact number.
- **Rejection Message**: Provides a courteous explanation with alternative contact options.
*(Note: Per-km billing and daily driver allowances apply transparently; no calculated or zero-amount estimates are shown in messages).*

---

## 🔒 API Reference & Security

| Method | Endpoint | Description | Access |
|---|---|---|---|
| `POST` | `/api/auth/login` | Admin login | Public (Rate-limited: 30 req / 15m) |
| `POST` | `/api/auth/logout` | Admin logout | Authenticated Admin |
| `GET` | `/api/auth/me` | Verify active session token | Authenticated Admin |
| `PUT` | `/api/auth/credentials` | Update username / password | Authenticated Admin |
| `GET` | `/api/auth/users` | List admin accounts | Authenticated Admin |
| `POST` | `/api/auth/users` | Create new admin account | Authenticated Admin |
| `DELETE`| `/api/auth/users/:id` | Remove admin account | Authenticated Admin |
| `GET` | `/api/taxis` | List active fleet (supports search/seat filters)| Public / Admin |
| `GET` | `/api/taxis/:id` | Get vehicle details | Public / Admin |
| `POST` | `/api/taxis` | Create new vehicle (photo + gallery) | Authenticated Admin |
| `PUT` | `/api/taxis/:id` | Update vehicle details & photos | Authenticated Admin |
| `DELETE`| `/api/taxis/:id` | Delete vehicle | Authenticated Admin |
| `GET` | `/api/drivers` | List drivers (filter availability) | Authenticated Admin |
| `GET` | `/api/drivers/:id` | Get driver details | Authenticated Admin |
| `GET` | `/api/drivers/:id/current-trip` | Get active assigned trip for driver | Authenticated Admin |
| `POST` | `/api/drivers` | Register driver (photo + documents) | Authenticated Admin |
| `PUT` | `/api/drivers/:id` | Update driver details & documents | Authenticated Admin |
| `DELETE`| `/api/drivers/:id` | Delete driver | Authenticated Admin |
| `POST` | `/api/bookings` | Submit new ride request | Public |
| `GET` | `/api/bookings` | List, search, filter, paginate bookings | Authenticated Admin |
| `GET` | `/api/bookings/:id` | Get booking details | Authenticated Admin |
| `PUT` | `/api/bookings/:id/confirm` | Assign driver & confirm booking | Authenticated Admin (Transaction) |
| `PUT` | `/api/bookings/:id/reject` | Reject booking with mandatory reason | Authenticated Admin |
| `PUT` | `/api/bookings/:id/complete`| Mark trip completed & release assets | Authenticated Admin (Transaction) |
| `PUT` | `/api/bookings/:id/cancel` | Cancel booking & release assets | Authenticated Admin (Transaction) |
| `POST` | `/api/contact` | Submit contact inquiry | Public |
| `GET` | `/api/contact` | List customer inquiries | Authenticated Admin |
| `PATCH` | `/api/contact/:id/status`| Update inquiry status (Read/Replied)| Authenticated Admin |
| `DELETE`| `/api/contact/:id` | Delete inquiry | Authenticated Admin |
| `GET` | `/api/dashboard/stats` | Aggregated operations KPI statistics | Authenticated Admin |
| `GET` | `/api/documents/list` | List private documents for audit | Authenticated Admin |
| `GET` | `/api/documents/:category/:filename` | Stream private ID/licence document | Authenticated Admin |
| `GET` | `/api/health` | Service health status | Public |

---

## 🧪 Testing & Quality Assurance

The codebase includes automated test suites covering backend validation, database integrity, route protection, driver scheduling, and frontend production bundling:

```bash
# 1. Run Core Backend Automated Test Suite (84 checks)
npm --prefix server test
# or
node server/test-suite.js

# 2. Run Driver Availability & Overlap Suite (13 checks)
node server/test-driver-availability.js

# 3. Run Live End-to-End API Integration Suite (30 checks)
node server/live-e2e-test.js

# 4. Run Frontend Production Build & Bundle Verification
npm --prefix client run build
```

---

## ❓ Troubleshooting Guide

1. **MySQL Connection Error (`ECONNREFUSED` on port 3306)**:
   - Ensure MySQL is running (`net start MySQL80` or start MySQL in XAMPP / Docker).
   - Verify `DB_HOST`, `DB_PORT`, `DB_USER`, and `DB_PASSWORD` in `server/.env`.
2. **CORS Errors**:
   - Verify `CLIENT_URL=http://localhost:5173` is configured in `server/.env`.
3. **Port 5000 in Use**:
   - Change `PORT=5001` in `server/.env` and update the proxy in `client/vite.config.js`.
4. **Private Document Access Denied (401)**:
   - Private documents require an active admin Bearer token. Ensure you are signed in through the admin dashboard before viewing driver verification proofs.

---

© **Jalaram Travelers** — *Your Trusted Travel Partner*.
#   j a l a r a m t r a v e l e r s  
 #   j a l a r a m t r a v e l e r s  
 #   j a l a r a m t r a v e l e r s  
 