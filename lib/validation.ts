import { z } from "zod";
import type { ReviewInputItem, SentimentLabel } from "@/types/sentiment";

export const MAX_REVIEWS_PER_REQUEST = 50;
export const MAX_REVIEW_LENGTH = 5000;
export const MAX_REVIEW_ID_LENGTH = 32;
export const MAX_REQUEST_BODY_BYTES = 320_000;

export const SentimentLabelSchema = z.enum(["POSITIVE", "NEGATIVE", "NEUTRAL"]);

export const ReviewInputItemSchema = z.object({
  review_id: z
    .string()
    .trim()
    .min(1, "Each review must include a non-empty review_id.")
    .max(
      MAX_REVIEW_ID_LENGTH,
      `review_id cannot exceed ${MAX_REVIEW_ID_LENGTH} characters.`
    )
    .regex(
      /^[A-Za-z0-9_-]+$/,
      "review_id may only contain letters, numbers, hyphens, and underscores."
    ),
  text: z
    .string()
    .refine((val) => val.trim().length > 0, {
      message: "Reviews cannot be empty or whitespace-only.",
    })
    .refine((val) => val.length <= MAX_REVIEW_LENGTH, {
      message: `Each review must be at most ${MAX_REVIEW_LENGTH} characters.`,
    }),
});

export const AnalyzeRequestSchema = z
  .object({
    reviews: z
      .array(ReviewInputItemSchema)
      .min(1, "Please submit at least 1 review to analyze.")
      .max(
        MAX_REVIEWS_PER_REQUEST,
        `A maximum of ${MAX_REVIEWS_PER_REQUEST} reviews can be analyzed per request.`
      ),
  })
  .superRefine((data, ctx) => {
    const seen = new Set<string>();
    for (let i = 0; i < data.reviews.length; i++) {
      const id = data.reviews[i].review_id;
      if (seen.has(id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["reviews", i, "review_id"],
          message: `Duplicate review_id "${id}". Every review must have a unique review_id.`,
        });
      }
      seen.add(id);
    }
  });

export const GeminiSingleResultSchema = z.object({
  review_id: z.string().min(1),
  sentiment: SentimentLabelSchema,
  explanation: z
    .string()
    .trim()
    .min(1, "AI explanation cannot be empty.")
    .max(500),
  aspects: z.array(z.string().trim().min(1).max(60)).max(8).default([]),
});

export const InsightThemeSchema = z.object({
  theme: z.string().trim().min(1).max(120),
  evidence_count: z.number().int().min(1).max(MAX_REVIEWS_PER_REQUEST),
  summary: z.string().trim().min(1).max(300),
});

export const MentionedAspectSchema = z.object({
  aspect: z.string().trim().min(1).max(80),
  mentions: z.number().int().min(1).max(MAX_REVIEWS_PER_REQUEST),
  dominant_sentiment: SentimentLabelSchema,
});

export const ActionableRecommendationSchema = z.object({
  recommendation: z.string().trim().min(1).max(280),
  rationale: z.string().trim().min(1).max(320),
  evidence_review_ids: z.array(z.string().trim().min(1)).max(15).default([]),
});

export const ActionableInsightsSchema = z.object({
  positive_themes: z.array(InsightThemeSchema).max(6).default([]),
  complaints: z.array(InsightThemeSchema).max(6).default([]),
  mentioned_aspects: z.array(MentionedAspectSchema).max(8).default([]),
  strengths: z.array(z.string().trim().min(1).max(200)).max(6).default([]),
  areas_for_improvement: z
    .array(z.string().trim().min(1).max(200))
    .max(6)
    .default([]),
  recommendations: z
    .array(ActionableRecommendationSchema)
    .max(5)
    .default([]),
  insufficient_data_note: z.string().trim().max(300).nullable().default(null),
});

export const GeminiAnalyzeResponseSchema = z.object({
  results: z.array(GeminiSingleResultSchema).min(1),
  insights: ActionableInsightsSchema.optional(),
});

export type GeminiSingleResult = z.infer<typeof GeminiSingleResultSchema>;
export type GeminiAnalyzeResponse = z.infer<typeof GeminiAnalyzeResponseSchema>;

export interface ResponseIntegrityError extends Error {
  code:
    | "EMPTY_RESPONSE"
    | "MALFORMED_JSON"
    | "SCHEMA_INVALID"
    | "MISSING_REVIEW_ID"
    | "DUPLICATE_REVIEW_ID"
    | "UNEXPECTED_REVIEW_ID";
}

