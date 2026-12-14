import { Inject, Injectable } from '@nestjs/common';

import {
  AI_TENDER_ANALYZER_SERVICE,
  IAITenderAnalyzerService,
  AITenderAnalysisResult,
} from '../../ports/ai-tender-analyzer.port';

@Injectable()
export class AnalyzeTenderUseCase {
  constructor(
    @Inject(AI_TENDER_ANALYZER_SERVICE)
    private readonly aiTenderAnalyzer: IAITenderAnalyzerService,
  ) {}

  async execute(
    file: Express.Multer.File,
  ): Promise<AITenderAnalysisResult> {
    return this.aiTenderAnalyzer.analyzeTender(file);
  }
}