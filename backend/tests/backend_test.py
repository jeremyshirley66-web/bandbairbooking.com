"""BandbAir backend API regression tests."""
import os
import time
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "").rstrip("/")
if not BASE_URL:
    # fallback to frontend/.env
    from pathlib import Path
    env = Path("/app/frontend/.env").read_text()
    for line in env.splitlines():
        if line.startswith("REACT_APP_BACKEND_URL="):
            BASE_URL = line.split("=", 1)[1].strip().rstrip("/")
            break

API = f"{BASE_URL}/api"


@pytest.fixture(scope="module")
def sess():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


# ----- Health -----
def test_root(sess):
    r = sess.get(f"{API}/")
    assert r.status_code == 200
    assert r.json().get("status") == "live"


# ----- Listings -----
def test_listings_list(sess):
    r = sess.get(f"{API}/listings")
    assert r.status_code == 200
    data = r.json()
    assert isinstance(data, list) and len(data) >= 6
    assert "id" in data[0] and "title" in data[0]


def test_listings_filter_by_type(sess):
    r = sess.get(f"{API}/listings", params={"property_type": "Villa"})
    assert r.status_code == 200
    for l in r.json():
        assert l["property_type"] == "Villa"


def test_listing_detail(sess):
    listings = sess.get(f"{API}/listings").json()
    lid = listings[0]["id"]
    r = sess.get(f"{API}/listings/{lid}")
    assert r.status_code == 200
    assert r.json()["id"] == lid


def test_listing_detail_404(sess):
    r = sess.get(f"{API}/listings/nonexistent-id")
    assert r.status_code == 404


# ----- Hotels search -----
def test_hotels_search(sess):
    r = sess.get(f"{API}/hotels/search", params={"city": "Paris", "checkin": "2026-02-01", "checkout": "2026-02-04", "guests": 2})
    assert r.status_code == 200
    d = r.json()
    assert d["city"] == "Paris"
    assert len(d["results"]) == 6
    h = d["results"][0]
    assert "affiliate_links" in h
    for k in ("booking", "hotellook", "expedia"):
        assert k in h["affiliate_links"]
    assert h["est_commission"] > 0


# ----- Affiliate click -----
def test_affiliate_click(sess):
    r = sess.post(f"{API}/affiliate/click", json={"provider": "booking", "hotel": "TEST_Hotel", "city": "Paris", "est_commission": 15.5})
    assert r.status_code == 200
    j = r.json()
    assert j["tracked"] is True
    assert "id" in j


# ----- Bookings & Payments -----
def test_booking_and_checkout(sess):
    listings = sess.get(f"{API}/listings").json()
    lid = listings[0]["id"]
    payload = {
        "listing_id": lid,
        "check_in": "2026-03-01",
        "check_out": "2026-03-04",
        "guests": 2,
        "nights": 3,
        "guest_name": "TEST_User",
        "guest_email": "test@example.com",
    }
    r = sess.post(f"{API}/bookings", json=payload)
    assert r.status_code == 200, r.text
    b = r.json()
    assert b["nights"] == 3
    assert b["total"] > 0
    booking_id = b["id"]

    # get booking
    r2 = sess.get(f"{API}/bookings/{booking_id}")
    assert r2.status_code == 200
    assert r2.json()["id"] == booking_id

    # checkout
    r3 = sess.post(f"{API}/payments/checkout", json={"booking_id": booking_id, "origin_url": BASE_URL})
    assert r3.status_code == 200, r3.text
    c = r3.json()
    assert "checkout_url" in c and "checkout.stripe.com" in c["checkout_url"]
    assert "session_id" in c

    # status
    r4 = sess.get(f"{API}/payments/status/{c['session_id']}")
    assert r4.status_code == 200
    assert r4.json()["payment_status"] in ("pending", "paid", "unpaid")


def test_booking_invalid_listing(sess):
    r = sess.post(f"{API}/bookings", json={"listing_id": "does-not-exist", "check_in": "2026-03-01", "check_out": "2026-03-04", "nights": 3})
    assert r.status_code == 404


# ----- AI generate listing -----
def test_ai_generate_listing(sess):
    r = sess.post(f"{API}/ai/generate-listing", json={"title": "TEST Cabin", "location": "Aspen", "property_type": "Cabin", "highlights": "hot tub, fireplace"}, timeout=90)
    assert r.status_code == 200, r.text
    d = r.json()
    assert "description" in d and len(d["description"]) > 10
    assert "suggested_price" in d


# ----- Concierge SSE stream -----
def test_ai_concierge_stream(sess):
    with requests.post(f"{API}/ai/concierge", json={"message": "Recommend a beach stay", "session_id": "TEST_session"}, stream=True, timeout=90) as r:
        assert r.status_code == 200
        got_delta = False
        got_done = False
        start = time.time()
        for raw in r.iter_lines():
            if time.time() - start > 60:
                break
            if not raw:
                continue
            line = raw.decode()
            if line.startswith("data:"):
                import json as _j
                payload = _j.loads(line[5:].strip())
                if payload.get("delta"):
                    got_delta = True
                if payload.get("done"):
                    got_done = True
                    break
        assert got_delta, "no delta received"
        assert got_done, "no done event"


