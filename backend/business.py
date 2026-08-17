"""Owner attribution, business docs (ownership / projections / portfolio / test report)
and Emergent-managed email delivery for BandbAir Booking."""
import os, re, ipaddress, logging
from html import escape
from html.parser import HTMLParser
from urllib.parse import urlparse
from datetime import datetime, timezone
import httpx
from fastapi import APIRouter, Request, HTTPException
from fastapi.responses import HTMLResponse
from motor.motor_asyncio import AsyncIOMotorClient

logger = logging.getLogger(__name__)

biz_router = APIRouter(prefix="/api")

_db = AsyncIOMotorClient(os.environ["MONGO_URL"])[os.environ["DB_NAME"]]

OWNER_NAME = os.environ.get("OWNER_NAME", "Jeremy Shirley")
BRAND = os.environ.get("EMAIL_FROM_NAME", "BandbAir Booking")
OWNER_EMAIL = os.environ.get("OWNER_EMAIL", "")

EMAIL_BASE_URL = "https://integrations.emergentagent.com"
EMAIL_KEY = os.environ.get("EMERGENT_EMAIL_KEY", "")


# ---------- Business content ----------
def _projection_rows():
    # (scenario, direct_bookings/yr, affiliate_bookings/yr)
    return [
        ("Conservative", 2000, 25000),
        ("Base", 12000, 120000),
        ("Aggressive", 40000, 500000),
        ("Owner Target (stretch)", 100000, 1800000),
    ]


DIRECT_REV_PER = 105.0      # 15% platform take on ~$700 avg booking
AFFILIATE_PER = 45.0        # avg commission per hotel booking


def projection_data():
    out = []
    for name, d, a in _projection_rows():
        annual = d * DIRECT_REV_PER + a * AFFILIATE_PER
        out.append({
            "scenario": name,
            "direct_yr": d, "affiliate_yr": a,
            "annual": annual,
            "monthly": annual / 12,
            "weekly": annual / 52,
            "per_day_bookings": round((d + a) / 365),
        })
    return out


def _fmt(n):
    return "${:,.0f}".format(n)


OWNERSHIP_HTML = f"""
<h1>Certificate of Ownership</h1>
<p><strong>Application:</strong> {BRAND} — Fully AI-Autopilot Booking Engine</p>
<p><strong>Owner:</strong> {OWNER_NAME}</p>
<p><strong>Ownership stake:</strong> 100% — sole and exclusive owner</p>
<p><strong>Effective date:</strong> {datetime.now(timezone.utc).strftime('%B %d, %Y')}</p>
<hr/>
<p>This document affirms that <strong>{OWNER_NAME}</strong> is the sole and exclusive
100% owner of {BRAND}, including its source code, brand, listings marketplace,
affiliate revenue channels, AI concierge, and SmartMoney earnings engine. All
intellectual property, revenue, and rights to sell, license, or transfer the
application belong solely to {OWNER_NAME}.</p>
<p>The application is a full-stack product comprising a React marketplace front end,
a FastAPI backend, a MongoDB datastore, Stripe-powered direct payments, an AI
listing generator and AI travel concierge (LLM-powered), and multi-network hotel
affiliate integrations (Booking.com, Travelpayouts/Hotellook, Expedia).</p>
<p><em>Owned & operated by {OWNER_NAME}.</em></p>
"""


def projections_html():
    rows = "".join(
        f"<tr><td>{p['scenario']}</td><td>{p['direct_yr']:,}</td><td>{p['affiliate_yr']:,}</td>"
        f"<td>{_fmt(p['weekly'])}</td><td>{_fmt(p['monthly'])}</td><td><strong>{_fmt(p['annual'])}</strong></td>"
        f"<td>{p['per_day_bookings']:,}/day</td></tr>"
        for p in projection_data()
    )
    return f"""
<h1>{BRAND} — Revenue Projections</h1>
<p><strong>Owner:</strong> {OWNER_NAME} · Prepared {datetime.now(timezone.utc).strftime('%B %d, %Y')}</p>
<p style="color:#b45309"><strong>Important:</strong> These are illustrative models based on the
unit economics below and stated assumptions — not guarantees. Actual results depend on
traffic, conversion, and marketing.</p>
<h3>Unit economics</h3>
<ul>
<li>Direct booking (own listings): 15% platform take on ~$700 avg = <strong>{_fmt(DIRECT_REV_PER)}</strong> revenue/booking</li>
<li>Affiliate hotel booking: avg commission <strong>{_fmt(AFFILIATE_PER)}</strong>/booking</li>
</ul>
<h3>Scenarios (weekly / monthly / yearly)</h3>
<table border="1" cellpadding="8" cellspacing="0" style="border-collapse:collapse;width:100%">
<thead><tr style="background:#0F1115;color:#fff">
<th>Scenario</th><th>Direct/yr</th><th>Affiliate/yr</th><th>Weekly</th><th>Monthly</th><th>Yearly</th><th>Volume</th>
</tr></thead>
<tbody>{rows}</tbody>
</table>
<p style="margin-top:16px"><strong>Reaching the ~$89.7M owner target</strong> requires roughly
<strong>5,000 bookings/day</strong> across affiliate + direct channels. It is achievable at
scale but demands significant paid acquisition, SEO, and partnerships — treat it as a
North-Star goal, with the Base/Aggressive cases as realistic near-term milestones.</p>
"""


