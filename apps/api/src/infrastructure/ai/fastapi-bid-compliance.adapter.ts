
import {
  Injectable,
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';

import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';

import {
  IAIBidComplianceService,
  BidComplianceRequest,
  BidComplianceResponse,
} from '../../application/ports/ai-bid-compliance.port';

@Injectable()
export class FastApiBidComplianceAdapter
  implements IAIBidComplianceService {

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
  ) {}

  async checkCompliance(
    request: BidComplianceRequest,
  ): Promise<BidComplianceResponse> {

    const aiServiceUrl = this.configService.get<string>(
      'AI_SERVICE_URL',
      'http://127.0.0.1:8000',
    );

    try {
      const response = await firstValueFrom(
        this.httpService.post<BidComplianceResponse>(
          `${aiServiceUrl}/compliance/check`,
          request,
          {
            timeout: 120000,
          },
        ),
      );

      return response.data;

    } catch (error) {

      if ((error as any).response?.status === 400) {
        throw new BadRequestException(
          (error as any).response.data?.detail ||
          'Invalid bid compliance request',
        );
      }

      throw new ServiceUnavailableException(
        'AI bid compliance service is unavailable',
      );
    }
  }
}
