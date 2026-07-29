"""Backend integration tests for BnB Arbooking."""
import os
import json
import time
import uuid
import requests
import pytest

BASE_URL = os.environ["REACT_APP_BACKEND_URL"].rstrip("/")


# ---------- Properties ----------
class TestProperties:
    def test_list_properties_returns_seeded_list(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/properties")
        assert r.status_code == 200
        data = r.json()
        assert isinstance(data, list)
        assert len(data) >= 6, f"Expected >=6 seeded properties, got {len(data)}"
        # Validate shape
        p = data[0]
        for k in ("id", "title", "location", "country", "price_per_night", "hero_image"):
            assert k in p, f"Missing '{k}' in property"

    def test_get_property_by_id(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/properties")
        assert r.status_code == 200
        first_id = r.json()[0]["id"]
        r2 = api_client.get(f"{BASE_URL}/api/properties/{first_id}")
        assert r2.status_code == 200
        assert r2.json()["id"] == first_id

    def test_get_property_not_found(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/properties/does-not-exist-xyz")
        assert r.status_code == 404

    def test_property_search_filter(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/properties", params={"q": "Bali"})
        assert r.status_code == 200
        results = r.json()
        assert isinstance(results, list)
        # At least Uluwatu, Bali should match
        assert any("Bali" in (p.get("location") or "") for p in results)


# ---------- Auth ----------
class TestAuth:
    def test_admin_login_returns_admin_role(self, api_client):
        r = api_client.post(f"{BASE_URL}/api/auth/login",
                            json={"email": "admin@bnbarbooking.com", "password": "admin1234"})
        assert r.status_code == 200, r.text
        d = r.json()
        assert "token" in d and isinstance(d["token"], str) and len(d["token"]) > 20
        assert d["user"]["role"] == "admin"
        assert d["user"]["email"] == "admin@bnbarbooking.com"

    def test_login_invalid_credentials(self, api_client):
        r = api_client.post(f"{BASE_URL}/api/auth/login",
                            json={"email": "admin@bnbarbooking.com", "password": "wrong"})
        assert r.status_code == 401

    def test_register_new_user(self, api_client):
        email = f"TEST_reg_{uuid.uuid4().hex[:8]}@example.com"
        r = api_client.post(f"{BASE_URL}/api/auth/register",
                            json={"email": email, "name": "New User", "password": "pw123456"})
        assert r.status_code == 200, r.text
        d = r.json()
        assert "token" in d
        assert d["user"]["email"] == email
        assert d["user"]["role"] == "user"

    def test_register_duplicate_email(self, api_client):
        email = f"TEST_dup_{uuid.uuid4().hex[:8]}@example.com"
        first = api_client.post(f"{BASE_URL}/api/auth/register",
                                json={"email": email, "name": "Dup", "password": "pw123456"})
        assert first.status_code == 200
        dup = api_client.post(f"{BASE_URL}/api/auth/register",
                              json={"email": email, "name": "Dup", "password": "pw123456"})
        assert dup.status_code == 400

    def test_auth_me_with_token(self, admin_client):
        r = admin_client.get(f"{BASE_URL}/api/auth/me")
        assert r.status_code == 200
        d = r.json()
        assert d["email"] == "admin@bnbarbooking.com"
        assert d["role"] == "admin"

    def test_auth_me_without_token(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/auth/me")
        assert r.status_code == 401


# ---------- Admin Property CRUD & role guard ----------
class TestAdminProperty:
    def test_non_admin_cannot_create(self, user_client):
        payload = {
            "title": "TEST Unauth Property",
            "location": "Nowhere",
            "country": "N/A",
            "description": "should fail",
            "price_per_night": 100.0,
            "hero_image": "https://example.com/x.jpg",
        }
        r = user_client.post(f"{BASE_URL}/api/properties", json=payload)
        assert r.status_code == 403

    def test_admin_create_update_delete_property(self, admin_client, api_client):
        payload = {
            "title": f"TEST Admin Property {uuid.uuid4().hex[:6]}",
            "location": "Test City",
            "country": "Testland",
            "description": "temp for tests",
            "price_per_night": 199.5,
            "bedrooms": 2, "bathrooms": 2, "max_guests": 4,
            "amenities": ["Wifi"],
            "images": ["https://example.com/x.jpg"],
            "hero_image": "https://example.com/x.jpg",
            "featured": False,
        }
        c = admin_client.post(f"{BASE_URL}/api/properties", json=payload)
        assert c.status_code == 200, c.text
        created = c.json()
        assert created["title"] == payload["title"]
        assert "id" in created
        pid = created["id"]

        # Verify persistence
        g = api_client.get(f"{BASE_URL}/api/properties/{pid}")
        assert g.status_code == 200
        assert g.json()["title"] == payload["title"]

        # Update
        upd = dict(payload)
        upd["title"] = payload["title"] + " UPDATED"
        upd["price_per_night"] = 250.0
        u = admin_client.put(f"{BASE_URL}/api/properties/{pid}", json=upd)
        assert u.status_code == 200
        g2 = api_client.get(f"{BASE_URL}/api/properties/{pid}")
        assert g2.status_code == 200
        assert g2.json()["title"] == upd["title"]
        assert g2.json()["price_per_night"] == 250.0

        # Delete
        d = admin_client.delete(f"{BASE_URL}/api/properties/{pid}")
        assert d.status_code == 200
        g3 = api_client.get(f"{BASE_URL}/api/properties/{pid}")
        assert g3.status_code == 404


# ---------- Bookings + Stripe checkout ----------
class TestBookingsStripe:
    def test_checkout_creates_stripe_session(self, user_client, api_client, new_user):
        props = api_client.get(f"{BASE_URL}/api/properties").json()
        assert props, "No properties seeded"
        prop = props[0]
        payload = {
            "property_id": prop["id"],
            "guest_name": "Test Guest",
            "guest_email": new_user["email"],
            "check_in": "2026-06-10",
            "check_out": "2026-06-13",  # 3 nights
            "guests": 2,
            "origin_url": "https://autopilot-booking-1.preview.emergentagent.com",
        }
        r = user_client.post(f"{BASE_URL}/api/bookings/checkout", json=payload)
        assert r.status_code == 200, r.text
        d = r.json()
        assert "checkout_url" in d
        assert d["checkout_url"].startswith("https://checkout.stripe.com/"), f"Unexpected url: {d.get('checkout_url')}"
        assert d["nights"] == 3
        assert d["total"] == prop["price_per_night"] * 3
        assert d["session_id"].startswith("cs_")
        assert "booking_id" in d
        # Save for status test
        pytest.stripe_session_id = d["session_id"]
        pytest.booking_id = d["booking_id"]

    def test_payment_status_returns_transaction(self, api_client):
        sid = getattr(pytest, "stripe_session_id", None)
        if not sid:
            pytest.skip("No Stripe session id from prior test")
        r = api_client.get(f"{BASE_URL}/api/payments/status/{sid}")
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["session_id"] == sid
        assert d["payment_status"] in ("pending", "paid", "unpaid", "no_payment_required")
        assert d["status"] in ("initiated", "completed", "pending")

    def test_payment_status_unknown_session(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/payments/status/cs_test_bogus_zzz")
        assert r.status_code == 404

    def test_my_bookings_returns_created(self, user_client):
        r = user_client.get(f"{BASE_URL}/api/bookings/my")
        assert r.status_code == 200
        items = r.json()
        assert isinstance(items, list)
        assert len(items) >= 1, "Expected at least the checkout booking"
        b = items[0]
        for k in ("id", "property_id", "nights", "total_amount", "status"):
            assert k in b

    def test_my_bookings_requires_auth(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/bookings/my")
        assert r.status_code == 401

    def test_admin_all_bookings(self, admin_client):
        r = admin_client.get(f"{BASE_URL}/api/bookings")
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_all_bookings_forbidden_for_user(self, user_client):
        r = user_client.get(f"{BASE_URL}/api/bookings")
        assert r.status_code == 403


# ---------- Admin metrics ----------
class TestAdminMetrics:
    def test_metrics_admin(self, admin_client):
        r = admin_client.get(f"{BASE_URL}/api/admin/metrics")
        assert r.status_code == 200
        d = r.json()
        for k in ("properties", "bookings", "confirmed", "revenue"):
            assert k in d
        assert isinstance(d["properties"], int)
        assert isinstance(d["bookings"], int)
        assert isinstance(d["confirmed"], int)
        assert isinstance(d["revenue"], (int, float))

    def test_metrics_forbidden_non_admin(self, user_client):
        r = user_client.get(f"{BASE_URL}/api/admin/metrics")
        assert r.status_code == 403


# ---------- Travelpayouts config ----------
class TestTravelConfig:
    def test_travel_config_shape(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/travel/config")
        assert r.status_code == 200
        d = r.json()
        for k in ("marker", "token", "affiliate_dashboard_url"):
            assert k in d
        assert d["affiliate_dashboard_url"].startswith("https://")


# ---------- Chat (Claude Sonnet 4.6 via Emergent LLM key) ----------
class TestChat:
    def test_chat_stream_produces_deltas(self, api_client):
        session_id = f"TEST_sess_{uuid.uuid4().hex[:8]}"
        payload = {"session_id": session_id, "message": "Suggest one beach destination in one short sentence."}
        # Use raw requests with stream=True to consume SSE
        with requests.post(f"{BASE_URL}/api/chat/stream", json=payload, stream=True, timeout=90) as r:
            assert r.status_code == 200, r.text
            got_delta = False
            got_done = False
            err = None
            full_text = ""
            for raw in r.iter_lines(decode_unicode=True):
                if raw is None:
                    continue
                if not raw:
                    continue
                if not raw.startswith("data:"):
                    continue
                data = raw[len("data:"):].strip()
                if data == "[DONE]":
                    got_done = True
                    break
                try:
                    j = json.loads(data)
                except json.JSONDecodeError:
                    continue
                if "delta" in j:
                    got_delta = True
                    full_text += j["delta"]
                if "error" in j:
                    err = j["error"]
            assert not err, f"Chat stream returned error event: {err}"
            assert got_delta, "No delta chunks received from Claude stream"
            assert got_done, "Stream did not end with [DONE]"
            assert len(full_text.strip()) > 0, "Assembled assistant text was empty"
        pytest.chat_session_id = session_id

    def test_chat_history_persisted(self, api_client):
        sid = getattr(pytest, "chat_session_id", None)
        if not sid:
            pytest.skip("No chat session from stream test")
        # small delay to let persistence commit
        time.sleep(1.0)
        r = api_client.get(f"{BASE_URL}/api/chat/history/{sid}")
        assert r.status_code == 200
        msgs = r.json()
        assert isinstance(msgs, list)
        assert len(msgs) >= 2, f"Expected at least user+assistant, got {len(msgs)}"
        roles = [m["role"] for m in msgs]
        assert "user" in roles and "assistant" in roles
        # assistant should have non-empty content
        assistant_msgs = [m for m in msgs if m["role"] == "assistant"]
        assert any(len(m.get("content", "")) > 0 for m in assistant_msgs), "Assistant content missing"
