
export const AI_TENDER_ELIGIBILITY_SERVICE =
  'AI_TENDER_ELIGIBILITY_SERVICE';

export interface EligibilityRequirement {
  name: string;
  description: string;
  mandatory: boolean;
}

export interface TenderEligibilityRequest {
  bidId: string;
  eligibilityRequirements: EligibilityRequirement[];
  bidderProfile: Record<string, unknown>;
  bidDocumentText: string;
}

export interface EligibilityResult {
  requirement: string;
  status:
    | 'eligible'
    | 'not_eligible'
    | 'needs_review'
    | 'not_applicable';
  evidence: string | null;
  riskLevel: 'low' | 'medium' | 'high' | null;
  confidence: number | null;
}

export interface TenderEligibilityResponse {
  bidId: string;
  status: 'completed' | 'failed';
  overallStatus:
    | 'eligible'
    | 'not_eligible'
    | 'needs_review';
  riskLevel: 'low' | 'medium' | 'high';
  summary: string;
  results: EligibilityResult[];
}

export interface IAITenderEligibilityService {
  assessEligibility(
    request: TenderEligibilityRequest,
  ): Promise<TenderEligibilityResponse>;
}
