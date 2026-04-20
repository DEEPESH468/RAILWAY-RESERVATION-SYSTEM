// server.js — Railway Reservation System Backend
const express = require('express');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');
require('dotenv').config();

const app = express();
app.use(cors({ origin: process.env.FRONTEND_ORIGIN || 'http://localhost:3000', credentials: true }));
app.use(express.json());

// ── DB Pool ──────────────────────────────────────────────────
const pool = mysql.createPool({
  host:     process.env.DB_HOST     || 'localhost',
  user:     process.env.DB_USER     || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME     || 'railway_db',
  waitForConnections: true,
  connectionLimit: 10,
});

const JWT_SECRET = process.env.JWT_SECRET || 'railway_super_secret_key_2026';
const OPERATING_DAYS = 'Monday,Tuesday,Wednesday,Thursday,Friday,Saturday,Sunday';
const FARE_BY_CLASS = {
  General: 350,
  Sleeper: 650,
  '3AC': 1200,
  '2AC': 1800,
  '1AC': 2800,
};
const GENDERS = new Set(['Male', 'Female', 'Other']);
const TRAIN_TYPES = new Set(['Express', 'Superfast', 'Local', 'Rajdhani', 'Shatabdi']);
const VALID_OPERATING_DAYS = new Set(OPERATING_DAYS.split(','));

const isValidDate = (value) =>
  typeof value === 'string' &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(Date.parse(`${value}T00:00:00Z`));

const todayISO = () => {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 10);
};

const toPositiveInt = (value) => {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
};

const normalizeEmail = (value) => (typeof value === 'string' ? value.trim().toLowerCase() : '');
const cleanText = (value) => (typeof value === 'string' ? value.trim() : '');
const cleanStationCode = (value) => cleanText(value).toUpperCase();
const isValidEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const isValidPhone = (value) => /^\d{10,15}$/.test(value);

const normalizeOperatingDays = (value) => {
  if (!value) return OPERATING_DAYS;
  const days = Array.isArray(value) ? value : String(value).split(',');
  const cleaned = days.map((day) => cleanText(day)).filter(Boolean);
  if (!cleaned.length || cleaned.some((day) => !VALID_OPERATING_DAYS.has(day))) return null;
  return [...new Set(cleaned)].join(',');
};

const fail = (status, message) => {
  const err = new Error(message);
  err.status = status;
  throw err;
};

const ensureSchema = async () => {
  try {
    await pool.execute(
      `ALTER TABLE trains
       ADD COLUMN operating_days SET('Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday')
       NOT NULL DEFAULT 'Monday,Tuesday,Wednesday,Thursday,Friday,Saturday,Sunday'`
    );
  } catch (err) {
    if (err.code !== 'ER_DUP_FIELDNAME') {
      throw err;
    }
  }
};

// ── Auth Middleware ───────────────────────────────────────────
const auth = (roles = []) => async (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'No token provided' });
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    if (roles.length && !roles.includes(decoded.role))
      return res.status(403).json({ error: 'Access denied' });
    req.user = decoded;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid token' });
  }
};

// ══════════════════════════════════════════════════════════════
//  AUTH ROUTES
// ══════════════════════════════════════════════════════════════

// POST /api/auth/register
app.post('/api/auth/register', async (req, res) => {
  const name = cleanText(req.body.name);
  const email = normalizeEmail(req.body.email);
  const phone = cleanText(req.body.phone);
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  if (!name || !email || !phone || !password)
    return res.status(400).json({ error: 'All fields required' });
  if (!isValidEmail(email)) return res.status(400).json({ error: 'Valid email required' });
  if (!isValidPhone(phone)) return res.status(400).json({ error: 'Phone must be 10 to 15 digits' });
  if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });
  try {
    const hash = await bcrypt.hash(password, 10);
    const [result] = await pool.execute(
      'INSERT INTO users (name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, ?)',
      [name, email, phone, hash, 'passenger']
    );
    res.status(201).json({ message: 'User registered', user_id: result.insertId });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY')
      return res.status(409).json({ error: 'Email already registered' });
    res.status(500).json({ error: err.message });
  }
});

