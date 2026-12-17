import statistics
import torch
from sentence_transformers import SentenceTransformer, util

from app.data_loader import (
    get_active_items,
    get_comparable_items,
    get_item_by_id,
    get_user_interest_items,
)
from app.preprocessing import clean_text, prepare_item_text
from app.scoring import (
    CATEGORY_PROTOTYPES,
    calculate_urgency_boost,
    serialize_item_recommendation,
)

MODEL_NAME = "all-MiniLM-L6-v2"
model = SentenceTransformer(MODEL_NAME)


def recommend_for_user(user_id: str, top_k: int = 6):
    active_items = get_active_items(exclude_seller_id=user_id)
    if not active_items:
        return {"userId": user_id, "strategy": "empty", "items": []}

    interest_items = get_user_interest_items(user_id)
    if not interest_items:
        # Cold-start: rank by bid activity + ending soonest
        ranked = []
        for item in active_items:
            popularity = min(40.0, float(item.get("bidCount", 0)) * 8.0)
            urgency = calculate_urgency_boost(item.get("endsAt"))
            score = popularity + urgency + 50.0
            ranked.append(serialize_item_recommendation(item, score, "Popular live auction"))
        ranked.sort(key=lambda x: x["score"], reverse=True)
        return {"userId": user_id, "strategy": "trending", "items": ranked[:top_k]}

    interest_texts = [prepare_item_text(it) for it in interest_items]
    active_texts = [prepare_item_text(it) for it in active_items]
    interest_categories = {it["category"] for it in interest_items}

    interest_embeddings = model.encode(
        interest_texts, convert_to_tensor=True, normalize_embeddings=True
    )
    user_profile_embedding = torch.mean(interest_embeddings, dim=0, keepdim=True)
    active_embeddings = model.encode(
        active_texts, convert_to_tensor=True, normalize_embeddings=True
    )

    similarities = util.cos_sim(user_profile_embedding, active_embeddings)[0]

    scored = []
    for idx, item in enumerate(active_items):
        sim_score = max(0.0, min(1.0, float(similarities[idx].item()))) * 75.0
        cat_boost = 15.0 if item["category"] in interest_categories else 0.0
        urgency = calculate_urgency_boost(item.get("endsAt"))
        total_score = sim_score + cat_boost + urgency
        reason = (
            f"Matches your interest in {item['category'].title()}"
            if cat_boost > 0
            else "Recommended based on your bidding history"
        )
        scored.append(serialize_item_recommendation(item, total_score, reason))

    scored.sort(key=lambda x: x["score"], reverse=True)
    return {"userId": user_id, "strategy": "personalized", "items": scored[:top_k]}


def recommend_similar_items(item_id: str, top_k: int = 4):
    target = get_item_by_id(item_id)
    if not target:
        return None

    candidates = get_active_items(exclude_item_id=item_id)
    if not candidates:
        return {"itemId": item_id, "items": []}

    target_text = prepare_item_text(target)
    candidate_texts = [prepare_item_text(it) for it in candidates]

    target_emb = model.encode([target_text], convert_to_tensor=True, normalize_embeddings=True)
    candidate_embs = model.encode(candidate_texts, convert_to_tensor=True, normalize_embeddings=True)

    similarities = util.cos_sim(target_emb, candidate_embs)[0]

    scored = []
    for idx, item in enumerate(candidates):
        sim_score = max(0.0, min(1.0, float(similarities[idx].item()))) * 80.0
        cat_boost = 20.0 if item["category"] == target["category"] else 0.0
        total_score = sim_score + cat_boost
        reason = (
            f"Similar {item['category'].lower()} listing"
            if cat_boost > 0
            else "Similar item"
        )
        scored.append(serialize_item_recommendation(item, total_score, reason))

    scored.sort(key=lambda x: x["score"], reverse=True)
    return {"itemId": item_id, "items": scored[:top_k]}


def suggest_listing_metadata(title: str, description: str):
    query_text = clean_text(f"{title}. {description}")
    if not query_text:
        return {
            "suggestedCategory": "OTHER",
            "confidence": 0.0,
            "suggestedStartingPrice": None,
            "priceRange": None,
            "comparableCount": 0,
        }

    query_emb = model.encode([query_text], convert_to_tensor=True, normalize_embeddings=True)

    # 1. Category classification via prototype similarity
    categories = list(CATEGORY_PROTOTYPES.keys())
    proto_texts = [CATEGORY_PROTOTYPES[cat] for cat in categories]
    proto_embs = model.encode(proto_texts, convert_to_tensor=True, normalize_embeddings=True)
    cat_sims = util.cos_sim(query_emb, proto_embs)[0]

    best_idx = int(torch.argmax(cat_sims).item())
    best_category = categories[best_idx]
    confidence = round(max(0.0, min(1.0, float(cat_sims[best_idx].item()))) * 100.0, 1)

    # 2. Price estimation from comparable historical/active items
    comparables = get_comparable_items(limit=200)
    suggested_price = None
    price_range = None
    comparable_count = 0

    if comparables:
        comp_texts = [prepare_item_text(c) for c in comparables]
        comp_embs = model.encode(comp_texts, convert_to_tensor=True, normalize_embeddings=True)
        comp_sims = util.cos_sim(query_emb, comp_embs)[0]

        matched_prices = []
        for idx, comp in enumerate(comparables):
            sim = float(comp_sims[idx].item())
            if sim >= 0.30 or comp["category"] == best_category:
                ref_price = comp.get("currentHighestBid") or comp.get("startingPrice")
                if ref_price and ref_price > 0:
                    matched_prices.append((sim, float(ref_price)))

        if matched_prices:
            matched_prices.sort(key=lambda pair: pair[0], reverse=True)
            top_prices = [p for _, p in matched_prices[:10]]
            comparable_count = len(top_prices)
            suggested_price = round(statistics.median(top_prices), 2)
            price_range = {
                "min": round(min(top_prices), 2),
                "max": round(max(top_prices), 2),
            }

    return {
        "suggestedCategory": best_category,
        "confidence": confidence,
        "suggestedStartingPrice": suggested_price,
        "priceRange": price_range,
        "comparableCount": comparable_count,
    }
