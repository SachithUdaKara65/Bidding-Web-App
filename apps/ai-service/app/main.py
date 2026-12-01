
from fastapi import FastAPI, HTTPException, UploadFile, File

from app.tender_analyzer.analyzer import analyze_tender_document
from app.recommender import generate_recommendations
from app.bid_compliance.router import router as bid_compliance_router
from app.tender_eligibility.router import router as tender_eligibility_router
from pathlib import Path
import tempfile

app = FastAPI(
    title="Bidding AI Recommendation Service"
)

app.include_router(bid_compliance_router)
app.include_router(tender_eligibility_router)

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

@app.post("/tenders/analyze")
async def analyze_tender(file: UploadFile = File(...)):

    filename = file.filename or ""
    extension = Path(filename).suffix.lower()

    # Check file format
    if extension not in [".pdf", ".docx"]:
        raise HTTPException(
            status_code=400,
            detail="Only PDF and DOCX files are supported"
        )

    # Read uploaded file
    contents = await file.read()

    if not contents:
        raise HTTPException(
            status_code=400,
            detail="Uploaded file is empty"
        )

    temp_path = None

    try:
        # Temporarily save uploaded document
        with tempfile.NamedTemporaryFile(
            delete=False,
            suffix=extension
        ) as temp_file:

            temp_file.write(contents)
            temp_path = temp_file.name

        # Analyze the document
        result = analyze_tender_document(temp_path)

        # Return the original uploaded filename
        result["file_name"] = Path(filename).name

        return result

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    finally:
        # Delete temporary file
        if temp_path and Path(temp_path).exists():
            Path(temp_path).unlink()