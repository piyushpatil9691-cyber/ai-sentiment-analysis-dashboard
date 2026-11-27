"use client";

import { Menu, MessageSquarePlus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { DashboardSection } from "@/types/sentiment";

interface DashboardHeaderProps {
  activeSection: DashboardSection;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onOpenMobileMenu: () => void;
  onJumpToAnalyze: () => void;
  hasResults: boolean;
  lastModel?: string;
}

const SECTION_META: Record<
  DashboardSection,
  { title: string; subtitle: string }
> = {
  overview: {
    title: "Sentiment Overview",
    subtitle:
      "Real-time sentiment breakdown and distribution across your analyzed product reviews.",
  },
  analyze: {
    title: "Analyze Product Reviews",
    subtitle:
      "Submit up to 50 reviews per batch for structured Gemini AI classification.",
  },
  results: {
    title: "Individual Review Results",
    subtitle:
      "Inspect per-review classifications, AI explanations, and product aspects.",
  },
  insights: {
    title: "Actionable Customer Insights",
    subtitle:
      "Recurring themes, complaints, and evidence-backed recommendations from analyzed reviews.",
  },
};

export function DashboardHeader({
  activeSection,
  searchQuery,
  onSearchChange,
  onOpenMobileMenu,
  onJumpToAnalyze,
  hasResults,
  lastModel,
}: DashboardHeaderProps) {
  const meta = SECTION_META[activeSection];

  return (
    <header className="sticky top-0 z-20 border-b border-border bg-background/95 backdrop-blur-xs">
      <div className="flex flex-col gap-3 px-4 py-3.5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-foreground hover:bg-secondary lg:hidden"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </button>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-semibold tracking-tight text-foreground sm:text-xl">
                {meta.title}
              </h1>
              {lastModel ? (
                <span className="rounded border border-border bg-secondary px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
                  {lastModel}
                </span>
              ) : null}
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
              {meta.subtitle}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {hasResults ? (
            <search className="relative flex-1 sm:w-64 sm:flex-initial">
              <label htmlFor="header-review-search" className="visually-hidden">
                Search analyzed reviews
              </label>
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                id="header-review-search"
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search reviews or aspects..."
                className="h-9 bg-card pl-8 text-sm"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
              />
            </search>
          ) : null}

          <Button
            type="button"
            size="sm"
            onClick={onJumpToAnalyze}
            className="h-9 bg-primary text-primary-foreground hover:bg-primary/90"
          >
            <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
            <span>Analyze Batch</span>
          </Button>
        </div>
      </div>
    </header>
  );
}
