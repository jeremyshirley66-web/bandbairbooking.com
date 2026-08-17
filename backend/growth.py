"""Growth features: referrals, blog/SEO guides (AI-generated), newsletter capture."""
import os, uuid, hashlib, logging, re, json, secrets
from datetime import datetime, timezone
from fastapi import APIRouter, HTTPException, Request, BackgroundTasks
from pydantic import BaseModel
from motor.motor_asyncio import AsyncIOMotorClient

logger = logging.getLogger(__name__)
growth_router = APIRouter(prefix="/api")
_db = AsyncIOMotorClient(os.environ["MONGO_URL"])[os.environ["DB_NAME"]]
EMERGENT_LLM_KEY = os.environ.get("EMERGENT_LLM_KEY")
WEBHOOK_CRON_SECRET = os.environ.get("WEBHOOK_CRON_SECRET", "")


def _now():
    return datetime.now(timezone.utc).isoformat()


def _slug(t):
    return re.sub(r"[^a-z0-9]+", "-", (t or "").lower()).strip("-")[:60] or uuid.uuid4().hex[:8]


# ---------------- Referrals ----------------
class RefReq(BaseModel):
    email: str


def _code_for(email):
    h = hashlib.sha1(email.strip().lower().encode()).hexdigest()[:6].upper()
    return f"BND{h}"


@growth_router.post("/referral/generate")
async def ref_generate(req: RefReq):
    if "@" not in req.email:
        raise HTTPException(400, "Valid email required")
    code = _code_for(req.email)
    doc = await _db.referrals.find_one({"code": code}, {"_id": 0})
    if not doc:
        doc = {"code": code, "email": req.email.strip().lower(), "referred_count": 0, "reward_per": 25, "created_at": _now()}
        await _db.referrals.insert_one(dict(doc))
    return {"code": code, "referred_count": doc["referred_count"], "reward_per": doc.get("reward_per", 25),
            "earned": doc["referred_count"] * doc.get("reward_per", 25)}


@growth_router.get("/referral/{code}")
async def ref_get(code: str):
    doc = await _db.referrals.find_one({"code": code.upper()}, {"_id": 0})
    return {"valid": bool(doc), "discount": 10}


@growth_router.post("/referral/{code}/complete")
async def ref_complete(code: str):
    r = await _db.referrals.update_one({"code": code.upper()}, {"$inc": {"referred_count": 1}})
    return {"ok": r.modified_count > 0}


@growth_router.get("/referral-stats")
async def ref_stats():
    docs = await _db.referrals.find({}, {"_id": 0}).sort("referred_count", -1).to_list(2000)
    total = sum(d.get("referred_count", 0) for d in docs)

    def mask(e):
        n, _, dom = (e or "").partition("@")
        return (n[:2] + "***@" + dom) if n and dom else (e or "guest")

    top = [{"email": mask(d.get("email")), "count": d.get("referred_count", 0),
            "earned": d.get("referred_count", 0) * d.get("reward_per", 25)}
           for d in docs[:6] if d.get("referred_count", 0) > 0]
    return {"referrers": len(docs), "total_referred": total, "payout_est": round(total * 25, 2), "top": top}


# ---------------- Blog / SEO guides ----------------
BLOG_SEED = [
    {"title": "10 Underrated Cities for a 2026 Getaway",
     "excerpt": "Skip the crowds — these rising destinations deliver luxury for less.",
     "cover": "https://images.unsplash.com/photo-1571003123894-1f0594d2b5d9?q=85&w=1200",
     "body": "<h2>Travel smarter in 2026</h2><p>The best trips aren't always the obvious ones. From misty alpine villages to sun-soaked coastal towns, here are ten under-the-radar cities where your money goes further and the experiences feel richer.</p><ul><li>Porto, Portugal — riverside charm and world-class food</li><li>Kotor, Montenegro — a fjord-like bay without the crowds</li><li>Kanazawa, Japan — gardens, geisha districts and calm</li><li>Ljubljana, Slovenia — Europe's greenest capital</li><li>Oaxaca, Mexico — culture, mezcal and markets</li></ul><p>Search live rates on BandbAir and let Ava, your AI concierge, build the perfect itinerary.</p>"},
    {"title": "How AI Is Changing the Way We Book Hotels",
     "excerpt": "From instant price checks to concierge chat, AI booking is here.",
     "cover": "https://images.unsplash.com/photo-1638985787285-46f05ff063f2?q=85&w=1200",
     "body": "<h2>The autopilot era of travel</h2><p>Booking a trip used to mean a dozen open tabs. Today an AI concierge can compare live rates, suggest stays that match your vibe, and lock in the best price in seconds.</p><p>BandbAir combines real-time hotel inventory with an AI concierge and handpicked homes, so you get the widest choice and the smartest recommendations in one place.</p>"},
    {"title": "Host Smarter: AI Listings That Book Themselves",
     "excerpt": "Write once, earn always — how AI descriptions boost bookings.",
     "cover": "https://images.pexels.com/photos/6585598/pexels-photo-6585598.jpeg?w=1200",
     "body": "<h2>Turn a spare room into steady income</h2><p>Great listings sell the feeling of a stay. BandbAir's AI writes vivid descriptions and suggests nightly pricing based on your property and location — then keeps your calendar in sync across channels so you never double book.</p><p>List in minutes and let SmartMoney track every payout.</p>"},
]


