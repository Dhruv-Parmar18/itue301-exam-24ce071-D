# MediSlot — Clinic Appointment Booking System

Multi-speciality clinic platform: patients book and track appointments, doctors move patients through the visit, and the doctor list is cached so it stays fast under load. ITUE301 Set B practical (roll no. 24CE071).

## Tech stack
React + Vite, React Router DOM, Context API · Node.js + Express · MongoDB + Mongoose · JWT (`jsonwebtoken`) + `bcrypt` · `node-cache` · Node `EventEmitter` · Fetch API · `dotenv` (+ `cors`).

## Folder structure
```
├── README.md  .gitignore  .env.example
├── backend/
│   ├── server.js            # startup: dotenv, DB, listener registration, listen
│   ├── app.js               # middleware + routes + 404 + error handler
│   ├── config/              # db.js, cache.js (node-cache, 60 s TTL)
│   ├── models/              # User.js, Doctor.js, Appointment.js
│   ├── controllers/         # auth, doctor, appointment
│   ├── routes/              # authRoutes, doctorRoutes, appointmentRoutes
│   ├── middleware/          # requestLogger, authGuard, authorize, validateAppointment, notFound, errorHandler
│   ├── events/appointmentEvents.js      # EventEmitter subclass, one shared instance
│   ├── listeners/reminderListener.js    # simulated SMS reminder (2 s)
│   ├── utils/               # constants, date (UTC midnight), HttpError
│   └── scripts/             # seed.js, smoke-test.js
└── frontend/src/
    ├── components/          # AppointmentCard, NavBar, ProtectedRoute
    ├── pages/               # LoginPage, BookAppointmentPage, MyAppointmentsPage, DoctorPanel (lazy)
    ├── context/AuthContext.jsx
    ├── services/api.js      # fetch wrapper
    └── utils/               # constants, format (DD/MM/YYYY, fee rule)
```

## Prerequisites
Node.js 18+ (tested on 22), npm, and MongoDB **6.0 or newer** (local or Atlas). The double-booking index uses `$in` in a partial index filter, which needs 6.0+.

## MongoDB setup
- **Atlas:** create a free cluster → Database Access (user + password) → Network Access (allow your IP) → Connect → Drivers → copy the URI, e.g. `mongodb+srv://USER:PASS@cluster.mongodb.net/medislot`.
- **Local:** install MongoDB Community, run `mongod`, use `mongodb://127.0.0.1:27017/medislot`.

## Backend
```bash
cd backend
npm install
cp .env.example .env     # then fill MONGO_URI and JWT_SECRET
npm run seed             # doctors + doctor login (safe to re-run)
npm start                # = node server.js, http://localhost:5000
```
`npm run dev` restarts on file changes. Mongoose models are `User`, `Doctor`, `Appointment` (MongoDB stores them as `users`, `doctors`, `appointments`).

## Frontend
```bash
cd frontend
npm install
cp .env.example .env     # VITE_API_URL=http://localhost:5000/api/v1
npm run dev              # http://localhost:5173
npm run build            # production build
```

## Environment variables
| File | Variable | Purpose |
|---|---|---|
| backend/.env | `MONGO_URI` | MongoDB connection string |
| backend/.env | `JWT_SECRET` | secret used to sign JWTs (use a long random string) |
| backend/.env | `PORT` | API port (default 5000) |
| frontend/.env | `VITE_API_URL` | API base URL |

Real `.env` files are git-ignored; only `.env.example` is committed.

## Seeding & doctor logins
`npm run seed` upserts the 4 doctors and gives **each** doctor their own login, linked to their Doctor profile through `Doctor.userId`. It is safe to re-run: doctors are matched by name and users by email, so nothing is duplicated and existing specialization/fee/availability are kept. It prints the database name and every doctor with their login, so you can confirm what is actually in the DB.

| Doctor | Specialization | Fee | Available | Login email |
|---|---|---|---|---|
| Anita Sharma | Cardiology | ₹800 | yes | `doctor@medislot.dev` |
| Rahul Mehta | Dermatology | ₹500 | yes | `rahul.mehta@medislot.dev` |
| Priya Patel | Pediatrics | ₹400 | yes | `priya.patel@medislot.dev` |
| Vikram Desai | Orthopedics | ₹1000 | **no** | `vikram.desai@medislot.dev` |

**Development-only password for all four:** `Doctor@123` (override with `SEED_DOCTOR_PASSWORD` in `backend/.env` before the first seed; existing accounts keep their password). Patients register from the login page.

**Doctors cannot self-register.** `POST /auth/register` always assigns role `patient` and ignores any role sent. Doctor accounts exist only because the seed script (an admin-run operation) creates them with role `doctor`; the seed refuses to convert an existing non-doctor account.

**Design note — `userId` on Doctor:** the exam schema has no link between a doctor's login (User) and their Doctor profile, so ownership cannot be enforced. I added `Doctor.userId` (ref User) with a unique **partial** index (only when `userId` is an ObjectId), so profiles with a missing or null link never collide with each other. Every doctor endpoint finds the caller's profile through `userId` and returns 403 for anything that is not theirs.

**Doctor dashboard (`/doctor`):** lists the logged-in doctor's appointments (patient name/phone/email, date, slot, visit type, status), upcoming ones first, with one button per row that advances to the next status and then refreshes the list, plus the availability toggle. After login, doctors land on `/doctor` and patients on `/book`; doctors opening patient pages are redirected to `/doctor`.

