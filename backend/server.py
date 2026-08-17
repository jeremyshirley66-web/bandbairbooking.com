from fastapi import FastAPI, APIRouter, HTTPException, Request, BackgroundTasks
from fastapi.responses import StreamingResponse, Response
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os, logging, uuid, json, re, secrets
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime, timezone
import stripe
import httpx

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

stripe.api_key = os.environ.get("STRIPE_SECRET_KEY") or "sk_test_emergent"
STRIPE_WEBHOOK_SECRET = os.environ.get("STRIPE_WEBHOOK_SECRET", "")
EMERGENT_LLM_KEY = os.environ.get("EMERGENT_LLM_KEY")
WEBHOOK_CRON_SECRET = os.environ.get("WEBHOOK_CRON_SECRET", "")

app = FastAPI()
api_router = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


# ---------------- Models ----------------
def now_iso():
    return datetime.now(timezone.utc).isoformat()


class Listing(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    location: str
    property_type: str = "Apartment"
    price_per_night: float
    cleaning_fee: float = 45.0
    max_guests: int = 4
    bedrooms: int = 1
    bathrooms: int = 1
    rating: float = 4.9
    reviews: int = 0
    description: str = ""
    amenities: List[str] = []
    image: str = ""
    host: str = "BandbAir Host"
    created_at: str = Field(default_factory=now_iso)


class ListingCreate(BaseModel):
    title: str
    location: str
    property_type: str = "Apartment"
    price_per_night: float
    cleaning_fee: float = 45.0
    max_guests: int = 4
    bedrooms: int = 1
    bathrooms: int = 1
    description: str = ""
    amenities: List[str] = []
    image: str = ""


class GenerateListingRequest(BaseModel):
    title: str
    location: str
    property_type: str = "Apartment"
    highlights: str = ""


class ConciergeRequest(BaseModel):
    message: str
    session_id: str


class BookingCreate(BaseModel):
    listing_id: str
    check_in: str
    check_out: str
    guests: int = 1
    nights: int = 1
    guest_name: str = "Guest"
    guest_email: str = ""


class CheckoutRequest(BaseModel):
    booking_id: str
    origin_url: str


# ---------------- Health ----------------
@api_router.get("/")
async def root():
    return {"message": "BandbAir Booking Engine API", "status": "live"}


# ---------------- Listings ----------------
@api_router.get("/listings", response_model=List[Listing])
async def get_listings(location: Optional[str] = None, property_type: Optional[str] = None):
    q = {}
    if location:
        q["location"] = {"$regex": location, "$options": "i"}
    if property_type and property_type != "All":
        q["property_type"] = property_type
    docs = await db.listings.find(q, {"_id": 0}).sort("created_at", -1).to_list(200)
    return docs


@api_router.get("/listings/{listing_id}", response_model=Listing)
async def get_listing(listing_id: str):
    doc = await db.listings.find_one({"id": listing_id}, {"_id": 0})
    if not doc:
        raise HTTPException(404, "Listing not found")
    return doc


@api_router.post("/listings", response_model=Listing)
async def create_listing(payload: ListingCreate):
    listing = Listing(**payload.model_dump())
    if not listing.image:
        listing.image = "https://images.unsplash.com/photo-1594873604892-b599f847e859?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200"
    await db.listings.insert_one(listing.model_dump())
    return listing


# ---------------- Calendar sync (availability + iCal in/out) ----------------
def _ics_date(v: str) -> str:
    d = v.strip()[:8]
    return f"{d[0:4]}-{d[4:6]}-{d[6:8]}"


def _parse_ics(text: str):
    ranges, cur = [], {}
    for raw in text.splitlines():
        line = raw.strip()
        up = line.upper()
        if up == "BEGIN:VEVENT":
            cur = {}
        elif up.startswith("DTSTART"):
            cur["from"] = _ics_date(line.split(":")[-1])
        elif up.startswith("DTEND"):
            cur["to"] = _ics_date(line.split(":")[-1])
        elif up.startswith("SUMMARY"):
            cur["summary"] = line.split(":", 1)[-1][:80]
        elif up == "END:VEVENT":
            if cur.get("from") and cur.get("to"):
                ranges.append({"from": cur["from"], "to": cur["to"], "summary": cur.get("summary", "External booking")})
    return ranges


class CalendarSyncRequest(BaseModel):
    ical_urls: Optional[List[str]] = None
    ical_url: Optional[str] = None


async def _fetch_ical_ranges(url: str):
    async with httpx.AsyncClient(timeout=30, follow_redirects=True) as c:
        resp = await c.get(url)
    resp.raise_for_status()
    return _parse_ics(resp.text)


async def _resync_listing(listing: dict):
    """Fetch every channel iCal source for a listing, MERGE blocked dates, record per-source health."""
    sources = listing.get("ical_sources", [])
    merged, statuses = [], []
    for url in sources:
        try:
            ranges = await _fetch_ical_ranges(url)
            host = url.split("/")[2] if "//" in url else "channel"
            for r in ranges:
                r["summary"] = f"{host}: {r.get('summary', 'Blocked')}"[:80]
            merged.extend(ranges)
            statuses.append({"url": url, "ok": True, "ranges": len(ranges), "error": None, "checked_at": now_iso()})
        except Exception as e:
            logger.exception("resync source failed: %s", url)
            statuses.append({"url": url, "ok": False, "ranges": 0, "error": str(e)[:160], "checked_at": now_iso()})
    ok = sum(1 for s in statuses if s["ok"])
    await db.listings.update_one({"id": listing["id"]},
        {"$set": {"blocked_dates": merged, "calendar_synced_at": now_iso(), "sync_status": statuses}})
    return {"sources": len(sources), "sources_ok": ok, "blocked_ranges": len(merged), "statuses": statuses}


@api_router.get("/listings/{listing_id}/availability")
async def listing_availability(listing_id: str):
    listing = await db.listings.find_one({"id": listing_id}, {"_id": 0})
    if not listing:
        raise HTTPException(404, "Listing not found")
    bks = await db.bookings.find({"listing_id": listing_id, "status": "confirmed"}, {"_id": 0}).to_list(500)
    booked = [{"from": b["check_in"], "to": b["check_out"]} for b in bks if b.get("check_in") and b.get("check_out")]
    return {
        "booked": booked,
        "blocked": listing.get("blocked_dates", []),
        "ical_sources": listing.get("ical_sources", []),
        "synced_at": listing.get("calendar_synced_at"),
        "ical_feed": f"/api/listings/{listing_id}/calendar.ics",
    }


@api_router.get("/listings/{listing_id}/calendar.ics")
async def listing_ics(listing_id: str):
    listing = await db.listings.find_one({"id": listing_id}, {"_id": 0})
    if not listing:
        raise HTTPException(404, "Listing not found")
    bks = await db.bookings.find({"listing_id": listing_id, "status": "confirmed"}, {"_id": 0}).to_list(500)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//BandbAir//Booking//EN", "CALSCALE:GREGORIAN"]

    def ev(uid, frm, to, summary):
        return ["BEGIN:VEVENT", f"UID:{uid}@bandbair", f"DTSTAMP:{stamp}",
                f"DTSTART;VALUE=DATE:{frm.replace('-', '')}", f"DTEND;VALUE=DATE:{to.replace('-', '')}",
                f"SUMMARY:{summary}", "END:VEVENT"]

    for b in bks:
        if b.get("check_in") and b.get("check_out"):
            lines += ev(b["id"], b["check_in"], b["check_out"], f"Booked - {b.get('guest_name', 'Guest')}")
    for i, r in enumerate(listing.get("blocked_dates", [])):
        if r.get("from") and r.get("to"):
            lines += ev(f"blk{i}", r["from"], r["to"], r.get("summary", "Blocked"))
    lines.append("END:VCALENDAR")
    return Response("\r\n".join(lines), media_type="text/calendar")


@api_router.post("/listings/{listing_id}/calendar-sync")
async def listing_calendar_sync(listing_id: str, req: CalendarSyncRequest):
    listing = await db.listings.find_one({"id": listing_id}, {"_id": 0})
    if not listing:
        raise HTTPException(404, "Listing not found")
    urls = [u.strip() for u in (req.ical_urls or ([req.ical_url] if req.ical_url else [])) if u and u.strip()]
    if not urls:
        raise HTTPException(400, "Provide at least one iCal URL")
    await db.listings.update_one({"id": listing_id}, {"$set": {"ical_sources": urls}})
    listing["ical_sources"] = urls
    result = await _resync_listing(listing)
    result.update({"synced": True, "synced_at": now_iso()})
    return result


@api_router.get("/calendar/health")
async def calendar_health():
    listings = await db.listings.find({"ical_sources": {"$exists": True, "$ne": []}}, {"_id": 0}).to_list(1000)
    return {"listings": [{
        "id": l["id"], "title": l["title"], "synced_at": l.get("calendar_synced_at"),
        "sources": l.get("sync_status") or [{"url": u, "ok": None, "ranges": 0, "error": None} for u in l.get("ical_sources", [])],
    } for l in listings]}


# ---------------- AI: listing generator ----------------
@api_router.post("/ai/generate-listing")
async def ai_generate_listing(req: GenerateListingRequest):
    from emergentintegrations.llm.chat import LlmChat, UserMessage
    system = (
        "You are BandbAir's listing copywriter and revenue manager. "
        "Given property details, return STRICT JSON with keys: "
        "'description' (a vivid 60-90 word guest-facing listing description) and "
        "'suggested_price' (a number, nightly USD price based on property type and location) and "
        "'amenities' (array of 5-7 short amenity strings). Return ONLY the JSON, no markdown."
    )
    chat = LlmChat(api_key=EMERGENT_LLM_KEY, session_id=f"listing-{uuid.uuid4()}", system_message=system).with_model("openai", "gpt-5.4")
    prompt = f"Title: {req.title}\nLocation: {req.location}\nType: {req.property_type}\nHighlights: {req.highlights}"
    resp = await chat.send_message(UserMessage(text=prompt))
    text = resp.strip()
    if text.startswith("```"):
        text = text.split("```")[1].replace("json", "", 1).strip()
    try:
        data = json.loads(text)
    except Exception:
        data = {"description": text, "suggested_price": 120, "amenities": ["Wifi", "Kitchen", "Air conditioning", "Self check-in", "Workspace"]}
    return data


# ---------------- AI: concierge (streaming) ----------------
@api_router.post("/ai/concierge")
async def ai_concierge(req: ConciergeRequest):
    from emergentintegrations.llm.chat import LlmChat, UserMessage, TextDelta, StreamDone

    listings = await db.listings.find({}, {"_id": 0}).limit(12).to_list(12)
    catalog = "\n".join([f"- {l['title']} in {l['location']} ({l['property_type']}), ${l['price_per_night']}/night, rated {l['rating']}" for l in listings])
    system = (
        "You are Ava, the friendly AI travel concierge for BandbAir, an AI-powered booking engine. "
        "Help travelers find the perfect stay, suggest destinations, and answer booking questions. "
        "Be warm, concise, and enthusiastic. When relevant, recommend from these available BandbAir stays:\n"
        f"{catalog}\n"
        "Keep replies under 120 words."
    )

    async def gen():
        try:
            chat = LlmChat(api_key=EMERGENT_LLM_KEY, session_id=req.session_id, system_message=system).with_model("openai", "gpt-5.4")
            async for ev in chat.stream_message(UserMessage(text=req.message)):
                if isinstance(ev, TextDelta):
                    yield f"data: {json.dumps({'delta': ev.content})}\n\n"
                elif isinstance(ev, StreamDone):
                    break
            yield f"data: {json.dumps({'done': True})}\n\n"
        except Exception as e:
            logger.exception("concierge error")
            yield f"data: {json.dumps({'delta': 'Sorry, I hit a snag. Please try again.', 'error': str(e)})}\n\n"
            yield f"data: {json.dumps({'done': True})}\n\n"

    return StreamingResponse(gen(), media_type="text/event-stream", headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


# ---------------- Affiliate hotel search ----------------
def build_affiliate_links(city: str, checkin: str, checkout: str, guests: int, hotel_name: str):
    tp = os.environ.get("TRAVELPAYOUTS_MARKER", "")
    aid = os.environ.get("BOOKING_AFFILIATE_AID", "")
    exp = os.environ.get("EXPEDIA_AFFILIATE_ID", "")
    q = city.replace(" ", "+")
    return {
        "hotellook": f"https://search.hotellook.com/hotels?destination={q}&checkIn={checkin}&checkOut={checkout}&adults={guests}&marker={tp}",
        "booking": f"https://www.booking.com/searchresults.html?aid={aid}&ss={q}&checkin={checkin}&checkout={checkout}&group_adults={guests}",
        "expedia": f"https://www.expedia.com/Hotel-Search?destination={q}&startDate={checkin}&endDate={checkout}&adults={guests}&affcid={exp}",
    }


HOTEL_POOL = [
    {"name": "The Grand Meridian", "stars": 5, "img": "https://images.unsplash.com/photo-1571003123894-1f0594d2b5d9?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200", "base": 289},
    {"name": "Azure Bay Resort", "stars": 5, "img": "https://images.unsplash.com/photo-1777919541977-16d7271ac96e?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200", "base": 349},
    {"name": "Urban Loft Suites", "stars": 4, "img": "https://images.unsplash.com/photo-1594873604892-b599f847e859?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200", "base": 179},
    {"name": "Pine Ridge Lodge", "stars": 4, "img": "https://images.unsplash.com/photo-1638985787285-46f05ff063f2?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200", "base": 219},
    {"name": "Harbor View Hotel", "stars": 4, "img": "https://images.pexels.com/photos/6585598/pexels-photo-6585598.jpeg?auto=compress&cs=tinysrgb&w=1200", "base": 159},
    {"name": "Misty Woods Retreat", "stars": 5, "img": "https://images.pexels.com/photos/30550409/pexels-photo-30550409.jpeg?auto=compress&cs=tinysrgb&w=1200", "base": 309},
]


@api_router.get("/hotels/search")
async def hotels_search(city: str = "Paris", checkin: str = "", checkout: str = "", guests: int = 2):
    import random
    results = []
    for i, h in enumerate(HOTEL_POOL):
        price = h["base"] + random.randint(-25, 60)
        links = build_affiliate_links(city, checkin, checkout, guests, h["name"])
        results.append({
            "id": f"hotel-{i}",
            "name": f"{h['name']} {city}",
            "city": city,
            "stars": h["stars"],
            "rating": round(random.uniform(8.4, 9.7), 1),
            "reviews": random.randint(240, 2100),
            "price_per_night": price,
            "image": h["img"],
            "amenities": ["Free WiFi", "Breakfast", "Pool", "Spa"][: random.randint(2, 4)],
            "affiliate_links": links,
            "est_commission": round(price * 0.06, 2),
        })
    return {"city": city, "count": len(results), "results": results}


@api_router.post("/affiliate/click")
async def affiliate_click(payload: dict):
    doc = {
        "id": str(uuid.uuid4()),
        "provider": payload.get("provider", "unknown"),
        "hotel": payload.get("hotel", ""),
        "city": payload.get("city", ""),
        "est_commission": float(payload.get("est_commission", 0) or 0),
        "created_at": now_iso(),
    }
    await db.affiliate_clicks.insert_one(doc)
    return {"tracked": True, "id": doc["id"]}


# ---------------- Bookings + Payments ----------------
@api_router.post("/bookings")
async def create_booking(payload: BookingCreate):
    listing = await db.listings.find_one({"id": payload.listing_id}, {"_id": 0})
    if not listing:
        raise HTTPException(404, "Listing not found")
    check_out_calc = payload.check_out
    conflict = await db.bookings.find_one({
        "listing_id": payload.listing_id,
        "status": "confirmed",
        "check_in": {"$lt": check_out_calc},
        "check_out": {"$gt": payload.check_in},
    })
    if conflict:
        raise HTTPException(409, "Those dates are already booked for this stay. Please pick different dates.")
    for r in listing.get("blocked_dates", []):
        if r.get("from") and r.get("to") and r["from"] < payload.check_out and r["to"] > payload.check_in:
            raise HTTPException(409, "Those dates are blocked (synced from another channel). Please pick different dates.")
    nights = max(1, payload.nights)
    subtotal = listing["price_per_night"] * nights
    cleaning = listing.get("cleaning_fee", 0)
    service = round(subtotal * 0.12, 2)
    total = round(subtotal + cleaning + service, 2)
    booking = {
        "id": str(uuid.uuid4()),
        "listing_id": payload.listing_id,
        "listing_title": listing["title"],
        "check_in": payload.check_in,
        "check_out": payload.check_out,
        "nights": nights,
        "guests": payload.guests,
        "guest_name": payload.guest_name,
        "guest_email": payload.guest_email,
        "subtotal": subtotal,
        "cleaning_fee": cleaning,
        "service_fee": service,
        "total": total,
        "status": "pending",
        "payment_status": "pending",
        "created_at": now_iso(),
    }
    await db.bookings.insert_one(booking)
    booking.pop("_id", None)
    return booking


@api_router.get("/bookings/lookup")
async def bookings_lookup(email: str):
    if not email or "@" not in email:
        raise HTTPException(400, "Enter a valid email")
    docs = await db.bookings.find(
        {"guest_email": {"$regex": f"^{re.escape(email.strip())}$", "$options": "i"}},
        {"_id": 0}).sort("created_at", -1).to_list(100)
    out = [{
        "id": b["id"],
        "title": b.get("hotel_name") or b.get("listing_title") or "Stay",
        "type": b.get("type", "stay"),
        "check_in": b.get("check_in"), "check_out": b.get("check_out"),
        "nights": b.get("nights"), "guests": b.get("guests"),
        "total": b.get("total"), "status": b.get("status"),
        "payment_status": b.get("payment_status"),
        "confirmation_code": b.get("confirmation_code"),
    } for b in docs]
    return {"count": len(out), "bookings": out}


@api_router.get("/bookings/{booking_id}")
async def get_booking(booking_id: str):
    doc = await db.bookings.find_one({"id": booking_id}, {"_id": 0})
    if not doc:
        raise HTTPException(404, "Booking not found")
    return doc


@api_router.post("/payments/checkout")
async def create_checkout(req: CheckoutRequest):
    booking = await db.bookings.find_one({"id": req.booking_id}, {"_id": 0})
    if not booking:
        raise HTTPException(404, "Booking not found")
    conflict = await db.bookings.find_one({
        "listing_id": booking["listing_id"],
        "status": "confirmed",
        "id": {"$ne": booking["id"]},
        "check_in": {"$lt": booking["check_out"]},
        "check_out": {"$gt": booking["check_in"]},
    })
    if conflict:
        raise HTTPException(409, "Those dates were just booked by someone else. Please choose new dates.")
    await db.bookings.update_one({"id": req.booking_id}, {"$set": {"origin_url": req.origin_url}})
    amount_cents = int(round(booking["total"] * 100))
    line_items = [{
        "price_data": {
            "currency": "usd",
            "unit_amount": amount_cents,
            "product_data": {"name": f"BandbAir Booking · {booking['listing_title']}"},
            "tax_behavior": "exclusive",
        },
        "quantity": 1,
    }]
    base_kwargs = dict(
        line_items=line_items,
        mode="payment",
        success_url=f"{req.origin_url}/payment/success?session_id={{CHECKOUT_SESSION_ID}}",
        cancel_url=f"{req.origin_url}/payment/cancel",
        metadata={"booking_id": req.booking_id},
    )
    try:
        session = stripe.checkout.Session.create(**base_kwargs, automatic_tax={"enabled": True}, billing_address_collection="required")
    except stripe.error.InvalidRequestError:
        line_items[0]["price_data"].pop("tax_behavior", None)
        session = stripe.checkout.Session.create(**base_kwargs)

    await db.payment_transactions.insert_one({
        "session_id": session.id,
        "booking_id": req.booking_id,
        "amount": booking["total"],
        "currency": "usd",
        "status": "initiated",
        "payment_status": "pending",
        "created_at": now_iso(),
        "updated_at": now_iso(),
    })
    return {"checkout_url": session.url, "session_id": session.id}


async def _sync_paid(session_id: str, obj=None):
    res = await db.payment_transactions.update_one(
        {"session_id": session_id, "payment_status": {"$ne": "paid"}},
        {"$set": {"status": "completed", "payment_status": "paid", "updated_at": now_iso()}},
    )
    if res.modified_count == 0:
        return  # already processed by webhook or a prior poll
    tx = await db.payment_transactions.find_one({"session_id": session_id}, {"_id": 0})
    if not (tx and tx.get("booking_id")):
        return
    booking = await db.bookings.find_one({"id": tx["booking_id"]}, {"_id": 0})
    if not booking:
        return
    from business import notify_owner_earning, notify_guest_confirmation
    if booking.get("type") == "hotel" and not booking.get("liteapi_booking_id"):
        from liteapi import liteapi_book
        try:
            res2 = await liteapi_book(booking["prebook_id"], booking.get("guest_first", "Guest"),
                                      booking.get("guest_last", "Booking"), booking.get("guest_email", "guest@example.com"))
            data = res2.get("data", {})
            await db.bookings.update_one({"id": booking["id"]}, {"$set": {
                "status": "confirmed", "payment_status": "paid",
                "liteapi_booking_id": data.get("bookingId"),
                "confirmation_code": data.get("hotelConfirmationCode"),
                "updated_at": now_iso()}})
            earn = round(booking.get("total", 0) - booking.get("net_price", 0), 2)
            await notify_owner_earning("New hotel booking confirmed", earn,
                f"{booking.get('hotel_name', 'A hotel')} — confirmation {data.get('hotelConfirmationCode')}. Guest paid ${booking.get('total', 0):,.2f}.")
            await notify_guest_confirmation(booking.get("guest_email"), booking.get("hotel_name", "Your hotel"),
                data.get("hotelConfirmationCode"), booking.get("check_in"), booking.get("check_out"),
                booking.get("total"), booking.get("origin_url", ""))
        except Exception as e:
            logger.exception("liteapi book failed")
            await db.bookings.update_one({"id": booking["id"]}, {"$set": {
                "status": "booking_failed", "payment_status": "paid",
                "booking_error": str(e), "updated_at": now_iso()}})
    else:
        await db.bookings.update_one({"id": tx["booking_id"]},
            {"$set": {"status": "confirmed", "payment_status": "paid", "updated_at": now_iso()}})
        earn = round(booking.get("total", 0) * 0.85, 2)
        await notify_owner_earning("New direct booking confirmed", earn,
            f"{booking.get('listing_title', 'A stay')} for {booking.get('nights', 1)} nights. Guest paid ${booking.get('total', 0):,.2f}.")
        await notify_guest_confirmation(booking.get("guest_email"), booking.get("listing_title", "Your stay"),
            booking.get("id", "")[:8].upper(), booking.get("check_in"), booking.get("check_out"),
            booking.get("total"), booking.get("origin_url", ""))


@api_router.get("/payments/status/{session_id}")
async def get_status(session_id: str):
    record = await db.payment_transactions.find_one({"session_id": session_id}, {"_id": 0})
    if not record:
        raise HTTPException(404, "Transaction not found")
    if record.get("payment_status") != "paid":
        try:
            s = stripe.checkout.Session.retrieve(session_id)
            if s.payment_status == "paid" or s.status == "complete":
                await _sync_paid(session_id, s)
                record = await db.payment_transactions.find_one({"session_id": session_id}, {"_id": 0})
        except stripe.error.StripeError:
            pass
    return {"session_id": record["session_id"], "status": record["status"], "payment_status": record["payment_status"], "booking_id": record.get("booking_id")}


@api_router.post("/stripe/webhook")
async def stripe_webhook(request: Request):
    payload = await request.body()
    sig = request.headers.get("stripe-signature", "")
    try:
        event = stripe.Webhook.construct_event(payload, sig, STRIPE_WEBHOOK_SECRET)
    except Exception:
        raise HTTPException(400, "Invalid signature")
    obj, t = event["data"]["object"], event["type"]
    if t == "checkout.session.completed":
        await _sync_paid(obj["id"], obj)
    elif t == "checkout.session.expired":
        await db.payment_transactions.update_one({"session_id": obj["id"]}, {"$set": {"status": "expired", "payment_status": "expired", "updated_at": now_iso()}})
    return {"status": "ok"}


# ---------------- Smartmoney dashboard ----------------
@api_router.get("/dashboard/stats")
async def dashboard_stats():
    paid = await db.bookings.find({"payment_status": "paid"}, {"_id": 0}).to_list(1000)
    all_bookings = await db.bookings.find({}, {"_id": 0}).sort("created_at", -1).to_list(50)
    clicks = await db.affiliate_clicks.find({}, {"_id": 0}).to_list(5000)
    own = [b for b in paid if b.get("type") != "hotel"]
    hotel = [b for b in paid if b.get("type") == "hotel"]
    direct_revenue = round(sum(b.get("total", 0) for b in own), 2)
    host_earnings = round(direct_revenue * 0.85, 2)
    hotel_margin = round(sum((b.get("total", 0) - b.get("net_price", 0)) for b in hotel), 2)
    affiliate_commission = round(sum(c.get("est_commission", 0) for c in clicks) + hotel_margin, 2)
    return {
        "direct_revenue": direct_revenue,
        "host_earnings": host_earnings,
        "affiliate_commission": affiliate_commission,
        "total_earnings": round(host_earnings + affiliate_commission, 2),
        "confirmed_bookings": len(paid),
        "affiliate_clicks": len(clicks),
        "recent_bookings": all_bookings[:10],
    }


# ---------------- Cron auto re-sync ----------------
async def _resync_all_calendars():
    listings = await db.listings.find({"ical_sources": {"$exists": True, "$ne": []}}, {"_id": 0}).to_list(1000)
    for l in listings:
        await _resync_listing(l)
    logger.info("cron resync: refreshed %d listings", len(listings))


@api_router.post("/cron/resync-calendars")
async def cron_resync(request: Request, background: BackgroundTasks):
    # Cron endpoints must ack 2xx immediately; enqueue/background the actual work.
    auth = request.headers.get("authorization", "")
    token = auth[7:] if auth.lower().startswith("bearer ") else ""
    if not WEBHOOK_CRON_SECRET or not secrets.compare_digest(token, WEBHOOK_CRON_SECRET):
        raise HTTPException(401, "Unauthorized")
    background.add_task(_resync_all_calendars)
    return {"accepted": True}


# ---------------- Seed ----------------
SEED = [
    {"title": "Skyline Penthouse Loft", "location": "New York, USA", "property_type": "Apartment", "price_per_night": 245, "max_guests": 4, "bedrooms": 2, "bathrooms": 2, "rating": 4.94, "reviews": 187, "image": "https://images.unsplash.com/photo-1594873604892-b599f847e859?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200", "amenities": ["Wifi", "Kitchen", "City view", "Gym", "Self check-in"], "description": "A light-drenched penthouse loft with panoramic skyline views, designer furnishings, and a private terrace perfect for golden-hour cocktails."},
    {"title": "Cliffside Infinity Villa", "location": "Santorini, Greece", "property_type": "Villa", "price_per_night": 389, "max_guests": 6, "bedrooms": 3, "bathrooms": 3, "rating": 4.99, "reviews": 342, "image": "https://images.unsplash.com/photo-1777919541977-16d7271ac96e?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200", "amenities": ["Infinity pool", "Sea view", "Wifi", "Breakfast", "Concierge"], "description": "Perched on the caldera, this whitewashed villa pairs an infinity pool with endless Aegean views. Wake to sunrise over the water and sleep under the stars."},
    {"title": "A-Frame Forest Cabin", "location": "Aspen, USA", "property_type": "Cabin", "price_per_night": 219, "max_guests": 4, "bedrooms": 2, "bathrooms": 1, "rating": 4.92, "reviews": 156, "image": "https://images.unsplash.com/photo-1638985787285-46f05ff063f2?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200", "amenities": ["Fireplace", "Hot tub", "Wifi", "Ski storage", "Mountain view"], "description": "A cozy A-frame tucked in a snowy pine forest. Warm up by the stone fireplace, soak in the hot tub, and hit the slopes minutes away."},
    {"title": "Serene Garden Retreat", "location": "Kyoto, Japan", "property_type": "House", "price_per_night": 198, "max_guests": 5, "bedrooms": 2, "bathrooms": 2, "rating": 4.97, "reviews": 211, "image": "https://images.pexels.com/photos/6585598/pexels-photo-6585598.jpeg?auto=compress&cs=tinysrgb&w=1200", "amenities": ["Zen garden", "Wifi", "Tea room", "Kitchen", "Self check-in"], "description": "A tranquil machiya townhouse with a private zen garden and tatami tea room. Traditional charm meets modern comfort in the heart of Kyoto."},
    {"title": "Misty Pines Chalet", "location": "Interlaken, Switzerland", "property_type": "Cabin", "price_per_night": 309, "max_guests": 6, "bedrooms": 3, "bathrooms": 2, "rating": 4.95, "reviews": 98, "image": "https://images.pexels.com/photos/30550409/pexels-photo-30550409.jpeg?auto=compress&cs=tinysrgb&w=1200", "amenities": ["Alpine view", "Fireplace", "Wifi", "Balcony", "Parking"], "description": "A charming timber chalet wrapped in alpine mist. Floor-to-ceiling windows frame the Swiss peaks while a crackling fire keeps things cozy."},
    {"title": "Beachfront Glass House", "location": "Tulum, Mexico", "property_type": "Villa", "price_per_night": 275, "max_guests": 4, "bedrooms": 2, "bathrooms": 2, "rating": 4.9, "reviews": 174, "image": "https://images.unsplash.com/photo-1571003123894-1f0594d2b5d9?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200", "amenities": ["Beachfront", "Pool", "Wifi", "Breakfast", "Bikes"], "description": "Wake to the sound of waves in this modern glass villa steps from the sand. Sun-soaked days, a private pool, and jungle-chic interiors."},
]


@api_router.post("/seed")
async def seed():
    count = await db.listings.count_documents({})
    if count == 0:
        for s in SEED:
            await db.listings.insert_one(Listing(**s).model_dump())
    return {"seeded": True, "count": await db.listings.count_documents({})}


@app.on_event("startup")
async def _startup():
    if await db.listings.count_documents({}) == 0:
        for s in SEED:
            await db.listings.insert_one(Listing(**s).model_dump())
        logger.info("Seeded %d listings", len(SEED))


app.include_router(api_router)
from business import biz_router  # noqa: E402
app.include_router(biz_router)
from liteapi import hotel_router  # noqa: E402
app.include_router(hotel_router)
from growth import growth_router  # noqa: E402
app.include_router(growth_router)
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
