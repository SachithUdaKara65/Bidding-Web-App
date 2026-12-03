
export const AI_BID_COMPLIANCE_SERVICE =
  'AI_BID_COMPLIANCE_SERVICE';

export interface TenderRequirement {
  name: string;
  description: string;
  mandatory: boolean;
}

export interface BidComplianceRequest {
  bidId: string;
  tenderRequirements: TenderRequirement[];
  bidDocumentText: string;
}

export interface ComplianceRequirementResult {
  requirement: string;

  status:
    | 'found'
    | 'missing'
    | 'needs_review'
    | 'not_applicable';

  evidence: string | null;
  confidence: number | null;
}

export interface BidComplianceResponse {
  bidId: string;

  status: 'completed' | 'failed';

  overallStatus:
    | 'compliant'
    | 'non_compliant'
    | 'needs_review';

  summary: string;

  requirements: ComplianceRequirementResult[];
}

export interface IAIBidComplianceService {
  checkCompliance(
    request: BidComplianceRequest,
  ): Promise<BidComplianceResponse>;
}
