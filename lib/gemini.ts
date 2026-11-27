import "server-only";

import { GoogleGenAI } from "@google/genai";
import {
  buildSentimentPrompt,
  GEMINI_CLASSIFICATION_ONLY_JSON_SCHEMA,
  GEMINI_RESPONSE_JSON_SCHEMA,
  SENTIMENT_SYSTEM_INSTRUCTION,
} from "@/lib/prompt";
import {
  type GeminiAnalyzeResponse,
  validateGeminiClassificationResponse,
} from "@/lib/validation";
import type { ReviewInputItem } from "@/types/sentiment";

const DEFAULT_MODEL = "gemini-3.1-flash-lite";
const DEFAULT_TIMEOUT_MS = 45_000;
const MAX_TRANSIENT_RETRIES = 2;

export class GeminiServiceError extends Error {
  readonly code: string;
  readonly status: number;
  readonly retryable: boolean;

  constructor(
    code: string,
    status: number,
    message: string,
    retryable = false
  ) {
    super(message);
    this.name = "GeminiServiceError";
    this.code = code;
    this.status = status;
    this.retryable = retryable;
  }
}

export interface GeminiExecutionOptions {
  apiKey?: string;
  model?: string;
  timeoutMs?: number;
  includeInsights?: boolean;
  maxRetries?: number;
}

export interface GeminiTextClient {
  generateStructuredJson(params: {
    model: string;
    systemInstruction: string;
    prompt: string;
    schema: Record<string, unknown>;
    timeoutMs: number;
    signal: AbortSignal;
  }): Promise<string | null | undefined>;
}

function readTimeoutMs(override?: number): number {
  if (override && override > 0) return override;
  const raw = process.env.GEMINI_TIMEOUT_MS;
  if (!raw) return DEFAULT_TIMEOUT_MS;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed >= 1000 ? parsed : DEFAULT_TIMEOUT_MS;
}

export function getConfiguredGeminiModel(override?: string): string {
  const candidate = (override ?? process.env.GEMINI_MODEL ?? DEFAULT_MODEL).trim();
  return candidate.length > 0 ? candidate : DEFAULT_MODEL;
}

function getValidatedApiKey(overrideKey?: string): string {
  const raw = (overrideKey !== undefined ? overrideKey : process.env.GEMINI_API_KEY ?? "").trim();
  if (
    !raw ||
    raw === "your_gemini_api_key_here" ||
    raw.toLowerCase().includes("placeholder")
  ) {
    throw new GeminiServiceError(
      "MISSING_API_KEY",
      overrideKey !== undefined ? 401 : 503,
      overrideKey !== undefined
        ? "Gemini API key is required. Enter your Gemini API key in the dashboard."
        : "AI service is not configured. Set GEMINI_API_KEY in your environment.",
      false
    );
  }
  return raw;
}

function createDefaultGeminiClient(overrideKey?: string): GeminiTextClient {
  const apiKey = getValidatedApiKey(overrideKey);
  const ai = new GoogleGenAI({ apiKey });

  return {
    async generateStructuredJson({
      model,
      systemInstruction,
      prompt,
      schema,
      timeoutMs,
      signal,
    }) {
      const interaction = await ai.interactions.create(
        {
          model,
          input: prompt,
          system_instruction: systemInstruction,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema,
          },
          store: false,
        },
        {
          timeout: timeoutMs,
          maxRetries: 0,
          fetchOptions: { signal },
        }
      );

      return interaction.output_text;
    },
  };
}

function extractHttpStatus(error: unknown): number | undefined {
  if (!error || typeof error !== "object") return undefined;
  const candidate = error as { status?: unknown; statusCode?: unknown };
  if (typeof candidate.status === "number") return candidate.status;
  if (typeof candidate.statusCode === "number") return candidate.statusCode;
  return undefined;
}

function extractErrorName(error: unknown): string {
  if (error instanceof Error) return error.name;
  return "";
}

function extractErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error ?? "");
}

