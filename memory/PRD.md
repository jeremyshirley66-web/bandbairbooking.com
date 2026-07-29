# BnB Arbooking — Product Requirements Document

## Original Problem Statement
> "Finish building this AI fully automated autopilot booking engine and launch it, complete with everything, APIs, all the white label listings, everything included on it. Link to bnbarbooking.com and Travelpayouts Drive."

## Architecture
- **Frontend**: React 19 + Tailwind + Shadcn UI, Playfair Display + Outfit fonts. Editorial "Organic & Earthy Luxury" aesthetic (bone / charcoal / terracotta / moss).
- **Backend**: FastAPI, MongoDB (motor + pymongo).
- **AI Concierge**: Claude Sonnet 4.6 via Emergent Universal LLM Key (SSE streaming).
- **Payments**: Stripe (claimable sandbox — Flow A). Dynamic amount per booking.
- **White-label Travel**: Travelpayouts widgets (Aviasales / Hotellook / Rentalcars) with marker-based affiliate commissions.

## User Personas
1. **Traveler** — Books curated stays, chats with concierge, searches flights/hotels.
2. **Admin** — Manages listings, monitors bookings & revenue.

## Core Requirements
- Property listings + search
- Booking flow with Stripe payment
- AI concierge (streaming)
- Travelpayouts white-label (flights/hotels/cars) with commission tracking
- Admin CRUD + metrics
- JWT auth (user + admin roles)

## Implemented (2026-02)
- All 6 seeded editorial properties (Bali, LA, Palm Springs, Cabo, Norway, Kyoto)
- Auth: register / login / me + admin role
- Booking → Stripe Checkout → confirmation polling
- Concierge streaming chat (Claude Sonnet 4.6)
- Travelpayouts widgets + direct partner links (Aviasales, Hotellook, Rentalcars)
- Admin dashboard (metrics + properties CRUD + bookings view)
- 24/24 backend tests passing (Stripe real checkout, Claude real deltas)

## Backlog (P1 / P2)
- P1: Guest reviews + ratings submission
- P1: Multi-currency display
- P1: Email confirmations (Resend/SendGrid)
- P2: iCal export + calendar-based availability
- P2: Cohost/multi-tenant listing owners
- P2: Concierge → auto-book flow (execute the AI's plan with confirmation)

## Next Tasks
- Ask user for Travelpayouts marker/token to activate live commissions
- Claim Stripe sandbox → live via onboarding URL to accept real payments
- Optional: hook up Resend for booking confirmation emails
