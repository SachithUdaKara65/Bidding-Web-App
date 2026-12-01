
from typing import Literal
from pydantic import BaseModel


class EligibilityRequirement(BaseModel):
    name: str
    description: str
    mandatory: bool = True


class TenderEligibilityRequest(BaseModel):
    bidId: str
    eligibilityRequirements: list[EligibilityRequirement]
    bidderProfile: dict
    bidDocumentText: str


class EligibilityResult(BaseModel):
    requirement: str
    status: Literal[
        "eligible",
        "not_eligible",
        "needs_review",
        "not_applicable"
    ]
    evidence: str | None = None
    riskLevel: Literal["low", "medium", "high"] | None = None
    confidence: float | None = None


class TenderEligibilityResponse(BaseModel):
    bidId: str
    status: Literal["completed", "failed"]
    overallStatus: Literal[
        "eligible",
        "not_eligible",
        "needs_review"
    ]
    riskLevel: Literal["low", "medium", "high"]
    summary: str
    results: list[EligibilityResult]
