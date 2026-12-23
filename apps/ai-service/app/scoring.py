from datetime import datetime, timezone

CATEGORY_PROTOTYPES = {
    "VEHICLES": "car suv sedan motorcycle truck scooter van bike vehicle mileage engine transmission",
    "ELECTRONICS": "laptop macbook iphone smartphone tablet camera headphones monitor gaming console gpu tv",
    "HOUSEHOLD": "sofa table chair dining bed mattress refrigerator washing machine kitchen furniture appliance",
    "LIFESTYLE": "watch sneakers handbag jacket jewelry sunglasses guitar fitness bicycle fashion",
    "LAND": "land plot real estate property acre perch residential commercial lot",
    "OTHER": "collectible art antique tool book miscellaneous item",
}


def calculate_urgency_boost(ends_at):
    if ends_at is None:
        return 0.0
    now = datetime.now(timezone.utc)
    if ends_at.tzinfo is None:
        ends_at = ends_at.replace(tzinfo=timezone.utc)
    hours_left = (ends_at - now).total_seconds() / 3600.0
    if hours_left <= 0:
        return 0.0
    if hours_left <= 6:
        return 10.0
    if hours_left <= 24:
        return 6.0
    if hours_left <= 72:
        return 3.0
    return 0.0


def serialize_item_recommendation(item, score, reason):
    return {
        "itemId": item["id"],
        "title": item["title"],
        "category": item["category"],
        "condition": item["condition"],
        "startingPrice": item["startingPrice"],
        "currentHighestBid": item["currentHighestBid"],
        "buyNowPrice": item["buyNowPrice"],
        "endsAt": item["endsAt"].isoformat() if item.get("endsAt") else None,
        "bidCount": item.get("bidCount", 0),
        "coverImage": item.get("coverImage"),
        "score": round(float(score), 2),
        "reason": reason,
    }
