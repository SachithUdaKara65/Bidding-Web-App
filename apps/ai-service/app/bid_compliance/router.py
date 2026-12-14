
from fastapi import APIRouter

from app.bid_compliance.schemas import (
    BidComplianceRequest,
    BidComplianceResponse,
    ComplianceRequirementResult,
)

router = APIRouter(
    prefix="/compliance",
    tags=["Bid Compliance Checker"],
)


@router.post(
    "/check",
    response_model=BidComplianceResponse,
)
def check_bid_compliance(
    request: BidComplianceRequest,
):
    results = []

    for requirement in request.tenderRequirements:
        results.append(
            ComplianceRequirementResult(
                requirement=requirement.name,
                status="needs_review",
                evidence=None,
                confidence=None,
            )
        )

    return BidComplianceResponse(
        bidId=request.bidId,
        status="completed",
        overallStatus="needs_review",
        summary="Compliance analysis is not implemented yet.",
        requirements=results,
    )
