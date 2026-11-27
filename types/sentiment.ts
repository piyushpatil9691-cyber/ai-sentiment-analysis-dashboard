export type SentimentLabel = "POSITIVE" | "NEGATIVE" | "NEUTRAL";

export interface ReviewInputItem {
  review_id: string;
  text: string;
}

export interface AnalyzeRequestPayload {
  reviews: ReviewInputItem[];
}

export interface ReviewSentimentResult {
  review_id: string;
  text: string;
  sentiment: SentimentLabel;
  explanation: string;
  aspects: string[];
}

export interface SentimentStats {
  total: number;
  positive: number;
  negative: number;
  neutral: number;
  positivePercentage: number;
  negativePercentage: number;
  neutralPercentage: number;
}

export interface InsightTheme {
  theme: string;
  evidence_count: number;
  summary: string;
}

export interface MentionedAspect {
  aspect: string;
  mentions: number;
  dominant_sentiment: SentimentLabel;
}

export interface ActionableRecommendation {
  recommendation: string;
  rationale: string;
  evidence_review_ids: string[];
}

export interface ActionableInsights {
  positive_themes: InsightTheme[];
  complaints: InsightTheme[];
  mentioned_aspects: MentionedAspect[];
  strengths: string[];
  areas_for_improvement: string[];
  recommendations: ActionableRecommendation[];
  insufficient_data_note: string | null;
}

export interface AnalyzeResponsePayload {
  results: ReviewSentimentResult[];
  stats: SentimentStats;
  insights: ActionableInsights;
  meta: {
    model: string;
    analyzed_at: string;
    review_count: number;
    duration_ms: number;
  };
}

export interface ApiErrorPayload {
  error: {
    code: string;
    message: string;
    retryable: boolean;
    retry_after_seconds?: number;
  };
}

export type DashboardSection = "overview" | "analyze" | "results" | "insights";

export type SortField = "review_id" | "sentiment" | "length";
export type SortDirection = "asc" | "desc";
