"use client";

import { useId } from "react";
import { FlaskConical, Loader2, Sparkles, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { SAMPLE_REVIEW_PRESETS } from "@/lib/sentiment";
import {
  MAX_REVIEW_LENGTH,
  MAX_REVIEWS_PER_REQUEST,
} from "@/lib/validation";

interface ReviewInputProps {
  rawInput: string;
  onRawInputChange: (value: string) => void;
  onAnalyze: () => void;
  onClear: () => void;
  onLoadSample: (presetId: string) => void;
  isLoading: boolean;
  validationError: string | null;
  activeSampleLabel: string | null;
}

export function ReviewInput({
  rawInput,
  onRawInputChange,
  onAnalyze,
  onClear,
  onLoadSample,
  isLoading,
  validationError,
  activeSampleLabel,
}: ReviewInputProps) {
  const textareaId = useId();
  const helperId = useId();
  const errorId = useId();

  const nonEmptyLines = rawInput
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  const reviewCount = nonEmptyLines.length;
  const maxLineLength = nonEmptyLines.reduce(
    (max, line) => Math.max(max, line.length),
    0
  );
  const countExceeded = reviewCount > MAX_REVIEWS_PER_REQUEST;
  const lengthExceeded = maxLineLength > MAX_REVIEW_LENGTH;

  return (
    <Card className="border-border bg-card">
      <CardHeader className="border-b border-border pb-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base font-semibold text-foreground">
              Batch Review Input
            </CardTitle>
            <CardDescription className="mt-0.5 text-xs text-muted-foreground">
              Enter one product review per line (up to {MAX_REVIEWS_PER_REQUEST}{" "}
              reviews, {MAX_REVIEW_LENGTH.toLocaleString()} chars max per
              review).
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {SAMPLE_REVIEW_PRESETS.map((preset) => (
              <Button
                key={preset.id}
                type="button"
                variant="outline"
                size="sm"
                disabled={isLoading}
                onClick={() => onLoadSample(preset.id)}
                className="h-8 border-border bg-secondary/70 text-xs text-secondary-foreground hover:bg-secondary"
              >
                <FlaskConical className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                <span>{preset.label}</span>
              </Button>
            ))}
          </div>
        </div>

        {activeSampleLabel ? (
          <div className="mt-3 flex items-center gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-300">
            <FlaskConical className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              <strong>Sample Data Loaded:</strong> {activeSampleLabel} —
              synthetic demonstration reviews, not live customer records.
            </span>
          </div>
        ) : null}
      </CardHeader>

      <CardContent className="pt-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onAnalyze();
          }}
          className="space-y-4"
          noValidate
        >
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor={textareaId}
                className="text-sm font-medium text-foreground"
              >
                Product Reviews (one per line)
              </label>

              <div className="flex items-center gap-3 font-mono text-xs tabular-nums">
                <span
                  className={
                    countExceeded ? "text-red-400 font-semibold" : "text-muted-foreground"
                  }
                >
                  {reviewCount} / {MAX_REVIEWS_PER_REQUEST} reviews
                </span>
                <span className="text-border" aria-hidden="true">
                  |
                </span>
                <span
                  className={
                    lengthExceeded ? "text-red-400 font-semibold" : "text-muted-foreground"
                  }
                >
                  Max line: {maxLineLength.toLocaleString()} /{" "}
                  {MAX_REVIEW_LENGTH.toLocaleString()} chars
                </span>
              </div>
            </div>

            <Textarea
              id={textareaId}
              name="reviews"
              rows={8}
              value={rawInput}
              onChange={(e) => onRawInputChange(e.target.value)}
              disabled={isLoading}
              aria-invalid={Boolean(validationError)}
              aria-describedby={
                validationError ? `${helperId} ${errorId}` : helperId
              }
              placeholder={
                "Battery lasts two full days and charging is super fast.\nArrived damaged and customer support never responded.\nPackaging was standard cardboard, delivery took three days."
              }
              className="min-h-[180px] resize-y bg-background/80 font-normal text-sm leading-relaxed text-foreground placeholder:text-muted-foreground/60"
            />

            <p id={helperId} className="text-xs text-muted-foreground">
              Blank lines are ignored. Duplicate review texts are preserved as
              separate review entries with unique IDs.
            </p>

            {validationError ? (
              <p
                id={errorId}
                role="alert"
                className="text-xs font-medium text-red-400"
              >
                {validationError}
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="submit"
                disabled={isLoading}
                className="h-9 bg-primary px-4 font-medium text-primary-foreground hover:bg-primary/90"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Analyzing...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    <span>Analyze Sentiment</span>
                  </>
                )}
              </Button>

              <Button
                type="button"
                variant="outline"
                disabled={isLoading || rawInput.length === 0}
                onClick={onClear}
                className="h-9 border-border bg-secondary/60 text-secondary-foreground hover:bg-secondary"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>Clear</span>
              </Button>
            </div>

            <p className="text-[11px] text-muted-foreground">
              Protected by input validation, size caps, and prompt-injection
              isolation.
            </p>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
