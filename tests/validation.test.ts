import { describe, expect, it } from "vitest";
import {
  AnalyzeRequestSchema,
  MAX_REVIEW_LENGTH,
  MAX_REVIEWS_PER_REQUEST,
  parseMultilineReviews,
  validateGeminiClassificationResponse,
} from "@/lib/validation";

describe("Input validation & multiline parser", () => {
  it("rejects empty or whitespace-only inputs", () => {
    expect(parseMultilineReviews("").error).toBeTruthy();
    expect(parseMultilineReviews("   \n\t \n ").error).toBeTruthy();
  });

  it("allows duplicate review text as separate entries with unique IDs", () => {
    const parsed = parseMultilineReviews("Works great!\nWorks great!");
    expect(parsed.error).toBeNull();
    expect(parsed.reviews).toEqual([
      { review_id: "R001", text: "Works great!" },
      { review_id: "R002", text: "Works great!" },
    ]);
  });

  it("accepts up to MAX_REVIEWS_PER_REQUEST (50) and rejects 51", () => {
    const fifty = Array.from({ length: MAX_REVIEWS_PER_REQUEST }, (_, i) => `Review ${i + 1}`).join("\n");
    const ok = parseMultilineReviews(fifty);
    expect(ok.error).toBeNull();
    expect(ok.reviews).toHaveLength(50);

    const fiftyOne = Array.from({ length: MAX_REVIEWS_PER_REQUEST + 1 }, (_, i) => `Review ${i + 1}`).join("\n");
    const rejected = parseMultilineReviews(fiftyOne);
    expect(rejected.error).toContain("Too many reviews");
  });

  it("accepts 5,000-char reviews and rejects 5,001-char reviews without silent truncation", () => {
    const exactLimit = "a".repeat(MAX_REVIEW_LENGTH);
    const ok = parseMultilineReviews(exactLimit);
    expect(ok.error).toBeNull();
    expect(ok.reviews[0]?.text.length).toBe(MAX_REVIEW_LENGTH);

    const overLimit = "a".repeat(MAX_REVIEW_LENGTH + 1);
    const rejected = parseMultilineReviews(overLimit);
    expect(rejected.error).toContain("exceeding the 5,000-character limit");
  });

  it("rejects duplicate review_ids in API request schema", () => {
    const result = AnalyzeRequestSchema.safeParse({
      reviews: [
        { review_id: "R001", text: "Good product" },
        { review_id: "R001", text: "Another review" },
      ],
    });
    expect(result.success).toBe(false);
  });
});

describe("Gemini response integrity verification", () => {
  const submitted = [
    { review_id: "R001", text: "Great audio" },
    { review_id: "R002", text: "Dead battery" },
  ];

  it("accepts valid 1:1 structured JSON and reorders to submission order", () => {
    const raw = JSON.stringify({
      results: [
        {
          review_id: "R002",
          sentiment: "NEGATIVE",
          explanation: "Battery fails.",
          aspects: ["Battery"],
        },
        {
          review_id: "R001",
          sentiment: "POSITIVE",
          explanation: "Customer praises audio.",
          aspects: ["Audio"],
        },
      ],
      insights: {
        positive_themes: [],
        complaints: [],
        mentioned_aspects: [],
        strengths: [],
        areas_for_improvement: [],
        recommendations: [
          {
            recommendation: "Inspect battery cells",
            rationale: "Reported dead battery.",
            evidence_review_ids: ["R002", "HALLUCINATED_ID"],
          },
        ],
        insufficient_data_note: "Small batch.",
      },
    });

    const validated = validateGeminiClassificationResponse(raw, submitted);
    expect(validated.results.map((r) => r.review_id)).toEqual(["R001", "R002"]);
    expect(validated.insights?.recommendations[0]?.evidence_review_ids).toEqual([
      "R002",
    ]);
  });

  it("rejects empty AI response", () => {
    expect(() =>
      validateGeminiClassificationResponse("   ", submitted)
    ).toThrow(/empty response/i);
  });

  it("rejects malformed JSON", () => {
    expect(() =>
      validateGeminiClassificationResponse("{results: [", submitted)
    ).toThrow(/malformed JSON/i);
  });

  it("rejects invalid sentiment label", () => {
    const raw = JSON.stringify({
      results: [
        { review_id: "R001", sentiment: "MIXED", explanation: "Ok", aspects: [] },
        { review_id: "R002", sentiment: "NEGATIVE", explanation: "Bad", aspects: [] },
      ],
    });
    expect(() => validateGeminiClassificationResponse(raw, submitted)).toThrow(
      /structured output validation/i
    );
  });

  it("rejects missing review ID", () => {
    const raw = JSON.stringify({
      results: [
        { review_id: "R001", sentiment: "POSITIVE", explanation: "Good", aspects: [] },
      ],
    });
    expect(() => validateGeminiClassificationResponse(raw, submitted)).toThrow(
      /omitted review_id/i
    );
  });

  it("rejects duplicate review ID", () => {
    const raw = JSON.stringify({
      results: [
        { review_id: "R001", sentiment: "POSITIVE", explanation: "Good", aspects: [] },
        { review_id: "R001", sentiment: "POSITIVE", explanation: "Good", aspects: [] },
      ],
    });
    expect(() => validateGeminiClassificationResponse(raw, submitted)).toThrow(
      /duplicated review_id/i
    );
  });

  it("rejects unexpected review ID", () => {
    const raw = JSON.stringify({
      results: [
        { review_id: "R001", sentiment: "POSITIVE", explanation: "Good", aspects: [] },
        { review_id: "R999", sentiment: "NEGATIVE", explanation: "Bad", aspects: [] },
      ],
    });
    expect(() => validateGeminiClassificationResponse(raw, submitted)).toThrow(
      /unexpected review_id/i
    );
  });
});