export function mapProviderError(error: unknown): GeminiServiceError {
  if (error instanceof GeminiServiceError) {
    return error;
  }

  const name = extractErrorName(error);
  const message = extractErrorMessage(error);
  const lower = message.toLowerCase();
  const status = extractHttpStatus(error);

  if (
    name === "ResponseIntegrityError" &&
    typeof (error as { code?: unknown }).code === "string"
  ) {
    return new GeminiServiceError(
      (error as { code: string }).code,
      502,
      message,
      false
    );
  }

  if (
    name === "AbortError" ||
    name === "APIUserAbortError" ||
    name === "RequestTimeoutError" ||
    status === 408 ||
    status === 504 ||
    lower.includes("timed out") ||
    lower.includes("timeout")
  ) {
    return new GeminiServiceError(
      "AI_TIMEOUT",
      504,
      "The AI analysis request timed out before completing. Try again or submit fewer reviews.",
      true
    );
  }

  if (
    status === 401 ||
    status === 403 ||
    lower.includes("api_key_invalid") ||
    lower.includes("api key not valid") ||
    lower.includes("permission denied") ||
    lower.includes("unauthenticated")
  ) {
    return new GeminiServiceError(
      "INVALID_API_KEY",
      502,
      "AI provider authentication failed. Please verify the server GEMINI_API_KEY.",
      false
    );
  }

  if (
    status === 429 ||
    lower.includes("resource_exhausted") ||
    lower.includes("quota") ||
    lower.includes("rate limit")
  ) {
    return new GeminiServiceError(
      "QUOTA_EXCEEDED",
      429,
      "Gemini API quota or rate limit exceeded. Please wait a moment and try again.",
      true
    );
  }

  if (status === 404 || lower.includes("not found")) {
    return new GeminiServiceError(
      "MODEL_NOT_FOUND",
      502,
      "The configured Gemini model was not found or is unavailable for this endpoint.",
      false
    );
  }

  if (status === 400) {
    return new GeminiServiceError(
      "UPSTREAM_BAD_REQUEST",
      502,
      "The AI service rejected the request payload.",
      false
    );
  }

  if (
    name === "APIConnectionError" ||
    name === "ConnectionError" ||
    (status !== undefined && status >= 500) ||
    lower.includes("fetch failed") ||
    lower.includes("network") ||
    lower.includes("econnreset") ||
    lower.includes("econnrefused") ||
    lower.includes("enotfound")
  ) {
    return new GeminiServiceError(
      "NETWORK_ERROR",
      503,
      "Unable to reach the AI service due to a transient network or upstream outage. Please retry.",
      true
    );
  }

  return new GeminiServiceError(
    "AI_SERVICE_ERROR",
    502,
    "The AI service encountered an unexpected error while processing your request.",
    false
  );
}

function isTransientError(mapped: GeminiServiceError): boolean {
  return (
    mapped.retryable &&
    (mapped.code === "NETWORK_ERROR" ||
      mapped.code === "QUOTA_EXCEEDED" ||
      mapped.code === "AI_TIMEOUT")
  );
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

export async function analyzeReviewsWithGemini(
  reviews: ReviewInputItem[],
  options: GeminiExecutionOptions = {},
  injectedClient?: GeminiTextClient
): Promise<{
  response: GeminiAnalyzeResponse;
  model: string;
  durationMs: number;
}> {
  const client = injectedClient ?? createDefaultGeminiClient(options.apiKey);
  const model = getConfiguredGeminiModel(options.model);
  const timeoutMs = readTimeoutMs(options.timeoutMs);
  const includeInsights = options.includeInsights ?? true;
  const maxRetries = options.maxRetries ?? MAX_TRANSIENT_RETRIES;

  const prompt = buildSentimentPrompt(reviews, includeInsights);
  const schema = includeInsights
    ? (GEMINI_RESPONSE_JSON_SCHEMA as unknown as Record<string, unknown>)
    : (GEMINI_CLASSIFICATION_ONLY_JSON_SCHEMA as unknown as Record<
        string,
        unknown
      >);

  const startedAt = Date.now();
  let lastError: GeminiServiceError | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const rawText = await client.generateStructuredJson({
        model,
        systemInstruction: SENTIMENT_SYSTEM_INSTRUCTION,
        prompt,
        schema,
        timeoutMs,
        signal: controller.signal,
      });

      const validated = validateGeminiClassificationResponse(rawText, reviews);

      return {
        response: validated,
        model,
        durationMs: Date.now() - startedAt,
      };
    } catch (err) {
      const mapped = mapProviderError(err);
      lastError = mapped;

      if (!isTransientError(mapped) || attempt === maxRetries) {
        throw mapped;
      }

      const backoffMs = 400 * Math.pow(2, attempt);
      await sleep(backoffMs);
    } finally {
      clearTimeout(timer);
    }
  }

  throw (
    lastError ??
    new GeminiServiceError(
      "AI_SERVICE_ERROR",
      502,
      "Analysis failed after exhausting retries.",
      false
    )
  );
}
