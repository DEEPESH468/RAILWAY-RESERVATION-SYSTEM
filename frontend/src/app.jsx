import { useState, useEffect } from "react";

// ── API helper ───────────────────────────────────────────────
const API = import.meta.env.VITE_API_URL || "http://localhost:5001/api";
const todayInputValue = () => {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 10);
};

const req = async (path, opts = {}, token) => {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API}${path}`, { ...opts, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
};

// ── Tokens/Colors ─────────────────────────────────────────────
const COLORS = {
  bg: "#0a0e1a",
  surface: "#111827",
  card: "#1a2235",
  border: "#2a3550",
  accent: "#3b82f6",
  accentGlow: "#1d4ed8",
  gold: "#f59e0b",
  red: "#ef4444",
  green: "#10b981",
  text: "#f1f5f9",
  muted: "#64748b",
  subtle: "#1e2d47",
};

const ROLE_COLORS = {
  admin: { bg: "#7c3aed", text: "#ede9fe", label: "Admin" },
  passenger: { bg: "#0891b2", text: "#cffafe", label: "Passenger" },
  station_manager: { bg: "#059669", text: "#d1fae5", label: "Station Manager" },
};

// ── CSS injected once ─────────────────────────────────────────
const GLOBAL_CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;600;700;800&family=DM+Sans:wght@300;400;500&display=swap');
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: #0a0e1a; color: #f1f5f9; font-family: 'DM Sans', sans-serif; min-height: 100vh; }
  ::-webkit-scrollbar { width: 6px; }
  ::-webkit-scrollbar-track { background: #111827; }
  ::-webkit-scrollbar-thumb { background: #2a3550; border-radius: 3px; }
  input, select { background: #111827; border: 1px solid #2a3550; color: #f1f5f9; border-radius: 8px; padding: 10px 14px; font-family: 'DM Sans', sans-serif; font-size: 14px; width: 100%; outline: none; transition: border-color 0.2s; }
  input:focus, select:focus { border-color: #3b82f6; box-shadow: 0 0 0 3px rgba(59,130,246,0.15); }
  select option { background: #1a2235; }
  @keyframes fadeUp { from { opacity:0; transform: translateY(20px); } to { opacity:1; transform: translateY(0); } }
  @keyframes slideIn { from { opacity:0; transform: translateX(-20px); } to { opacity:1; transform: translateX(0); } }
  @keyframes pulse { 0%,100% { opacity:1; } 50% { opacity:0.5; } }
  @keyframes shimmer { 0% { background-position: -200% 0; } 100% { background-position: 200% 0; } }
  @keyframes trainMove { 0% { transform: translateX(-100%); } 100% { transform: translateX(100vw); } }
  @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
  .fade-up { animation: fadeUp 0.5s ease forwards; }
  .slide-in { animation: slideIn 0.4s ease forwards; }
  @media (max-width: 760px) {
    .app-nav-inner { height: auto !important; flex-wrap: wrap; padding-top: 0.75rem !important; padding-bottom: 0.75rem !important; gap: 12px !important; }
    .app-nav-links { order: 3; width: 100%; overflow-x: auto; padding-bottom: 0.25rem; }
    .search-grid, .booking-grid, .two-col-grid { grid-template-columns: 1fr !important; }
  }
`;

// ── Tiny components ───────────────────────────────────────────
const Spinner = () => (
  <div style={{ display:"flex", justifyContent:"center", padding:"3rem" }}>
    <div style={{ width:36, height:36, border:`3px solid ${COLORS.border}`, borderTopColor: COLORS.accent, borderRadius:"50%", animation:"spin 0.8s linear infinite" }} />
  </div>
);

const Badge = ({ role }) => {
  const c = ROLE_COLORS[role] || ROLE_COLORS.passenger;
  return (
    <span style={{ background: c.bg + "33", color: c.bg, border:`1px solid ${c.bg}55`, padding:"2px 10px", borderRadius:99, fontSize:12, fontWeight:500 }}>
      {c.label}
    </span>
  );
};

const Btn = ({ children, onClick, variant="primary", disabled, style={}, loading }) => {
  const base = {
    display:"inline-flex", alignItems:"center", gap:8, padding:"10px 20px",
    borderRadius:10, fontSize:14, fontWeight:500, cursor: disabled||loading ? "not-allowed" : "pointer",
    border:"none", fontFamily:"'DM Sans',sans-serif", transition:"all 0.2s",
    opacity: disabled||loading ? 0.6 : 1, ...style
  };
  const variants = {
    primary: { background: COLORS.accent, color:"#fff" },
    ghost: { background:"transparent", color: COLORS.text, border:`1px solid ${COLORS.border}` },
    danger: { background: COLORS.red, color:"#fff" },
    success: { background: COLORS.green, color:"#fff" },
  };
  return (
    <button style={{ ...base, ...variants[variant] }} onClick={onClick} disabled={disabled||loading}
      onMouseEnter={e => { if(!disabled&&!loading) e.currentTarget.style.opacity=".85"; e.currentTarget.style.transform="translateY(-1px)"; }}
      onMouseLeave={e => { e.currentTarget.style.opacity="1"; e.currentTarget.style.transform="translateY(0)"; }}>
      {loading ? <span style={{width:14,height:14,border:"2px solid rgba(255,255,255,0.4)",borderTopColor:"#fff",borderRadius:"50%",animation:"spin 0.7s linear infinite",display:"inline-block"}} /> : null}
      {children}
    </button>
  );
};

const Card = ({ children, style={}, className="" }) => (
  <div className={className} style={{ background: COLORS.card, border:`1px solid ${COLORS.border}`, borderRadius:16, padding:"1.5rem", ...style }}>
    {children}
  </div>
);

