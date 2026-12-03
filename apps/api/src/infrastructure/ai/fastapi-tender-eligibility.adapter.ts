
import {
  Injectable,
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';

import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';

import {
  IAITenderEligibilityService,
  TenderEligibilityRequest,
  TenderEligibilityResponse,
} from '../../application/ports/ai-tender-eligibility.port';

@Injectable()
export class FastApiTenderEligibilityAdapter
  implements IAITenderEligibilityService {

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
  ) {}

  async assessEligibility(
    request: TenderEligibilityRequest,
  ): Promise<TenderEligibilityResponse> {

    const aiServiceUrl = this.configService.get<string>(
      'AI_SERVICE_URL',
      'http://127.0.0.1:8000',
    );

    try {
      const response = await firstValueFrom(
        this.httpService.post<TenderEligibilityResponse>(
          `${aiServiceUrl}/eligibility/assess`,
          request,
          { timeout: 120000 },
        ),
      );

      return response.data;

    } catch (error) {
      if ((error as any).response?.status === 400) {
        throw new BadRequestException(
          (error as any).response.data?.detail ||
          'Invalid tender eligibility request',
        );
      }

      throw new ServiceUnavailableException(
        'AI tender eligibility service is unavailable',
      );
    }
  }
}
