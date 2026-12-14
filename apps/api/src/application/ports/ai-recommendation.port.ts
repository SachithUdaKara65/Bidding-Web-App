
export const AI_RECOMMENDATION_SERVICE = Symbol(
  'AI_RECOMMENDATION_SERVICE'
);

export interface AIRecommendationResult {
  vendor_id: string;
  vendor_name: string;
  recommended_tenders: {
    tender_id: string;
    tender_title: string;
    category: string;
    semantic_score: number;
    category_score: number;
    keyword_score: number;
    final_score: number;
  }[];
}

export interface IAIRecommendationService {
  getRecommendations(
    vendorId: string
  ): Promise<AIRecommendationResult>;
}
