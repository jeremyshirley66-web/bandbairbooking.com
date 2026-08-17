import json, urllib.request

KEY = "sand_c0155ab8-c683-4f26-8f94-b5e92c5797b9"

def post(url, body):
    req = urllib.request.Request(url, data=json.dumps(body).encode(),
        headers={"X-API-Key": KEY, "Content-Type": "application/json"}, method="POST")
    try:
        with urllib.request.urlopen(req) as r:
            return r.status, json.load(r)
    except urllib.error.HTTPError as e:
        return e.code, json.load(e)

_, rates = post("https://api.liteapi.travel/v3.0/hotels/rates", {
    "checkin": "2026-09-10", "checkout": "2026-09-13", "currency": "USD",
    "guestNationality": "US", "occupancies": [{"adults": 2, "children": []}],
    "cityName": "Paris", "countryCode": "FR"
})
offer = rates["data"][0]["roomTypes"][0]["offerId"]
_, pre = post("https://book.liteapi.travel/v3.0/rates/prebook", {"offerId": offer, "usePaymentSdk": False})
pid = pre["data"]["prebookId"]
print("prebookId:", pid)

status, book = post("https://book.liteapi.travel/v3.0/rates/book", {
    "prebookId": pid,
    "holder": {"firstName": "Jeremy", "lastName": "Shirley", "email": "jeremyshirley66@gmail.com"},
    "guests": [{"occupancyNumber": 1, "firstName": "Jeremy", "lastName": "Shirley", "email": "jeremyshirley66@gmail.com"}],
    "payment": {"method": "ACC_CREDIT_CARD"},
})
print("BOOK status:", status)
print(json.dumps(book, indent=2)[:1200])
