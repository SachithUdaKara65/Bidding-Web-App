export const AI_TENDER_ANALYZER_SERVICE =
  'AI_TENDER_ANALYZER_SERVICE';

export interface AITenderAnalysisResult {
  file_name: string;

  fields: {
    title: string | null;
    organization: string | null;
    reference_number: string | null;
    budget: string | null;
    closing_date: string | null;
  };

  requirements: {
    type: string;
    description: string;
    importance: string;
  }[];

  summary: string;
}

export interface IAITenderAnalyzerService {
  analyzeTender(
    file: Express.Multer.File,
  ): Promise<AITenderAnalysisResult>;
}
