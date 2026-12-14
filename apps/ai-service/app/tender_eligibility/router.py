
from fastapi import APIRouter

from app.tender_eligibility.schemas import (
    TenderEligibilityRequest,
    TenderEligibilityResponse,
    EligibilityResult,
)

router = APIRouter(
    prefix="/eligibility",
    tags=["Tender Eligibility & Risk Assessment"]
)


@router.post(
    "/assess",
    response_model=TenderEligibilityResponse
)
def assess_tender_eligibility(
    request: TenderEligibilityRequest
):
    results = []

    for requirement in request.eligibilityRequirements:
        results.append(
            EligibilityResult(
                requirement=requirement.name,
                status="needs_review",
                evidence=None,
                riskLevel="medium",
                confidence=None,
            )
        )

    return TenderEligibilityResponse(
        bidId=request.bidId,
        status="completed",
        overallStatus="needs_review",
        riskLevel="medium",
        summary="Eligibility and risk assessment is not implemented yet.",
        results=results,
    )
