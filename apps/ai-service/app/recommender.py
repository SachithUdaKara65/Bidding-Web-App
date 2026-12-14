
from sentence_transformers import SentenceTransformer, util

from app.data_loader import get_open_tenders, get_vendor_by_id
from app.preprocessing import prepare_tender_text, prepare_vendor_text

from app.scoring import (
    calculate_category_score,
    calculate_keyword_score,
    calculate_final_score
)


# Load the pretrained model
MODEL_NAME = "all-MiniLM-L6-v2"

model = SentenceTransformer(MODEL_NAME)



def generate_recommendations(vendor_id, top_k=5):

    # 1. Fetch the specific vendor and all open tenders
    vendor = get_vendor_by_id(vendor_id)
    tenders = get_open_tenders()

    if not vendor:
        print("Vendor not found!")
        return None

    if not tenders:
        return {
            "vendor_id": vendor["id"],
            "vendor_name": vendor["name"],
            "recommended_tenders": []
        }

    # 2. Prepare text
    tender_texts = [
        prepare_tender_text(tender)
        for tender in tenders
    ]

    vendor_text = prepare_vendor_text(vendor)

    # 3. Generate embeddings
    tender_embeddings = model.encode(
        tender_texts,
        convert_to_tensor=True,
        normalize_embeddings=True
    )

    vendor_embedding = model.encode(
        [vendor_text],
        convert_to_tensor=True,
        normalize_embeddings=True
    )

    # 4. Calculate similarity between one vendor and all tenders
    similarity_scores = util.cos_sim(
        vendor_embedding,
        tender_embeddings
    )

    vendor_recommendations = []

    # 5. Calculate scores for each tender
    for tender_index, tender in enumerate(tenders):

        raw_similarity = similarity_scores[0, tender_index].item()

        semantic_score = round(
            max(0.0, min(1.0, raw_similarity)) * 100,
            2
        )

        category_score = calculate_category_score(
            vendor, tender
        )

        keyword_score = calculate_keyword_score(
            vendor, tender
        )

        final_score = calculate_final_score(
            semantic_score,
            category_score,
            keyword_score
        )

        vendor_recommendations.append({
            "tender_id": tender["id"],
            "tender_title": tender["title"],
            "category": tender["category"],
            "semantic_score": semantic_score,
            "category_score": category_score,
            "keyword_score": keyword_score,
            "final_score": final_score
        })

    # 6. Sort by final score
    vendor_recommendations.sort(
        key=lambda item: item["final_score"],
        reverse=True
    )

    # 7. Return only this vendor's top recommendations
    return {
        "vendor_id": vendor["id"],
        "vendor_name": vendor["name"],
        "recommended_tenders": vendor_recommendations[:top_k]
    }


    return recommendations
