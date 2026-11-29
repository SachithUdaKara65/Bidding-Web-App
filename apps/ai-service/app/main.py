
from fastapi import FastAPI, HTTPException

from app.recommender import generate_recommendations

app = FastAPI(
    title="Bidding AI Recommendation Service"
)

@app.get("/")
def home():
    return {
        "message": "Bidding AI Service is running"
    }

@app.get("/recommendations/{vendor_id}")
def get_vendor_recommendations(vendor_id: str):

    recommendations = generate_recommendations(
        vendor_id=vendor_id,
        top_k=5
    )

    if recommendations is None:
        raise HTTPException(
            status_code=404,
            detail="Vendor not found"
        )

    return recommendations