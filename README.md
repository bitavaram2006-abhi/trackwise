# TrackWise

**Intelligent Shipment Tracking and Delivery Delay Management**

Hackathon problem statement: PS-L03, Logistics & Supply Chain Intelligence.

TrackWise gives small businesses, transporters and customers one shared, trustworthy view of each shipment. It records milestones, estimates when the shipment will really arrive, flags late and at-risk shipments before the promised date is missed, and explains the delay in plain language.

> **Honesty notice:** TrackWise uses **no GPS hardware**. All progress comes from **manual updates, pasted messages or a built-in simulator**. Simulated data is always labelled **"SIMULATED DATA"**, and the map shows a **milestone-based position, not live GPS**. We never present simulated tracking as live.

**Live demo:** `https://trackwise-718cc.web.app`

---

## Table of contents

1. [The problem](#the-problem)
2. [Features](#features)
3. [How the risk engine works](#how-the-risk-engine-works)
4. [Tech stack](#tech-stack)
5. [Architecture](#architecture)
6. [Project structure](#project-structure)
7. [Getting started](#getting-started)
8. [Environment variables](#environment-variables)
9. [Running tests](#running-tests)
10. [Deploying](#deploying)
11. [Demo walkthrough](#demo-walkthrough)
12. [Known limitations](#known-limitations)
13. [Roadmap](#roadmap)
14. [Team](#team)

---

## The problem

Customers and small businesses rarely have reliable visibility into shipment progress. Information is scattered across supplier calls, transporter messages, emails and spreadsheets. Delays are discovered only after the promised date has passed, so nobody can react in time. Enterprise tracking platforms are expensive, and GPS fleet hardware is out of reach for small operators.

## Features

### Core MVP

| Requirement | What TrackWise does |
|---|---|
| Register shipments and delivery schedules | Form with origin, destination, carrier, promised date and an editable list of planned milestones |
| Record manual or simulated milestones | Manual "Add milestone" form and a simulator that replays a journey, always labelled as simulated |
| Identify late or at-risk shipments | Rule-based engine classifies each shipment as On time, At risk, Delayed or Delivered, and flags stalled shipments |
| Display status and estimated completion | Dashboard, timeline of planned vs actual times, and a recalculated ETA |

### Innovations

- **Explainable risk.** Every status comes with a one-sentence reason containing the numbers.
- **Gemini delay insight.** Gemini explains the delay in plain language and suggests two actions. It never decides the status.
- **Paste-a-message updates.** Paste a WhatsApp-style text (for example "Truck crossed Nagpur, reaching Raipur hub by 6pm") and Gemini turns it into a structured milestone that the user confirms before saving.
- **Customer message drafting.** One click produces a polite delay notice.
- **Ask TrackWise.** Ask questions about your shipments in plain English.
- **Public tracking link.** Customers open a read-only page with no login.
- **Map visualisation** of the planned route and milestones.
- **Delay analytics** by carrier and by milestone stage.

## How the risk engine works

The decision is made by a pure, testable function (`web/src/lib/risk.ts`), not by AI.

1. **Slip:** actual time minus planned time of the latest completed milestone.
2. **ETA:** planned final milestone time plus the slip.
3. **Status:**
   - **Delivered** if the final milestone is complete.
   - **Delayed** if the ETA is later than the promised date.
   - **At risk** if the ETA meets the promise but the buffer is under 15% of the remaining planned time, or the slip is 120 minutes or more.
   - **On time** otherwise.
4. **Stalled:** no update for more than 1.5 times the planned gap to the next milestone.
5. **Reason:** one sentence stating the numbers.

Gemini only receives these computed facts and writes the explanation, the customer message or the answer.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React, Vite, TypeScript, Tailwind CSS, React Router |
| Auth | Firebase Authentication (Google sign-in) |
| Database | Cloud Firestore (real-time listeners) |
| Hosting | Firebase Hosting |
| AI | Gemini API |
| Map | Leaflet with OpenStreetMap |
| Charts | Recharts |
| Tests | Vitest |
| Tooling used to build | Google AI Studio, Stitch, Antigravity, Jules |

## Architecture

```
Supplier / Transporter / Customer
              |
              v
   React web app (Dashboard, Timeline, Map, Analytics, Public page)
              |
     Firebase Auth (login)
              |
              v
       Cloud Firestore  <---- real-time updates ---->  UI
              ^
              |
   lib/ (runs in the app)
   - risk.ts       risk and ETA engine
   - simulator.ts  simulated milestones
   - gemini.ts     explain, parse, draft, ask
```

**MVP note:** in this prototype the risk engine and the Gemini calls run inside the web app. In production they move to Cloud Functions so that API keys stay on the server, and notifications (email and push) are added.

## Project structure

```
trackwise/
├── docs/
│   ├── CONTEXT.md        project rules, data model, risk spec (source of truth)
│   ├── prompts.md        tested Gemini prompts
│   └── design/           Stitch screen designs (PNG and HTML)
├── seed/
│   └── shipments.json    sample shipments and milestones for the demo
├── web/
│   ├── src/
│   │   ├── lib/          firebase, risk engine, shipments, simulator, gemini, prompts
│   │   ├── pages/        Dashboard, NewShipment, ShipmentDetail, PublicTrack, Analytics, Login
│   │   └── components/   reusable UI pieces
│   ├── .env.example
│   └── package.json
└── README.md
```

## Getting started

### Prerequisites

- [Node.js](https://nodejs.org) (LTS version)
- [Git](https://git-scm.com)
- A Google account
- A Firebase project with **Authentication (Google)** and **Firestore** enabled
- A Gemini API key from [Google AI Studio](https://aistudio.google.com)

### Install and run

```bash
git clone YOUR_REPO_URL
cd trackwise/web
npm install
```

Create your environment file (see the next section), then:

```bash
npm run dev
```

Open the address it prints (usually http://localhost:5173).

**Windows PowerShell note:** if you see "running scripts is disabled", run this once and try again:

```powershell
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
```

### Load demo data

Sign in, open the Dashboard and click **Load demo data**. This loads the sample shipments from `seed/shipments.json`. They are marked as simulated.

## Environment variables

Copy `web/.env.example` to `web/.env` and fill in the values. Use no quotes and no spaces around `=`.

```
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
VITE_GEMINI_API_KEY=
```

Restart `npm run dev` after any change to `.env`.

**Never commit `.env`.** It is listed in `.gitignore`. In this MVP the Gemini key is used from the browser, which is acceptable for a demo only. Use a key created just for this project and delete it afterwards.

## Running tests

```bash
cd web
npm test
```

The tests cover the risk engine: on-time, at-risk, delayed, delivered and stalled cases, plus boundary conditions.

## Deploying

From the project root:

```bash
npm install -g firebase-tools
firebase login
firebase init hosting
```

When asked: use your existing Firebase project, set the public directory to `web/dist`, configure as a single-page app (**Yes**), and skip automatic GitHub deploys.

Then:

```bash
cd web
npm run build
firebase deploy --only hosting
```

In the Firebase console, under **Authentication > Settings > Authorized domains**, make sure your hosting domain is listed, or Google sign-in will fail.

## Demo walkthrough

1. Show the problem: tracking spread across messages and spreadsheets.
2. Register a shipment with a schedule.
3. Run the simulator. The **SIMULATED DATA** banner is visible.
4. A milestone arrives late, the status changes to **At risk**, and Gemini explains why.
5. Paste a WhatsApp-style message and confirm the milestone it extracts.
6. Open the customer's public tracking link.
7. Show the analytics: which carrier and which stage cause the most delay.
8. Close with the honesty principle and the roadmap.

## Known limitations

- No live tracking. All data is manual, pasted or simulated.
- ETA assumes the current slip continues, so it is an estimate, not a prediction model.
- The Gemini key is used client-side in this MVP (see the architecture note).
- Firestore is in test mode for the hackathon. Production needs proper security rules and role-based access.
- Customer notifications (email and push) are planned, not part of the MVP.

## Roadmap

- Move the risk engine and Gemini calls to Cloud Functions
- Email and push notifications to customers on status change
- Firestore security rules with roles for supplier, transporter and customer
- Carrier API integrations where available
- Weather and traffic signals as extra risk inputs
- Looker Studio or BigQuery analytics
- Mobile app (Flutter) for transporters

## Team

| Name | Roll number |
|---|---|
|ABHINAV SAI BITAVARAM|247Y1A05B8|
|MANOJ KUMAR GIROD|247Y1A05K6|
|SAIKIRAN SANDKATLAWAR|247Y1A0599|
|MD FIAZ|247Y1A05K7|
|---|---|

Built for the `Prompt to Product` hackathon, problem statement PS-L03.
PS-L03 — Intelligent Shipment Tracking and Delivery Delay Management 

Problem statement :
Customers and small businesses often lack reliable visibility into shipment progress and potential delivery delays. Fragmented communication between suppliers, transportation providers and customers can create uncertainty and operational difficulties. 

What participants are asked to build :
Develop a functional software product addressing the stated problem. The following core features define the intended MVP scope. 

Core features :
Register shipments and delivery schedules 
Record manual or simulated milestones 
Identify late or at-risk shipments 
Display status and estimated completion 

Optional innovations :
Map visualisation 
Customer notifications 
Delay analytics 

Preparation before the event 
Prepare sample shipment schedules and milestone events.

Constraints :
No GPS hardware; do not claim simulated tracking is live.

## License

`This project is licensed under the MIT License. See the [LICENSE](LICENSE) file.`