const Field = ({ label, children }) => (
  <div style={{ marginBottom:16 }}>
    <label style={{ display:"block", fontSize:13, color: COLORS.muted, marginBottom:6 }}>{label}</label>
    {children}
  </div>
);

const Alert = ({ msg, type="error" }) => msg ? (
  <div style={{ padding:"12px 16px", borderRadius:10, marginBottom:16,
    background: type==="error" ? "#ef44441a" : "#10b9811a",
    border:`1px solid ${type==="error" ? COLORS.red : COLORS.green}44`,
    color: type==="error" ? "#fca5a5" : "#6ee7b7", fontSize:14 }}>
    {msg}
  </div>
) : null;

// ── Train Track decoration ────────────────────────────────────
const TrainTrack = () => (
  <div style={{ position:"fixed", bottom:0, left:0, right:0, height:40, pointerEvents:"none", overflow:"hidden", zIndex:0 }}>
    <div style={{ position:"absolute", bottom:10, left:0, right:0, height:2, background:`repeating-linear-gradient(to right, ${COLORS.border} 0, ${COLORS.border} 20px, transparent 20px, transparent 30px)` }} />
    <div style={{ position:"absolute", bottom:6, left:"-100px", fontSize:20, animation:"trainMove 12s linear infinite", whiteSpace:"nowrap" }}>🚂</div>
  </div>
);

