import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import {
  analyzeReviewsWithGemini,
  GeminiServiceError,
  type GeminiTextClient,
} from "@/lib/gemini";
import { resetRateLimitStoreForTests } from "@/lib/rate-limit";

describe("Gemini integration error handling & retries", () => {
  const sample = [{ review_id: "R001", text: "Battery lasts all week." }];

  it("returns validated classifications for valid Gemini output", async () => {
    const client: GeminiTextClient = {
      generateStructuredJson: vi.fn().mockResolvedValue(
        JSON.stringify({
          results: [
            {
              review_id: "R001",
              sentiment: "POSITIVE",
              explanation: "Customer praises battery longevity.",
              aspects: ["Battery Life"],
            },
          ],
          insights: {
            positive_themes: [],
            complaints: [],
            mentioned_aspects: [],
            strengths: [],
            areas_for_improvement: [],
            recommendations: [],
            insufficient_data_note: "Only 1 review submitted.",
          },
        })
      ),
    };

    const result = await analyzeReviewsWithGemini(sample, {}, client);
    expect(result.response.results[0]?.sentiment).toBe("POSITIVE");
  });

  it("does not retry permanent 401/403 invalid API key errors", async () => {
    const generateStructuredJson = vi.fn().mockRejectedValue({
      status: 401,
      message: "API_KEY_INVALID",
    });

    await expect(
      analyzeReviewsWithGemini(sample, { maxRetries: 2 }, { generateStructuredJson })
    ).rejects.toMatchObject({
      code: "INVALID_API_KEY",
      status: 502,
      retryable: false,
    });

    expect(generateStructuredJson).toHaveBeenCalledTimes(1);
  });

  it("retries transient network errors and succeeds on recovery", async () => {
    const generateStructuredJson = vi
      .fn()
      .mockRejectedValueOnce(new Error("fetch failed: ECONNRESET"))
      .mockResolvedValueOnce(
        JSON.stringify({
          results: [
            {
              review_id: "R001",
              sentiment: "POSITIVE",
              explanation: "Long battery life praised.",
              aspects: ["Battery Life"],
            },
          ],
        })
      );

    const res = await analyzeReviewsWithGemini(
      sample,
      { maxRetries: 2, includeInsights: false },
      { generateStructuredJson }
    );
    expect(generateStructuredJson).toHaveBeenCalledTimes(2);
    expect(res.response.results[0]?.sentiment).toBe("POSITIVE");
  });

  it("maps 429 quota exceeded and timeout errors safely", async () => {
    const quotaClient: GeminiTextClient = {
      generateStructuredJson: vi.fn().mockRejectedValue({
        status: 429,
        message: "RESOURCE_EXHAUSTED",
      }),
    };

    await expect(
      analyzeReviewsWithGemini(sample, { maxRetries: 0 }, quotaClient)
    ).rejects.toMatchObject({
      code: "QUOTA_EXCEEDED",
      status: 429,
      retryable: true,
    });

    const timeoutErr = new Error("The operation was aborted");
    timeoutErr.name = "AbortError";
    const timeoutClient: GeminiTextClient = {
      generateStructuredJson: vi.fn().mockRejectedValue(timeoutErr),
    };

    await expect(
      analyzeReviewsWithGemini(sample, { maxRetries: 0 }, timeoutClient)
    ).rejects.toMatchObject({
      code: "AI_TIMEOUT",
      status: 504,
      retryable: true,
    });
  });
});

describe("POST /api/analyze route handler", () => {
  beforeEach(() => {
    resetRateLimitStoreForTests();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    resetRateLimitStoreForTests();
  });

  it("rejects invalid JSON bodies with 400", async () => {
    const { POST } = await import("@/app/api/analyze/route");
    const req = new NextRequest("http://localhost:3000/api/analyze", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.0.0.1" },
      body: "{bad-json",
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error.code).toBe("INVALID_JSON");
  });

  it("rejects empty reviews array with 400", async () => {
    const { POST } = await import("@/app/api/analyze/route");
    const req = new NextRequest("http://localhost:3000/api/analyze", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.0.0.2" },
      body: JSON.stringify({ reviews: [] }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error.code).toBe("VALIDATION_ERROR");
  });

  it("rejects requests without x-gemini-api-key header with 401", async () => {
    const { POST } = await import("@/app/api/analyze/route");
    const req = new NextRequest("http://localhost:3000/api/analyze", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.0.0.5" },
      body: JSON.stringify({
        reviews: [{ review_id: "R001", text: "Great build quality!" }],
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(401);
    const json = await res.json();
    expect(json.error.code).toBe("MISSING_API_KEY");
  });

  it("returns safe error without leaking API key when Gemini fails", async () => {
    const geminiModule = await import("@/lib/gemini");
    vi.spyOn(geminiModule, "analyzeReviewsWithGemini").mockRejectedValue(
      new GeminiServiceError(
        "INVALID_API_KEY",
        502,
        "AI provider authentication failed. Please verify your Gemini API key.",
        false
      )
    );

    const { POST } = await import("@/app/api/analyze/route");
    const req = new NextRequest("http://localhost:3000/api/analyze", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "10.0.0.3",
        "x-gemini-api-key": "AIzaSyFakeSecretTestKey123456",
      },
      body: JSON.stringify({
        reviews: [{ review_id: "R001", text: "Great build quality!" }],
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(502);
    const text = await res.text();
    expect(text).not.toContain("AIzaSyFakeSecretTestKey123456");
    expect(JSON.parse(text).error.code).toBe("INVALID_API_KEY");
  });

  it("returns 200 with stats, results, and insights on success", async () => {
    const geminiModule = await import("@/lib/gemini");
    vi.spyOn(geminiModule, "analyzeReviewsWithGemini").mockResolvedValue({
      model: "gemini-3.1-flash-lite",
      durationMs: 245,
      response: {
        results: [
          {
            review_id: "R001",
            sentiment: "POSITIVE",
            explanation: "Customer likes the build quality.",
            aspects: ["Build Quality"],
          },
          {
            review_id: "R002",
            sentiment: "NEGATIVE",
            explanation: "Customer reports late delivery.",
            aspects: ["Delivery"],
          },
        ],
        insights: {
          positive_themes: [],
          complaints: [],
          mentioned_aspects: [],
          strengths: [],
          areas_for_improvement: [],
          recommendations: [],
          insufficient_data_note: "Only 2 reviews analyzed.",
        },
      },
    });

    const { POST } = await import("@/app/api/analyze/route");
    const req = new NextRequest("http://localhost:3000/api/analyze", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "10.0.0.4",
        "x-gemini-api-key": "AIzaSyFakeSecretTestKey123456",
      },
      body: JSON.stringify({
        reviews: [
          { review_id: "R001", text: "Great build quality!" },
          { review_id: "R002", text: "Arrived 10 days late." },
        ],
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.stats).toEqual({
      total: 2,
      positive: 1,
      negative: 1,
      neutral: 0,
      positivePercentage: 50,
      negativePercentage: 50,
      neutralPercentage: 0,
    });
    expect(data.results).toHaveLength(2);
    expect(data.meta.model).toBe("gemini-3.1-flash-lite");
  });
});
