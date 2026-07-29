"""BnB Arbooking — AI Autopilot Booking Engine backend."""
from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request
from fastapi.responses import StreamingResponse
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pymongo import MongoClient
from pydantic import BaseModel, Field, EmailStr, ConfigDict
from typing import List, Optional, Annotated, Any
from datetime import datetime, timezone, date
from pathlib import Path
import os, uuid, logging, bcrypt, jwt, asyncio, json, stripe
from bson import ObjectId

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

# ---------- Mongo ----------
mongo_url = os.environ["MONGO_URL"]
DB_NAME = os.environ["DB_NAME"]
client = AsyncIOMotorClient(mongo_url)
db = client[DB_NAME]

sync_client = MongoClient(mongo_url)
sync_db = sync_client[DB_NAME]
payment_transactions = sync_db["payment_transactions"]

# ---------- Stripe ----------
stripe.api_key = os.environ.get("STRIPE_SECRET_KEY") or "sk_test_emergent"
STRIPE_WEBHOOK_SECRET = os.environ.get("STRIPE_WEBHOOK_SECRET", "")
STRIPE_PUBLISHABLE_KEY = os.environ.get("STRIPE_PUBLISHABLE_KEY", "")

# ---------- Auth ----------
JWT_SECRET = os.environ.get("JWT_SECRET", "dev_secret")
JWT_ALG = "HS256"
security = HTTPBearer(auto_error=False)

# ---------- App ----------
app = FastAPI(title="BnB Arbooking API")
api = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("bnbarbooking")


# ---------- Models ----------
def _oid() -> str:
    return str(uuid.uuid4())


class User(BaseModel):
    id: str = Field(default_factory=_oid)
    email: EmailStr
    name: str
    password_hash: str
    role: str = "user"  # user | admin
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class UserRegister(BaseModel):
    email: EmailStr
    name: str
    password: str


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class Property(BaseModel):
    id: str = Field(default_factory=_oid)
    title: str
    slug: str
    location: str
    country: str
    description: str
    price_per_night: float
    currency: str = "usd"
    bedrooms: int = 1
    bathrooms: int = 1
    max_guests: int = 2
    amenities: List[str] = []
    images: List[str] = []
    hero_image: str
    rating: float = 4.9
    reviews_count: int = 0
    featured: bool = False
    tag: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class PropertyCreate(BaseModel):
    title: str
    location: str
    country: str
    description: str
    price_per_night: float
    bedrooms: int = 1
    bathrooms: int = 1
    max_guests: int = 2
    amenities: List[str] = []
    images: List[str] = []
    hero_image: str
    featured: bool = False
    tag: Optional[str] = None


class Booking(BaseModel):
    id: str = Field(default_factory=_oid)
    property_id: str
    property_title: str
    user_id: Optional[str] = None
    guest_name: str
    guest_email: EmailStr
    check_in: str
    check_out: str
    guests: int = 1
    nights: int
    total_amount: float
    currency: str = "usd"
    status: str = "pending"  # pending | confirmed | cancelled
    session_id: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class BookingCreate(BaseModel):
    property_id: str
    guest_name: str
    guest_email: EmailStr
    check_in: str
    check_out: str
    guests: int = 1
    origin_url: str


class ChatMessage(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    session_id: str
    message: str


# ---------- Helpers ----------
def hash_pw(pw: str) -> str:
    return bcrypt.hashpw(pw.encode(), bcrypt.gensalt()).decode()


def check_pw(pw: str, hashed: str) -> bool:
    return bcrypt.checkpw(pw.encode(), hashed.encode())


def make_token(user: dict) -> str:
    payload = {"sub": user["id"], "email": user["email"], "role": user.get("role", "user")}
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALG)


async def current_user(creds: Optional[HTTPAuthorizationCredentials] = Depends(security)):
    if not creds:
        return None
    try:
        payload = jwt.decode(creds.credentials, JWT_SECRET, algorithms=[JWT_ALG])
        u = await db.users.find_one({"id": payload["sub"]}, {"_id": 0, "password_hash": 0})
        return u
    except Exception:
        return None


async def require_admin(user=Depends(current_user)):
    if not user or user.get("role") != "admin":
        raise HTTPException(403, "Admin required")
    return user


def clean_doc(d: dict) -> dict:
    d = dict(d)
    d.pop("_id", None)
    return d


def nights_between(ci: str, co: str) -> int:
    a = datetime.fromisoformat(ci).date()
    b = datetime.fromisoformat(co).date()
    return max(1, (b - a).days)


