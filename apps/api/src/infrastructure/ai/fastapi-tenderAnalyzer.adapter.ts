import {
  Injectable,
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';

import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import FormData from 'form-data';

import {
  IAITenderAnalyzerService,
  AITenderAnalysisResult,
} from '../../application/ports/ai-tender-analyzer.port';

@Injectable()
export class FastApiTenderAnalyzerAdapter
  implements IAITenderAnalyzerService {

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
  ) {}

  async analyzeTender(
    file: Express.Multer.File,
  ): Promise<AITenderAnalysisResult> {

    const aiServiceUrl = this.configService.get<string>(
      'AI_SERVICE_URL',
      'http://127.0.0.1:8000',
    );

    const formData = new FormData();

    formData.append('file', file.buffer, {
      filename: file.originalname,
      contentType: file.mimetype,
    });

    try {
      const response = await firstValueFrom(
        this.httpService.post<AITenderAnalysisResult>(
          `${aiServiceUrl}/tenders/analyze`,
          formData,
          {
            headers: formData.getHeaders(),
            timeout: 120000,
            maxBodyLength: Infinity,
            maxContentLength: Infinity,
          },
        ),
      );

      return response.data;

    } catch (error) {

      if ((error as any).response?.status === 400) {
        throw new BadRequestException(
          (error as any).response.data?.detail ||
          'Invalid tender document',
        );
      }

      throw new ServiceUnavailableException(
        'AI tender analyzer service is unavailable',
      );
    }
  }
}