## API endpoints (`/api/v1`)
| Method | Endpoint | Access |
|---|---|---|
| POST | /auth/register | Public |
| POST | /auth/login | Public |
| GET | /doctors | Public (cached 60 s, `X-Cache` header) |
| PATCH | /doctors/:id | Doctor (own profile) — toggles `isAvailable`, invalidates cache |
| POST | /appointments | Patient |
| GET | /appointments/my | Patient |
| GET | /appointments/doctor | Doctor (own appointments, patient details populated, upcoming first) |
| PATCH | /appointments/:id/cancel | Owner only |
| PATCH | /appointments/:id/status | Doctor (own appointments) — moves to the next status (`{ "status": "<next>" }` or empty body) |

`:id` accepts the Mongo `_id` or the `appointmentNo`. Errors are always `{ success: false, message }`.

## Richardson Maturity Model: Level 2
Resources have their own URIs (`/doctors`, `/appointments/my`) and the API uses HTTP verbs and status codes correctly (POST → 201, conflict → 409, PATCH for partial updates). It is not Level 3 because responses carry no hypermedia links (HATEOAS).

## Double-booking protection
`Appointment` has a **unique partial index** on `{ doctorId, date, timeSlot }` that applies only to non-cancelled statuses (`partialFilterExpression: { status: { $in: [...] } }`, because partial indexes cannot use `$ne`). The `findOne` clash check gives a friendly 409 in the normal case; the index makes the database reject the loser of a true simultaneous race (also mapped to 409). Cancelled appointments fall outside the index, so the slot can be rebooked.

## Lazy loading — main bundle size (`npm run build`)
| Build | Main JS bundle | gzip | Separate chunk |
|---|---|---|---|
| Before (DoctorPanel imported statically) | 271.16 kB | 85.60 kB | none |
| After (`React.lazy` + `Suspense`) | 269.77 kB | 85.60 kB | `DoctorPanel-*.js` 3.38 kB (1.35 kB gzip) |

Measured with Vite 8 after the doctor dashboard was added; re-run both builds on your machine and replace the numbers if they differ. **Interpretation:** the main bundle shrinks by about 1.4 kB because the dashboard now ships as its own chunk that only doctors download; the gzip size of the main bundle is unchanged at this scale, and the saving grows with the size of the lazy page.

**Capturing the Network evidence (Slow 3G):** `npm run build && npm run preview` → open `http://localhost:4173` → DevTools (F12) → Network → throttling **Slow 3G**, tick *Disable cache* → log in as the doctor → watch `DoctorPanel-*.js` appear only when `/doctor` opens. Screenshot with the Name/Time columns visible. (Logging in as a patient shows that no `DoctorPanel` request is made.)

## Cache timing — `GET /api/v1/doctors`
Fill from **your** Postman runs (send once → MISS, then immediately again → HIT, within 60 s; to force a MISS, wait 60 s or `PATCH` a doctor). Use the time Postman shows next to the status code.

| # | MISS (ms) | HIT (ms) |
|---|---|---|
| 1 | _pending_ | _pending_ |
| 2 | _pending_ | _pending_ |
| 3 | _pending_ | _pending_ |
| **Average** | _pending_ | _pending_ |

Interpretation (write after measuring): _one sentence — HIT skips the MongoDB query so it should be faster on average._

Quick terminal alternative: `curl -s -o /dev/null -D - -w "%{time_total}s\n" http://localhost:5000/api/v1/doctors | grep -iE "x-cache|s$"`.

## Event-driven reminder — expected log sequence
```
[REMINDER] start MS… | Dr. … | YYYY-MM-DD HH:MM | <timestamp>
[POST] [/api/v1/appointments] [201] [x ms]
        … about 2 seconds later …
[REMINDER] done MS… | <timestamp>
```
The `start` line prints synchronously inside `emit`, the response is sent right after, and `done` appears ~2 s later, proving the response did not wait. To capture it: run `npm start` in a terminal, book once from Postman or the UI, and screenshot the terminal after `done` appears.

## Scaling analysis (3 instances behind a load balancer)
`node-cache` and the `EventEmitter` live in each process's memory, so each instance has its own copy of the doctor cache (a PATCH on one instance leaves the others serving stale availability) and reminders only fire on the instance that took the request (lost if it crashes); replace them with a shared **Redis** cache and a durable queue/broker (BullMQ/RabbitMQ/Kafka). The `findOne` clash check is check-then-insert, so two instances can both see the slot free and both insert; the **unique partial index** on `{ doctorId, date, timeSlot }` makes MongoDB reject the second write atomically. Moving state (cache, events, locks) out of instance memory into Redis, a queue and the database is what keeps each instance stateless, so any instance can serve any request and instances can be added or killed freely.

## Testing
Automated (server running, DB seeded): `cd backend && node scripts/smoke-test.js` — 60 checks covering auth, validation, fees, 409/race, cancel/rebook, status order, ownership 403s, cache MISS/HIT/invalidation, individual doctor logins, the doctor appointment list (own data only, sorting, no password leak) and cross-doctor/cross-role rejection. Manual: use Postman/Thunder Client with `Authorization: Bearer <token>` from `/auth/login`.

## Evidence screenshot checklist
- [ ] 1. MyAppointmentsPage: cards, status badges, both filters
- [ ] 2. Postman `POST /appointments` → 201
- [ ] 3. Postman double-booking → 409
- [ ] 4. `npm run build` output showing the `DoctorPanel` chunk
- [ ] 5. DevTools Network, Slow 3G, chunk loading on `/doctor`
- [ ] 6. Postman headers: `X-Cache: MISS` then `HIT`
- [ ] 7. Terminal: POST 201 line before `[REMINDER] done`
- [ ] 8. Compass/Atlas: a saved Appointment document
- [ ] 9. (optional) one mapped DB error, e.g. duplicate email → 409 (the report asks for at least one)