# ---------- Auth routes ----------
@api.post("/auth/register")
async def register(payload: UserRegister):
    existing = await db.users.find_one({"email": payload.email})
    if existing:
        raise HTTPException(400, "Email already registered")
    u = User(email=payload.email, name=payload.name, password_hash=hash_pw(payload.password))
    doc = u.model_dump()
    doc["created_at"] = doc["created_at"].isoformat()
    await db.users.insert_one(doc)
    token = make_token(doc)
    return {"token": token, "user": {"id": u.id, "email": u.email, "name": u.name, "role": u.role}}


@api.post("/auth/login")
async def login(payload: UserLogin):
    u = await db.users.find_one({"email": payload.email})
    if not u or not check_pw(payload.password, u["password_hash"]):
        raise HTTPException(401, "Invalid credentials")
    token = make_token(u)
    return {"token": token, "user": {"id": u["id"], "email": u["email"], "name": u["name"], "role": u.get("role", "user")}}


@api.get("/auth/me")
async def me(user=Depends(current_user)):
    if not user:
        raise HTTPException(401, "Not authenticated")
    return user


# ---------- Properties ----------
@api.get("/properties")
async def list_properties(q: Optional[str] = None, location: Optional[str] = None, guests: Optional[int] = None, featured: Optional[bool] = None):
    query: dict = {}
    if q:
        query["$or"] = [{"title": {"$regex": q, "$options": "i"}}, {"location": {"$regex": q, "$options": "i"}}, {"country": {"$regex": q, "$options": "i"}}]
    if location:
        query["location"] = {"$regex": location, "$options": "i"}
    if guests:
        query["max_guests"] = {"$gte": guests}
    if featured is not None:
        query["featured"] = featured
    items = await db.properties.find(query, {"_id": 0}).to_list(200)
    return items


@api.get("/properties/{property_id}")
async def get_property(property_id: str):
    p = await db.properties.find_one({"id": property_id}, {"_id": 0})
    if not p:
        raise HTTPException(404, "Property not found")
    return p


@api.post("/properties")
async def create_property(payload: PropertyCreate, admin=Depends(require_admin)):
    slug = payload.title.lower().replace(" ", "-")[:60]
    p = Property(**payload.model_dump(), slug=slug)
    doc = p.model_dump()
    doc["created_at"] = doc["created_at"].isoformat()
    await db.properties.insert_one(doc)
    return clean_doc(doc)


@api.put("/properties/{property_id}")
async def update_property(property_id: str, payload: PropertyCreate, admin=Depends(require_admin)):
    r = await db.properties.update_one({"id": property_id}, {"$set": payload.model_dump()})
    if r.matched_count == 0:
        raise HTTPException(404, "Property not found")
    return {"ok": True}


@api.delete("/properties/{property_id}")
async def delete_property(property_id: str, admin=Depends(require_admin)):
    await db.properties.delete_one({"id": property_id})
    return {"ok": True}


# ---------- Bookings ----------
@api.post("/bookings/checkout")
async def create_booking_checkout(payload: BookingCreate, user=Depends(current_user)):
    prop = await db.properties.find_one({"id": payload.property_id}, {"_id": 0})
    if not prop:
        raise HTTPException(404, "Property not found")
    nights = nights_between(payload.check_in, payload.check_out)
    total = float(prop["price_per_night"]) * nights
    booking = Booking(
        property_id=prop["id"],
        property_title=prop["title"],
        user_id=(user or {}).get("id"),
        guest_name=payload.guest_name,
        guest_email=payload.guest_email,
        check_in=payload.check_in,
        check_out=payload.check_out,
        guests=payload.guests,
        nights=nights,
        total_amount=total,
    )

    # Stripe Checkout (dynamic amount, one-time payment)
    origin = payload.origin_url.rstrip("/")
    session = stripe.checkout.Session.create(
        line_items=[{
            "price_data": {
                "currency": prop.get("currency", "usd"),
                "product_data": {"name": f"{prop['title']} · {nights} night(s)"},
                "unit_amount": int(round(total * 100)),
            },
            "quantity": 1,
        }],
        mode="payment",
        success_url=f"{origin}/booking/success?session_id={{CHECKOUT_SESSION_ID}}",
        cancel_url=f"{origin}/property/{prop['id']}",
        metadata={"booking_id": booking.id, "property_id": prop["id"], "guest_email": payload.guest_email},
    )
    booking.session_id = session.id
    doc = booking.model_dump()
    doc["created_at"] = doc["created_at"].isoformat()
    await db.bookings.insert_one(doc)

    payment_transactions.insert_one({
        "session_id": session.id,
        "user_id": booking.user_id,
        "booking_id": booking.id,
        "amount": total,
        "currency": prop.get("currency", "usd"),
        "status": "initiated",
        "payment_status": "pending",
        "created_at": datetime.now(timezone.utc),
        "updated_at": datetime.now(timezone.utc),
    })
    return {"checkout_url": session.url, "session_id": session.id, "booking_id": booking.id, "total": total, "nights": nights}


