"use client";

import { ArrowDownUp, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type {
  SentimentLabel,
  SentimentStats,
  SortDirection,
  SortField,
} from "@/types/sentiment";

export type SentimentFilter = "ALL" | SentimentLabel;

interface SearchFilterProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  sentimentFilter: SentimentFilter;
  onSentimentFilterChange: (filter: SentimentFilter) => void;
  sortField: SortField;
  onSortFieldChange: (field: SortField) => void;
  sortDirection: SortDirection;
  onToggleSortDirection: () => void;
  stats: SentimentStats;
  filteredCount: number;
}

const SORT_LABELS: Record<SortField, string> = {
  review_id: "Review ID",
  sentiment: "Sentiment",
  length: "Review Length",
};

export function SearchFilter({
  searchQuery,
  onSearchChange,
  sentimentFilter,
  onSentimentFilterChange,
  sortField,
  onSortFieldChange,
  sortDirection,
  onToggleSortDirection,
  stats,
  filteredCount,
}: SearchFilterProps) {
  const filterTabs: Array<{
    value: SentimentFilter;
    label: string;
    count: number;
  }> = [
    { value: "ALL", label: "All", count: stats.total },
    { value: "POSITIVE", label: "Positive", count: stats.positive },
    { value: "NEGATIVE", label: "Negative", count: stats.negative },
    { value: "NEUTRAL", label: "Neutral", count: stats.neutral },
  ];

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-3.5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="group"
          aria-label="Filter results by sentiment"
          className="flex flex-wrap items-center gap-1.5"
        >
          {filterTabs.map((tab) => {
            const active = sentimentFilter === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                aria-pressed={active}
                onClick={() => onSentimentFilterChange(tab.value)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors",
                  active
                    ? "border-sky-500/40 bg-sky-500/15 text-sky-300"
                    : "border-border bg-secondary/50 text-muted-foreground hover:bg-secondary hover:text-foreground"
                )}
              >
                <span>{tab.label}</span>
                <span className="rounded bg-background/60 px-1.5 py-0.2 font-mono text-[11px] tabular-nums">
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <search className="relative flex-1 sm:w-64 sm:flex-initial">
            <label htmlFor="results-search-input" className="visually-hidden">
              Filter reviews by ID, text, explanation, or aspect
            </label>
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              id="results-search-input"
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search ID, review, explanation..."
              className="h-8 bg-background/80 pr-8 pl-8 text-xs"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                aria-label="Clear search query"
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : null}
          </search>

          <div className="flex items-center gap-1.5">
            <Select
              value={sortField}
              onValueChange={(value) => {
                if (
                  value === "review_id" ||
                  value === "sentiment" ||
                  value === "length"
                ) {
                  onSortFieldChange(value);
                }
              }}
            >
              <SelectTrigger
                aria-label="Sort results by"
                className="h-8 w-36 bg-background/80 text-xs"
              >
                <SelectValue>{SORT_LABELS[sortField]}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="review_id">Review ID</SelectItem>
                <SelectItem value="sentiment">Sentiment</SelectItem>
                <SelectItem value="length">Review Length</SelectItem>
              </SelectContent>
            </Select>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onToggleSortDirection}
              aria-label={`${
                sortDirection === "asc" ? "ASC" : "DESC"
              } sort direction, click to toggle`}
              className="h-8 border-border bg-background/80 px-2.5 text-xs"
            >
              <ArrowDownUp className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="uppercase">{sortDirection}</span>
            </Button>
          </div>
        </div>
      </div>

      <div
        role="status"
        aria-live="polite"
        className="text-xs text-muted-foreground"
      >
        Showing <span className="font-mono text-foreground">{filteredCount}</span>{" "}
        of <span className="font-mono text-foreground">{stats.total}</span>{" "}
        analyzed reviews
      </div>
    </div>
  );
}
