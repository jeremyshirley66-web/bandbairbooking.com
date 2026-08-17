# BandbAir Booking — PRD

## Problem statement
Jeremy Shirley wants a first-of-its-kind, fully AI-autopilot booking engine that (a) searches live hotels and lets guests book real rooms, (b) hosts own listings with AI-written descriptions + pricing, (c) an AI concierge, (d) a "SmartMoney" earnings dashboard, and (e) makes real money via direct + affiliate/margin revenue. Owner: Jeremy Shirley (100%).

## Architecture
- Frontend: React 19 + Tailwind + shadcn/ui + framer-motion. Light marketplace theme + dark SmartMoney/Host dashboard. Fonts: Playfair Display + Manrope + Cabinet Grotesk.
- Backend: FastAPI (server.py, business.py, liteapi.py). MongoDB (motor).
- Integrations: Stripe (claimable sandbox), LiteAPI v3.0 (live hotel search/prebook/book), Emergent LLM key (gpt-5.4 concierge + listing generator), Emergent-managed Resend (owner emails).

## User personas
- Traveler/guest — searches hotels + homes, books & pays.
- Host — lists a property with AI help.
- Owner (Jeremy) — monitors SmartMoney dashboard + receives earnings emails.

## Core requirements (static)
- Live hotel inventory + real bookings with margin.
- Own-listing marketplace + Stripe direct bookings.
- No double bookings.
- AI concierge + AI listing generator.
- Owner attribution (100% Jeremy Shirley) across app.
- Ownership / projections / portfolio / test docs, emailable to owner.

## Implemented (June 2026)
- Calendar sync: per-listing availability API, iCal export feed (/api/listings/{id}/calendar.ics), iCal import (POST /calendar-sync) that blocks external channel dates; listing detail uses a real availability calendar (booked/blocked dates disabled); Dashboard "Calendar Sync" panel to paste channel iCal URLs + copy export feed. create_booking rejects synced/blocked dates (409).
- Marketplace: seeded listings, filters, listing detail, Stripe checkout, payment success/cancel.
- Live hotels: LiteAPI live-search (real prices + 12% markup margin), reserve → prebook → Stripe → auto LiteAPI book on payment → confirmation code stored.
- No-double-booking: 409 on overlapping confirmed dates (booking + checkout).
- AI: streaming concierge (Ava), listing description + price generator.
- SmartMoney dashboard: earnings (host + affiliate + live hotel margin), chart, recent bookings.
- Owner earnings email on every paid booking; business docs (/api/docs/*) + /api/owner/email-docs.
- QA: 22/22 backend tests + frontend live-booking flow to Stripe checkout — 100%.

## What only the owner can do to make it REAL money (not code)
- P0: Claim Stripe account (KYC + connect bank) → platform swaps to live keys.
- P0: LiteAPI production key (KYC + fund wallet) → swap LITEAPI_KEY in backend/.env.
- P0: Deploy live (Deploy button).
- P1: Connect bandbairbooking.com via Entri (remove IONOS A records first).

## Backlog / next
- P1: Guest booking history / lookup page.
- P1: Homes availability calendar UI (block booked dates visually).
- P2: Env-driven MODEL_NAME; shared Mongo client; TTL index on abandoned hotel prebookings.
- P2: Multi-currency + city autocomplete for hotel search.