// ══════════════════════════════════════════════════════════════
//  PAGE: LOGIN / REGISTER
// ══════════════════════════════════════════════════════════════
const AuthPage = ({ onLogin }) => {
  const [tab, setTab] = useState("login");
  const [form, setForm] = useState({ name:"", email:"", phone:"", password:"" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  const submit = async () => {
    setError(""); setLoading(true);
    try {
      if (tab === "login") {
        const data = await req("/auth/login", { method:"POST", body: JSON.stringify({ email: form.email, password: form.password }) });
        onLogin(data);
      } else {
        await req("/auth/register", { method:"POST", body: JSON.stringify(form) });
        setTab("login"); setError(""); alert("Registered! Please log in.");
      }
    } catch(e) { setError(e.message); }
    finally { setLoading(false); }
  };

  return (
    <div style={{ minHeight:"100vh", display:"flex", alignItems:"center", justifyContent:"center", background: COLORS.bg, position:"relative", overflow:"hidden" }}>
      {/* Bg orbs */}
      <div style={{ position:"absolute", top:"-20%", left:"-10%", width:600, height:600, borderRadius:"50%", background:"radial-gradient(circle, #3b82f620, transparent 70%)", pointerEvents:"none" }} />
      <div style={{ position:"absolute", bottom:"-20%", right:"-10%", width:500, height:500, borderRadius:"50%", background:"radial-gradient(circle, #7c3aed20, transparent 70%)", pointerEvents:"none" }} />

      <div className="fade-up" style={{ width:"100%", maxWidth:440, padding:"0 1rem" }}>
        {/* Logo */}
        <div style={{ textAlign:"center", marginBottom:40 }}>
          <div style={{ fontSize:48, marginBottom:12 }}>🚄</div>
          <h1 style={{ fontFamily:"Syne,sans-serif", fontSize:32, fontWeight:800, background:"linear-gradient(135deg, #3b82f6, #8b5cf6)", WebkitBackgroundClip:"text", WebkitTextFillColor:"transparent" }}>
            RailWay Pro
          </h1>
          <p style={{ color: COLORS.muted, fontSize:14, marginTop:6 }}>India's Modern Railway Reservation System</p>
        </div>

        <Card>
          {/* Tabs */}
          <div style={{ display:"flex", background: COLORS.bg, borderRadius:10, padding:4, marginBottom:24 }}>
            {["login","register"].map(t => (
              <button key={t} onClick={() => setTab(t)} style={{
                flex:1, padding:"8px 0", borderRadius:8, border:"none", cursor:"pointer",
                fontFamily:"'DM Sans',sans-serif", fontSize:14, fontWeight:500, transition:"all 0.2s",
                background: tab===t ? COLORS.accent : "transparent",
                color: tab===t ? "#fff" : COLORS.muted,
              }}>{t === "login" ? "Sign In" : "Register"}</button>
            ))}
          </div>

          <Alert msg={error} />

          {tab === "register" && (
            <>
              <Field label="Full Name"><input placeholder="Rajesh Kumar" value={form.name} onChange={set("name")} /></Field>
              <Field label="Phone"><input placeholder="9876543210" value={form.phone} onChange={set("phone")} /></Field>
            </>
          )}
          <Field label="Email"><input type="email" placeholder="you@example.com" value={form.email} onChange={set("email")} /></Field>
          <Field label="Password"><input type="password" placeholder="••••••••" value={form.password} onChange={set("password")} onKeyDown={e => e.key==="Enter" && submit()} /></Field>

          <Btn onClick={submit} loading={loading} style={{ width:"100%", justifyContent:"center", padding:"12px 20px", marginTop:8 }}>
            {tab === "login" ? "Sign In →" : "Create Account →"}
          </Btn>

          {tab === "login" && (
            <div style={{ marginTop:20, padding:"12px 16px", background: COLORS.bg, borderRadius:10, fontSize:13, color: COLORS.muted }}>
              <div style={{ fontWeight:500, color: COLORS.text, marginBottom:8 }}>Demo Credentials</div>
              <div>👤 Admin: admin@railway.com / password123</div>
              <div>🎫 Passenger: rajesh@gmail.com / password123</div>
              <div>🏢 Manager: manager@railway.com / password123</div>
            </div>
          )}
        </Card>
      </div>
      <TrainTrack />
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
//  NAVBAR
// ══════════════════════════════════════════════════════════════
const Navbar = ({ user, page, setPage, onLogout }) => {
  const links = {
    passenger: [
      { id:"search",    label:"🔍 Search Trains" },
      { id:"bookings",  label:"🎫 My Bookings" },
    ],
    admin: [
      { id:"dashboard", label:"📊 Dashboard" },
      { id:"trains",    label:"🚂 Trains" },
      { id:"users",     label:"👥 Users" },
      { id:"bookings",  label:"🎫 All Bookings" },
    ],
    station_manager: [
      { id:"bookings",  label:"🎫 Bookings" },
    ],
  }[user.role] || [];

  return (
    <nav style={{ background: COLORS.surface, borderBottom:`1px solid ${COLORS.border}`, position:"sticky", top:0, zIndex:100 }}>
      <div className="app-nav-inner" style={{ maxWidth:1200, margin:"0 auto", padding:"0 1.5rem", display:"flex", alignItems:"center", gap:24, height:60 }}>
        <div style={{ fontFamily:"Syne,sans-serif", fontWeight:800, fontSize:20, background:"linear-gradient(135deg,#3b82f6,#8b5cf6)", WebkitBackgroundClip:"text", WebkitTextFillColor:"transparent", cursor:"pointer", marginRight:16 }}
          onClick={() => setPage(user.role==="admin" ? "dashboard" : user.role==="station_manager" ? "bookings" : "search")}>
          🚄 RailWay Pro
        </div>

        <div className="app-nav-links" style={{ display:"flex", gap:4, flex:1 }}>
          {links.map(l => (
            <button key={l.id} onClick={() => setPage(l.id)} style={{
              padding:"6px 14px", borderRadius:8, border:"none", cursor:"pointer",
              fontFamily:"'DM Sans',sans-serif", fontSize:13, transition:"all 0.2s",
              background: page===l.id ? COLORS.accent+"22" : "transparent",
              color: page===l.id ? COLORS.accent : COLORS.muted,
              borderBottom: page===l.id ? `2px solid ${COLORS.accent}` : "2px solid transparent",
            }}>{l.label}</button>
          ))}
        </div>

        <div style={{ display:"flex", alignItems:"center", gap:12 }}>
          <Badge role={user.role} />
          <span style={{ fontSize:14, color: COLORS.muted }}>{user.name}</span>
          <Btn variant="ghost" onClick={onLogout} style={{ padding:"6px 14px" }}>Logout</Btn>
        </div>
      </div>
    </nav>
  );
};

// ══════════════════════════════════════════════════════════════
//  PAGE: SEARCH TRAINS
// ══════════════════════════════════════════════════════════════
const SearchPage = ({ token, setPage, setBookingContext }) => {
  const [stations, setStations] = useState([]);
  const [form, setForm] = useState({ from:"", to:"", date: todayInputValue() });
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    req("/stations", {}, token).then(setStations).catch(() => {});
  }, []);

  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  const search = async () => {
    if (!form.from || !form.to || !form.date) return setError("Please fill all fields");
    if (form.from === form.to) return setError("Source and destination can't be same");
    setError(""); setLoading(true); setResults(null);
    try {
      const params = new URLSearchParams({ from: form.from, to: form.to, date: form.date });
      const data = await req(`/trains/search?${params}`, {}, token);
      setResults(data);
    } catch(e) { setError(e.message); }
    finally { setLoading(false); }
  };

  const TYPE_COLORS = { Rajdhani:"#7c3aed", Shatabdi:"#0891b2", Express:"#059669", Superfast:"#d97706", Local:"#64748b" };

  return (
    <div style={{ maxWidth:1000, margin:"0 auto", padding:"2rem 1.5rem" }}>
      <h2 style={{ fontFamily:"Syne,sans-serif", fontSize:28, fontWeight:700, marginBottom:8 }}>Find Your Train</h2>
      <p style={{ color: COLORS.muted, marginBottom:24 }}>Search trains between stations across India</p>

      <Card style={{ marginBottom:24 }}>
        <div className="search-grid" style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr auto", gap:16, alignItems:"end" }}>
          <Field label="From Station">
            <select value={form.from} onChange={set("from")}>
              <option value="">Select departure</option>
              {stations.map(s => <option key={s.station_id} value={s.station_code}>{s.station_name} ({s.station_code})</option>)}
            </select>
          </Field>
          <Field label="To Station">
            <select value={form.to} onChange={set("to")}>
              <option value="">Select destination</option>
              {stations.map(s => <option key={s.station_id} value={s.station_code}>{s.station_name} ({s.station_code})</option>)}
            </select>
          </Field>
          <Field label="Journey Date">
            <input type="date" value={form.date} onChange={set("date")} min={todayInputValue()} />
          </Field>
          <Btn onClick={search} loading={loading} style={{ height:42, paddingTop:0, paddingBottom:0 }}>Search →</Btn>
        </div>
        <Alert msg={error} />
      </Card>

      {loading && <Spinner />}

      {results !== null && !loading && (
        <div className="fade-up">
          <div style={{ color: COLORS.muted, fontSize:13, marginBottom:16 }}>
            {results.length} train{results.length !== 1 ? "s" : ""} found for {form.date}
          </div>
          {results.length === 0 && (
            <Card style={{ textAlign:"center", padding:"3rem" }}>
              <div style={{ fontSize:48, marginBottom:12 }}>🚫</div>
              <p style={{ color: COLORS.muted }}>No trains found for this route.</p>
            </Card>
          )}
          {results.map((t, i) => (
            <Card key={t.train_id} className="slide-in" style={{ marginBottom:16, animationDelay:`${i*60}ms`, opacity:0 }}>
              <div style={{ display:"flex", alignItems:"flex-start", justifyContent:"space-between", flexWrap:"wrap", gap:16 }}>
                <div>
                  <div style={{ display:"flex", alignItems:"center", gap:12, marginBottom:8 }}>
                    <h3 style={{ fontFamily:"Syne,sans-serif", fontSize:18, fontWeight:700 }}>{t.train_name}</h3>
                    <span style={{ fontSize:12, color:"#fff", background: TYPE_COLORS[t.train_type]||COLORS.muted, padding:"2px 10px", borderRadius:99 }}>{t.train_type}</span>
                    <span style={{ fontSize:12, color: COLORS.muted }}>#{t.train_number}</span>
                  </div>
                  <div style={{ display:"flex", alignItems:"center", gap:24, fontSize:14 }}>
                    <div>
                      <div style={{ fontSize:22, fontWeight:700, fontFamily:"Syne,sans-serif" }}>{t.departure_time?.slice(0,5) || "--:--"}</div>
                      <div style={{ color: COLORS.muted, fontSize:12 }}>{t.source_name}</div>
                    </div>
                    <div style={{ flex:1, textAlign:"center", color: COLORS.muted }}>
                      <div style={{ fontSize:12 }}>🛤 {t.distance_km || "—"} km</div>
                      <div style={{ height:2, background: COLORS.border, margin:"6px 0", position:"relative" }}>
                        <div style={{ position:"absolute", top:"50%", left:"50%", transform:"translate(-50%,-50%)", background: COLORS.card, padding:"0 8px", fontSize:16 }}>→</div>
                      </div>
                    </div>
                    <div style={{ textAlign:"right" }}>
                      <div style={{ fontSize:22, fontWeight:700, fontFamily:"Syne,sans-serif" }}>{t.arrival_time?.slice(0,5) || "--:--"}</div>
                      <div style={{ color: COLORS.muted, fontSize:12 }}>{t.dest_name}</div>
                    </div>
                  </div>
                </div>
                <div style={{ textAlign:"right" }}>
                  <Btn onClick={() => { setBookingContext({ train: t, date: form.date, fromCode: form.from, toCode: form.to }); setPage("book"); }}>
                    Book Now →
                  </Btn>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
//  PAGE: BOOKING
// ══════════════════════════════════════════════════════════════
const BookingPage = ({ token, context, user, setPage }) => {
  const [availability, setAvailability] = useState(null);
  const [stations, setStations] = useState([]);
  const [selectedClass, setSelectedClass] = useState(null);
  const [passengers, setPassengers] = useState([{ seat_id:"", passenger_name:"", passenger_age:"", passenger_gender:"Male", fare:500 }]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(null);

  const FARE_MAP = { "General":350, "Sleeper":650, "3AC":1200, "2AC":1800, "1AC":2800 };

  useEffect(() => {
    if (!context) return;
    req(`/seats/availability?train_id=${context.train.train_id}&journey_date=${context.date}`, {}, token)
      .then(setAvailability).catch(() => {});
    req("/stations", {}, token).then(setStations).catch(() => {});
  }, [context]);

  if (!context) return <div style={{ padding:"3rem", textAlign:"center" }}><p style={{ color: COLORS.muted }}>No train selected. <Btn variant="ghost" onClick={() => setPage("search")}>Search Trains</Btn></p></div>;

  const getStationId = code => stations.find(s => s.station_code === code)?.station_id;

  const addPassenger = () => setPassengers(p => [...p, { seat_id:"", passenger_name:"", passenger_age:"", passenger_gender:"Male", fare: FARE_MAP[selectedClass]||500 }]);
  const updateP = (i, k, v) => setPassengers(p => p.map((x, idx) => idx===i ? { ...x, [k]: v, ...(k==="seat_id" ? { fare: FARE_MAP[selectedClass]||500 } : {}) } : x));
  const removeP = i => setPassengers(p => p.filter((_, idx) => idx !== i));
  const selectClass = cls => {
    setSelectedClass(cls);
    setPassengers(p => p.map(x => ({ ...x, seat_id:"", fare: FARE_MAP[cls]||500 })));
  };

  const book = async () => {
    setError(""); setLoading(true);
    try {
      const selectedSeats = passengers.map(p => p.seat_id).filter(Boolean);
      if (new Set(selectedSeats).size !== selectedSeats.length) throw new Error("Each passenger must have a different seat");
      for (const p of passengers) {
        if (!p.seat_id || !p.passenger_name || !p.passenger_age) throw new Error("Fill all passenger details");
        const age = Number(p.passenger_age);
        if (!Number.isInteger(age) || age < 1 || age > 120) throw new Error("Passenger age must be between 1 and 120");
      }
      const sourceStationId = getStationId(context.fromCode);
      const destStationId = getStationId(context.toCode);
      if (!sourceStationId || !destStationId) throw new Error("Station data is still loading. Please try again.");
      const payload = {
        train_id: context.train.train_id,
        source_station_id: sourceStationId,
        dest_station_id: destStationId,
        journey_date: context.date,
        passengers: passengers.map(p => ({
          seat_id: parseInt(p.seat_id),
          passenger_name: p.passenger_name.trim(),
          passenger_age: parseInt(p.passenger_age),
          passenger_gender: p.passenger_gender,
        })),
      };
      const data = await req("/bookings", { method:"POST", body: JSON.stringify(payload) }, token);
      setSuccess(data);
    } catch(e) { setError(e.message); }
    finally { setLoading(false); }
  };

  if (success) return (
    <div style={{ maxWidth:600, margin:"4rem auto", padding:"0 1.5rem" }}>
      <Card className="fade-up" style={{ textAlign:"center" }}>
        <div style={{ fontSize:64, marginBottom:16 }}>🎉</div>
        <h2 style={{ fontFamily:"Syne,sans-serif", fontSize:28, fontWeight:700, color: COLORS.green, marginBottom:8 }}>Booking Confirmed!</h2>
        <p style={{ color: COLORS.muted, marginBottom:24 }}>Booking ID: <strong style={{ color: COLORS.text }}>#{success.booking_id}</strong></p>
        <div style={{ background: COLORS.bg, borderRadius:12, padding:"1.5rem", marginBottom:24 }}>
          <div style={{ display:"flex", justifyContent:"space-between", marginBottom:12 }}>
            <span style={{ color: COLORS.muted }}>Train</span>
            <span style={{ fontWeight:500 }}>{context.train.train_name}</span>
          </div>
          <div style={{ display:"flex", justifyContent:"space-between", marginBottom:12 }}>
            <span style={{ color: COLORS.muted }}>Date</span>
            <span>{context.date}</span>
          </div>
          <div style={{ display:"flex", justifyContent:"space-between", borderTop:`1px solid ${COLORS.border}`, paddingTop:12 }}>
            <span style={{ fontWeight:600 }}>Total Paid</span>
            <span style={{ color: COLORS.green, fontWeight:700, fontSize:20 }}>₹{success.total_fare}</span>
          </div>
        </div>
        <div style={{ display:"flex", gap:12, justifyContent:"center" }}>
          <Btn onClick={() => setPage("bookings")} variant="success">View My Bookings</Btn>
          <Btn onClick={() => setPage("search")} variant="ghost">Search More</Btn>
        </div>
      </Card>
    </div>
  );

  return (
    <div style={{ maxWidth:900, margin:"0 auto", padding:"2rem 1.5rem" }}>
      <div style={{ display:"flex", alignItems:"center", gap:12, marginBottom:24 }}>
        <Btn variant="ghost" onClick={() => setPage("search")} style={{ padding:"6px 12px" }}>← Back</Btn>
        <div>
          <h2 style={{ fontFamily:"Syne,sans-serif", fontSize:24, fontWeight:700 }}>Book Seats</h2>
          <p style={{ color: COLORS.muted, fontSize:13 }}>{context.train.train_name} · {context.fromCode} → {context.toCode} · {context.date}</p>
        </div>
      </div>

      {!availability ? <Spinner /> : (
        <div className="booking-grid" style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:24 }}>
          {/* Left: Class & Seat Selection */}
          <div>
            <Card style={{ marginBottom:16 }}>
              <h3 style={{ fontSize:15, fontWeight:600, marginBottom:16 }}>Select Class</h3>
              <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
                {Object.entries(availability).map(([cls, data]) => (
                  <button key={cls} onClick={() => selectClass(cls)} style={{
                    display:"flex", justifyContent:"space-between", alignItems:"center",
                    padding:"12px 16px", borderRadius:10, border:`1px solid ${selectedClass===cls ? COLORS.accent : COLORS.border}`,
                    background: selectedClass===cls ? COLORS.accent+"22" : COLORS.bg,
                    cursor:"pointer", transition:"all 0.2s", color: COLORS.text
                  }}>
                    <div style={{ textAlign:"left" }}>
                      <div style={{ fontWeight:600, fontSize:14 }}>{cls}</div>
                      <div style={{ fontSize:12, color: COLORS.muted }}>₹{FARE_MAP[cls]}/person</div>
                    </div>
                    <div style={{ textAlign:"right" }}>
                      <div style={{ color: COLORS.green, fontSize:13, fontWeight:500 }}>{data.available} available</div>
                      <div style={{ fontSize:12, color: COLORS.muted }}>{data.booked} booked</div>
                    </div>
                  </button>
                ))}
              </div>
            </Card>
          </div>

          {/* Right: Passenger Details */}
          <div>
            <Card>
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:16 }}>
                <h3 style={{ fontSize:15, fontWeight:600 }}>Passengers</h3>
                <Btn variant="ghost" onClick={addPassenger} style={{ padding:"6px 12px", fontSize:13 }}>+ Add</Btn>
              </div>

              {passengers.map((p, i) => (
                <div key={i} style={{ background: COLORS.bg, borderRadius:12, padding:"1rem", marginBottom:12, border:`1px solid ${COLORS.border}` }}>
                  <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:10 }}>
                    <span style={{ fontSize:13, fontWeight:500, color: COLORS.muted }}>Passenger {i+1}</span>
                    {i > 0 && <button onClick={() => removeP(i)} style={{ background:"none", border:"none", color: COLORS.red, cursor:"pointer", fontSize:16 }}>✕</button>}
                  </div>
                  <Field label="Name"><input placeholder="Full name" value={p.passenger_name} onChange={e => updateP(i,"passenger_name",e.target.value)} /></Field>
                  <div className="two-col-grid" style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
                    <Field label="Age"><input type="number" min="1" max="120" placeholder="25" value={p.passenger_age} onChange={e => updateP(i,"passenger_age",e.target.value)} /></Field>
                    <Field label="Gender">
                      <select value={p.passenger_gender} onChange={e => updateP(i,"passenger_gender",e.target.value)}>
                        <option>Male</option><option>Female</option><option>Other</option>
                      </select>
                    </Field>
                  </div>
                  {selectedClass && (
                    <Field label="Seat">
                      <select value={p.seat_id} onChange={e => updateP(i,"seat_id",e.target.value)}>
                        <option value="">Choose seat</option>
                        {(availability[selectedClass]?.seats || []).filter(s => s.availability==="Available" && !passengers.some((other, idx) => idx !== i && String(other.seat_id) === String(s.seat_id))).map(s => (
                          <option key={s.seat_id} value={s.seat_id}>{s.seat_number} (Coach {s.coach_number})</option>
                        ))}
                      </select>
                    </Field>
                  )}
                </div>
              ))}

              <div style={{ borderTop:`1px solid ${COLORS.border}`, paddingTop:16, marginTop:8 }}>
                <div style={{ display:"flex", justifyContent:"space-between", marginBottom:16 }}>
                  <span style={{ color: COLORS.muted }}>Total Fare</span>
                  <span style={{ fontSize:20, fontWeight:700, color: COLORS.gold }}>₹{passengers.length * (FARE_MAP[selectedClass]||0)}</span>
                </div>
                <Alert msg={error} />
                <Btn onClick={book} loading={loading} style={{ width:"100%", justifyContent:"center", padding:"12px" }} disabled={!selectedClass}>
                  Confirm & Pay →
                </Btn>
              </div>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
//  PAGE: MY BOOKINGS (Passenger)
// ══════════════════════════════════════════════════════════════
const MyBookingsPage = ({ token, user }) => {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(null);

  const endpoint = user.role === "passenger" ? "/bookings/my" : "/bookings";

  const load = () => {
    setLoading(true);
    req(endpoint, {}, token).then(d => { setBookings(d); setLoading(false); }).catch(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const cancel = async (id) => {
    if (!window.confirm("Cancel this booking?")) return;
    setCancelling(id);
    try {
      await req(`/bookings/${id}/cancel`, { method:"PATCH" }, token);
      load();
    } catch(e) { alert(e.message); }
    finally { setCancelling(null); }
  };

  const STATUS_COLORS = { Confirmed: COLORS.green, Waitlisted: COLORS.gold, Cancelled: COLORS.red };

  return (
    <div style={{ maxWidth:1000, margin:"0 auto", padding:"2rem 1.5rem" }}>
      <h2 style={{ fontFamily:"Syne,sans-serif", fontSize:28, fontWeight:700, marginBottom:24 }}>
        {user.role === "passenger" ? "My Bookings" : "All Bookings"}
      </h2>
      {loading ? <Spinner /> : bookings.length === 0 ? (
        <Card style={{ textAlign:"center", padding:"3rem" }}>
          <div style={{ fontSize:48, marginBottom:12 }}>🎫</div>
          <p style={{ color: COLORS.muted }}>No bookings found.</p>
        </Card>
      ) : bookings.map((b, i) => (
        <Card key={b.booking_id} className="slide-in" style={{ marginBottom:16, animationDelay:`${i*50}ms`, opacity:0 }}>
          <div style={{ display:"flex", justifyContent:"space-between", flexWrap:"wrap", gap:12 }}>
            <div>
              <div style={{ display:"flex", alignItems:"center", gap:12, marginBottom:8 }}>
                <span style={{ fontFamily:"Syne,sans-serif", fontSize:16, fontWeight:700 }}>{b.train_name}</span>
                <span style={{ fontSize:12, color:"#fff", background: STATUS_COLORS[b.status], padding:"2px 10px", borderRadius:99 }}>{b.status}</span>
                {user.role !== "passenger" && <Badge role="passenger" />}
              </div>
              {user.role !== "passenger" && <div style={{ fontSize:13, color: COLORS.muted, marginBottom:6 }}>👤 {b.passenger_name} · {b.email}</div>}
              <div style={{ fontSize:13, color: COLORS.muted }}>
                🚉 {b.source_name} → {b.dest_name} &nbsp;|&nbsp; 📅 {b.journey_date} &nbsp;|&nbsp; 🎫 #{b.booking_id}
              </div>
              {b.passengers?.length > 0 && (
                <div style={{ marginTop:10, display:"flex", gap:8, flexWrap:"wrap" }}>
                  {b.passengers.map((p, j) => (
                    <span key={j} style={{ fontSize:12, background: COLORS.bg, border:`1px solid ${COLORS.border}`, borderRadius:8, padding:"4px 10px", color: COLORS.muted }}>
                      {p.passenger_name} · {p.class} {p.seat_number}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <div style={{ textAlign:"right" }}>
              <div style={{ fontSize:22, fontWeight:700, color: COLORS.gold, marginBottom:8 }}>₹{b.total_fare}</div>
              <div style={{ fontSize:12, color: COLORS.muted, marginBottom:12 }}>
                {b.payment_status === "Paid" ? "✅" : b.payment_status === "Refunded" ? "🔄" : "⏳"} {b.payment_status}
              </div>
              {b.status !== "Cancelled" && (
                <Btn variant="danger" style={{ padding:"6px 14px", fontSize:13 }}
                  loading={cancelling === b.booking_id}
                  onClick={() => cancel(b.booking_id)}>
                  Cancel
                </Btn>
              )}
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
//  PAGE: ADMIN DASHBOARD
// ══════════════════════════════════════════════════════════════
const DashboardPage = ({ token }) => {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    req("/admin/stats", {}, token).then(setStats).catch(() => {});
  }, []);

  if (!stats) return <Spinner />;

  const STAT_CARDS = [
    { label:"Total Bookings",  value: stats.total_bookings,                       icon:"🎫", color: COLORS.accent },
    { label:"Revenue",         value:`₹${Number(stats.total_revenue||0).toLocaleString()}`, icon:"💰", color: COLORS.gold },
    { label:"Passengers",      value: stats.total_users,                          icon:"👥", color:"#8b5cf6" },
    { label:"Active Trains",   value: stats.total_trains,                         icon:"🚂", color: COLORS.green },
    { label:"Cancellations",   value: stats.cancelled_count,                      icon:"❌", color: COLORS.red },
  ];

  return (
    <div style={{ maxWidth:1100, margin:"0 auto", padding:"2rem 1.5rem" }}>
      <h2 style={{ fontFamily:"Syne,sans-serif", fontSize:28, fontWeight:700, marginBottom:24 }}>Admin Dashboard</h2>

      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(180px, 1fr))", gap:16, marginBottom:32 }}>
        {STAT_CARDS.map((s, i) => (
          <div key={s.label} className="fade-up" style={{ animationDelay:`${i*80}ms`, opacity:0,
            background: COLORS.card, border:`1px solid ${COLORS.border}`, borderRadius:14,
            padding:"1.25rem", borderTop:`3px solid ${s.color}` }}>
            <div style={{ fontSize:28, marginBottom:8 }}>{s.icon}</div>
            <div style={{ fontSize:26, fontWeight:700, fontFamily:"Syne,sans-serif", color: s.color }}>{s.value}</div>
            <div style={{ fontSize:13, color: COLORS.muted, marginTop:4 }}>{s.label}</div>
          </div>
        ))}
      </div>

      <Card>
        <h3 style={{ fontFamily:"Syne,sans-serif", fontSize:18, fontWeight:700, marginBottom:16 }}>Recent Bookings</h3>
        <div style={{ overflowX:"auto" }}>
          <table style={{ width:"100%", borderCollapse:"collapse", fontSize:14 }}>
            <thead>
              <tr style={{ color: COLORS.muted, borderBottom:`1px solid ${COLORS.border}` }}>
                {["ID","Passenger","Train","Journey Date","Amount","Status"].map(h => (
                  <th key={h} style={{ padding:"10px 12px", textAlign:"left", fontWeight:500 }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {stats.recent_bookings.map(b => (
                <tr key={b.booking_id} style={{ borderBottom:`1px solid ${COLORS.border}22` }}
                  onMouseEnter={e => e.currentTarget.style.background=COLORS.bg}
                  onMouseLeave={e => e.currentTarget.style.background="transparent"}>
                  <td style={{ padding:"12px 12px", color: COLORS.muted }}>#{b.booking_id}</td>
                  <td style={{ padding:"12px 12px" }}>{b.name}</td>
                  <td style={{ padding:"12px 12px" }}>{b.train_name}</td>
                  <td style={{ padding:"12px 12px", color: COLORS.muted }}>{b.journey_date}</td>
                  <td style={{ padding:"12px 12px", color: COLORS.gold, fontWeight:600 }}>₹{b.total_fare}</td>
                  <td style={{ padding:"12px 12px" }}>
                    <span style={{ fontSize:12, background: b.status==="Confirmed" ? COLORS.green+"33" : b.status==="Cancelled" ? COLORS.red+"33" : COLORS.gold+"33",
                      color: b.status==="Confirmed" ? COLORS.green : b.status==="Cancelled" ? COLORS.red : COLORS.gold,
                      padding:"3px 10px", borderRadius:99 }}>{b.status}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
//  PAGE: ADMIN TRAINS MANAGEMENT
// ══════════════════════════════════════════════════════════════
const TrainsPage = ({ token }) => {
  const [trains, setTrains] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ train_name:"", train_number:"", total_seats:"", train_type:"Express" });
  const [adding, setAdding] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");

  const load = () => {
    setLoading(true);
    req("/trains", {}, token).then(d => { setTrains(d); setLoading(false); }).catch(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);

  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  const add = async () => {
    setError(""); setAdding(true);
    try {
      await req("/trains", { method:"POST", body: JSON.stringify({ ...form, total_seats: parseInt(form.total_seats) }) }, token);
      setForm({ train_name:"", train_number:"", total_seats:"", train_type:"Express" });
      setShowForm(false); load();
    } catch(e) { setError(e.message); }
    finally { setAdding(false); }
  };

  const del = async (id) => {
    if (!window.confirm("Delete this train?")) return;
    try { await req(`/trains/${id}`, { method:"DELETE" }, token); load(); }
    catch(e) { alert(e.message); }
  };

  const TYPE_COLORS = { Rajdhani:"#7c3aed", Shatabdi:"#0891b2", Express:"#059669", Superfast:"#d97706", Local:"#64748b" };

  return (
    <div style={{ maxWidth:1000, margin:"0 auto", padding:"2rem 1.5rem" }}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:24 }}>
        <h2 style={{ fontFamily:"Syne,sans-serif", fontSize:28, fontWeight:700 }}>Train Management</h2>
        <Btn onClick={() => setShowForm(f => !f)}>{showForm ? "✕ Close" : "+ Add Train"}</Btn>
      </div>

      {showForm && (
        <Card className="fade-up" style={{ marginBottom:24 }}>
          <h3 style={{ fontSize:15, fontWeight:600, marginBottom:16 }}>Add New Train</h3>
          <div className="two-col-grid" style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16 }}>
            <Field label="Train Name"><input placeholder="Rajdhani Express" value={form.train_name} onChange={set("train_name")} /></Field>
            <Field label="Train Number"><input placeholder="12301" value={form.train_number} onChange={set("train_number")} /></Field>
            <Field label="Total Seats"><input type="number" placeholder="600" value={form.total_seats} onChange={set("total_seats")} /></Field>
            <Field label="Train Type">
              <select value={form.train_type} onChange={set("train_type")}>
                {["Express","Superfast","Local","Rajdhani","Shatabdi"].map(t => <option key={t}>{t}</option>)}
              </select>
            </Field>
          </div>
          <Alert msg={error} />
          <Btn onClick={add} loading={adding} style={{ marginTop:8 }}>Add Train</Btn>
        </Card>
      )}

      {loading ? <Spinner /> : (
        <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(280px,1fr))", gap:16 }}>
          {trains.map((t, i) => (
            <Card key={t.train_id} className="fade-up" style={{ animationDelay:`${i*60}ms`, opacity:0 }}>
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start" }}>
                <div>
                  <div style={{ display:"flex", gap:8, alignItems:"center", marginBottom:8 }}>
                    <span style={{ fontSize:24 }}>🚂</span>
                    <span style={{ fontFamily:"Syne,sans-serif", fontSize:16, fontWeight:700 }}>{t.train_name}</span>
                  </div>
                  <span style={{ fontSize:11, color:"#fff", background: TYPE_COLORS[t.train_type]||COLORS.muted, padding:"2px 8px", borderRadius:99 }}>{t.train_type}</span>
                  <div style={{ marginTop:12, fontSize:13, color: COLORS.muted, lineHeight:1.8 }}>
                    <div>🔢 #{t.train_number}</div>
                    <div>💺 {t.total_seats} seats</div>
                  </div>
                </div>
                <button onClick={() => del(t.train_id)} style={{ background:"none", border:"none", cursor:"pointer", color: COLORS.red, fontSize:18, padding:4 }}>🗑</button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
//  PAGE: ADMIN USERS
// ══════════════════════════════════════════════════════════════
const UsersPage = ({ token }) => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    req("/users", {}, token).then(d => { setUsers(d); setLoading(false); }).catch(() => setLoading(false));
  }, []);

  return (
    <div style={{ maxWidth:1000, margin:"0 auto", padding:"2rem 1.5rem" }}>
      <h2 style={{ fontFamily:"Syne,sans-serif", fontSize:28, fontWeight:700, marginBottom:24 }}>User Management</h2>
      {loading ? <Spinner /> : (
        <Card>
          <div style={{ overflowX:"auto" }}>
            <table style={{ width:"100%", borderCollapse:"collapse", fontSize:14 }}>
              <thead>
                <tr style={{ color: COLORS.muted, borderBottom:`1px solid ${COLORS.border}` }}>
                  {["ID","Name","Email","Phone","Role","Joined"].map(h => (
                    <th key={h} style={{ padding:"10px 12px", textAlign:"left", fontWeight:500 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {users.map(u => (
                  <tr key={u.user_id} style={{ borderBottom:`1px solid ${COLORS.border}22` }}
                    onMouseEnter={e => e.currentTarget.style.background=COLORS.bg}
                    onMouseLeave={e => e.currentTarget.style.background="transparent"}>
                    <td style={{ padding:"12px 12px", color: COLORS.muted }}>#{u.user_id}</td>
                    <td style={{ padding:"12px 12px", fontWeight:500 }}>{u.name}</td>
                    <td style={{ padding:"12px 12px", color: COLORS.muted }}>{u.email}</td>
                    <td style={{ padding:"12px 12px", color: COLORS.muted }}>{u.phone}</td>
                    <td style={{ padding:"12px 12px" }}><Badge role={u.role} /></td>
                    <td style={{ padding:"12px 12px", color: COLORS.muted }}>{u.created_at?.slice(0,10)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
//  ROOT APP
// ══════════════════════════════════════════════════════════════
export default function App() {
  const [auth, setAuth] = useState(() => {
    try { const s = localStorage.getItem("railway_auth"); return s ? JSON.parse(s) : null; }
    catch { return null; }
  });
  const [page, setPage] = useState(() => {
    try {
      const s = localStorage.getItem("railway_auth");
      if (!s) return "search";
      const { user } = JSON.parse(s);
      if (user.role === "admin") return "dashboard";
      if (user.role === "station_manager") return "bookings";
      return "search";
    } catch { return "search"; }
  });
  const [bookingContext, setBookingContext] = useState(null);

  useEffect(() => {
    const style = document.createElement("style");
    style.textContent = GLOBAL_CSS;
    document.head.appendChild(style);
    return () => document.head.removeChild(style);
  }, []);

  const handleLogin = (data) => {
    localStorage.setItem("railway_auth", JSON.stringify(data));
    setAuth(data);
    if (data.user.role === "admin") setPage("dashboard");
    else if (data.user.role === "station_manager") setPage("bookings");
    else setPage("search");
  };

  const handleLogout = () => {
    localStorage.removeItem("railway_auth");
    setAuth(null);
    setPage("search");
  };

  if (!auth) return <AuthPage onLogin={handleLogin} />;

  const { token, user } = auth;

  const renderPage = () => {
    if (page === "book") return <BookingPage token={token} context={bookingContext} user={user} setPage={setPage} />;
    if (page === "bookings") return <MyBookingsPage token={token} user={user} />;
    if (page === "dashboard" && user.role === "admin") return <DashboardPage token={token} />;
    if (page === "trains" && user.role === "admin") return <TrainsPage token={token} />;
    if (page === "users" && user.role === "admin") return <UsersPage token={token} />;
    if (user.role === "station_manager") return <MyBookingsPage token={token} user={user} />;
    return <SearchPage token={token} setPage={setPage} setBookingContext={setBookingContext} />;
  };

  return (
    <div style={{ minHeight:"100vh", background: COLORS.bg }}>
      <Navbar user={user} page={page} setPage={p => { setPage(p); if(p !== "book") setBookingContext(null); }} onLogout={handleLogout} />
      <main style={{ paddingBottom:60 }}>
        {renderPage()}
      </main>
      <TrainTrack />
    </div>
  );
}