# ----- Dashboard -----
def test_dashboard_stats(sess):
    r = sess.get(f"{API}/dashboard/stats")
    assert r.status_code == 200
    d = r.json()
    for k in ("direct_revenue", "host_earnings", "affiliate_commission", "total_earnings", "affiliate_clicks", "recent_bookings"):
        assert k in d
    assert isinstance(d["recent_bookings"], list)


# ----- Live hotel search + reserve (LiteAPI) -----
@pytest.fixture(scope="module")
def live_hotel(sess):
    r = sess.get(f"{API}/hotels/live-search", params={
        "city": "Paris", "country": "FR",
        "checkin": "2026-09-10", "checkout": "2026-09-13", "adults": 2,
    }, timeout=60)
    assert r.status_code == 200, r.text
    d = r.json()
    assert d.get("count", 0) > 0, f"no live hotels returned: {d}"
    hotels = d["results"]
    for k in ("name", "image", "net_price", "price", "you_earn", "offer_id"):
        assert k in hotels[0], f"missing {k} in hotel result"
    assert hotels[0]["price"] > hotels[0]["net_price"]
    return hotels[0]


def test_hotels_live_search(live_hotel):
    assert live_hotel["offer_id"]
    assert live_hotel["net_price"] > 0
    assert live_hotel["you_earn"] >= 0


def test_hotels_reserve(sess, live_hotel):
    payload = {
        "offer_id": live_hotel["offer_id"],
        "hotel_id": live_hotel["hotel_id"],
        "hotel_name": live_hotel["name"],
        "hotel_image": live_hotel.get("image", ""),
        "check_in": "2026-09-10", "check_out": "2026-09-13",
        "adults": 2,
        "guest_first": "TEST", "guest_last": "Guest",
        "guest_email": "test_guest@example.com",
        "origin_url": BASE_URL,
    }
    r = sess.post(f"{API}/hotels/reserve", json=payload, timeout=60)
    assert r.status_code == 200, r.text
    d = r.json()
    assert "checkout.stripe.com" in d["checkout_url"]
    assert d.get("booking_id")


# ----- No-double-booking -----
def test_no_double_booking(sess):
    listings = sess.get(f"{API}/listings").json()
    lid = listings[0]["id"]
    p1 = {"listing_id": lid, "check_in": "2027-05-10", "check_out": "2027-05-15",
          "guests": 2, "nights": 5, "guest_name": "TEST_A", "guest_email": "a@x.com"}
    r1 = sess.post(f"{API}/bookings", json=p1)
    assert r1.status_code == 200, r1.text
    b1 = r1.json()["id"]
    # Mark confirmed directly in Mongo via test-only path: use payments to sync? Use a raw mongo update via pymongo
    from pymongo import MongoClient
    m = MongoClient(os.environ.get("MONGO_URL", "mongodb://localhost:27017"))
    dbname = os.environ.get("DB_NAME", "test_database")
    m[dbname].bookings.update_one({"id": b1}, {"$set": {"status": "confirmed"}})

    # overlapping -> 409
    p2 = {"listing_id": lid, "check_in": "2027-05-12", "check_out": "2027-05-18",
          "guests": 2, "nights": 6, "guest_name": "TEST_B", "guest_email": "b@x.com"}
    r2 = sess.post(f"{API}/bookings", json=p2)
    assert r2.status_code == 409, r2.text

    # non-overlapping -> 200
    p3 = {"listing_id": lid, "check_in": "2027-05-20", "check_out": "2027-05-25",
          "guests": 2, "nights": 5, "guest_name": "TEST_C", "guest_email": "c@x.com"}
    r3 = sess.post(f"{API}/bookings", json=p3)
    assert r3.status_code == 200, r3.text


# ----- Owner docs + email -----
@pytest.mark.parametrize("name", ["ownership", "projections", "portfolio", "test-report"])
def test_docs(sess, name):
    r = sess.get(f"{API}/docs/{name}")
    assert r.status_code == 200
    assert "text/html" in r.headers.get("content-type", "").lower()
    assert "<h1" in r.text.lower() or "<h1>" in r.text


def test_owner_email_docs(sess):
    r = sess.post(f"{API}/owner/email-docs", json={}, timeout=45)
    assert r.status_code == 200, r.text
    d = r.json()
    assert d.get("sent") is True


# ----- Dashboard hotel margin fields -----
def test_dashboard_new_fields(sess):
    r = sess.get(f"{API}/dashboard/stats")
    assert r.status_code == 200
    d = r.json()
    for k in ("total_earnings", "direct_revenue", "affiliate_commission",
              "confirmed_bookings", "recent_bookings"):
        assert k in d


# ----- Listing create -----
def test_create_listing(sess):
    r = sess.post(f"{API}/listings", json={
        "title": "TEST_Listing",
        "location": "TEST_City",
        "property_type": "Apartment",
        "price_per_night": 150.0,
        "description": "test",
        "amenities": ["Wifi"],
    })
    assert r.status_code == 200
    d = r.json()
    assert d["title"] == "TEST_Listing"
    # verify GET
    r2 = sess.get(f"{API}/listings/{d['id']}")
    assert r2.status_code == 200