class BlogGen(BaseModel):
    topic: str


class BlogCreate(BaseModel):
    title: str
    excerpt: str = ""
    body: str
    cover: str = ""


async def _seed_blog():
    if await _db.posts.count_documents({}) == 0:
        for p in BLOG_SEED:
            await _db.posts.insert_one({"id": str(uuid.uuid4()), "slug": _slug(p["title"]),
                                        "published": True, "author": "BandbAir", "created_at": _now(), **p})


@growth_router.get("/blog")
async def blog_list():
    await _seed_blog()
    return await _db.posts.find({"published": True}, {"_id": 0, "body": 0}).sort("created_at", -1).to_list(100)


@growth_router.get("/blog/{slug}")
async def blog_get(slug: str):
    doc = await _db.posts.find_one({"slug": slug}, {"_id": 0})
    if not doc:
        raise HTTPException(404, "Post not found")
    return doc


@growth_router.post("/blog")
async def blog_create(req: BlogCreate):
    doc = {"id": str(uuid.uuid4()), "slug": _slug(req.title), "published": True, "author": "BandbAir",
           "created_at": _now(), "title": req.title, "excerpt": req.excerpt, "body": req.body,
           "cover": req.cover or BLOG_SEED[0]["cover"]}
    await _db.posts.insert_one(dict(doc))
    return doc


@growth_router.post("/blog/generate")
async def blog_generate(req: BlogGen):
    from emergentintegrations.llm.chat import LlmChat, UserMessage
    system = ("You are BandbAir's travel content writer. Given a topic, return STRICT JSON with keys "
              "'title', 'excerpt' (1 sentence), 'body' (a 500-700 word SEO article in simple HTML using "
              "<h2>, <p>, <ul><li>). Return ONLY the JSON, no markdown fences.")
    chat = LlmChat(api_key=EMERGENT_LLM_KEY, session_id=f"blog-{uuid.uuid4()}", system_message=system).with_model("openai", "gpt-5.4")
    resp = await chat.send_message(UserMessage(text=f"Topic: {req.topic}"))
    t = resp.strip()
    if t.startswith("```"):
        t = t.split("```")[1].replace("json", "", 1).strip()
    try:
        data = json.loads(t)
    except Exception:
        data = {"title": req.topic, "excerpt": "", "body": f"<p>{t}</p>"}
    doc = {"id": str(uuid.uuid4()), "slug": _slug(data.get("title", req.topic)), "published": True,
           "author": "BandbAir", "created_at": _now(), "title": data.get("title", req.topic),
           "excerpt": data.get("excerpt", ""), "body": data.get("body", ""), "cover": BLOG_SEED[0]["cover"]}
    await _db.posts.insert_one(dict(doc))
    return doc


# ---------------- Weekly auto-published guide (cron) ----------------
WEEKLY_TOPICS = [
    "Best budget-friendly beach towns to visit in 2026",
    "How to use an AI concierge to plan the perfect trip",
    "7 stunning cabin getaways for a digital-detox weekend",
    "Underrated European cities that beat the tourist crowds",
    "Smart packing and booking tips to save money on hotels",
    "Family-friendly stays: how to book the perfect group trip",
    "Luxury on a budget: scoring 5-star hotels for less",
    "Off-season travel: where to go each month of the year",
]


async def _generate_weekly_guide():
    week = datetime.now(timezone.utc).isocalendar()[1]
    topic = WEEKLY_TOPICS[week % len(WEEKLY_TOPICS)]
    try:
        await blog_generate(BlogGen(topic=topic))
        logger.info("weekly guide auto-published: %s", topic)
    except Exception:
        logger.exception("weekly guide generation failed")


@growth_router.post("/cron/weekly-guide")
async def cron_weekly_guide(request: Request, background: BackgroundTasks):
    # Cron endpoints must ack 2xx immediately; enqueue/background the actual work.
    auth = request.headers.get("authorization", "")
    token = auth[7:] if auth.lower().startswith("bearer ") else ""
    if not WEBHOOK_CRON_SECRET or not secrets.compare_digest(token, WEBHOOK_CRON_SECRET):
        raise HTTPException(401, "Unauthorized")
    background.add_task(_generate_weekly_guide)
    return {"accepted": True}


# ---------------- Newsletter capture (no blasts per anti-spam policy) ----------------
class SubReq(BaseModel):
    email: str


@growth_router.post("/subscribe")
async def subscribe(req: SubReq):
    if "@" not in req.email:
        raise HTTPException(400, "Valid email required")
    e = req.email.strip().lower()
    await _db.subscribers.update_one({"email": e}, {"$setOnInsert": {"email": e, "created_at": _now()}}, upsert=True)
    return {"subscribed": True}


@growth_router.get("/subscribe/count")
async def sub_count():
    return {"count": await _db.subscribers.count_documents({})}
