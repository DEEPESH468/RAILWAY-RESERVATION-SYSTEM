# RailWay Pro — Railway Reservation System
### DBMS Project | React + Express + MySQL

---

## 📊 Database Design (3NF Normalized)

### 7 Tables

| Table | Primary Key | Foreign Keys | Purpose |
|-------|-------------|--------------|---------|
| `users` | user_id | — | Passengers, admins, station managers |
| `trains` | train_id | — | Train master data |
| `stations` | station_id | — | Station master data |
| `routes` | route_id | train_id, station_id | Train schedule stops (1 row = 1 stop) |
| `seats` | seat_id | train_id | Individual seats per train |
| `bookings` | booking_id | user_id, train_id, source_station_id, dest_station_id | One booking per journey |
| `booking_seats` | id | booking_id, seat_id | One row per passenger in a booking |

### 3NF Proof
- **1NF**: All attributes atomic, no repeating groups
- **2NF**: No partial dependencies (all non-key attrs depend on full PK)
- **3NF**: No transitive dependencies (non-key → non-key)
  - `city`, `state` depend on `station_id` (not on each other)
  - `total_fare` in bookings depends on booking, computed from `booking_seats.fare`
  - `seat_number`, `class` depend only on `seat_id`

---

## 🏗 Project Structure

```
RAILWAY_dbms_pbl/
├── setup.sql                    ← Run this FIRST in MySQL
├── backend/
│   ├── server.js                ← Express API
│   ├── package.json
│   └── .env.example             ← Copy to .env
└── frontend/
    ├── index.html
    ├── vite.config.js
    ├── package.json
    └── src/
        ├── main.jsx
        └── app.jsx              ← Full React app
```

---

## ⚡ Setup Instructions

### Step 1 — MySQL Setup
```bash
# Open MySQL CLI
mysql -u root -p

# Run the setup file
source /path/to/setup.sql
# OR
mysql -u root -p < setup.sql
```

### Step 2 — Backend Setup
```bash
cd backend
npm install

# Copy env file
cp .env.example .env
# Edit .env with your MySQL password and JWT_SECRET

npm run dev    # Runs on http://localhost:5001
```

### Step 3 — Frontend Setup
```bash
cd frontend
npm install
npm run dev   # Runs on http://localhost:3000
```

### Common Issues
- If demo login fails, rerun `setup.sql` so the seeded bcrypt hashes are refreshed.
- Keep backend running on port `5001` unless you also update `frontend/.env` with `VITE_API_URL`.
- The frontend uses `src/app.jsx` with a lowercase filename; keep the import casing unchanged for cross-platform compatibility.

---

## 👤 User Roles & Demo Credentials

| Role | Email | Password | Access |
|------|-------|----------|--------|
| **Admin** | admin@railway.com | password123 | Full access: dashboard, trains, users, all bookings |
| **Passenger** | rajesh@gmail.com | password123 | Search trains, book tickets, view/cancel own bookings |
| **Station Manager** | manager@railway.com | password123 | View dashboard, view all bookings |

---

## 🔌 API Endpoints

### Auth
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/auth/register` | None | Register new passenger |
| POST | `/api/auth/login` | None | Login, returns JWT |

### Trains
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/trains` | Any | List all trains |
| GET | `/api/trains/search?from=NDLS&to=BCT&date=YYYY-MM-DD` | Any | Search trains |
| GET | `/api/trains/:id` | Any | Train details with route |
| POST | `/api/trains` | Admin | Add new train |
| DELETE | `/api/trains/:id` | Admin | Delete train |

### Stations
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/stations` | Any | List all stations |
| POST | `/api/stations` | Admin/Manager | Add station |

### Seats
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/seats/availability?train_id=1&journey_date=YYYY-MM-DD` | Any | Seat availability grouped by class |

### Bookings
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/bookings` | Passenger/Admin | Create booking (transactional) |
| GET | `/api/bookings/my` | Passenger | Own bookings with passengers |
| GET | `/api/bookings` | Admin/Manager | All bookings |
| PATCH | `/api/bookings/:id/cancel` | Passenger/Admin | Cancel booking |

### Admin
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/admin/stats` | Admin | Dashboard stats |
| GET | `/api/users` | Admin | All users |

---

## 🎯 Features

### Passenger
- ✅ Register & Login
- ✅ Search trains by source → destination → date
- ✅ View seat availability by class
- ✅ Book multiple passengers in one booking (with transaction safety)
- ✅ View booking history with passenger details
- ✅ Cancel bookings (auto-refund status)

### Admin
- ✅ Dashboard with stats (bookings, revenue, users, trains)
- ✅ Recent bookings table
- ✅ Add / Delete trains
- ✅ View all users with roles
- ✅ View all bookings across the system

### Station Manager
- ✅ Dashboard view
- ✅ View all bookings

---

## 🛡 Security Features
- JWT Authentication (7-day expiry)
- bcrypt password hashing (salt rounds: 10)
- Role-based access control on all routes
- MySQL transaction for bookings (prevents double-booking)
- Seat conflict check before booking confirmation

---

## 🛤 ER Diagram (Text)

```
users ──< bookings >── trains
           │
    ┌──────┴──────┐
    │             │
stations       booking_seats >── seats >── trains
(source/dest)                    │
                               routes >── stations
```