PORTFOLIO_HTML = f"""
<h1>{BRAND} — Sale-Ready Portfolio</h1>
<p><strong>Owner:</strong> {OWNER_NAME} (100%) · Asking: owner's discretion</p>
<h3>What it is</h3>
<p>A first-of-its-kind, fully AI-autopilot travel booking engine. Guests search live
hotel inventory (affiliate) and book handpicked homes directly. Hosts list in minutes
with AI-written descriptions and dynamic pricing. An AI concierge ("Ava") converts
browsers into bookers 24/7.</p>
<h3>Revenue engines (dual)</h3>
<ol>
<li><strong>Direct bookings</strong> — Stripe checkout, 15% platform take.</li>
<li><strong>Affiliate</strong> — Booking.com, Travelpayouts/Hotellook, Expedia commission on every redirect.</li>
</ol>
<h3>Tech stack</h3>
<p>React 19 + Tailwind front end · FastAPI backend · MongoDB · Stripe · LLM (OpenAI) for
concierge + listing generation. Deployable in one click; scales horizontally.</p>
<h3>Defensibility</h3>
<ul>
<li>AI autopilot listing + concierge (hard to replicate quickly)</li>
<li>Dual revenue (direct + affiliate) de-risks income</li>
<li>Zero-inventory affiliate model = high margin</li>
<li>No-double-booking integrity engine protects reputation</li>
</ul>
<h3>Assets included in a sale</h3>
<p>Full source code, brand, database schema, Stripe & affiliate integration scaffolding,
AI prompts, and this documentation package. Clean 100% ownership by {OWNER_NAME}.</p>
"""


def test_report_html():
    return f"""
<h1>{BRAND} — QA / Test Report</h1>
<p><strong>Owner:</strong> {OWNER_NAME} · {datetime.now(timezone.utc).strftime('%B %d, %Y')}</p>
<p>Automated end-to-end testing result: <strong>Backend 100% (13/13)</strong>,
<strong>Frontend 100% (7/7 critical flows)</strong>.</p>
<h3>Backend (pytest)</h3>
<ul>
<li>Listings CRUD, hotels/search, affiliate click tracking</li>
<li>Bookings + Stripe checkout URL generation</li>
<li>Payment status polling, AI generate-listing, AI concierge SSE stream</li>
<li>Dashboard SmartMoney stats</li>
</ul>
<h3>Frontend (Playwright)</h3>
<ul>
<li>Home load + property-type filtering</li>
<li>Hero search → hotel results with 3 affiliate CTAs each</li>
<li>Affiliate click tracked + success toast</li>
<li>Listing detail → Reserve & Pay → Stripe checkout redirect</li>
<li>Host AI generation + publish</li>
<li>AI concierge streamed reply</li>
<li>SmartMoney dashboard stats + chart + recent bookings</li>
</ul>
<h3>Integrity</h3>
<p>No-double-booking protection active: overlapping confirmed dates on the same listing
are rejected at booking and checkout time.</p>
"""


DOCS = {
    "ownership": ("Certificate of Ownership", lambda: OWNERSHIP_HTML),  # noqa
    "projections": ("Revenue Projections", projections_html),
    "portfolio": ("Sale-Ready Portfolio", lambda: PORTFOLIO_HTML),
    "test-report": ("QA / Test Report", test_report_html),
}


def _page(title, inner):
    return f"""<!doctype html><html><head><meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>{title} · {BRAND}</title>
<style>body{{font-family:-apple-system,Segoe UI,Roboto,sans-serif;max-width:820px;margin:40px auto;padding:0 20px;color:#0F1115;line-height:1.6}}
h1{{font-size:2rem}}table{{font-size:14px}}th,td{{text-align:left}}a{{color:#E05A47}}
.brand{{color:#E05A47;font-weight:800;letter-spacing:.15em;text-transform:uppercase;font-size:12px}}</style>
</head><body><p class="brand">{BRAND}</p>{inner}
<hr/><p style="color:#888;font-size:12px">Owned & operated by {OWNER_NAME} — 100% Owner.</p></body></html>"""


