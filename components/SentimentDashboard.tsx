"use client";

import { useMemo, useRef, useState } from "react";
import { Clock, FlaskConical, RotateCcw } from "lucide-react";
import { AIInsights } from "@/components/AIInsights";
import { DashboardHeader } from "@/components/DashboardHeader";
import { ReviewInput } from "@/components/ReviewInput";
import { ReviewTable } from "@/components/ReviewTable";
import { SearchFilter, type SentimentFilter } from "@/components/SearchFilter";
import {
  SentimentBarChart,
  SentimentChart,
} from "@/components/SentimentCharts";
import { Sidebar } from "@/components/Sidebar";
import { StatCards } from "@/components/StatCards";
import { ErrorState, LoadingState } from "@/components/StatusStates";
import { Button } from "@/components/ui/button";
import { SAMPLE_REVIEW_PRESETS } from "@/lib/sentiment";
import { parseMultilineReviews } from "@/lib/validation";
import type {
  AnalyzeResponsePayload,
  ApiErrorPayload,
  DashboardSection,
  SentimentStats,
  SortDirection,
  SortField,
} from "@/types/sentiment";

const EMPTY_STATS: SentimentStats = {
  total: 0,
  positive: 0,
  negative: 0,
  neutral: 0,
  positivePercentage: 0,
  negativePercentage: 0,
  neutralPercentage: 0,
};

const SENTIMENT_SORT_ORDER = {
  POSITIVE: 0,
  NEUTRAL: 1,
  NEGATIVE: 2,
} as const;

const idCollator = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: "base",
});

