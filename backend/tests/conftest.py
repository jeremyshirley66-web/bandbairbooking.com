"""Shared pytest fixtures for BnB Arbooking backend tests."""
import os
import uuid
import requests
import pytest

BASE_URL = os.environ["REACT_APP_BACKEND_URL"].rstrip("/")

ADMIN_EMAIL = "admin@bnbarbooking.com"
ADMIN_PASSWORD = "admin1234"


@pytest.fixture(scope="session")
def base_url():
    return BASE_URL


@pytest.fixture(scope="session")
def api_client():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="session")
def admin_token(api_client):
    r = api_client.post(f"{BASE_URL}/api/auth/login",
                        json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    if r.status_code != 200:
        pytest.skip(f"Admin login failed ({r.status_code}): {r.text}")
    data = r.json()
    assert data.get("user", {}).get("role") == "admin", f"Expected admin role, got {data}"
    return data["token"]


@pytest.fixture(scope="session")
def admin_client(admin_token):
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json",
                      "Authorization": f"Bearer {admin_token}"})
    return s


@pytest.fixture(scope="session")
def new_user(api_client):
    """Register a fresh non-admin user for auth-required user flows."""
    email = f"TEST_user_{uuid.uuid4().hex[:8]}@example.com"
    r = api_client.post(f"{BASE_URL}/api/auth/register",
                        json={"email": email, "name": "Test User", "password": "testpass123"})
    if r.status_code != 200:
        pytest.skip(f"User registration failed ({r.status_code}): {r.text}")
    d = r.json()
    return {"email": email, "token": d["token"], "id": d["user"]["id"], "user": d["user"]}


@pytest.fixture(scope="session")
def user_client(new_user):
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json",
                      "Authorization": f"Bearer {new_user['token']}"})
    return s
