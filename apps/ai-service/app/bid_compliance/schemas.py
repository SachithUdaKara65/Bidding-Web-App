
from typing import Literal

from pydantic import BaseModel


class TenderRequirement(BaseModel):
    name: str
    description: str
    mandatory: bool = True


class BidComplianceRequest(BaseModel):
    bidId: str
    tenderRequirements: list[TenderRequirement]
    bidDocumentText: str


class ComplianceRequirementResult(BaseModel):
    requirement: str

    status: Literal[
        "found",
        "missing",
        "needs_review",
        "not_applicable"
    ]

    evidence: str | None = None
    confidence: float | None = None


class BidComplianceResponse(BaseModel):
    bidId: str
    status: Literal["completed", "failed"]
    overallStatus: Literal[
        "compliant",
        "non_compliant",
        "needs_review"
    ]

    summary: str
    requirements: list[ComplianceRequirementResult]
