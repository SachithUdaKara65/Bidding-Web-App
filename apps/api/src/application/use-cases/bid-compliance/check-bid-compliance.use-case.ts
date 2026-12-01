
import { Inject, Injectable } from '@nestjs/common';

import {
  AI_BID_COMPLIANCE_SERVICE,
  IAIBidComplianceService,
  BidComplianceRequest,
  BidComplianceResponse,
} from '../../ports/ai-bid-compliance.port';

@Injectable()
export class CheckBidComplianceUseCase {
  constructor(
    @Inject(AI_BID_COMPLIANCE_SERVICE)
    private readonly aiBidCompliance: IAIBidComplianceService,
  ) {}

  async execute(
    request: BidComplianceRequest,
  ): Promise<BidComplianceResponse> {
    return this.aiBidCompliance.checkCompliance(request);
  }
}