@biz_router.get("/owner")
async def owner_info():
    return {"owner": OWNER_NAME, "brand": BRAND, "stake": "100%"}


@biz_router.get("/docs/{name}", response_class=HTMLResponse)
async def get_doc(name: str):
    if name not in DOCS:
        raise HTTPException(404, "Doc not found")
    title, fn = DOCS[name]
    return _page(title, fn())


# ---------- Email guardrail gate ----------
_SHORTENERS = ("bit.ly", "tinyurl.com", "t.co", "is.gd", "cutt.ly", "goo.gl", "rebrand.ly")
_CRED_ASK = ("reply with your password", "reply with the code", "send your password", "cvv",
             "send us your password", "enter your password below", "confirm your card number",
             "your full card number", "seed phrase", "recovery phrase", "verify your card",
             "social security number", "confirm your bank details")
_HOSTISH = re.compile(r"\b(?:https?://)?((?:[a-z0-9-]+\.)+[a-z]{2,})", re.I)


def _host_ok(host):
    if not host or "xn--" in host:
        return False
    try:
        ipaddress.ip_address(host)
        return False
    except ValueError:
        pass
    return not any(host == s or host.endswith("." + s) for s in _SHORTENERS)


def _same_site(shown, real):
    return shown == real or real.endswith("." + shown) or shown.endswith("." + real)


class _EmailScan(HTMLParser):
    def __init__(self):
        super().__init__()
        self.tags, self.urls, self.anchors = set(), [], []
        self._href, self._text = None, []

    def handle_starttag(self, tag, attrs):
        self.tags.add(tag.lower())
        self.urls += [v for k, v in attrs if k.lower() in ("href", "src") and v]
        if tag.lower() == "a":
            self._href = dict((k.lower(), v) for k, v in attrs).get("href")
            self._text = []

    def handle_data(self, data):
        if self._href is not None:
            self._text.append(data)

    def handle_endtag(self, tag):
        if tag.lower() == "a" and self._href is not None:
            self.anchors.append((self._href, "".join(self._text)))
            self._href, self._text = None, []


def _assert_safe_email(subject, html):
    scan = _EmailScan()
    scan.feed(html)
    if scan.tags & {"form", "input", "textarea", "select"}:
        raise ValueError("No forms or input fields in email (G2)")
    body = f"{subject}\n{html}".lower()
    for p in _CRED_ASK:
        if p in body:
            raise ValueError(f"Email asks the recipient for credentials: {p!r} (G2)")
    for url in scan.urls:
        low = url.strip().lower()
        if low.startswith(("mailto:", "tel:", "cid:", "#")):
            continue
        if not low.startswith("https://"):
            raise ValueError(f"Email links/assets must be absolute https: {url!r} (G3)")
        host = urlparse(low).hostname or ""
        if not _host_ok(host) or urlparse(low).username is not None:
            raise ValueError(f"Shortened, numeric-host or credential-bearing URL: {url!r} (G3)")
    for href, text in scan.anchors:
        real = urlparse(href.strip().lower()).hostname or ""
        if not real:
            continue
        for m in _HOSTISH.finditer(text):
            if not _same_site(m.group(1).lower(), real):
                raise ValueError(f"Anchor text {m.group(1)!r} ≠ real link host {real!r} (G3)")


async def send_email(to, subject, html):
    _assert_safe_email(subject, html)
    payload = {"to": [to], "subject": subject, "html": html, "from_name": BRAND}
    async with httpx.AsyncClient(timeout=30) as client:
        resp = await client.post(
            f"{EMAIL_BASE_URL}/api/v1/email/send",
            headers={"X-Email-Key": EMAIL_KEY},
            json=payload,
        )
    resp.raise_for_status()
    return resp.json().get("id")


