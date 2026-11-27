import { NextRequest, NextResponse } from "next/server";
import {
  analyzeReviewsWithGemini,
  GeminiServiceError,
} from "@/lib/gemini";
import {
  checkRateLimit,
  extractClientIdentifier,
} from "@/lib/rate-limit";
import {
  calculateSentimentStats,
  mergeClassificationResults,
  normalizeInsights,
} from "@/lib/sentiment";
import {
  AnalyzeRequestSchema,
  MAX_REQUEST_BODY_BYTES,
} from "@/lib/validation";
import type {
  AnalyzeResponsePayload,
  ApiErrorPayload,
} from "@/types/sentiment";

export const maxDuration = 60;

function jsonError(
  status: number,
  code: string,
  message: string,
  retryable: boolean,
  extraHeaders?: Record<string, string>,
  retryAfterSeconds?: number
): NextResponse<ApiErrorPayload> {
  const payload: ApiErrorPayload = {
    error: {
      code,
      message,
      retryable,
      ...(retryAfterSeconds !== undefined
        ? { retry_after_seconds: retryAfterSeconds }
        : {}),
    },
  };

  return NextResponse.json(payload, {
    status,
    headers: {
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}

export async function POST(request: NextRequest) {
  const clientId = extractClientIdentifier(request.headers);
  const rateDecision = checkRateLimit(clientId);

  const rateHeaders: Record<string, string> = {
    "X-RateLimit-Limit": String(rateDecision.limit),
    "X-RateLimit-Remaining": String(rateDecision.remaining),
    "X-RateLimit-Reset": String(Math.ceil(rateDecision.resetAtMs / 1000)),
  };

  if (!rateDecision.allowed) {
    return jsonError(
      429,
      "RATE_LIMITED",
      `Too many analysis requests. Please wait ${rateDecision.retryAfterSeconds} second(s) before trying again.`,
      true,
      {
        ...rateHeaders,
        "Retry-After": String(rateDecision.retryAfterSeconds),
      },
      rateDecision.retryAfterSeconds
    );
  }

  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const declaredLength = Number.parseInt(contentLengthHeader, 10);
    if (
      Number.isFinite(declaredLength) &&
      declaredLength > MAX_REQUEST_BODY_BYTES
    ) {
      return jsonError(
        413,
        "PAYLOAD_TOO_LARGE",
        `Request body exceeds the ${MAX_REQUEST_BODY_BYTES.toLocaleString()}-byte limit.`,
        false,
        rateHeaders
      );
    }
  }

  let rawBodyText: string;
  try {
    rawBodyText = await request.text();
  } catch {
    return jsonError(
      400,
      "BODY_READ_ERROR",
      "Unable to read request body.",
      false,
      rateHeaders
    );
  }

  if (Buffer.byteLength(rawBodyText, "utf8") > MAX_REQUEST_BODY_BYTES) {
    return jsonError(
      413,
      "PAYLOAD_TOO_LARGE",
      `Request body exceeds the ${MAX_REQUEST_BODY_BYTES.toLocaleString()}-byte limit.`,
      false,
      rateHeaders
    );
  }

  if (rawBodyText.trim().length === 0) {
    return jsonError(
      400,
      "EMPTY_BODY",
      "Request body cannot be empty. Provide a JSON object with a non-empty reviews array.",
      false,
      rateHeaders
    );
  }

  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(rawBodyText);
  } catch {
    return jsonError(
      400,
      "INVALID_JSON",
      "Request body contains invalid JSON.",
      false,
      rateHeaders
    );
  }

  const validatedInput = AnalyzeRequestSchema.safeParse(parsedBody);
  if (!validatedInput.success) {
    const firstIssue = validatedInput.error.issues[0];
    return jsonError(
      400,
      "VALIDATION_ERROR",
      firstIssue?.message ?? "Submitted reviews failed validation.",
      false,
      rateHeaders
    );
  }

  const userApiKey = request.headers.get("x-gemini-api-key")?.trim() ?? "";
  if (!userApiKey) {
    return jsonError(
      401,
      "MISSING_API_KEY",
      "Please enter your Gemini API key to analyze reviews.",
      false,
      rateHeaders
    );
  }

  try {
    const { reviews } = validatedInput.data;
    const { response, model, durationMs } = await analyzeReviewsWithGemini(
      reviews,
      { includeInsights: true, apiKey: userApiKey }
    );

    const mergedResults = mergeClassificationResults(reviews, response);
    const stats = calculateSentimentStats(mergedResults);
    const insights = normalizeInsights(response.insights, reviews.length);

    const payload: AnalyzeResponsePayload = {
      results: mergedResults,
      stats,
      insights,
      meta: {
        model,
        analyzed_at: new Date().toISOString(),
        review_count: mergedResults.length,
        duration_ms: durationMs,
      },
    };

    return NextResponse.json(payload, {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
        ...rateHeaders,
      },
    });
  } catch (error) {
    if (error instanceof GeminiServiceError) {
      return jsonError(
        error.status,
        error.code,
        error.message,
        error.retryable,
        rateHeaders
      );
    }

    return jsonError(
      500,
      "INTERNAL_ERROR",
      "An unexpected server error occurred while analyzing reviews.",
      false,
      rateHeaders
    );
  }
}
