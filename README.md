# Phumsang

Phumsang is a booking platform for **floating homestays on Loktak Lake, Manipur**. Travellers book a day or night stay and pay a small advance online. They pay the rest to the homestay owner when they arrive. Owners manage their homestays, calendars and offline bookings in their own portal, and the Phumsang team runs the platform from an admin portal.

This document covers the product, its architecture, every portal's features, the main workflows, the API, and how to run it.

---

## Contents

1. [What Phumsang does](#1-what-phumsang-does)
2. [Architecture](#2-architecture)
3. [Tech stack](#3-tech-stack)
4. [Repository structure](#4-repository-structure)
5. [Data model](#5-data-model)
6. [Accounts and sign-in](#6-accounts-and-sign-in)
7. [Guest website](#7-guest-website)
8. [Booking and payment workflow](#8-booking-and-payment-workflow)
9. [Owner portal](#9-owner-portal)
10. [Admin portal](#10-admin-portal)
11. [Real-time booking alerts](#11-real-time-booking-alerts)
12. [API reference](#12-api-reference)
13. [Running locally](#13-running-locally)
14. [Deployment notes](#14-deployment-notes)
15. [Known limitations and open items](#15-known-limitations-and-open-items)

---

## 1. What Phumsang does

### Who uses it

| Role | Who | Where |
|---|---|---|
| **Visitor** | Anyone browsing, no account | Guest website: can browse and **book without an account** |
| **Guest** | Traveller with an account | Guest website: also gets My Bookings, favourites, profile, partner application |
| **Owner** | Homestay owner approved as a Phumsang partner | Owner portal |
| **Admin** | Phumsang staff | Admin portal |

### How money works

Prices are set **per person**, separately for a **day stay** and a **night stay**. Each date has two independently bookable slots, day and night.

| Amount | Formula | Who gets it |
|---|---|---|
| **Total booking amount** | per-person price × guests, for each slot booked | — |
| **Advance** | advance per slot (Platform Settings, ₹500 default) × slots | Paid online to Phumsang via **PayU** |
| **Coupon discount** | from a coupon code at checkout | Comes off the **balance paid at the homestay**, never the advance |
| **Remaining** | total − discount − advance | Paid by the guest directly to the owner |
| **Platform fee** | (₹50 + 2% of the advance) + 18% GST on that (editable in Platform Settings) | Kept by Phumsang |
| **Owner payout** | advance − platform fee, plus the discount if Phumsang funded the coupon | Transferred to the owner **manually** (UPI / cash / bank) and recorded in Payment Management |

*Example:* ₹1,000 night for 1 guest with a ₹200 coupon:
- **Guest pays:** ₹500 online and ₹300 at the homestay.
- **Platform fee:** (50 + 10) × 1.18 = ₹70.80.
- **Phumsang-funded coupon:** Phumsang sends the owner ₹629.20, so the owner receives ₹929.20 in total (₹1,000 − fee).
- **Owner-funded coupon:** Phumsang sends ₹429.20, so the owner receives ₹729.20 in total (₹800 − fee).

Each coupon is Phumsang-funded, owner-funded, or **"depends on plan"**: Phumsang funds it for **Pro** owners and the owner funds it for **Basic** owners. Basic/Pro is switched by an admin after payment outside the app; every feature is available on both. All amounts are calculated by the server and fixed on the booking when it's made. Offline (owner-entered) bookings have no platform fee or payout. Optional extras such as kitchen use and boat pickup are paid separately to the owner.

---

## 2. Architecture

One backend API serves three separate React apps.

```mermaid
flowchart LR
  subgraph Frontends
    G["Guest website<br/>React · :5173"]
    O["Owner portal<br/>React · :3000"]
    A["Admin portal<br/>React · :8080"]
  end
  B["Backend API<br/>Express · :5005"]
  DB[("MySQL")]
  C["Cloudinary<br/>image storage"]
  P["PayU<br/>payment gateway"]
  GO["Google Sign-In"]

  G -->|REST /api| B
  O -->|REST /api| B
  A -->|REST /api| B
  A -.->|Socket.IO live alerts| B
  B --> DB
  B -->|photo uploads| C
  G -->|payment form| P
  P -->|callback POST| B
  G -->|Google account picker| GO
  B -->|verify ID token| GO
```

- **REST API** (`/api/...`): every frontend talks to the same backend. Responses always look like `{ success, message, data }`.
- **Auth:** each app stores its own JWT in `localStorage` and sends it as `Authorization: Bearer <token>`.
- **Payments:** the backend signs a PayU form, and the guest website submits it to PayU. PayU posts the result back to the backend, which verifies it and redirects the browser to the guest website.
- **Images:** homestay and partner-application photos are uploaded through the backend straight to Cloudinary.
- **Live alerts:** the admin and owner portals hold a Socket.IO connection, and the backend pushes alerts over it as they happen.
- **Email:** owner account-creation links are sent through Resend.
- **Background job:** once an hour, the backend marks bookings whose dates have passed as *completed*.

---

## 3. Tech stack

### Backend (`backend/`)

| Area | Technology |
|---|---|
| Runtime / framework | Node.js (tested on 22), Express 4 |
| Database | **MySQL 8** (5.7.8+ works; JSON columns required) via **Sequelize 6** + `mysql2` |
| Auth | `jsonwebtoken` (JWT), `bcryptjs` (password hashing), `google-auth-library` (Google ID tokens) |
| Validation | `express-validator` |
| Security / logging | `helmet`, `cors`, `morgan` |
| File uploads | `multer` + `multer-storage-cloudinary` + `cloudinary` |
| Real-time | `socket.io` 4 |
| Payments | PayU hosted checkout (SHA-512 request/response hashes, no SDK) |
| Dev | `nodemon`, `dotenv` |

### Frontends (`guest/`, `owner/`, `admin/`)

| Area | Technology |
|---|---|
| UI | React 18, React Router 6 |
| Build / dev server | Vite 5 |
| Styling | Tailwind CSS 3 (each app has its own design tokens) |
| HTTP | axios (shared `apiClient` per app) |
| Forms | react-hook-form (guest, owner) |
| Real-time | socket.io-client (admin) |
| Sign-in | Google Identity Services script, loaded at runtime |
| Icons | Material Symbols (guest, owner) |

---

## 4. Repository structure

```
Phumsang/
├── backend/
│   ├── .env.example            # every backend setting, documented
│   └── src/
│       ├── server.js           # boot: DB → HTTP server → Socket.IO → hourly job
│       ├── app.js              # Express app, middleware, route mounting
│       ├── config/             # env, db (Sequelize), payu, cloudinary, notifications
│       ├── models/             # Sequelize models; index.js wires associations
│       ├── controllers/        # request handlers per area (auth, booking, owner, admin…)
│       ├── routes/             # URLs → controllers, with validation and auth guards
│       ├── middleware/         # protect / optionalAuth / role guards, validation, errors
│       ├── services/           # booking, slots, notifications, realtime, Google auth, lifecycle job
│       ├── utils/              # amounts, phone numbers, booking IDs, JWT, response helpers
│       ├── constants/          # fixed amenity list
│       └── scripts/            # seedAdmin, notifyBooking
├── guest/                      # traveller website
├── owner/                      # owner portal
├── ownerapp/                   # new owner portal design, for comparison (not online)
└── admin/                      # admin portal
    (each frontend) src/
        ├── api/                # one file per API area, using apiClient.js
        ├── components/         # layout, common, auth, feature components
        ├── context/            # AuthContext (+ NotificationContext in admin)
        ├── pages/              # one folder/file per screen
        ├── routes/             # AppRoutes + ProtectedRoute
        └── utils/              # formatting, phone helpers
```

The owner portal renders separate **Desktop** and **Mobile** components for most pages, chosen by a `Responsive` wrapper (breakpoint 768 px). The admin portal uses one set of pages with responsive Tailwind classes, and `useIsMobile` only where a phone needs a different layout (lists, panels, navigation). Its shared parts are in `admin/src/components/ui/`: `Sheet.jsx` (the panel for records and forms), `confirm.jsx` (questions before something that can't be undone) and `toast.jsx` (short messages, with Undo), built on `@base-ui/react`. The guest website uses responsive Tailwind classes.

---

## 5. Data model

MySQL tables are created automatically on first start (`DB_SYNC=true`), and existing databases are upgraded in place. Missing columns are added, `NOT NULL` is relaxed where a field became optional, and new ENUM values are added; nothing is ever dropped. Primary keys are UUIDs. For compatibility, the API also returns them as `_id`.

```mermaid
erDiagram
  USERS ||--o{ HOMESTAYS : owns
  USERS |o--o{ BOOKINGS : "makes (optional)"
  HOMESTAYS ||--o{ BOOKINGS : receives
  BOOKINGS ||--|{ BOOKING_SLOTS : covers
  HOMESTAYS ||--o{ SLOTS : "calendar of"
  BOOKINGS |o--o{ SLOTS : holds
  USERS ||--o{ FAVORITES : saves
  HOMESTAYS ||--o{ FAVORITES : "saved as"
  USERS ||--o{ NOTIFICATIONS : receives
  USERS ||--o{ PARTNER_APPLICATIONS : submits
  COUPONS |o--o{ BOOKINGS : "applied to"
  COUPONS }o--o{ HOMESTAYS : "limited to"
  BANNERS }o--o| HOMESTAYS : promotes
  BANNERS }o--o| COUPONS : promotes
```

| Table | Purpose and key columns |
|---|---|
| `users` | Everyone with an account. `full_name`, `email` (unique, sign-in ID), `phone` (required to book; empty until a Google sign-up adds it), `password_hash` (empty for Google-only accounts), `google_id`, `avatar_url`, `email_verified`, `role` (`guest`/`owner`/`admin`), `is_approved_owner`, `is_active` |
| `homestays` | Listings. `owner_id`, `title`, `slug` (current web address, made from the title), `description`, `address`, `lat`/`lng`, `rooms`, `max_guests`, `day_price` and `night_price` (per person), `amenities` (JSON), `kitchen_charge`, `boat_pickup_charge`, `cover_image` (JSON), `images` (JSON, 1–20), `contact_name`, `contact_phone`, `status` (`active`/`inactive`) |
| `homestay_slugs` | Every web address a homestay has had. `slug` (primary key), `homestay_id`. Old ones redirect and are never given to another homestay. |
| `bookings` | One row per booking. `booking_id` (public reference, e.g. `PHUMSANG-HS22112026N7QX`), `guest_id` (empty for bookings made without an account and for offline bookings), `guest_name` and `contact_phone` (snapshot at booking time), `homestay_id`, `guest_count`, `source` (`online`/`offline`), `total_amount`, `advance_amount`, coupon (`coupon_id`, `coupon_code`, `discount_amount`, `discount_funded_by`), `platform_fee` + `platform_fee_gst`, owner payout (`owner_payout_amount`, `payout_status`, `payout_method`, `payout_reference`, `payout_paid_at`), offline `channel`, PayU fields (`payu_txn_id`, `payu_mihpayid`, `payu_mode`), `payment_status`, `status`, `confirmed_at`, `access_token` (secret for no-account access, never returned by the API) |
| `booking_slots` | The `(date, period)` units a booking covers. One row each, so bookings can be filtered by date. |
| `slots` | Calendar availability per `(homestay, date, period)`, unique. `status` (`available`/`booked`/`closed`), `booking_id`, `manually_booked`. A row exists only once a slot is touched; no row means *available*. |
| `favorites` | `guest_id` + `homestay_id` (unique pair) |
| `notifications` | One row per recipient. `recipient_id`, `recipient_role`, `type`, `title`, `message`, `data` (JSON snapshot), `entity_kind`/`entity_id`, `dedupe_key` (unique per recipient), `read_at` |
| `partner_applications` | Applications from the public form. `applicant_id` (empty when not signed in), `full_name`, `contact_number`, `email`, `homestay_name`, `location`, `photos` (JSON), `status`, `reviewed_by_id`, `reviewed_at`, owner invite (`invite_token_hash`, `invite_expires_at`, `invite_used_at`, `invite_email_status`), `owner_user_id` |
| `coupons` (+ `coupon_homestays`) | `code`, `discount_type` (fixed/percent/per_person), `value`, `max_discount`, `min_booking_amount`, `stay_type` (all/day/night), `applies_to_all` (or selected homestays), `starts_at`/`ends_at`, `total_usage_limit`, `per_customer_limit`, `first_bookings_per_homestay`, `funded_by` (platform/owner/plan), `is_active` |
| `banners` | Homepage carousel: `type`, `title`, `subtitle`, `image`/`mobile_image`, `button_text`, linked `homestay_id`/`coupon_id`, `offer_details`, `festival_name`, `external_url`, `sort_order`, `starts_at`/`ends_at`, `status` (draft/active/inactive) |
| `settings` | Key/value platform settings (advance per slot, fee, GST, booking window, contact details) |

### Booking lifecycle

```mermaid
stateDiagram-v2
  [*] --> pending_payment: guest starts checkout
  pending_payment --> confirmed: PayU payment verified and slot locked
  pending_payment --> cancelled: slot taken by another payment (marked refunded)
  [*] --> confirmed: owner adds an offline booking
  confirmed --> cancelled: guest cancels, or owner reopens an offline booking's date
  confirmed --> completed: all dates have passed (hourly job)
```

A failed or cancelled payment leaves the booking in `pending_payment`, with `payment_status` set to `failed` or `cancelled`. Its slot is never locked.

---

## 6. Accounts and sign-in

| Who | Sign-up | Sign-in |
|---|---|---|
| Guest | Guest website: **Google**, or **name + email + phone + password + confirm password** | Google or email + password |
| Owner | Applies on the guest website (no account needed). Approval (or an admin adding them directly) creates the owner account at once, without a login. The owner gets a single-use account link by email, WhatsApp or SMS and sets up a login (Google or password), or signs in to an existing Phumsang account, which then takes over the homestay. | Owner portal: Google or email + password |
| Admin | Created by an operator with `npm run seed:admin` (no public sign-up) | Admin portal: Google or email + password |

**Rules**
- **A phone number is required on every account, but it is not verified.** Numbers are Indian mobiles, entered as 10 digits and stored as `+91XXXXXXXXXX`.
- **Google sign-ups** are taken to *One last step* (`/complete-profile`) to add a phone number. A signed-in user without one is redirected there from any page.
- **Passwords:** 8–72 characters, hashed with bcrypt. The email is case-insensitive.
- **Google sign-in flow:** the Google button returns an ID token, which the backend verifies against `GOOGLE_CLIENT_ID`. The backend then looks for the user by Google ID, then by email (and links the accounts), and otherwise creates a new guest.
- **Account linking safeguard:** if Google signs in to an email that was registered with a password but never verified, that password is removed and the account signs in with Google from then on. This stops someone pre-registering another person's email. Admin accounts created by the seed script count as verified and keep their password.
- **Sessions:** JWT with a 30-day default (`JWT_EXPIRES_IN`). Every request re-checks the user, so deactivated accounts are rejected immediately.
- **Portal access:**
  - The owner portal only admits `role = owner` with an approved application; everyone else sees *Not approved*.
  - The admin portal only admits `role = admin`; everyone else sees *Not authorized*.

---

## 7. Guest website

| Page | Route | What it does |
|---|---|---|
| Home | `/` | **Banner carousel** managed by admins. It slides every 3 s with infinite loop, arrows, dots and swipe, pauses on hover, and each banner links to its homestay / offers / Instagram / partner form, or copies a promo code. The date + day/night search sits under it. With no live banners, the standard hero shows. Homestay rows: featured first (Pro, then newest); on phones a second row of random picks; then a third row led by the homestays least shown in the rows above. |
| Explore / Search | `/explore`, `/search`, `/search/results` | Browse active homestays; pick a date and stay type to see what is free |
| Homestay detail | `/<homestay-name>`, e.g. `/salam-cottage` | The address is made from the name; renaming changes it. Previous addresses and `/homestays/:id` links redirect to it. Photos, description, amenities, per-person day/night prices, extra charges, **availability calendar**. **Book Now** needs no login. |
| Checkout | `/booking/confirm` | Guests (up to the homestay's max), total / **coupon** / advance / remaining. **Coupon box:** Apply / Remove, re-checked when guests change. **Logged in:** a *Booking as* card. **Not logged in:** name + phone. *Pay advance* goes to PayU. |
| Payment success / failure | `/booking/success/:id`, `/booking/failure` | Confirmation (with coupon line), or the reason it failed. Works without an account via the private link. |
| My Bookings / details | `/bookings`, `/bookings/:id` | Upcoming and past bookings, cancel, contact host (login) |
| Favourites, Profile | `/favorites`, `/profile` | Saved homestays; edit name and phone; partner status; owner portal link |
| List your homestay | `/become-partner` | **No account needed.** Full name, phone, email, homestay name, location (required), photos (optional). |
| Sign-in | `/login`, `/create-account`, `/complete-profile` | See [Accounts and sign-in](#6-accounts-and-sign-in) |

---

## 8. Booking and payment workflow

### Online booking (website + PayU)

```mermaid
sequenceDiagram
  autonumber
  actor V as Traveller
  participant W as Guest website
  participant API as Backend
  participant DB as MySQL
  participant PU as PayU
  participant AD as Admin portal

  V->>W: Pick date, day/night, guests
  W->>API: POST /api/bookings/initiate
  API->>DB: Check slot is free, save booking (pending_payment)
  API-->>W: PayU form fields + server-signed hash
  W->>PU: Submit payment form
  V->>PU: Pay the advance
  PU->>API: POST /api/payment/payu/callback/success
  API->>API: Verify hash, transaction ID and amount
  API->>DB: One transaction: lock booking + slot, mark confirmed
  API-)AD: Live alert (Socket.IO) + saved notification
  API-->>V: Redirect to /booking/success/:id?access=…
  W->>API: GET /api/bookings/:id?access=…
```

1. **Checkout.** If the guest is logged in, name and phone come from their profile. Otherwise the guest types them.
2. **Initiate.** The server validates the slot, guest count and phone, then calculates the total and advance itself; amounts sent by the browser are never trusted. It saves a `pending_payment` booking and returns signed PayU form fields. The PayU salt never leaves the server. **The slot is not held yet**, so abandoned checkouts don't block dates.
3. **Pay** on PayU's hosted page.
4. **Callback.** PayU posts the result to the backend, which verifies the response hash, transaction ID and amount. Then, in one database transaction, it re-checks the slot, locks it and confirms the booking.
5. **Alert.** Admins get a live, saved booking alert (see [section 11](#11-real-time-booking-alerts)).
6. **Redirect.** The browser lands on the success page. The URL carries a private `access` token, so travellers without an account can open their confirmation.

**Edge cases handled**

| Situation | Result |
|---|---|
| Payment fails or is cancelled | Failure page; booking stays `pending_payment` (`payment_status` failed/cancelled); slot stays free |
| PayU sends the same callback several times (even simultaneously) | Processed once; one alert; every copy lands on the success page |
| Two travellers pay for the same slot at the same time | One booking confirms; the other is marked `cancelled` / `refunded` and that traveller sees "slot taken". **The refund itself must be issued manually in PayU.** |
| Hash, transaction ID or amount don't match | Booking not confirmed; failure page |
| A logged-in user's session has expired at checkout | They're asked to log in again or continue as a guest |

### After booking
- **Cancellation:** logged-in guests can cancel a confirmed upcoming booking from *Booking details*. This frees the slot. Refunds are not automated.
- **Completion:** an hourly job marks confirmed bookings as `completed` once all their dates have passed.

### Offline booking (entered by the owner)

The owner records a phone, WhatsApp or walk-in booking from the calendar (see [Owner portal](#9-owner-portal)). It is saved as `source = offline`, confirmed immediately, blocks the dates, and alerts admins as an **Offline booking** with the amounts the owner entered. No PayU is involved.

---

## 9. Owner portal

The owner account exists as soon as the application is approved, so admins can manage the portal from then on. Owners set up their login from the **account link** (`/accept-invite`) with Google or a password, or by signing in to an existing Phumsang account. The link ignores any session already open in the browser. They then sign in with Google or email + password.

| # | Module | Features |
|---|---|---|
| 1 | **Dashboard** | Today, this week, this month, active homestays; today's and upcoming bookings; quick actions (Add booking, Share listing, Calendar, Bookings) |
| 2 | **My Homestay** | View details and **public listing**; 8-step add/edit wizard (description, photos, amenities, location, prices, contact). The first homestay is pre-filled from the approved application. |
| 3 | **Add Manual Booking** | Phone / WhatsApp / walk-in / Instagram bookings: homestay, date, day/night, guest name and phone, channel, guests, amount (pre-filled from prices), advance received. Only the homestay, date and day/night are required. The slots are blocked automatically. |
| 4 | **Booking Calendar** | 30-day day/night view; add offline bookings from a date; block / reopen dates (reopening an offline booking's date cancels it); view the booking on a booked slot. Slots paid through Phumsang are locked. |
| 5 | **Customers** | Names, phones, booking count, last booking; per-customer booking history (customers without an account are grouped by phone) |
| 6 | **Pricing & Management** | Day/night price, guest capacity, rooms, kitchen and boat pickup charges per homestay |
| 7 | **Share Link & QR** | Public listing link, copy, **QR code** (download PNG), share sheet / WhatsApp |
| 8 | **Reports** | Booking, monthly, customers, payments & payouts, offline bookings; Excel and PDF export |
| — | Bookings, history, notifications, settings | Booking details show the coupon, amount to collect, and the **payout from Phumsang** (pending / sent). Live **notification bell** for new online bookings and cancellations. No WhatsApp/SMS buttons (admins handle messaging). |

### New design for comparison (`ownerapp/`)

`ownerapp/` is a second owner portal with the same features and sign-in rules and a new design: teal and blue, light and dark, one responsive layout for phone and desktop. It does not replace `owner/` and is not online.

```bash
cd ownerapp
npm install
npm run compare    # new: http://localhost:3000, current: http://localhost:3002 (needs npm install in owner/ too)
npm run dev        # only the new one
```

Both commands use made-up data from `ownerapp/dev/mock-api.mjs`, never the real backend. The data is kept in memory, so a restart resets it. Any password works:

| Sign in as | Shows |
|---|---|
| `pro@demo.test` | Pro plan, two homestays |
| `basic@demo.test` | Basic plan, one homestay |
| `expired@demo.test` | Pro has ended: Guests and Reports are view-only |
| `new@demo.test` | Approved owner with no homestay yet |

`npm run dev:api` uses the backend in `VITE_API_URL` instead (default `http://localhost:5001/api`). If that backend is connected to the live database, every saved change is real. It runs on port 3000 like `owner/`, so the same `CORS_ORIGINS` and Google sign-in settings work, but run only one of the two there at a time.

---

## 10. Admin portal

| # | Module | Features |
|---|---|---|
| 1 | **Dashboard** | Homestays (active/inactive), owners, customers; bookings today / upcoming / this month / total; advance collected; pending applications; recent bookings and applications |
| 2 | **Partner Applications** | Search, pending/approved/rejected filters with counts, photos, submission date. **Approve** (no reason needed) creates the owner account (unless the applicant is already an owner: the link then adds the homestay to that account) and a single-use 7-day account link, emails it via Resend, and shows it to copy / WhatsApp / SMS. **Reject** sends a short email. New link if expired. |
| 3 | **Homestay Management** | Search, active/inactive filter, details (photos, location, amenities, pricing, linked owner, stats), **edit listing**, activate/deactivate |
| 4 | **Booking Management** | Search by booking ID, guest, phone, homestay or owner; filter by stay date, status, online/offline. Details show stay, guests, amounts, coupon, PayU transaction, platform fee and payout, plus prefilled messages. |
| 5 | **Payment Management** | Successful / pending / failed / refunded payments with PayU IDs; totals; **record owner payouts** (method, reference, date); filters; Excel/PDF export. Refunds stay manual. |
| 6 | **Discount Coupons** | Fixed ₹, % or ₹ off per person (each day/night slot), for day stays, night stays or both, max cap, minimum amount, eligible homestays, start/expiry, total / per-customer / first-N-bookings-per-homestay limits, who funds it; activate/deactivate; usage and bookings |
| 7 | **Banner Management** | Types: New Homestay, Homestay Offer, Festival Offer, Promo Code, Instagram, Apply as Partner. Fields change by type. Images (desktop + optional mobile), schedule, draft/active/inactive, ordering, delete, **live desktop/mobile preview**. Only active, in-schedule banners with a valid homestay/coupon show. |
| 8 | **Customer Management** | Search; profile, registration date, booking history; activate/deactivate |
| 9 | **Owner Management** | Search; profile, homestays, booking history, offline bookings, application; **Manage portal** (from the list too); send an account setup link (no login yet) or the portal sign-in link; **Basic/Pro switch**; activate/deactivate |
| 10 | **Notifications** | See below |
| 11 | **Reports & Analytics** | Period presets; KPIs; monthly chart; monthly trends, advance collection, online vs offline, day vs night, homestay-wise, owner-wise, customers, booking report; Excel and PDF |
| 12 | **Platform Settings** | Advance per slot, platform fee (fixed + % + GST, with a live example), booking window, contact details, admin profile and password |

On mobile the bottom bar shows Dashboard, Bookings, Applications, Payments, with the rest under **Menu**. Records and forms open in a panel: from the right on a computer, from the bottom on a phone, where it can be dragged away. Closing an edited form asks before discarding it. Activating or deactivating a homestay, customer, owner, coupon or discount shows a message with **Undo**.

**Messaging:** messages come from central backend templates (`backend/src/services/messageTemplates.js`). Admins open WhatsApp or SMS prefilled with the recipient and text, then press Send themselves. Templates exist for these events:
- booking confirmation and payment confirmation (customer), new booking alert (owner)
- cancellation (customer and owner)
- application received / approved + account link / rejected (applicant)
- owner welcome

---

## 11. Real-time booking alerts

Alerts are saved in MySQL, so they wait for anyone who's offline, and pushed live over Socket.IO. The unique key `(recipient, event:id)` stops duplicates, even when PayU repeats its callback.

| Event | Admins | Owner of the homestay |
|---|---|---|
| Online booking confirmed (after PayU verification; this is also the "advance payment successful" alert) | ✓ | ✓ "New online booking" |
| Offline booking created | ✓ labelled *Offline booking* | — (they created it) |
| Booking cancelled (by guest, or an offline booking reopened by the owner) | ✓ | ✓ (unless they cancelled it) |
| New partner application, approved / rejected | ✓ | — |
| Owner account created from an invite | ✓ | — |

- **Booking alert contents:** booking ID, customer and phone, homestay, check-in / check-out, stay type, guests, total, coupon, advance, remaining, confirmation time and source.
- **Where they appear:** in both portals, as a bell with unread count, a pop-up, and a history page with mark read / mark all read.
- **Who can receive them:** set by `NOTIFICATION_ROLES` (currently admin + owner) in `backend/src/config/notifications.js`.
- **With the portal closed (Web Push, admins only):** each admin turns this on per device under Settings, *Alerts on this device*. It needs `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` on the backend, and Chrome on Android or a laptop (Chrome must be running). **Send test alert** reports whether the push service accepted the alert; if it did and nothing appears, the device's own notification settings are hiding it. Roles are set by `PUSH_ROLES` in the same file.
- **Customer alerts later:** a `recipientsFor.guest` resolver already exists for enabling them.
- **Backfill:** a missed booking alert can be created with `npm run notify:booking -- <bookingId>`.

---

## 12. API reference

All endpoints are under `/api`. **Auth** values:
- *public*: no token needed
- *optional*: works with or without a token
- *user*: any signed-in user
- *owner*: approved owner
- *admin*: admin

Login, registration, the public partner form and coupon checks are rate-limited per IP.

### Public, auth and guests

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/health` *(no /api prefix)* | public | Health check |
| GET | `/config` | public | Google client ID, advance per slot, platform contact |
| GET | `/banners` | public | Live homepage banners in order, each with its CTA |
| POST | `/coupons/validate` | optional | Preview a coupon `{ couponCode, homestayId, slots, guestCount, contactPhone? }` |
| POST | `/auth/register` · `/auth/login` · `/auth/google` | public | Sign-up / sign-in |
| GET / PUT | `/auth/me` · `/auth/profile` | user | Current user / update name and phone |
| GET | `/auth/invite/:token` | public | Check an owner invite link |
| POST | `/auth/accept-invite` | optional | Set up or link the owner account. A credential or password in the body wins over the session. `{ token, credential }` or `{ token, fullName, phone, password, confirmPassword }` |
| GET | `/homestays` · `/homestays/:id` · `/homestays/:id/availability` | public | Browse, detail, day/night availability. `:id` is the homestay's ID or its web address (`salam-cottage`). The list takes `search`, `minPrice`, `maxPrice`, `page`, `limit` (max 50), and `date=YYYY-MM-DD` with `types=day,night` to keep only homestays free then |
| POST | `/bookings/initiate` | optional | Start checkout (+ `couponCode`; `guestName`, `contactPhone` when not logged in) and get the PayU form |
| GET | `/bookings/:bookingId` | optional | Booking for its user, or with `?access=<token>` |
| GET / PATCH | `/bookings/my/upcoming` · `/my/history` · `/:bookingId/cancel` | user | My bookings; cancel |
| POST | `/payment/payu/callback/success` · `/failure` | PayU | Payment result, then redirect |
| GET / POST / DELETE | `/favorites…` | user | Favourites |
| POST | `/partner-applications` | public | Apply (multipart, up to 6 photos) |

### Owner (`/owner`, approved owners)

| Method | Path | Purpose |
|---|---|---|
| GET | `/owner/dashboard` · `/owner/application` | Dashboard; approved application (wizard prefill) |
| GET / POST / PUT / DELETE | `/owner/homestays…` | Homestays, photos |
| GET / PATCH | `/owner/homestays/:id/calendar` | Calendar; set a slot |
| POST | `/owner/homestays/:id/offline-bookings` | Manual booking `{ slots, guestName?, contactPhone?, guestCount?, totalAmount?, advanceAmount?, channel? }` |
| GET | `/owner/bookings` · `/bookings/history` · `/customers` · `/customers/:key/bookings` | Bookings, history, customers, customer history |
| GET | `/owner/reports?from=&to=&format=xlsx\|pdf` | Reports (JSON or file) |

### Admin (`/admin`) and notifications

| Area | Endpoints |
|---|---|
| Dashboard | `GET /admin/dashboard` |
| Applications | `GET /admin/partner-applications?status=&q=`, `GET /:id`, `PATCH /:id/approve`, `PATCH /:id/reject`, `POST /:id/invite` (new link) |
| Homestays | `GET /admin/homestays?q=&status=` (`?view=options` returns every homestay with only its name, prices and status), `GET /:id`, `PUT /:id`, `PATCH /:id/status` |
| Bookings | `GET /admin/bookings?q=&status=&source=&from=&to=`, `GET /:bookingId` (amounts, stay summary, messages) |
| Payments | `GET /admin/payments?q=&paymentStatus=&payoutStatus=&from=&to=&format=`, `PATCH /:bookingId/payout` |
| Coupons | `GET/POST /admin/coupons`, `GET/PUT /:id`, `PATCH /:id/status` |
| Banners | `GET/POST /admin/banners`, `PUT/DELETE /:id`, `PATCH /:id/status`, `PATCH /reorder` |
| Customers / owners | `GET /admin/customers`, `GET /:id`, `GET /admin/owners?plan=`, `GET /:id`, `PATCH /admin/owners/:id/plan`, `PATCH /admin/users/:id/status` |
| Reports | `GET /admin/reports?from=&to=&format=xlsx\|pdf` |
| Settings | `GET/PUT /admin/settings`, `PUT /admin/profile`, `PUT /admin/password` |
| Notifications (admins + owners) | `GET /notifications`, `GET /unread-count`, `PATCH /:id/read`, `PATCH /read-all` |
| Web Push (admins) | `GET /notifications/push/public-key`, `POST /push/subscribe`, `POST /push/unsubscribe`, `POST /push/test` |

Admin lists take `limit` (max 200, also the default) and `offset`. On screen, long report sections hold their first 200 rows plus `total`; the Excel and PDF files hold every row.

**Socket.IO:** connect with `auth: { token }` (admin or owner JWT). The server emits `notification:new` with `{ notification, unreadCount }`.

---

## 13. Running locally

### Prerequisites
- Node.js 18+ (tested on 22) and npm
- MySQL 8 (or 5.7.8+)
- Cloudinary account (for photo uploads)
- PayU merchant key and salt (test credentials work with `PAYU_ENV=test`)
- A Google Cloud OAuth 2.0 **Web** client ID

### 1. Install

```bash
cd backend && npm install
cd ../guest && npm install
cd ../owner && npm install
cd ../admin && npm install
```

### 2. Create the database

```sql
CREATE DATABASE phumsang CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Tables are created on the backend's first start.

### 3. Configure the backend (`backend/.env`)

Copy `backend/.env.example` and fill it in:

| Variable | Required | Meaning |
|---|---|---|
| `PORT` | | API port (example uses 5005) |
| `DATABASE_URL` **or** `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | ✓ | MySQL connection |
| `DB_SSL` | | `true` for hosted MySQL that requires TLS |
| `DB_SYNC` | | `false` to stop auto-creating tables |
| `DB_LOGGING` | | `true` to log SQL |
| `JWT_SECRET` | ✓ | Long random secret |
| `JWT_EXPIRES_IN` | | Session length (default `30d`) |
| `GOOGLE_CLIENT_ID` | ✓ | Google OAuth Web client ID (frontends read it from `/api/config`) |
| `PAYU_KEY`, `PAYU_SALT` | ✓ | PayU credentials |
| `PAYU_ENV` | | `test` or `production` |
| `BACKEND_URL` | ✓ | Public URL of this API (PayU callbacks) |
| `FRONTEND_URL` | ✓ | Guest website URL (post-payment redirect) |
| `ADVANCE_PER_SLOT` | | Starting advance per slot (₹, default 500); afterwards set in Platform Settings |
| `RESEND_API_KEY`, `MAIL_FROM` | ✓ for email | Resend key and a sender on your verified domain. Without them, invite emails are only logged. |
| `OWNER_PORTAL_URL`, `ADMIN_PORTAL_URL` | ✓ | Public portal URLs (invite links, messages) |
| `TRUST_PROXY` | | Proxies in front of the API (e.g. `1`), for correct rate limiting |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | ✓ | Photo storage |
| `CORS_ORIGINS` | ✓ | Comma-separated frontend origins, e.g. `http://localhost:5173,http://localhost:3000,http://localhost:8080` |

### 4. Configure the frontends (`.env` in each app)

| App | Variable | Meaning |
|---|---|---|
| all | `VITE_API_URL` | Backend API, e.g. `http://localhost:5005/api` |
| guest | `VITE_OWNER_APP_URL` | Owner portal URL (profile link for approved owners) |
| guest, owner | `VITE_MAPBOX_TOKEN` | Public Mapbox token (`pk.…`) for the maps; restrict it to your domains in Mapbox. Without it, maps use Esri satellite tiles |
| owner | `VITE_GUEST_SITE_URL` | Guest website URL |
| owner | `VITE_SUPPORT_PHONE`, `VITE_SUPPORT_EMAIL` | Shown on the Support page |
| admin, owner | `VITE_SOCKET_URL` | Optional; defaults to the API URL without `/api` |
| admin | `VITE_GUEST_SITE_URL` | Guest website URL ("View public listing") |

### 5. Set up Google Sign-In
In Google Cloud Console, open **APIs & Services → Credentials** and create an **OAuth client ID** of type *Web application*. Add every frontend origin under **Authorized JavaScript origins**: `http://localhost:5173`, `http://localhost:3000`, `http://localhost:8080`, plus your production domains. Put the client ID in `GOOGLE_CLIENT_ID`.

### 6. Run

```bash
cd backend && npm run dev     # API (nodemon)
cd guest   && npm run dev     # http://localhost:5173
cd owner   && npm run dev     # http://localhost:3000
cd admin   && npm run dev     # http://localhost:8080
```

### 7. Create an admin

```bash
cd backend
npm run seed:admin -- admin@example.com 'StrongPassword1' 'Admin Name'
# omit the password to sign in with Google on that email instead
```

### 8. Set up email (Resend)
1. Create a free Resend account and add your domain.
2. Add the DNS records Resend shows at your domain registrar and wait for it to verify.
3. Create an API key and set `RESEND_API_KEY`, and `MAIL_FROM` to an address on that domain (e.g. `Phumsang <noreply@phumsang.in>`).

### 9. First walk-through
1. Apply under *List your homestay* on the guest website (no account needed).
2. Approve the application in the admin portal, and open the account link from the email or the copy button.
3. Create the owner account and add the homestay (pre-filled from the application).
4. Optionally add a coupon and a banner in the admin portal.
5. Book on the guest website, with or without an account, and apply the coupon.
6. Watch the live alerts arrive in the admin and owner portals, then record the owner payout in Payment Management.

### 10. Run the tests

They need a local MySQL that you can wipe: every run drops and recreates its own databases. They refuse any host other than this computer and any database whose name does not end in `_test`, and they never read `backend/.env`. The default is `root` without a password on port 3307; change it with `TEST_DB_PORT`, `TEST_DB_USER` and `TEST_DB_PASSWORD`.

```bash
cd backend
npm test                                            # bookings, payments, plans, catalogue, admin
node test/load/seed.js                              # load test data: 1,000 owners, 50,000 bookings
node test/load/run.js --users 100,500,1000 --seconds 30
node test/load/run.js --endpoints --paged           # time single requests
```

---

## 14. Deployment notes

- **Hosting:**
  - The backend must run as a **long-running Node server**, not as serverless functions, because of Socket.IO and the hourly job.
  - The guest website's `vercel.json` opens a separate HTML file for each public page, so Google and link previews get that page's own title. The build writes those files from `guest/seo/pages.js`. **A new public page needs** a row there, its address in `vercel.json`, and its name in `RESERVED` in `homestaySlugService.js`. Account and booking pages are kept out of Google by the `X-Robots-Tag` rule in `vercel.json`, and `www.phumsang.in` redirects to `phumsang.in`.
  - Give the owner and admin portals the same "serve `index.html` for all routes" fallback on their host.
- **URLs and access:**
  - `BACKEND_URL` must be **public HTTPS** so PayU can post callbacks. `FRONTEND_URL` must point at the live guest website.
  - Add all three production frontend origins to `CORS_ORIGINS` (Socket.IO uses the same list) and to the Google OAuth client.
- **Settings:**
  - Use `PAYU_ENV=production` with live keys, a strong `JWT_SECRET`, and `DB_SSL=true` for managed MySQL.
  - With `DB_SYNC=true`, missing tables, columns and indexes are created on start, and existing columns are only widened (made nullable, or given new ENUM values); nothing is renamed or dropped. Set it to `false` if you manage the schema with migrations, and apply such changes yourself (for example `ALTER TABLE users MODIFY email VARCHAR(191) NULL;` for owner accounts created without an email).
- **One process only:** run a single instance of the backend. Live alerts, sign-in codes, short caches and the hourly jobs are kept in its memory.
- **After an update**, the first start may add new indexes to the database. Back it up first and deploy at a quiet time.
- **Refunds** (slot taken during payment, cancellations) are **not automated**; issue them from the PayU dashboard.

### HTTPS for the API (HostStack backend, Vercel frontends)

The HostStack container serves plain HTTP on its one allocated port, so the API reaches browsers over HTTPS in one of two ways. Each frontend's build fails unless `VITE_API_URL` is an `https://` URL ending in `/api`.

| | Vercel proxy (no domain, current) | Cloudflare Tunnel (needs a domain on Cloudflare) |
|---|---|---|
| How | Each `vercel.json` rewrites `/api/*` and `/socket.io/*` to the backend | The backend runs `cloudflared` itself when `CLOUDFLARE_TUNNEL_TOKEN` is set |
| `VITE_API_URL` (per app) | `https://<that-app>.vercel.app/api` | `https://api.phumsang.in/api` |
| `BACKEND_URL` | `https://<guest-app>.vercel.app` | `https://api.phumsang.in` |
| Encryption | Browser→Vercel only; Vercel→HostStack is plain HTTP | End to end |
| Live alerts | Socket.IO over HTTP long-polling | WebSocket |

In both cases, set `TRUST_PROXY=1` and list the three `https://` frontend origins in `CORS_ORIGINS`.

---

## 15. Known limitations and open items

| Area | Item |
|---|---|
| Data | Data from the previous MongoDB version is **not migrated**. Old accounts had only a phone number and no email. |
| Email | Needs a verified sending domain in Resend before invite emails reach applicants. Until then, admins share the link by WhatsApp/SMS. |
| Payments | Refunds and owner payouts are manual (recorded in Payment Management). Coupon limits are checked at checkout; two guests paying at the same moment could both use the last allowed coupon. |
| Plans | Basic/Pro is a manual flag. There is no subscription billing or plan expiry. |
| Privacy | The public homestay endpoint returns the owner's contact number. |
| Partner status page | `/become-partner/status` is a placeholder. |
| Google | Sign-in needs testing with the real production client ID and origins. |
| Testing | Automated tests cover the backend (see [Tests](#10-run-the-tests)). The three websites have none yet. |