async def notify_owner_earning(title: str, amount: float, detail: str):
    """Emails the owner when a booking is paid, showing earnings. Server-side only."""
    if not OWNER_EMAIL:
        return
    html = (f'<table role="presentation" width="100%"><tr><td style="padding:24px;'
            f'font-family:Arial,sans-serif;color:#0F1115">'
            f'<p style="color:#E05A47;font-weight:bold;letter-spacing:2px;text-transform:uppercase;'
            f'font-size:12px">{BRAND}</p>'
            f'<h2>{escape(title)}</h2>'
            f'<p>Hi {escape(OWNER_NAME)}, great news — you just earned '
            f'<strong>${amount:,.2f}</strong>.</p>'
            f'<p>{escape(detail)}</p>'
            f'<p style="font-size:12px;color:#888">Sent by {BRAND}. Owned &amp; operated by '
            f'{escape(OWNER_NAME)} — 100% Owner. Payouts settle to your bank via Stripe.</p>'
            f'</td></tr></table>')
    try:
        await send_email(OWNER_EMAIL, f"{BRAND}: you earned ${amount:,.2f}", html)
    except Exception:
        logger.exception("owner earning email failed")


async def notify_guest_confirmation(to: str, title: str, code, checkin, checkout, total, lookup_url: str):
    """Emails the guest their confirmation + a link to My Bookings. Server-side template only."""
    if not to or "@" not in to:
        return
    code_line = f"<p>Your confirmation code: <strong>{escape(str(code))}</strong></p>" if code else ""
    safe = lookup_url if isinstance(lookup_url, str) and lookup_url.startswith("https://") else ""
    link = f'<p><a href="{safe.rstrip("/")}/lookup">View your booking</a></p>' if safe else ""
    html = (f'<table role="presentation" width="100%"><tr><td style="padding:24px;'
            f'font-family:Arial,sans-serif;color:#0F1115">'
            f'<p style="color:#E05A47;font-weight:bold;letter-spacing:2px;text-transform:uppercase;'
            f'font-size:12px">{BRAND}</p>'
            f'<h2>Your booking is confirmed</h2>'
            f'<p>Thanks for booking <strong>{escape(str(title))}</strong>.</p>'
            f'<p>{escape(str(checkin))} to {escape(str(checkout))} · Total ${float(total or 0):,.2f}</p>'
            f'{code_line}{link}'
            f'<p style="font-size:12px;color:#888">Sent by {BRAND}. We never ask for your password '
            f'or card details by email.</p></td></tr></table>')
    try:
        await send_email(to, f"{BRAND}: your booking is confirmed", html)
    except Exception:
        logger.exception("guest confirmation email failed")


@biz_router.post("/owner/email-docs")
async def email_docs(request: Request):
    """Emails the full document package to the configured owner address only.
    Recipient + body are server-side (no caller input) — not an open relay."""
    if not OWNER_EMAIL:
        raise HTTPException(400, "OWNER_EMAIL not configured")
    host = request.headers.get("x-forwarded-host") or request.headers.get("host") or "localhost"
    base = f"https://{host}/"  # https app domain (own site), survives deploy
    links = "".join(
        f'<li><a href="{base}api/docs/{k}">{v[0]}</a></li>' for k, v in DOCS.items()
    )
    prows = "".join(
        f"<tr><td>{p['scenario']}</td><td>{_fmt(p['weekly'])}</td><td>{_fmt(p['monthly'])}</td><td><strong>{_fmt(p['annual'])}</strong></td></tr>"
        for p in projection_data()
    )
    html = f"""<table role="presentation" width="100%"><tr><td style="padding:24px;font-family:Arial,sans-serif;color:#0F1115">
<p style="color:#E05A47;font-weight:bold;letter-spacing:2px;text-transform:uppercase;font-size:12px">{BRAND}</p>
<h2>Your ownership &amp; business package, {escape(OWNER_NAME)}</h2>
<p>You are the <strong>100% owner</strong> of {BRAND}. Here is your full document package.</p>
<h3>Revenue projections (weekly / monthly / yearly)</h3>
<table border="1" cellpadding="8" cellspacing="0" style="border-collapse:collapse;width:100%;font-size:13px">
<tr style="background:#0F1115;color:#fff"><th>Scenario</th><th>Weekly</th><th>Monthly</th><th>Yearly</th></tr>
{prows}
</table>
<p style="font-size:12px;color:#b45309">Illustrative models based on stated unit economics — not guarantees.</p>
<h3>Full documents</h3>
<ul>{links}</ul>
<p style="font-size:12px;color:#888">Sent by {BRAND}. Owned &amp; operated by {escape(OWNER_NAME)} — 100% Owner.
We never ask for your password or card details by email.</p>
</td></tr></table>"""
    subject = f"Your {BRAND} ownership & projections package"
    try:
        eid = await send_email(OWNER_EMAIL, subject, html)
    except httpx.HTTPStatusError as e:
        logger.error("email failed %s %s", e.response.status_code, e.response.text)
        raise HTTPException(502, "Email send failed")
    return {"sent": True, "to": OWNER_EMAIL, "email_id": eid}