@api.get("/payments/status/{session_id}")
async def payment_status(session_id: str):
    record = payment_transactions.find_one({"session_id": session_id})
    if not record:
        raise HTTPException(404, "Transaction not found")
    if record.get("payment_status") != "paid":
        try:
            s = stripe.checkout.Session.retrieve(session_id)
            if s.payment_status == "paid" or s.status == "complete":
                payment_transactions.update_one(
                    {"session_id": session_id, "payment_status": {"$ne": "paid"}},
                    {"$set": {"status": "completed", "payment_status": "paid",
                              "stripe_payment_intent_id": s.payment_intent,
                              "updated_at": datetime.now(timezone.utc)}},
                )
                await db.bookings.update_one({"session_id": session_id}, {"$set": {"status": "confirmed"}})
                record = payment_transactions.find_one({"session_id": session_id})
        except stripe.error.StripeError:
            pass
    return {"session_id": record["session_id"], "status": record["status"], "payment_status": record["payment_status"]}


@api.post("/stripe/webhook")
async def stripe_webhook(request: Request):
    payload = await request.body()
    sig = request.headers.get("stripe-signature", "")
    try:
        event = stripe.Webhook.construct_event(payload, sig, STRIPE_WEBHOOK_SECRET)
    except Exception:
        raise HTTPException(400, "Invalid signature")
    obj, t = event["data"]["object"], event["type"]
    if t == "checkout.session.completed":
        payment_transactions.update_one(
            {"session_id": obj["id"], "payment_status": {"$ne": "paid"}},
            {"$set": {"status": "completed", "payment_status": obj.get("payment_status", "paid"),
                      "stripe_payment_intent_id": obj.get("payment_intent"),
                      "updated_at": datetime.now(timezone.utc)}},
        )
        await db.bookings.update_one({"session_id": obj["id"]}, {"$set": {"status": "confirmed"}})
    return {"status": "ok"}


@api.get("/bookings/my")
async def my_bookings(user=Depends(current_user)):
    if not user:
        raise HTTPException(401, "Login required")
    items = await db.bookings.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(100)
    return items


@api.get("/bookings")
async def all_bookings(admin=Depends(require_admin)):
    items = await db.bookings.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)
    return items


# ---------- AI Concierge (Claude Sonnet 4.6 via Emergent LLM key) ----------
SYSTEM_PROMPT = (
    "You are the AI Autopilot Concierge for BnB Arbooking — a luxury vacation rental and travel meta-search platform. "
    "You help guests discover properties, plan itineraries, compare flights/hotels/cars, and complete bookings. "
    "Be warm, concise, and editorial. Ask clarifying questions when useful. Suggest destinations, dates, and budget tiers. "
    "When users are ready to book, direct them to the property page or the Travel tab (Flights/Hotels/Cars)."
)


