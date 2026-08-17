import json, urllib.request

KEY = "sand_c0155ab8-c683-4f26-8f94-b5e92c5797b9"

def post(url, body):
    req = urllib.request.Request(url, data=json.dumps(body).encode(),
        headers={"X-API-Key": KEY, "Content-Type": "application/json"}, method="POST")
    with urllib.request.urlopen(req) as r:
        return json.load(r)

rates = post("https://api.liteapi.travel/v3.0/hotels/rates", {
    "checkin": "2026-09-10", "checkout": "2026-09-13", "currency": "USD",
    "guestNationality": "US", "occupancies": [{"adults": 2, "children": []}],
    "cityName": "Paris", "countryCode": "FR"
})
hotels_meta = {h["id"]: h for h in rates.get("hotels", [])}
first = rates["data"][0]
rt = first["roomTypes"][0]
rate0 = rt["rates"][0]
print("=== RATE0 keys ===", list(rate0.keys()))
print(json.dumps(rate0.get("retailRate", {}), indent=2)[:600])
meta = hotels_meta.get(first["hotelId"], {})
print("=== HOTEL META keys ===", list(meta.keys()))
print("name:", meta.get("name"), "| photo:", (meta.get("main_photo") or meta.get("thumbnail")))
offer = rt["offerId"]
print("offerId len:", len(offer))

pre = post("https://book.liteapi.travel/v3.0/rates/prebook", {"offerId": offer, "usePaymentSdk": False})
print("=== PREBOOK keys ===", list(pre.get("data", pre).keys()) if isinstance(pre, dict) else pre)
d = pre.get("data", {})
print("prebookId:", d.get("prebookId"), "| price:", d.get("price"), "| transactionId:", d.get("transactionId"))