function createIntegrityError(
  code: ResponseIntegrityError["code"],
  message: string
): ResponseIntegrityError {
  const err = new Error(message) as ResponseIntegrityError;
  err.name = "ResponseIntegrityError";
  err.code = code;
  return err;
}

// Parse model JSON and verify a strict 1:1 match with submitted review IDs.
export function validateGeminiClassificationResponse(
  rawText: string | null | undefined,
  submittedReviews: ReviewInputItem[]
): GeminiAnalyzeResponse {
  if (!rawText || rawText.trim().length === 0) {
    throw createIntegrityError(
      "EMPTY_RESPONSE",
      "The AI model returned an empty response."
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch {
    throw createIntegrityError(
      "MALFORMED_JSON",
      "The AI model returned malformed JSON that could not be parsed."
    );
  }

  const zodParsed = GeminiAnalyzeResponseSchema.safeParse(parsedJson);
  if (!zodParsed.success) {
    throw createIntegrityError(
      "SCHEMA_INVALID",
      "The AI response failed structured output validation."
    );
  }

  const submittedIds = new Set(submittedReviews.map((r) => r.review_id));
  const seenResponseIds = new Set<string>();

  for (const item of zodParsed.data.results) {
    if (!submittedIds.has(item.review_id)) {
      throw createIntegrityError(
        "UNEXPECTED_REVIEW_ID",
        `AI response included an unexpected review_id: ${item.review_id}`
      );
    }
    if (seenResponseIds.has(item.review_id)) {
      throw createIntegrityError(
        "DUPLICATE_REVIEW_ID",
        `AI response duplicated review_id: ${item.review_id}`
      );
    }
    seenResponseIds.add(item.review_id);
  }

  for (const expectedId of submittedIds) {
    if (!seenResponseIds.has(expectedId)) {
      throw createIntegrityError(
        "MISSING_REVIEW_ID",
        `AI response omitted review_id: ${expectedId}`
      );
    }
  }

  // Reorder results to match the caller's submission order and sanitize evidence IDs
  const byId = new Map<string, GeminiSingleResult>();
  for (const item of zodParsed.data.results) {
    byId.set(item.review_id, item);
  }

  const orderedResults = submittedReviews.map((review) => {
    const match = byId.get(review.review_id)!;
    return match;
  });

  const sanitizedInsights = zodParsed.data.insights
    ? {
        ...zodParsed.data.insights,
        recommendations: zodParsed.data.insights.recommendations.map((rec) => ({
          ...rec,
          evidence_review_ids: rec.evidence_review_ids.filter((id) =>
            submittedIds.has(id)
          ),
        })),
      }
    : undefined;

  return {
    results: orderedResults,
    insights: sanitizedInsights,
  };
}

// Split multi-line input into ReviewInputItem[] (one review per non-empty line, no silent truncation).
export function parseMultilineReviews(rawInput: string): {
  reviews: ReviewInputItem[];
  error: string | null;
} {
  if (!rawInput || rawInput.trim().length === 0) {
    return {
      reviews: [],
      error: "Please enter at least one product review to analyze.",
    };
  }

  const lines = rawInput
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (lines.length === 0) {
    return {
      reviews: [],
      error: "Reviews cannot be empty or whitespace-only.",
    };
  }

  if (lines.length > MAX_REVIEWS_PER_REQUEST) {
    return {
      reviews: [],
      error: `Too many reviews (${lines.length}). Maximum allowed is ${MAX_REVIEWS_PER_REQUEST} reviews per batch.`,
    };
  }

  for (let i = 0; i < lines.length; i++) {
    if (lines[i].length > MAX_REVIEW_LENGTH) {
      return {
        reviews: [],
        error: `Review #${i + 1} is ${lines[i].length.toLocaleString()} characters, exceeding the ${MAX_REVIEW_LENGTH.toLocaleString()}-character limit.`,
      };
    }
  }

  const reviews: ReviewInputItem[] = lines.map((text, idx) => ({
    review_id: `R${String(idx + 1).padStart(3, "0")}`,
    text,
  }));

  return { reviews, error: null };
}

export function isValidSentiment(value: string): value is SentimentLabel {
  return value === "POSITIVE" || value === "NEGATIVE" || value === "NEUTRAL";
}
