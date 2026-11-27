import fs from "node:fs";
import path from "node:path";
import { GoogleGenAI } from "@google/genai";
import {
  buildSentimentPrompt,
  GEMINI_CLASSIFICATION_ONLY_JSON_SCHEMA,
  SENTIMENT_SYSTEM_INSTRUCTION,
} from "../lib/prompt";
import { validateGeminiClassificationResponse } from "../lib/validation";
import type { ReviewInputItem, SentimentLabel } from "../types/sentiment";

interface EvalItem {
  review_id: string;
  category: string;
  expected: SentimentLabel;
  text: string;
}

const CLASSES: SentimentLabel[] = ["POSITIVE", "NEGATIVE", "NEUTRAL"];
const BATCH_SIZE = 25;

function loadEnvLocal(projectRoot: string) {
  const envPath = path.join(projectRoot, ".env.local");
  if (!fs.existsSync(envPath)) return;
  const raw = fs.readFileSync(envPath, "utf8").replace(/^\uFEFF/, "");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim();
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

async function main() {
  const projectRoot = process.cwd();
  loadEnvLocal(projectRoot);

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = (process.env.GEMINI_MODEL ?? "gemini-3.1-flash-lite").trim();
  if (!apiKey) {
    console.error("Missing GEMINI_API_KEY in environment or .env.local.");
    process.exit(1);
  }

  const datasetPath = path.join(projectRoot, "data", "eval-dataset.json");
  const dataset = JSON.parse(fs.readFileSync(datasetPath, "utf8")) as EvalItem[];
  const ai = new GoogleGenAI({ apiKey });

  const predictions = new Map<string, { predicted: SentimentLabel; explanation: string }>();
  const startedAt = Date.now();

  console.log(`Evaluating ${dataset.length} reviews on model "${model}" in batches of ${BATCH_SIZE}...`);

  for (let i = 0; i < dataset.length; i += BATCH_SIZE) {
    const slice = dataset.slice(i, i + BATCH_SIZE);
    const inputItems: ReviewInputItem[] = slice.map((item) => ({
      review_id: item.review_id,
      text: item.text,
    }));

    const prompt = buildSentimentPrompt(inputItems, false);
    const interaction = await ai.interactions.create(
      {
        model,
        input: prompt,
        system_instruction: SENTIMENT_SYSTEM_INSTRUCTION,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: GEMINI_CLASSIFICATION_ONLY_JSON_SCHEMA as unknown as Record<string, unknown>,
        },
        store: false,
      },
      { timeout: 60_000, maxRetries: 2 }
    );

    const validated = validateGeminiClassificationResponse(
      interaction.output_text,
      inputItems
    );

    for (const res of validated.results) {
      predictions.set(res.review_id, {
        predicted: res.sentiment,
        explanation: res.explanation,
      });
    }

    console.log(`  Batch ${Math.floor(i / BATCH_SIZE) + 1}/${Math.ceil(dataset.length / BATCH_SIZE)} complete (${predictions.size}/${dataset.length})`);
  }

  const durationMs = Date.now() - startedAt;

  // Compute confusion matrix: matrix[actual][predicted]
  const matrix: Record<SentimentLabel, Record<SentimentLabel, number>> = {
    POSITIVE: { POSITIVE: 0, NEGATIVE: 0, NEUTRAL: 0 },
    NEGATIVE: { POSITIVE: 0, NEGATIVE: 0, NEUTRAL: 0 },
    NEUTRAL: { POSITIVE: 0, NEGATIVE: 0, NEUTRAL: 0 },
  };

  let correct = 0;
  const misclassified: Array<{
    review_id: string;
    category: string;
    expected: SentimentLabel;
    predicted: SentimentLabel;
    text: string;
    explanation: string;
  }> = [];

  for (const item of dataset) {
    const pred = predictions.get(item.review_id);
    if (!pred) {
      throw new Error(`Missing prediction for ${item.review_id}`);
    }
    matrix[item.expected][pred.predicted] += 1;
    if (pred.predicted === item.expected) {
      correct += 1;
    } else {
      misclassified.push({
        review_id: item.review_id,
        category: item.category,
        expected: item.expected,
        predicted: pred.predicted,
        text: item.text,
        explanation: pred.explanation,
      });
    }
  }

  const accuracy = correct / dataset.length;
  const perClass = {} as Record<
    SentimentLabel,
    { support: number; tp: number; fp: number; fn: number; precision: number; recall: number; f1: number }
  >;

  for (const cls of CLASSES) {
    const tp = matrix[cls][cls];
    const fn = CLASSES.reduce(
      (sum, p) => (p === cls ? sum : sum + matrix[cls][p]),
      0
    );
    const fp = CLASSES.reduce(
      (sum, a) => (a === cls ? sum : sum + matrix[a][cls]),
      0
    );
    const support = tp + fn;
    const precision = tp + fp === 0 ? 0 : tp / (tp + fp);
    const recall = tp + fn === 0 ? 0 : tp / (tp + fn);
    const f1 =
      precision + recall === 0
        ? 0
        : (2 * precision * recall) / (precision + recall);

    perClass[cls] = {
      support,
      tp,
      fp,
      fn,
      precision: Math.round(precision * 10000) / 10000,
      recall: Math.round(recall * 10000) / 10000,
      f1: Math.round(f1 * 10000) / 10000,
    };
  }

  const report = {
    evaluated_at: new Date().toISOString(),
    model,
    dataset_size: dataset.length,
    duration_ms: durationMs,
    correct,
    accuracy: Math.round(accuracy * 10000) / 10000,
    accuracy_percent: `${(accuracy * 100).toFixed(2)}%`,
    per_class: perClass,
    confusion_matrix: matrix,
    misclassified,
  };

  const outDir = path.join(projectRoot, "evaluation");
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(
    path.join(outDir, "accuracy-report.json"),
    JSON.stringify(report, null, 2) + "\n",
    "utf8"
  );

  console.log("\n=== ACCURACY EVALUATION RESULTS ===");
  console.log(`Model: ${model}`);
  console.log(`Dataset Size: ${dataset.length}`);
  console.log(`Accuracy: ${correct}/${dataset.length} (${report.accuracy_percent})`);
  console.log(`Duration: ${(durationMs / 1000).toFixed(2)}s`);
  console.log("\nPer-Class Metrics:");
  console.table(perClass);
  console.log("\nConfusion Matrix (rows = actual, cols = predicted):");
  console.table(matrix);
  if (misclassified.length > 0) {
    console.log(`\nMisclassified (${misclassified.length}):`);
    for (const m of misclassified) {
      console.log(`- [${m.review_id} | ${m.category}] expected=${m.expected}, predicted=${m.predicted}: "${m.text}"`);
    }
  }
}

main().catch((err) => {
  console.error("Evaluation failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
