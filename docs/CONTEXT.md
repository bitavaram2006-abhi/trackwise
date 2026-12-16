# TrackWise: Project Context (read this before doing anything)

## What we are building
A web app for small businesses and customers to register shipments, record manual or
simulated milestones, detect late or at-risk shipments, and show status plus estimated completion.
Hackathon problem: "Intelligent Shipment Tracking and Delivery Delay Management".

## HARD RULES
1. No GPS hardware. NEVER claim simulated tracking is live.
2. Every milestone has a `source`: "manual" | "simulated" | "parsed".
3. If any simulated data exists on a screen, show a visible badge "SIMULATED DATA".
4. The map shows "milestone-based position (not live GPS)".
5. Keep it simple, clean, and working. Prefer fewer features that work over many that break.

## Stack
React + Vite + TypeScript + Tailwind CSS, react-router-dom, Firebase (Auth Google sign-in,
Firestore, Hosting), Gemini API (called from web app), Leaflet + OpenStreetMap, Recharts.
Secrets live in web/.env (never commit). Variables: VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN,
VITE_FIREBASE_PROJECT_ID, VITE_FIREBASE_STORAGE_BUCKET, VITE_FIREBASE_MESSAGING_SENDER_ID,
VITE_FIREBASE_APP_ID, VITE_GEMINI_API_KEY.

## Folder ownership
- web/src/lib/        -> logic, firebase, gemini, simulator (Person A)
- web/src/pages/ and web/src/components/ -> UI (Person B)

## Data model (Firestore)
shipments/{id}:
  trackingId (string, short unique), reference, origin {name, lat, lng}, destination {name, lat, lng},
  carrier, supplier, customerEmail, promisedDate (ISO), createdAt,
  plannedMilestones: [{ name, location:{name,lat,lng}, plannedTime(ISO) }]  // ordered
  status: "ON_TIME" | "AT_RISK" | "DELAYED" | "DELIVERED"
  stalled: boolean, eta (ISO), slipMinutes (number), riskReason (string), aiExplanation (string),
  dataSource: "manual" | "simulated" | "mixed"
shipments/{id}/milestones/{mid}:
  name, location, plannedTime, actualTime, source ("manual"|"simulated"|"parsed"), note, createdAt

## Risk engine (pure function in web/src/lib/risk.ts)
Input: shipment + its actual milestones + "now" (a Date).
- slipMinutes = actualTime - plannedTime of the latest completed milestone.
- eta = planned final milestone time + slipMinutes.
- DELIVERED if the final milestone is completed.
- DELAYED if eta > promisedDate.
- AT_RISK if eta <= promisedDate but (promisedDate - eta) < 15% of the remaining planned
  duration OR slipMinutes >= 120.
- ON_TIME otherwise.
- stalled = true if now - last milestone actualTime > 1.5 x the planned gap to the next milestone.
- riskReason = one clear sentence with the numbers.
Must have unit tests.

## Gemini usage (web/src/lib/gemini.ts)
1. explainDelay(shipment) -> short plain-language explanation + 2 suggested actions.
   Gemini only EXPLAINS numbers computed by risk.ts; it never decides the status.
2. parseUpdateText(text) -> JSON milestone {name, location, time}; user must confirm before saving.
3. draftCustomerMessage(shipment) -> polite delay notice.
4. askFleet(question, shipments) -> natural-language Q&A over the shipment list.
Always ask for JSON-only output when parsing, and handle errors gracefully.

## Pages
/ dashboard, /shipments/new, /shipments/:id (timeline + map + AI box),
/track/:trackingId (public, read-only, no login), /analytics, /login.

## Design
Clean, modern, light theme, rounded cards, status colors: green ON_TIME, amber AT_RISK,
red DELAYED, blue DELIVERED, grey stalled. Mobile-friendly.