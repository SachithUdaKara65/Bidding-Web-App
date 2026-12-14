
import {
  Injectable,
  InternalServerErrorException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';

import {
  IAIRecommendationService,
  AIRecommendationResult,
} from '../../application/ports/ai-recommendation.port';

@Injectable()
export class FastApiRecommendationAdapter
  implements IAIRecommendationService {

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
  ) {}

  async getRecommendations(
    vendorId: string,
  ): Promise<AIRecommendationResult> {

    const aiServiceUrl = this.configService.get<string>(
      'AI_SERVICE_URL',
      'http://127.0.0.1:8000',
    );

    try {
      const response = await firstValueFrom(
        this.httpService.get<AIRecommendationResult>(
          `${aiServiceUrl}/recommendations/${vendorId}`,
          { timeout: 30000 },
        ),
      );

      return response.data;

    } catch (error) {
      if ((error as any).response?.status === 404) {
        throw new InternalServerErrorException(
          'Vendor was not found by the AI service',
        );
      }

      throw new ServiceUnavailableException(
        'AI recommendation service is unavailable',
      );
    }
  }
}