export function SentimentDashboard() {
  const [activeSection, setActiveSection] =
    useState<DashboardSection>("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [apiKey, setApiKey] = useState("");
  const [rawInput, setRawInput] = useState("");
  const [activeSampleLabel, setActiveSampleLabel] = useState<string | null>(
    null
  );
  const [analyzedFromSample, setAnalyzedFromSample] = useState<string | null>(
    null
  );

  const [validationError, setValidationError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<{
    code: string;
    message: string;
    retryable: boolean;
  } | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [pendingCount, setPendingCount] = useState<number>(0);
  const [analysisData, setAnalysisData] =
    useState<AnalyzeResponsePayload | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [sentimentFilter, setSentimentFilter] =
    useState<SentimentFilter>("ALL");
  const [sortField, setSortField] = useState<SortField>("review_id");
  const [sortDirection, setSortDirection] = useState<SortDirection>("asc");

  const mainHeadingRef = useRef<HTMLDivElement>(null);

  const hasResults = Boolean(
    analysisData && analysisData.results.length > 0
  );
  const stats = analysisData?.stats ?? EMPTY_STATS;

  const filteredAndSortedResults = useMemo(() => {
    if (!analysisData) return [];

    const q = searchQuery.trim().toLowerCase();
    const filtered = analysisData.results.filter((item) => {
      if (sentimentFilter !== "ALL" && item.sentiment !== sentimentFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.review_id.toLowerCase().includes(q) ||
        item.text.toLowerCase().includes(q) ||
        item.explanation.toLowerCase().includes(q) ||
        item.aspects.some((aspect) => aspect.toLowerCase().includes(q))
      );
    });

    const factor = sortDirection === "asc" ? 1 : -1;
    return [...filtered].sort((a, b) => {
      if (sortField === "review_id") {
        return factor * idCollator.compare(a.review_id, b.review_id);
      }
      if (sortField === "sentiment") {
        const diff =
          SENTIMENT_SORT_ORDER[a.sentiment] -
          SENTIMENT_SORT_ORDER[b.sentiment];
        if (diff !== 0) return factor * diff;
        return idCollator.compare(a.review_id, b.review_id);
      }
      const lenDiff = a.text.length - b.text.length;
      if (lenDiff !== 0) return factor * lenDiff;
      return idCollator.compare(a.review_id, b.review_id);
    });
  }, [analysisData, searchQuery, sentimentFilter, sortField, sortDirection]);

  async function handleAnalyze() {
    setApiError(null);

    const trimmedKey = apiKey.trim();
    if (!trimmedKey) {
      setValidationError("Please enter your Gemini API key before analyzing.");
      return;
    }

    const parsed = parseMultilineReviews(rawInput);
    if (parsed.error || parsed.reviews.length === 0) {
      setValidationError(
        parsed.error ?? "Please enter at least one product review."
      );
      return;
    }

    setValidationError(null);
    setIsLoading(true);
    setPendingCount(parsed.reviews.length);
    const sampleMarker = activeSampleLabel;

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-gemini-api-key": trimmedKey,
        },
        body: JSON.stringify({ reviews: parsed.reviews }),
      });

      const body = (await response.json().catch(() => null)) as
        | AnalyzeResponsePayload
        | ApiErrorPayload
        | null;

      if (!response.ok) {
        const errObj =
          body && "error" in body
            ? body.error
            : {
                code: "REQUEST_FAILED",
                message: `Server returned status ${response.status}. Please try again.`,
                retryable: response.status >= 500 || response.status === 429,
              };
        setApiError(errObj);
        return;
      }

      if (!body || !("results" in body)) {
        setApiError({
          code: "INVALID_RESPONSE",
          message: "Received an unexpected response format from the server.",
          retryable: false,
        });
        return;
      }

      setAnalysisData(body);
      setAnalyzedFromSample(sampleMarker);
      setSearchQuery("");
      setSentimentFilter("ALL");
      if (activeSection === "analyze") {
        setActiveSection("overview");
      }
    } catch {
      setApiError({
        code: "NETWORK_FAILURE",
        message:
          "Network error while contacting the analysis endpoint. Check your connection and retry.",
        retryable: true,
      });
    } finally {
      setIsLoading(false);
      setPendingCount(0);
    }
  }

  function handleLoadSample(presetId: string) {
    const preset = SAMPLE_REVIEW_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setRawInput(preset.reviews.join("\n"));
    setActiveSampleLabel(preset.label);
    setValidationError(null);
    setApiError(null);
  }

  function handleRawInputChange(value: string) {
    setRawInput(value);
    if (validationError) {
      setValidationError(null);
    }
    if (activeSampleLabel) {
      setActiveSampleLabel(null);
    }
  }

  function handleClearInput() {
    setRawInput("");
    setActiveSampleLabel(null);
    setValidationError(null);
    setApiError(null);
  }

  function handleResetResults() {
    setAnalysisData(null);
    setAnalyzedFromSample(null);
    setSearchQuery("");
    setSentimentFilter("ALL");
    setApiError(null);
  }

  function handleSortColumn(field: SortField) {
    if (sortField === field) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDirection("asc");
    }
  }

  function handleHeaderSearch(value: string) {
    setSearchQuery(value);
    if (
      value.trim().length > 0 &&
      activeSection !== "overview" &&
      activeSection !== "results"
    ) {
      setActiveSection("results");
    }
  }

  return (
    <div className="flex min-h-dvh w-full bg-background text-foreground">
      <a
        href="#main-workspace"
        className="visually-hidden fixed top-3 left-3 z-50 rounded-md bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground shadow-lg"
      >
        Skip to main content
      </a>

      <Sidebar
        activeSection={activeSection}
        onSelectSection={(section) => {
          setActiveSection(section);
          mainHeadingRef.current?.focus();
        }}
        hasResults={hasResults}
        reviewCount={stats.total}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <DashboardHeader
          activeSection={activeSection}
          searchQuery={searchQuery}
          onSearchChange={handleHeaderSearch}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onJumpToAnalyze={() => setActiveSection("analyze")}
          hasResults={hasResults}
          lastModel={analysisData?.meta.model}
        />

        <main
          id="main-workspace"
          ref={mainHeadingRef}
          tabIndex={-1}
          className="mx-auto w-full max-w-[1440px] flex-1 space-y-6 px-4 py-6 outline-none sm:px-6"
        >
          {/* Active batch metadata & sample disclosure */}
          {analysisData ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card/70 px-4 py-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-3 text-muted-foreground">
                <span className="inline-flex items-center gap-1.5 text-foreground">
                  <Clock className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                  <span>
                    Analyzed{" "}
                    <strong className="font-mono">
                      {analysisData.meta.review_count}
                    </strong>{" "}
                    review{analysisData.meta.review_count === 1 ? "" : "s"} in{" "}
                    <strong className="font-mono">
                      {(analysisData.meta.duration_ms / 1000).toFixed(2)}s
                    </strong>
                  </span>
                </span>
                {analyzedFromSample ? (
                  <span className="inline-flex items-center gap-1.5 rounded border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-amber-300">
                    <FlaskConical className="h-3 w-3" aria-hidden="true" />
                    <span>Sample Dataset: {analyzedFromSample}</span>
                  </span>
                ) : null}
              </div>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleResetResults}
                className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear Results</span>
              </Button>
            </div>
          ) : null}

          {apiError ? (
            <ErrorState
              code={apiError.code}
              message={apiError.message}
              retryable={apiError.retryable}
              onRetry={handleAnalyze}
              onDismiss={() => setApiError(null)}
            />
          ) : null}

          {isLoading ? (
            <LoadingState reviewCount={pendingCount} />
          ) : (
            <>
              {activeSection === "overview" ? (
                <div className="space-y-6">
                  <StatCards stats={stats} hasResults={hasResults} />

                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                    <SentimentChart stats={stats} hasResults={hasResults} />
                    <SentimentBarChart stats={stats} hasResults={hasResults} />
                  </div>

                  <ReviewInput
                    apiKey={apiKey}
                    onApiKeyChange={(val) => {
                      setApiKey(val);
                      if (validationError) setValidationError(null);
                      if (apiError) setApiError(null);
                    }}
                    rawInput={rawInput}
                    onRawInputChange={handleRawInputChange}
                    onAnalyze={handleAnalyze}
                    onClear={handleClearInput}
                    onLoadSample={handleLoadSample}
                    isLoading={isLoading}
                    validationError={validationError}
                    activeSampleLabel={activeSampleLabel}
                  />

                  {hasResults ? (
                    <div className="space-y-4">
                      <SearchFilter
                        searchQuery={searchQuery}
                        onSearchChange={setSearchQuery}
                        sentimentFilter={sentimentFilter}
                        onSentimentFilterChange={setSentimentFilter}
                        sortField={sortField}
                        onSortFieldChange={setSortField}
                        sortDirection={sortDirection}
                        onToggleSortDirection={() =>
                          setSortDirection((prev) =>
                            prev === "asc" ? "desc" : "asc"
                          )
                        }
                        stats={stats}
                        filteredCount={filteredAndSortedResults.length}
                      />

                      <ReviewTable
                        results={filteredAndSortedResults}
                        hasAnyResults={hasResults}
                        sortField={sortField}
                        sortDirection={sortDirection}
                        onSortColumn={handleSortColumn}
                        onResetFilters={() => {
                          setSearchQuery("");
                          setSentimentFilter("ALL");
                        }}
                      />

                      <AIInsights
                        insights={analysisData?.insights ?? null}
                        reviewCount={stats.total}
                      />
                    </div>
                  ) : null}
                </div>
              ) : null}

              {activeSection === "analyze" ? (
                <div className="space-y-6">
                  <ReviewInput
                    apiKey={apiKey}
                    onApiKeyChange={(val) => {
                      setApiKey(val);
                      if (validationError) setValidationError(null);
                      if (apiError) setApiError(null);
                    }}
                    rawInput={rawInput}
                    onRawInputChange={handleRawInputChange}
                    onAnalyze={handleAnalyze}
                    onClear={handleClearInput}
                    onLoadSample={handleLoadSample}
                    isLoading={isLoading}
                    validationError={validationError}
                    activeSampleLabel={activeSampleLabel}
                  />

                  {hasResults ? (
                    <StatCards stats={stats} hasResults={hasResults} />
                  ) : null}
                </div>
              ) : null}

              {activeSection === "results" ? (
                <div className="space-y-4">
                  <StatCards stats={stats} hasResults={hasResults} />

                  {hasResults ? (
                    <SearchFilter
                      searchQuery={searchQuery}
                      onSearchChange={setSearchQuery}
                      sentimentFilter={sentimentFilter}
                      onSentimentFilterChange={setSentimentFilter}
                      sortField={sortField}
                      onSortFieldChange={setSortField}
                      sortDirection={sortDirection}
                      onToggleSortDirection={() =>
                        setSortDirection((prev) =>
                          prev === "asc" ? "desc" : "asc"
                        )
                      }
                      stats={stats}
                      filteredCount={filteredAndSortedResults.length}
                    />
                  ) : null}

                  <ReviewTable
                    results={filteredAndSortedResults}
                    hasAnyResults={hasResults}
                    sortField={sortField}
                    sortDirection={sortDirection}
                    onSortColumn={handleSortColumn}
                    onResetFilters={() => {
                      setSearchQuery("");
                      setSentimentFilter("ALL");
                    }}
                  />
                </div>
              ) : null}

              {activeSection === "insights" ? (
                <div className="space-y-6">
                  <StatCards stats={stats} hasResults={hasResults} />
                  <AIInsights
                    insights={analysisData?.insights ?? null}
                    reviewCount={stats.total}
                  />
                </div>
              ) : null}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