@api.post("/chat/stream")
async def chat_stream(req: ChatRequest):
    # Persist user turn
    await db.chat_messages.insert_one({
        "session_id": req.session_id, "role": "user", "content": req.message,
        "ts": datetime.now(timezone.utc).isoformat(),
    })

    async def event_gen():
        try:
            from emergentintegrations.llm.chat import LlmChat, UserMessage, TextDelta, StreamDone
        except Exception as e:
            yield f"data: {json.dumps({'error': f'LLM lib error: {e}'})}\n\n"
            yield "data: [DONE]\n\n"
            return
        chat = LlmChat(
            api_key=os.environ["EMERGENT_LLM_KEY"],
            session_id=req.session_id,
            system_message=SYSTEM_PROMPT,
        ).with_model("anthropic", "claude-sonnet-4-6")
        full = ""
        try:
            async for ev in chat.stream_message(UserMessage(text=req.message)):
                if isinstance(ev, TextDelta):
                    full += ev.content
                    yield f"data: {json.dumps({'delta': ev.content})}\n\n"
                elif isinstance(ev, StreamDone):
                    break
        except Exception as e:
            yield f"data: {json.dumps({'error': str(e)})}\n\n"
        # Persist assistant turn
        await db.chat_messages.insert_one({
            "session_id": req.session_id, "role": "assistant", "content": full,
            "ts": datetime.now(timezone.utc).isoformat(),
        })
        yield "data: [DONE]\n\n"

    return StreamingResponse(event_gen(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


@api.get("/chat/history/{session_id}")
async def chat_history(session_id: str):
    items = await db.chat_messages.find({"session_id": session_id}, {"_id": 0}).sort("ts", 1).to_list(200)
    return items


# ---------- Travelpayouts config ----------
@api.get("/travel/config")
async def travel_config():
    return {
        "marker": os.environ.get("TRAVELPAYOUTS_MARKER", ""),
        "token": os.environ.get("TRAVELPAYOUTS_TOKEN", ""),
        "affiliate_dashboard_url": "https://www.travelpayouts.com/",
    }


# ---------- Admin metrics ----------
@api.get("/admin/metrics")
async def admin_metrics(admin=Depends(require_admin)):
    total_props = await db.properties.count_documents({})
    total_bookings = await db.bookings.count_documents({})
    confirmed = await db.bookings.count_documents({"status": "confirmed"})
    revenue_docs = await db.bookings.find({"status": "confirmed"}, {"total_amount": 1, "_id": 0}).to_list(1000)
    revenue = sum(d.get("total_amount", 0) for d in revenue_docs)
    return {"properties": total_props, "bookings": total_bookings, "confirmed": confirmed, "revenue": revenue}


# ---------- Seed ----------
async def seed_data():
    if await db.users.count_documents({"role": "admin"}) == 0:
        admin = User(email="admin@bnbarbooking.com", name="Admin", password_hash=hash_pw("admin1234"), role="admin")
        d = admin.model_dump()
        d["created_at"] = d["created_at"].isoformat()
        await db.users.insert_one(d)
        logger.info("Seeded admin user")

    if await db.properties.count_documents({}) == 0:
        seed = [
            {
                "title": "Cliffside Infinity Villa",
                "location": "Uluwatu, Bali",
                "country": "Indonesia",
                "description": "Sun-bleached limestone, honed teak, and an infinity pool that dissolves into the Indian Ocean. Full staff, chef on request.",
                "price_per_night": 620.0,
                "bedrooms": 4, "bathrooms": 4, "max_guests": 8,
                "amenities": ["Infinity Pool", "Private Chef", "Ocean View", "Yoga Deck", "Fast Wifi", "Airport Transfer"],
                "hero_image": "https://images.pexels.com/photos/35043038/pexels-photo-35043038.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
                "images": [
                    "https://images.pexels.com/photos/35043038/pexels-photo-35043038.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
                    "https://images.unsplash.com/photo-1706043890009-9aae000532cd?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NTY2Njl8MHwxfHNlYXJjaHwzfHxsdXh1cnklMjB2YWNhdGlvbiUyMHJlbnRhbCUyMG1vZGVybiUyMGFyY2hpdGVjdHVyZXxlbnwwfHx8fDE3ODUwNTAwNTJ8MA&ixlib=rb-4.1.0&q=85",
                ],
                "featured": True, "tag": "Editor's Pick", "rating": 4.97, "reviews_count": 284,
            },
            {
                "title": "Midcentury LA Retreat",
                "location": "Hollywood Hills, Los Angeles",
                "country": "USA",
                "description": "1962 architectural gem restored with Danish oak and travertine. Sunset-facing terrace, vinyl library, black-bottom pool.",
                "price_per_night": 890.0,
                "bedrooms": 3, "bathrooms": 3, "max_guests": 6,
                "amenities": ["Pool", "Wine Cellar", "City View", "EV Charger", "Home Theater"],
                "hero_image": "https://images.unsplash.com/photo-1706043890009-9aae000532cd?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NTY2Njl8MHwxfHNlYXJjaHwzfHxsdXh1cnklMjB2YWNhdGlvbiUyMHJlbnRhbCUyMG1vZGVybiUyMGFyY2hpdGVjdHVyZXxlbnwwfHx8fDE3ODUwNTAwNTJ8MA&ixlib=rb-4.1.0&q=85",
                "images": ["https://images.unsplash.com/photo-1706043890009-9aae000532cd?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NTY2Njl8MHwxfHNlYXJjaHwzfHxsdXh1cnklMjB2YWNhdGlvbiUyMHJlbnRhbCUyMG1vZGVybiUyMGFyY2hpdGVjdHVyZXxlbnwwfHx8fDE3ODUwNTAwNTJ8MA&ixlib=rb-4.1.0&q=85"],
                "featured": True, "tag": "Design Icon", "rating": 4.92, "reviews_count": 168,
            },
            {
                "title": "Dusk Modernist Estate",
                "location": "Palm Springs, California",
                "country": "USA",
                "description": "Blackened steel meets warm brass and desert stone. Heated saltwater pool, outdoor fireplace, unobstructed San Jacinto views.",
                "price_per_night": 540.0,
                "bedrooms": 4, "bathrooms": 3, "max_guests": 8,
                "amenities": ["Pool", "Hot Tub", "Fire Pit", "Sonos", "Outdoor Kitchen"],
                "hero_image": "https://images.unsplash.com/photo-1757356657991-c3fd6e2e812e?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NTY2Njl8MHwxfHNlYXJjaHw0fHxsdXh1cnklMjB2YWNhdGlvbiUyMHJlbnRhbCUyMG1vZGVybiUyMGFyY2hpdGVjdHVyZXxlbnwwfHx8fDE3ODUwNTAwNTJ8MA&ixlib=rb-4.1.0&q=85",
                "images": ["https://images.unsplash.com/photo-1757356657991-c3fd6e2e812e?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NTY2Njl8MHwxfHNlYXJjaHw0fHxsdXh1cnklMjB2YWNhdGlvbiUyMHJlbnRhbCUyMG1vZGVybiUyMGFyY2hpdGVjdHVyZXxlbnwwfHx8fDE3ODUwNTAwNTJ8MA&ixlib=rb-4.1.0&q=85"],
                "featured": True, "tag": "New", "rating": 4.88, "reviews_count": 92,
            },
            {
                "title": "Cabo Ocean Villas",
                "location": "Cabo San Lucas",
                "country": "Mexico",
                "description": "Three-villa compound perched over the Sea of Cortez. Private beach access, sunrise yoga, in-house sommelier.",
                "price_per_night": 1200.0,
                "bedrooms": 6, "bathrooms": 6, "max_guests": 12,
                "amenities": ["Beach Access", "Private Chef", "Sommelier", "Concierge", "Boat Charter"],
                "hero_image": "https://images.pexels.com/photos/13201411/pexels-photo-13201411.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
                "images": ["https://images.pexels.com/photos/13201411/pexels-photo-13201411.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940"],
                "featured": True, "tag": "Signature", "rating": 4.99, "reviews_count": 341,
            },
            {
                "title": "Nordic Fjord Cabin",
                "location": "Bergen",
                "country": "Norway",
                "description": "Blackened larch cabin nested above a still fjord. Wood-fired sauna, cold plunge, cast-iron kitchen.",
                "price_per_night": 340.0,
                "bedrooms": 2, "bathrooms": 1, "max_guests": 4,
                "amenities": ["Sauna", "Cold Plunge", "Fireplace", "Kayak", "Aurora View"],
                "hero_image": "https://images.unsplash.com/photo-1449158743715-0a90ebb6d2d8?auto=format&fit=crop&w=1400&q=80",
                "images": ["https://images.unsplash.com/photo-1449158743715-0a90ebb6d2d8?auto=format&fit=crop&w=1400&q=80"],
                "featured": False, "tag": "Off-grid", "rating": 4.85, "reviews_count": 62,
            },
            {
                "title": "Kyoto Machiya Townhouse",
                "location": "Gion, Kyoto",
                "country": "Japan",
                "description": "Restored 1920s machiya on a lantern-lit alley. Tatami rooms, cedar ofuro, private garden.",
                "price_per_night": 420.0,
                "bedrooms": 2, "bathrooms": 2, "max_guests": 4,
                "amenities": ["Onsen", "Zen Garden", "Tea Service", "Bicycle", "Concierge"],
                "hero_image": "https://images.unsplash.com/photo-1528360983277-13d401cdc186?auto=format&fit=crop&w=1400&q=80",
                "images": ["https://images.unsplash.com/photo-1528360983277-13d401cdc186?auto=format&fit=crop&w=1400&q=80"],
                "featured": False, "tag": "Cultural", "rating": 4.94, "reviews_count": 118,
            },
        ]
        for s in seed:
            p = Property(**s, slug=s["title"].lower().replace(" ", "-"))
            d = p.model_dump()
            d["created_at"] = d["created_at"].isoformat()
            await db.properties.insert_one(d)
        logger.info("Seeded properties")


@app.on_event("startup")
async def _startup():
    await seed_data()


@app.on_event("shutdown")
async def _shutdown():
    client.close()


app.include_router(api)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)
