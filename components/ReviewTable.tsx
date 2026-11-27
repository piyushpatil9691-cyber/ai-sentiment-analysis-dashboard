"use client";

import { useId } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, FileText } from "lucide-react";
import { EmptyState, SentimentBadge } from "@/components/StatusStates";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type {
  ReviewSentimentResult,
  SortDirection,
  SortField,
} from "@/types/sentiment";

interface ReviewTableProps {
  results: ReviewSentimentResult[];
  hasAnyResults: boolean;
  sortField: SortField;
  sortDirection: SortDirection;
  onSortColumn: (field: SortField) => void;
  onResetFilters?: () => void;
}

function SortIcon({
  field,
  activeField,
  direction,
}: {
  field: SortField;
  activeField: SortField;
  direction: SortDirection;
}) {
  if (field !== activeField) {
    return (
      <ArrowUpDown
        className="h-3.5 w-3.5 text-muted-foreground/60"
        aria-hidden="true"
      />
    );
  }
  return direction === "asc" ? (
    <ArrowUp className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
  ) : (
    <ArrowDown className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
  );
}

export function ReviewTable({
  results,
  hasAnyResults,
  sortField,
  sortDirection,
  onSortColumn,
  onResetFilters,
}: ReviewTableProps) {
  const captionId = useId();

  const ariaSortFor = (field: SortField): "ascending" | "descending" | undefined => {
    if (sortField !== field) return undefined;
    return sortDirection === "asc" ? "ascending" : "descending";
  };

  return (
    <Card className="border-border bg-card">
      <CardHeader className="border-b border-border pb-3">
        <CardTitle className="text-base font-semibold text-foreground">
          Classified Reviews
        </CardTitle>
        <CardDescription className="text-xs text-muted-foreground">
          Per-review sentiment labels, extracted aspects, and grounded AI
          explanations
        </CardDescription>
      </CardHeader>

      <CardContent className="p-0">
        {!hasAnyResults ? (
          <div className="p-6">
            <EmptyState
              icon={FileText}
              title="No reviews classified yet"
              description="Submit product reviews in the batch editor or load a sample dataset to inspect individual sentiment results."
            />
          </div>
        ) : results.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={FileText}
              title="No matching reviews"
              description="No analyzed reviews match your current search query or sentiment filter."
              actionLabel="Reset filters"
              onAction={onResetFilters}
            />
          </div>
        ) : (
          <>
            {/* Desktop & tablet semantic sortable table */}
            <div
              tabIndex={0}
              role="region"
              aria-labelledby={captionId}
              className="table-scroll-region hidden md:block"
            >
              <table className="w-full min-w-[740px] border-collapse text-left text-sm">
                <caption id={captionId} className="visually-hidden">
                  Product review sentiment classifications with IDs, review text,
                  sentiment labels, and AI explanations
                </caption>
                <thead className="border-b border-border bg-secondary/40 text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th
                      scope="col"
                      aria-sort={ariaSortFor("review_id")}
                      className="w-24 whitespace-nowrap p-0"
                    >
                      <button
                        type="button"
                        onClick={() => onSortColumn("review_id")}
                        className="flex min-h-[40px] w-full items-center gap-1.5 px-4 py-2.5 text-left font-medium hover:text-foreground"
                      >
                        <span>ID</span>
                        <SortIcon
                          field="review_id"
                          activeField={sortField}
                          direction={sortDirection}
                        />
                      </button>
                    </th>
                    <th
                      scope="col"
                      aria-sort={ariaSortFor("length")}
                      className="w-[36%] p-0"
                    >
                      <button
                        type="button"
                        onClick={() => onSortColumn("length")}
                        className="flex min-h-[40px] w-full items-center gap-1.5 px-4 py-2.5 text-left font-medium hover:text-foreground"
                      >
                        <span>Original Review</span>
                        <SortIcon
                          field="length"
                          activeField={sortField}
                          direction={sortDirection}
                        />
                      </button>
                    </th>
                    <th
                      scope="col"
                      aria-sort={ariaSortFor("sentiment")}
                      className="w-36 whitespace-nowrap p-0"
                    >
                      <button
                        type="button"
                        onClick={() => onSortColumn("sentiment")}
                        className="flex min-h-[40px] w-full items-center gap-1.5 px-4 py-2.5 text-left font-medium hover:text-foreground"
                      >
                        <span>Sentiment</span>
                        <SortIcon
                          field="sentiment"
                          activeField={sortField}
                          direction={sortDirection}
                        />
                      </button>
                    </th>
                    <th scope="col" className="px-4 py-2.5 font-medium">
                      AI Explanation &amp; Aspects
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {results.map((row) => (
                    <tr
                      key={row.review_id}
                      className="align-top transition-colors hover:bg-white/[0.02]"
                    >
                      <th
                        scope="row"
                        className="px-4 py-3.5 font-mono text-xs font-medium text-sky-300"
                      >
                        {row.review_id}
                      </th>
                      <td className="px-4 py-3.5 text-sm leading-relaxed text-foreground">
                        {row.text}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <SentimentBadge sentiment={row.sentiment} />
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-sm leading-relaxed text-slate-300">
                          {row.explanation}
                        </p>
                        {row.aspects.length > 0 ? (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {row.aspects.map((aspect) => (
                              <span
                                key={aspect}
                                className="rounded border border-border bg-secondary px-1.5 py-0.5 text-[11px] text-muted-foreground"
                              >
                                {aspect}
                              </span>
                            ))}
                          </div>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile card list (avoids horizontal overflow) */}
            <div className="divide-y divide-border md:hidden">
              {results.map((row) => (
                <article
                  key={row.review_id}
                  className="space-y-2.5 p-4"
                  aria-label={`Review ${row.review_id}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-sky-300">
                      {row.review_id}
                    </span>
                    <SentimentBadge sentiment={row.sentiment} />
                  </div>
                  <p className="text-sm leading-relaxed text-foreground">
                    {row.text}
                  </p>
                  <div className="rounded-md border border-border bg-background/60 p-2.5">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                      AI Explanation
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-300">
                      {row.explanation}
                    </p>
                    {row.aspects.length > 0 ? (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {row.aspects.map((aspect) => (
                          <span
                            key={aspect}
                            className="rounded border border-border bg-secondary px-1.5 py-0.5 text-[11px] text-muted-foreground"
                          >
                            {aspect}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
