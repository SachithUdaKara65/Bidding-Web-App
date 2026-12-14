
import { Inject, Injectable } from '@nestjs/common';

import {
  AI_TENDER_ELIGIBILITY_SERVICE,
  IAITenderEligibilityService,
  TenderEligibilityRequest,
  TenderEligibilityResponse,
} from '../../ports/ai-tender-eligibility.port';

@Injectable()
export class AssessTenderEligibilityUseCase {
  constructor(
    @Inject(AI_TENDER_ELIGIBILITY_SERVICE)
    private readonly aiTenderEligibility: IAITenderEligibilityService,
  ) {}

  async execute(
    request: TenderEligibilityRequest,
  ): Promise<TenderEligibilityResponse> {
    return this.aiTenderEligibility.assessEligibility(request);
  }
}
