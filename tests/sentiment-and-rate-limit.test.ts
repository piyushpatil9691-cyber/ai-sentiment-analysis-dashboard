import { afterEach, describe, expect, it } from "vitest";
import {
  checkRateLimit,
  resetRateLimitStoreForTests,
} from "@/lib/rate-limit";
import {
  calculateSentimentStats,
  mergeClassificationResults,
  normalizeInsights,
} from "@/lib/sentiment";

describe("Sentiment statistics & merging", () => {
  it("computes exact counts and rounded percentages in app code", () => {
    const stats = calculateSentimentStats([
      { sentiment: "POSITIVE" },
      { sentiment: "POSITIVE" },
      { sentiment: "NEGATIVE" },
      { sentiment: "NEUTRAL" },
    ]);

    expect(stats).toEqual({
      total: 4,
      positive: 2,
      negative: 1,
      neutral: 1,
      positivePercentage: 50,
      negativePercentage: 25,
      neutralPercentage: 25,
    });
  });

  it("handles empty result arrays cleanly", () => {
    expect(calculateSentimentStats([])).toEqual({
      total: 0,
      positive: 0,
      negative: 0,
      neutral: 0,
      positivePercentage: 0,
      negativePercentage: 0,
      neutralPercentage: 0,
    });
  });

  it("preserves original review text when merging classifications", () => {
    const merged = mergeClassificationResults(
      [{ review_id: "R001", text: "Original untrimmed-like text" }],
      {
        results: [
          {
            review_id: "R001",
            sentiment: "POSITIVE",
            explanation: "Customer is satisfied.",
            aspects: ["Quality"],
          },
        ],
      }
    );

    expect(merged[0]).toEqual({
      review_id: "R001",
      text: "Original untrimmed-like text",
      sentiment: "POSITIVE",
      explanation: "Customer is satisfied.",
      aspects: ["Quality"],
    });
  });

  it("adds an insufficient data note for small batches when insights are missing", () => {
    const normalized = normalizeInsights(undefined, 2);
    expect(normalized.insufficient_data_note).toMatch(/at least 3 reviews/i);
  });
});

describe("Sliding-window rate limiter", () => {
  afterEach(() => {
    resetRateLimitStoreForTests();
  });

  it("enforces limit and recovers after window expires", () => {
    const now = 1_000_000;
    const opts = { maxRequests: 2, windowMs: 10_000 };

    const first = checkRateLimit("1.2.3.4", now, opts);
    expect(first.allowed).toBe(true);
    expect(first.remaining).toBe(1);

    const second = checkRateLimit("1.2.3.4", now + 1000, opts);
    expect(second.allowed).toBe(true);
    expect(second.remaining).toBe(0);

    const third = checkRateLimit("1.2.3.4", now + 2000, opts);
    expect(third.allowed).toBe(false);
    expect(third.retryAfterSeconds).toBeGreaterThanOrEqual(8);

    const afterWindow = checkRateLimit("1.2.3.4", now + 10_500, opts);
    expect(afterWindow.allowed).toBe(true);
  });
});