// POST /api/auth/login
app.post('/api/auth/login', async (req, res) => {
  const email = normalizeEmail(req.body.email);
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  if (!email || !password) return res.status(400).json({ error: 'Email and password required' });
  try {
    const [rows] = await pool.execute('SELECT * FROM users WHERE email = ?', [email]);
    if (!rows.length) return res.status(404).json({ error: 'User not found' });
    const user = rows[0];
    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) return res.status(401).json({ error: 'Invalid password' });
    const token = jwt.sign(
      { user_id: user.user_id, name: user.name, email: user.email, role: user.role },
      JWT_SECRET, { expiresIn: '7d' }
    );
    res.json({ token, user: { user_id: user.user_id, name: user.name, email: user.email, role: user.role } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ══════════════════════════════════════════════════════════════
//  TRAIN ROUTES
// ══════════════════════════════════════════════════════════════

// GET /api/trains — list all trains
app.get('/api/trains', async (req, res) => {
  try {
    const [trains] = await pool.execute('SELECT * FROM trains ORDER BY train_id');
    res.json(trains);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET /api/trains/search?from=NDLS&to=BCT&date=2026-05-10
app.get('/api/trains/search', async (req, res) => {
  const from = cleanStationCode(req.query.from);
  const to = cleanStationCode(req.query.to);
  const { date } = req.query;
  if (!from || !to || !date) return res.status(400).json({ error: 'from, to, date required' });
  if (from === to) return res.status(400).json({ error: 'Source and destination must be different' });
  if (!isValidDate(date)) return res.status(400).json({ error: 'Valid journey date required' });
  if (date < todayISO()) return res.status(400).json({ error: 'Journey date cannot be in the past' });
  try {
    const query = `
      SELECT DISTINCT t.*, 
        r_src.departure_time AS departure_time,
        r_dst.arrival_time   AS arrival_time,
        s_src.station_name   AS source_name,
        s_dst.station_name   AS dest_name,
        (r_dst.distance_from_origin - r_src.distance_from_origin) AS distance_km
      FROM trains t
      JOIN routes r_src ON r_src.train_id = t.train_id
      JOIN routes r_dst ON r_dst.train_id = t.train_id
      JOIN stations s_src ON s_src.station_id = r_src.station_id
      JOIN stations s_dst ON s_dst.station_id = r_dst.station_id
      WHERE s_src.station_code = ?
        AND s_dst.station_code = ?
        AND r_src.stop_number  < r_dst.stop_number
        AND FIND_IN_SET(DAYNAME(?), t.operating_days) > 0
    `;
    const [trains] = await pool.execute(query, [from, to, date]);
    res.json(trains);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET /api/trains/:id — single train with route
app.get('/api/trains/:id', async (req, res) => {
  const trainId = toPositiveInt(req.params.id);
  if (!trainId) return res.status(400).json({ error: 'Valid train id required' });
  try {
    const [[train]] = await pool.execute('SELECT * FROM trains WHERE train_id = ?', [trainId]);
    if (!train) return res.status(404).json({ error: 'Train not found' });
    const [route] = await pool.execute(`
      SELECT r.*, s.station_name, s.station_code, s.city
      FROM routes r JOIN stations s ON s.station_id = r.station_id
      WHERE r.train_id = ? ORDER BY r.stop_number
    `, [trainId]);
    res.json({ ...train, route });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/trains — admin only
app.post('/api/trains', auth(['admin']), async (req, res) => {
  const train_name = cleanText(req.body.train_name);
  const train_number = cleanText(req.body.train_number);
  const { train_type, operating_days } = req.body;
  const seats = toPositiveInt(req.body.total_seats);
  const days = normalizeOperatingDays(operating_days);
  if (!train_name || !train_number || !seats || !train_type)
    return res.status(400).json({ error: 'train_name, train_number, total_seats and train_type required' });
  if (!TRAIN_TYPES.has(train_type)) return res.status(400).json({ error: 'Valid train_type required' });
  if (!days) return res.status(400).json({ error: 'Valid operating days required' });
  try {
    const [result] = await pool.execute(
      'INSERT INTO trains (train_name, train_number, total_seats, train_type, operating_days) VALUES (?,?,?,?,?)',
      [train_name, train_number, seats, train_type, days]
    );
    res.status(201).json({ train_id: result.insertId, message: 'Train created' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Train number already exists' });
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/trains/:id — admin only
app.delete('/api/trains/:id', auth(['admin']), async (req, res) => {
  const trainId = toPositiveInt(req.params.id);
  if (!trainId) return res.status(400).json({ error: 'Valid train id required' });
  try {
    const [result] = await pool.execute('DELETE FROM trains WHERE train_id = ?', [trainId]);
    if (!result.affectedRows) return res.status(404).json({ error: 'Train not found' });
    res.json({ message: 'Train deleted' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ══════════════════════════════════════════════════════════════
//  STATION ROUTES
// ══════════════════════════════════════════════════════════════

app.get('/api/stations', async (req, res) => {
  try {
    const [stations] = await pool.execute('SELECT * FROM stations ORDER BY station_name');
    res.json(stations);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/stations', auth(['admin', 'station_manager']), async (req, res) => {
  const station_name = cleanText(req.body.station_name);
  const station_code = cleanStationCode(req.body.station_code);
  const city = cleanText(req.body.city);
  const state = cleanText(req.body.state);
  if (!station_name || !station_code || !city || !state)
    return res.status(400).json({ error: 'station_name, station_code, city and state required' });
  try {
    const [result] = await pool.execute(
      'INSERT INTO stations (station_name, station_code, city, state) VALUES (?,?,?,?)',
      [station_name, station_code, city, state]
    );
    res.status(201).json({ station_id: result.insertId, message: 'Station created' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Station code already exists' });
    res.status(500).json({ error: err.message });
  }
});

// ══════════════════════════════════════════════════════════════
//  SEAT AVAILABILITY
// ══════════════════════════════════════════════════════════════

// GET /api/seats/availability?train_id=1&journey_date=2026-05-10
app.get('/api/seats/availability', async (req, res) => {
  const { train_id, journey_date } = req.query;
  const trainId = toPositiveInt(train_id);
  if (!trainId || !isValidDate(journey_date))
    return res.status(400).json({ error: 'Valid train_id and journey_date required' });
  try {
    const query = `
      SELECT s.*, 
        CASE WHEN EXISTS (
          SELECT 1
          FROM booking_seats bs
          JOIN bookings b ON b.booking_id = bs.booking_id
          WHERE bs.seat_id = s.seat_id
            AND b.train_id = s.train_id
            AND b.journey_date = ?
            AND b.status != 'Cancelled'
        ) THEN 'Booked' ELSE 'Available' END AS availability
      FROM seats s
      WHERE s.train_id = ?
      ORDER BY s.class, s.seat_number
    `;
    const [seats] = await pool.execute(query, [journey_date, trainId]);
    
    // Group by class
    const grouped = seats.reduce((acc, seat) => {
      if (!acc[seat.class]) acc[seat.class] = { available: 0, booked: 0, seats: [] };
      acc[seat.class].seats.push(seat);
      if (seat.availability === 'Available') acc[seat.class].available++;
      else acc[seat.class].booked++;
      return acc;
    }, {});
    
    res.json(grouped);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ══════════════════════════════════════════════════════════════
//  BOOKING ROUTES
// ══════════════════════════════════════════════════════════════

// POST /api/bookings — create booking
app.post('/api/bookings', auth(['passenger', 'admin']), async (req, res) => {
  const { train_id, source_station_id, dest_station_id, journey_date, passengers } = req.body;
  const trainId = toPositiveInt(train_id);
  const sourceStationId = toPositiveInt(source_station_id);
  const destStationId = toPositiveInt(dest_station_id);

  if (!passengers?.length) return res.status(400).json({ error: 'No passengers provided' });
  if (!trainId || !sourceStationId || !destStationId || !isValidDate(journey_date))
    return res.status(400).json({ error: 'Valid train, stations and journey date required' });
  if (sourceStationId === destStationId) return res.status(400).json({ error: 'Source and destination must be different' });
  if (journey_date < todayISO()) return res.status(400).json({ error: 'Journey date cannot be in the past' });
  
  const conn = await pool.getConnection();
  const acquiredLocks = [];
  try {
    await conn.beginTransaction();

    const [routeRows] = await conn.execute(
      `SELECT station_id, stop_number
       FROM routes
       WHERE train_id = ? AND station_id IN (?, ?)`,
      [trainId, sourceStationId, destStationId]
    );
    const sourceRoute = routeRows.find((r) => r.station_id === sourceStationId);
    const destRoute = routeRows.find((r) => r.station_id === destStationId);
    if (!sourceRoute || !destRoute || sourceRoute.stop_number >= destRoute.stop_number) {
      fail(400, 'Selected stations are not valid for this train route');
    }
    
    const cleanedPassengers = passengers.map((p) => ({
      seat_id: toPositiveInt(p.seat_id),
      passenger_name: typeof p.passenger_name === 'string' ? p.passenger_name.trim() : '',
      passenger_age: toPositiveInt(p.passenger_age),
      passenger_gender: p.passenger_gender,
    }));
    for (const p of cleanedPassengers) {
      if (!p.seat_id || !p.passenger_name || !p.passenger_age || p.passenger_age > 120 || !GENDERS.has(p.passenger_gender)) {
        fail(400, 'Valid passenger details required');
      }
    }

    const seatIds = cleanedPassengers.map((p) => p.seat_id);
    if (new Set(seatIds).size !== seatIds.length) fail(400, 'Duplicate seats selected');

    const placeholders = seatIds.map(() => '?').join(',');
    const [seatRows] = await conn.execute(
      `SELECT seat_id, class FROM seats WHERE train_id = ? AND seat_id IN (${placeholders})`,
      [trainId, ...seatIds]
    );
    if (seatRows.length !== seatIds.length) fail(400, 'One or more selected seats do not belong to this train');

    const seatsById = new Map(seatRows.map((seat) => [seat.seat_id, seat]));
    const sortedSeatIds = [...seatIds].sort((a, b) => a - b);
    for (const seatId of sortedSeatIds) {
      const lockName = `seat:${journey_date}:${seatId}`;
      const [[lock]] = await conn.execute('SELECT GET_LOCK(?, 10) AS acquired', [lockName]);
      if (lock.acquired !== 1) fail(409, 'Could not reserve selected seats. Please try again.');
      acquiredLocks.push(lockName);
    }

    const [existing] = await conn.execute(
      `SELECT bs.seat_id
       FROM booking_seats bs
       JOIN bookings b ON b.booking_id = bs.booking_id
       WHERE bs.seat_id IN (${placeholders})
         AND b.train_id = ?
         AND b.journey_date = ?
         AND b.status != 'Cancelled'`,
      [...seatIds, trainId, journey_date]
    );
    if (existing.length) fail(409, 'One or more selected seats are already booked for this journey');

    const passengerRows = cleanedPassengers.map((p) => {
      const seat = seatsById.get(p.seat_id);
      return { ...p, fare: FARE_BY_CLASS[seat.class] };
    });
    const total_fare = passengerRows.reduce((sum, p) => sum + p.fare, 0);

    const [bookResult] = await conn.execute(
      `INSERT INTO bookings (user_id, train_id, source_station_id, dest_station_id, journey_date, total_fare, status, payment_status)
       VALUES (?, ?, ?, ?, ?, ?, 'Confirmed', 'Paid')`,
      [req.user.user_id, trainId, sourceStationId, destStationId, journey_date, total_fare]
    );
    const booking_id = bookResult.insertId;
    
    for (const p of passengerRows) {
      await conn.execute(
        `INSERT INTO booking_seats (booking_id, seat_id, passenger_name, passenger_age, passenger_gender, fare)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [booking_id, p.seat_id, p.passenger_name, p.passenger_age, p.passenger_gender, p.fare]
      );
    }
    
    await conn.commit();
    res.status(201).json({ booking_id, message: 'Booking confirmed', total_fare });
  } catch (err) {
    await conn.rollback();
    res.status(err.status || 500).json({ error: err.message });
  } finally {
    for (const lockName of acquiredLocks) {
      try { await conn.execute('SELECT RELEASE_LOCK(?)', [lockName]); } catch {}
    }
    conn.release();
  }
});

// GET /api/bookings/my — passenger's own bookings
app.get('/api/bookings/my', auth(['passenger', 'admin']), async (req, res) => {
  try {
    const [bookings] = await pool.execute(`
      SELECT b.*, 
        t.train_name, t.train_number, t.train_type,
        s1.station_name AS source_name, s1.station_code AS source_code,
        s2.station_name AS dest_name,   s2.station_code AS dest_code
      FROM bookings b
      JOIN trains   t  ON t.train_id   = b.train_id
      JOIN stations s1 ON s1.station_id = b.source_station_id
      JOIN stations s2 ON s2.station_id = b.dest_station_id
      WHERE b.user_id = ?
      ORDER BY b.booking_date DESC
    `, [req.user.user_id]);
    
    // Attach passengers per booking
    for (const booking of bookings) {
      const [passengers] = await pool.execute(`
        SELECT bs.*, s.seat_number, s.class, s.coach_number
        FROM booking_seats bs JOIN seats s ON s.seat_id = bs.seat_id
        WHERE bs.booking_id = ?
      `, [booking.booking_id]);
      booking.passengers = passengers;
    }
    
    res.json(bookings);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET /api/bookings — admin: all bookings
app.get('/api/bookings', auth(['admin', 'station_manager']), async (req, res) => {
  try {
    const [bookings] = await pool.execute(`
      SELECT b.*, 
        u.name AS passenger_name, u.email,
        t.train_name, t.train_number,
        s1.station_name AS source_name,
        s2.station_name AS dest_name
      FROM bookings b
      JOIN users    u  ON u.user_id    = b.user_id
      JOIN trains   t  ON t.train_id   = b.train_id
      JOIN stations s1 ON s1.station_id = b.source_station_id
      JOIN stations s2 ON s2.station_id = b.dest_station_id
      ORDER BY b.booking_date DESC
      LIMIT 100
    `);
    res.json(bookings);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// PATCH /api/bookings/:id/cancel — cancel booking
app.patch('/api/bookings/:id/cancel', auth(['passenger', 'admin']), async (req, res) => {
  const bookingId = toPositiveInt(req.params.id);
  if (!bookingId) return res.status(400).json({ error: 'Valid booking id required' });
  try {
    const [[booking]] = await pool.execute('SELECT * FROM bookings WHERE booking_id = ?', [bookingId]);
    if (!booking) return res.status(404).json({ error: 'Booking not found' });
    if (req.user.role === 'passenger' && booking.user_id !== req.user.user_id)
      return res.status(403).json({ error: 'Not your booking' });
    if (booking.status === 'Cancelled') return res.status(409).json({ error: 'Booking is already cancelled' });
    
    await pool.execute(
      "UPDATE bookings SET status = 'Cancelled', payment_status = 'Refunded' WHERE booking_id = ?",
      [bookingId]
    );
    res.json({ message: 'Booking cancelled and refund initiated' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ══════════════════════════════════════════════════════════════
//  ADMIN DASHBOARD STATS
// ══════════════════════════════════════════════════════════════

app.get('/api/admin/stats', auth(['admin']), async (req, res) => {
  try {
    const [[{ total_bookings }]]  = await pool.execute("SELECT COUNT(*) AS total_bookings FROM bookings");
    const [[{ total_revenue }]]   = await pool.execute("SELECT SUM(total_fare) AS total_revenue FROM bookings WHERE status = 'Confirmed'");
    const [[{ total_users }]]     = await pool.execute("SELECT COUNT(*) AS total_users FROM users WHERE role = 'passenger'");
    const [[{ total_trains }]]    = await pool.execute("SELECT COUNT(*) AS total_trains FROM trains");
    const [[{ cancelled_count }]] = await pool.execute("SELECT COUNT(*) AS cancelled_count FROM bookings WHERE status = 'Cancelled'");
    
    const [recent] = await pool.execute(`
      SELECT b.booking_id, u.name, t.train_name, b.journey_date, b.total_fare, b.status
      FROM bookings b JOIN users u ON u.user_id = b.user_id JOIN trains t ON t.train_id = b.train_id
      ORDER BY b.booking_date DESC LIMIT 5
    `);
    
    res.json({ total_bookings, total_revenue, total_users, total_trains, cancelled_count, recent_bookings: recent });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET /api/users — admin list all users
app.get('/api/users', auth(['admin']), async (req, res) => {
  try {
    const [users] = await pool.execute(
      'SELECT user_id, name, email, phone, role, created_at FROM users ORDER BY created_at DESC'
    );
    res.json(users);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── Start ─────────────────────────────────────────────────────
const PORT = process.env.PORT || 5001;
ensureSchema()
  .then(() => app.listen(PORT, () => console.log(`🚂 Railway API running on port ${PORT}`)))
  .catch((err) => {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  });
