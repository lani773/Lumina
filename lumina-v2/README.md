# 💡 Lumina Smart Control v2

**Enterprise-grade IoT SaaS platform** — full ChromaCore UI + ESP32 hardware management with edge automation, live telemetry, OTA updates, and SaaS billing.

---

## ✦ What's New in v2 (Remix Edition)

| Feature | Description |
|---------|-------------|
| **DeviceDetails** | 3-tab hardware console: GPIO modules, live telemetry, OTA firmware |
| **Visual GPIO Selector** | 19 pin buttons — grayed when in use (conflict prevention) |
| **Sensor Calibration** | Multiplier, offset, SI unit, DSP filters (Moving Avg/Kalman/Low-Pass), hysteresis |
| **Edge Automation Builder** | AND/OR chained if-then rules compiled into ESP32 C++ firmware |
| **Live Telemetry Dashboard** | Uptime, RAM%, WiFi RSSI, Core Temp — 1-second live polling |
| **Remote Serial Monitor** | MQTT log stream viewer in terminal UI |
| **OTA Firmware Updates** | Drag-and-drop .bin upload with animated progress bar |
| **BillingPage** | Free / Pro $9.99 / Enterprise $29.99 — Stripe-ready with usage meters |
| **Subscription Types** | DeviceHealth, Calibration, LocalAutomation, Subscription interfaces |
| **Test Suite** | Vitest + @testing-library + Supertest — auth & component tests |
| **9 Docs** | Comprehensive /docs folder with AGENTS.md AI doc-sync protocol |
| **MQTT Firmware** | PubSubClient sketch with calibration, filters, edge logic, OTA skeleton |

---

## 🚀 Quick Start

```bash
npm install
cp .env.example .env      # set JWT_SECRET
npm run dev               # → http://localhost:3000
npm run test              # run test suite
```

---

## 🔑 Default Credentials

> ⚠️ Development only — never deploy with plain-text passwords.

| Role       | Email                   | Password   | Plan       |
|------------|-------------------------|------------|------------|
| Admin      | admin@lumina.app        | admin123   | Enterprise |
| User       | john@example.com        | password   | Free       |
| Guest      | guest@example.com       | guest123   | Free       |

---

## 📁 Project Structure

```
lumina-smart-control/
├── index.html                    ← ChromaCore fonts + FA icons + PWA meta
├── index.tsx                     ← React DOM root
├── index.css                     ★ ChromaCore design system (28 sections, 850 lines)
├── App.tsx                       ★ Root shell + BackgroundCanvas
├── types.ts                      ← All TypeScript interfaces (extended v2)
├── server.ts                     ← Express + Vite backend
├── package.json                  ← Dependencies (+ vitest, supertest, testing-library)
├── vitest.config.ts              ← Test configuration (jsdom + coverage)
│
├── components/
│   ├── BackgroundCanvas.tsx      ★ Animated orbs + aurora + grain + parallax
│   ├── Login.tsx                 ★ ChromaCore tabs + strength bar + guest access
│   ├── UserDashboard.tsx         ★ Smart home dashboard + billing page
│   ├── AdminDashboard.tsx        ★ Enterprise console — DeviceDetails deep-link
│   ├── DeviceDetails.tsx         ★ NEW: Hardware management (modules/telemetry/OTA)
│   ├── BillingPage.tsx           ★ NEW: SaaS pricing + usage meters + invoices
│   ├── LampCard.tsx              ★ Color glow + sensor variant + React.memo
│   ├── ScenesPage.tsx            ★ Color preview dots + create modal
│   ├── AutomationsPage.tsx       ★ Trigger badges + create rule modal
│   ├── AnalyticsPage.tsx         ★ Stat cards + dual chart + room breakdown
│   ├── SettingsPage.tsx          ★ Profile + security + preferences
│   ├── HistoryPanel.tsx          ★ Spring slide-in activity log
│   ├── NotifPanel.tsx            ★ Spring slide-in notifications
│   ├── TimerModal.tsx            ★ Action cards + preset pills + preview
│   └── ScheduleModal.tsx         ★ 5-step wizard with animated transitions
│
├── services/
│   ├── mockData.ts               ★ Patched: register() + guest + subscription data
│   ├── codeGenerator.ts          ★ MQTT + calibration + edge automation firmware
│   └── geminiService.ts          ← Gemini AI vibe→lighting service
│
├── hooks/
│   └── useWebSocket.ts           ← WS hook + BroadcastChannel fallback
│
├── middleware/
│   ├── auth.ts                   ← JWT verification
│   └── rbac.ts                   ← Role-based access control
│
├── routes/
│   └── auth.ts                   ← Login API endpoint
│
├── tests/
│   ├── auth.test.ts              ← API integration tests (Supertest)
│   ├── BottomNav.test.tsx        ← Component tests (@testing-library)
│   └── setup.ts                  ← Test setup (jest-dom matchers)
│
└── docs/
    ├── ARCHITECTURE.md
    ├── API.md
    ├── SETUP.md
    ├── 01-AUTHENTICATION_RBAC.md
    ├── 02-DEVICE_MANAGEMENT.md
    ├── 03-HARDWARE_MODULES.md
    ├── 04-EDGE_AUTOMATION.md
    ├── 05-TELEMETRY_OTA.md
    └── 06-FIRMWARE_COMPILER_AI.md
```

---

## 🎨 ChromaCore Design Tokens

```css
--cc-green:   #00ff7f   /* Online, active, success     */
--cc-red:     #ff4560   /* Offline, error, danger       */
--cc-amber:   #ffb020   /* Warning, pending, focus      */
--cc-yellow:  #ffe566   /* Highlights, warm accents     */
--cc-white:   #f8f8ff   /* Primary text, headings       */
--cc-ink:     #06070d   /* Root canvas background       */
--cc-card-bg: rgba(6,7,13,0.72)      /* Glass surfaces  */
--cc-border:  rgba(255,255,255,0.13) /* All borders     */

--font-display: 'Syne', sans-serif    /* Headings, buttons */
--font-body:    'DM Sans', sans-serif /* Body, inputs      */
```

---

## 🔮 Enterprise Roadmap

- [ ] **PostgreSQL** — Drizzle ORM schema (13 tables)
- [ ] **Real WebSocket** — ws package, JWT auth, tenant fan-out
- [ ] **MQTT Broker** — EMQX with ACLs, device telemetry bridge
- [ ] **Stripe Backend** — checkout session, webhook, subscription guard
- [ ] **PlatformIO Compiler** — Docker container, AI self-healing (Gemini)
- [ ] **httpOnly Cookie Auth** — replace localStorage tokens
- [ ] **TOTP 2FA** — otplib + QR code setup
- [ ] **PWA** — manifest.json + Service Worker
- [ ] **Claude AI Agent** — LUMINA natural language lamp control

---

## 🏗️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 19, Vite 6, TypeScript 5.8 |
| Styling | Tailwind CSS 4 + ChromaCore CSS (custom) |
| Animation | Framer Motion 12 |
| Charts | Recharts 3 |
| Icons | FontAwesome 6 (CDN) + Lucide React |
| Backend | Node.js, Express 5 |
| Auth | JWT + bcrypt + rate-limit |
| AI | Google Gemini API |
| Hardware | ESP32 / ESP8266 — PubSubClient MQTT |
| Tests | Vitest 4, @testing-library/react, Supertest |

---

*Lumina Smart Control v2 — Built by Laurent Niyigena*
