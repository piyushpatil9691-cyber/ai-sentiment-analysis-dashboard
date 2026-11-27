"use client";

import {
  AlertCircle,
  CheckCircle2,
  Compass,
  Info,
  Lightbulb,
  Tag,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import { EmptyState, SentimentBadge } from "@/components/StatusStates";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { ActionableInsights } from "@/types/sentiment";

interface AIInsightsProps {
  insights: ActionableInsights | null;
  reviewCount: number;
}

export function AIInsights({ insights, reviewCount }: AIInsightsProps) {
  if (!insights || reviewCount === 0) {
    return (
      <Card className="border-border bg-card">
        <CardHeader>
          <CardTitle className="text-base font-semibold text-foreground">
            Actionable Customer Insights
          </CardTitle>
          <CardDescription className="text-xs text-muted-foreground">
            Themes, complaints, aspects, and recommendations synthesized from
            analyzed reviews
          </CardDescription>
        </CardHeader>
        <CardContent>
          <EmptyState
            icon={Lightbulb}
            title="No insights generated yet"
            description="Analyze a batch of product reviews to extract recurring customer themes, product strengths, complaints, and evidence-backed recommendations."
          />
        </CardContent>
      </Card>
    );
  }

  const hasThemes =
    insights.positive_themes.length > 0 || insights.complaints.length > 0;
  const hasStrengthsOrIssues =
    insights.strengths.length > 0 ||
    insights.areas_for_improvement.length > 0;

  return (
    <section aria-label="AI-generated customer insights" className="space-y-4">
      {/* Human review disclaimer */}
      <div className="flex items-start gap-2.5 rounded-lg border border-sky-500/25 bg-sky-500/5 px-4 py-3 text-xs text-slate-300">
        <Info
          className="mt-0.5 h-4 w-4 shrink-0 text-sky-400"
          aria-hidden="true"
        />
        <p className="leading-relaxed">
          <strong className="font-semibold text-foreground">
            AI-Generated Insights Notice:
          </strong>{" "}
          These themes and recommendations are derived strictly from the{" "}
          {reviewCount} analyzed review{reviewCount === 1 ? "" : "s"} in the
          current session. Review supporting evidence with human judgment before
          making product or business decisions.
        </p>
      </div>

      {insights.insufficient_data_note ? (
        <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-amber-400"
            aria-hidden="true"
          />
          <p className="leading-relaxed">{insights.insufficient_data_note}</p>
        </div>
      ) : null}

      {/* Positive themes & Complaints */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="border-border bg-card">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <ThumbsUp
                className="h-4 w-4 text-emerald-400"
                aria-hidden="true"
              />
              <CardTitle className="text-sm font-semibold text-foreground">
                Common Positive Themes
              </CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            {insights.positive_themes.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No recurring positive themes identified in this batch.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {insights.positive_themes.map((item) => (
                  <li
                    key={item.theme}
                    className="rounded-md border border-border bg-background/50 p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-emerald-300">
                        {item.theme}
                      </span>
                      <span className="rounded border border-emerald-500/25 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-emerald-400">
                        {item.evidence_count} mention
                        {item.evidence_count === 1 ? "" : "s"}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      {item.summary}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card className="border-border bg-card">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <ThumbsDown
                className="h-4 w-4 text-red-400"
                aria-hidden="true"
              />
              <CardTitle className="text-sm font-semibold text-foreground">
                Common Customer Complaints
              </CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            {insights.complaints.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No recurring customer complaints identified in this batch.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {insights.complaints.map((item) => (
                  <li
                    key={item.theme}
                    className="rounded-md border border-border bg-background/50 p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-red-300">
                        {item.theme}
                      </span>
                      <span className="rounded border border-red-500/25 bg-red-500/10 px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-red-400">
                        {item.evidence_count} mention
                        {item.evidence_count === 1 ? "" : "s"}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      {item.summary}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Frequently mentioned aspects */}
      <Card className="border-border bg-card">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <Tag className="h-4 w-4 text-sky-400" aria-hidden="true" />
            <CardTitle className="text-sm font-semibold text-foreground">
              Frequently Mentioned Product Aspects
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          {insights.mentioned_aspects.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No distinct product aspects appeared frequently enough to report.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {insights.mentioned_aspects.map((aspect) => (
                <div
                  key={aspect.aspect}
                  className="flex items-center justify-between gap-2 rounded-md border border-border bg-background/50 px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {aspect.aspect}
                    </p>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      {aspect.mentions} mention
                      {aspect.mentions === 1 ? "" : "s"}
                    </p>
                  </div>
                  <SentimentBadge sentiment={aspect.dominant_sentiment} />
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Strengths & Areas requiring improvement */}
      {hasStrengthsOrIssues || hasThemes ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card className="border-border bg-card">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <CheckCircle2
                  className="h-4 w-4 text-emerald-400"
                  aria-hidden="true"
                />
                <CardTitle className="text-sm font-semibold text-foreground">
                  Product Strengths
                </CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              {insights.strengths.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Insufficient positive evidence to summarize product strengths.
                </p>
              ) : (
                <ul className="space-y-2 text-sm text-slate-300">
                  {insights.strengths.map((strength, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span
                        className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400"
                        aria-hidden="true"
                      />
                      <span>{strength}</span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card className="border-border bg-card">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <AlertCircle
                  className="h-4 w-4 text-amber-400"
                  aria-hidden="true"
                />
                <CardTitle className="text-sm font-semibold text-foreground">
                  Areas Requiring Improvement
                </CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              {insights.areas_for_improvement.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No major improvement areas surfaced in the analyzed reviews.
                </p>
              ) : (
                <ul className="space-y-2 text-sm text-slate-300">
                  {insights.areas_for_improvement.map((area, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span
                        className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400"
                        aria-hidden="true"
                      />
                      <span>{area}</span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* Actionable recommendations */}
      <Card className="border-border bg-card">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <Compass className="h-4 w-4 text-sky-400" aria-hidden="true" />
            <CardTitle className="text-sm font-semibold text-foreground">
              Actionable Recommendations
            </CardTitle>
          </div>
          <CardDescription className="text-xs text-muted-foreground">
            Concrete next steps tied directly to review IDs in this batch
          </CardDescription>
        </CardHeader>
        <CardContent>
          {insights.recommendations.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Insufficient evidence to propose specific action items for this
              batch.
            </p>
          ) : (
            <ol className="space-y-3">
              {insights.recommendations.map((rec, idx) => (
                <li
                  key={idx}
                  className="rounded-md border border-border bg-background/50 p-3.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="text-sm font-medium text-foreground">
                      {idx + 1}. {rec.recommendation}
                    </p>
                    {rec.evidence_review_ids.length > 0 ? (
                      <div className="flex flex-wrap items-center gap-1">
                        {rec.evidence_review_ids.map((id) => (
                          <span
                            key={id}
                            className="rounded border border-sky-500/25 bg-sky-500/10 px-1.5 py-0.5 font-mono text-[11px] text-sky-300"
                          >
                            {id}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                    {rec.rationale}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
