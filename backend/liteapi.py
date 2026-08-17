"""Live hotel inventory + real bookings via LiteAPI (search -> prebook -> book).
Sandbox key works now; owner swaps in a production key for real payouts."""
import os, uuid, logging
from datetime import datetime, timezone
import httpx
import stripe
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from motor.motor_asyncio import AsyncIOMotorClient

logger = logging.getLogger(__name__)
hotel_router = APIRouter(prefix="/api")

_db = AsyncIOMotorClient(os.environ["MONGO_URL"])[os.environ["DB_NAME"]]
LITEAPI_KEY = os.environ.get("LITEAPI_KEY", "")
MARKUP = float(os.environ.get("HOTEL_MARKUP", "1.12"))
stripe.api_key = os.environ.get("STRIPE_SECRET_KEY") or "sk_test_emergent"

DATA_URL = "https://api.liteapi.travel/v3.0"
BOOK_URL = "https://book.liteapi.travel/v3.0"


def _now():
    return datetime.now(timezone.utc).isoformat()


def _headers():
    return {"X-API-Key": LITEAPI_KEY, "Content-Type": "application/json"}


async def _rate_amount(r):
    return r["retailRate"]["total"][0]["amount"]


class ReserveRequest(BaseModel):
    offer_id: str
    hotel_id: str
    hotel_name: str
    hotel_image: str = ""
    check_in: str
    check_out: str
    adults: int = 2
    guest_first: str
    guest_last: str
    guest_email: str
    origin_url: str


@hotel_router.get("/hotels/live-search")
async def live_search(city: str = "Paris", country: str = "FR", checkin: str = "", checkout: str = "", adults: int = 2, limit: int = 18):
    body = {
        "checkin": checkin, "checkout": checkout, "currency": "USD",
        "guestNationality": country or "US",
        "occupancies": [{"adults": adults, "children": []}],
        "cityName": city, "countryCode": country or "US",
    }
    try:
        async with httpx.AsyncClient(timeout=45) as c:
            resp = await c.post(f"{DATA_URL}/hotels/rates", headers=_headers(), json=body)
        resp.raise_for_status()
        data = resp.json()
    except Exception as e:
        logger.exception("liteapi search failed")
        raise HTTPException(502, f"Live hotel search failed: {e}")

    meta = {h["id"]: h for h in data.get("hotels", [])}
    # nights
    try:
        d1 = datetime.fromisoformat(checkin); d2 = datetime.fromisoformat(checkout)
        nights = max(1, (d2 - d1).days)
    except Exception:
        nights = 1

    results = []
    for entry in data.get("data", []):
        m = meta.get(entry["hotelId"])
        if not m:
            continue
        best = None
        for rt in entry.get("roomTypes", []):
            for r in rt.get("rates", []):
                try:
                    amt = r["retailRate"]["total"][0]["amount"]
                except Exception:
                    continue
                if best is None or amt < best["net"]:
                    best = {"net": amt, "offer": rt["offerId"], "room": r.get("name", "Room"), "board": r.get("boardName", "")}
        if not best:
            continue
        net = round(best["net"], 2)
        guest = round(net * MARKUP, 2)
        results.append({
            "id": entry["hotelId"],
            "hotel_id": entry["hotelId"],
            "name": m.get("name"),
            "image": m.get("main_photo") or m.get("thumbnail") or "",
            "stars": m.get("stars") or 0,
            "rating": m.get("rating") or 0,
            "reviews": m.get("review_count") or 0,
            "city": m.get("city_name") or city,
            "room": best["room"],
            "board": best["board"],
            "net_price": net,
            "price": guest,
            "nights": nights,
            "you_earn": round(guest - net, 2),
            "currency": "USD",
            "offer_id": best["offer"],
        })
        if len(results) >= limit:
            break
    return {"city": city, "count": len(results), "nights": nights, "results": results}


async def liteapi_prebook(offer_id: str):
    async with httpx.AsyncClient(timeout=45) as c:
        resp = await c.post(f"{BOOK_URL}/rates/prebook", headers=_headers(), json={"offerId": offer_id, "usePaymentSdk": False})
    resp.raise_for_status()
    return resp.json().get("data", {})


async def liteapi_book(prebook_id: str, first: str, last: str, email: str):
    payload = {
        "prebookId": prebook_id,
        "holder": {"firstName": first, "lastName": last, "email": email},
        "guests": [{"occupancyNumber": 1, "firstName": first, "lastName": last, "email": email}],
        "payment": {"method": "ACC_CREDIT_CARD"},
    }
    async with httpx.AsyncClient(timeout=60) as c:
        resp = await c.post(f"{BOOK_URL}/rates/book", headers=_headers(), json=payload)
    resp.raise_for_status()
    return resp.json()


@hotel_router.post("/hotels/reserve")
async def reserve(req: ReserveRequest):
    # Lock the live price with a prebook
    try:
        pre = await liteapi_prebook(req.offer_id)
    except httpx.HTTPStatusError as e:
        raise HTTPException(409, "This rate just expired. Please search again for fresh prices.")
    prebook_id = pre.get("prebookId")
    net = round(float(pre.get("price") or 0), 2)
    if not prebook_id or net <= 0:
        raise HTTPException(409, "Could not lock this rate. Please search again.")
    guest_price = round(net * MARKUP, 2)

    booking = {
        "id": str(uuid.uuid4()),
        "type": "hotel",
        "hotel_id": req.hotel_id,
        "hotel_name": req.hotel_name,
        "hotel_image": req.hotel_image,
        "listing_title": req.hotel_name,
        "offer_id": req.offer_id,
        "prebook_id": prebook_id,
        "check_in": req.check_in,
        "check_out": req.check_out,
        "guests": req.adults,
        "guest_first": req.guest_first,
        "guest_last": req.guest_last,
        "guest_name": f"{req.guest_first} {req.guest_last}",
        "guest_email": req.guest_email,
        "net_price": net,
        "total": guest_price,
        "currency": "USD",
        "status": "pending",
        "payment_status": "pending",
        "origin_url": req.origin_url,
        "created_at": _now(),
    }
    await _db.bookings.insert_one(dict(booking))

    cents = int(round(guest_price * 100))
    session = stripe.checkout.Session.create(
        line_items=[{"price_data": {"currency": "usd", "unit_amount": cents,
                     "product_data": {"name": f"Hotel · {req.hotel_name}"}}, "quantity": 1}],
        mode="payment",
        success_url=f"{req.origin_url}/payment/success?session_id={{CHECKOUT_SESSION_ID}}",
        cancel_url=f"{req.origin_url}/payment/cancel",
        metadata={"booking_id": booking["id"], "type": "hotel"},
    )
    await _db.payment_transactions.insert_one({
        "session_id": session.id, "booking_id": booking["id"],
        "amount": guest_price, "currency": "usd",
        "status": "initiated", "payment_status": "pending",
        "created_at": _now(), "updated_at": _now(),
    })
    return {"checkout_url": session.url, "session_id": session.id, "booking_id": booking["id"]}
