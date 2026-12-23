from fastapi import FastAPI, HTTPException, Query
from pydantic import BaseModel

from app.recommender import (
    recommend_for_user,
    recommend_similar_items,
    suggest_listing_metadata,
)

app = FastAPI(title="Bidly Goods Auction AI Service")


class ListingAssistRequest(BaseModel):
    title: str
    description: str = ""


@app.get("/")
@app.get("/health")
def health():
    return {"status": "ok", "service": "bidly-ai-service"}


@app.get("/recommendations/users/{user_id}")
def get_user_recommendations(user_id: str, top_k: int = Query(default=6, ge=1, le=20)):
    return recommend_for_user(user_id=user_id, top_k=top_k)


@app.get("/recommendations/items/{item_id}")
def get_similar_items(item_id: str, top_k: int = Query(default=4, ge=1, le=12)):
    result = recommend_similar_items(item_id=item_id, top_k=top_k)
    if result is None:
        raise HTTPException(status_code=404, detail="Item not found")
    return result


@app.post("/ai/listing-assist")
def listing_assist(payload: ListingAssistRequest):
    return suggest_listing_metadata(
        title=payload.title,
        description=payload.description,
    )
