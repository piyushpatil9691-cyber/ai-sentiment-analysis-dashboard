"use client";

import { useEffect, useRef } from "react";
import {
  Activity,
  BarChart3,
  FileSearch,
  Lightbulb,
  MessageSquarePlus,
  ShieldCheck,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { DashboardSection } from "@/types/sentiment";

interface SidebarProps {
  activeSection: DashboardSection;
  onSelectSection: (section: DashboardSection) => void;
  hasResults: boolean;
  reviewCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: DashboardSection;
  label: string;
  description: string;
  icon: typeof BarChart3;
}> = [
  {
    id: "overview",
    label: "Overview",
    description: "KPIs & sentiment charts",
    icon: BarChart3,
  },
  {
    id: "analyze",
    label: "Analyze Reviews",
    description: "Batch submission & samples",
    icon: MessageSquarePlus,
  },
  {
    id: "results",
    label: "Review Results",
    description: "Search, filter & inspect",
    icon: FileSearch,
  },
  {
    id: "insights",
    label: "Insights",
    description: "Themes & recommendations",
    icon: Lightbulb,
  },
];

function SidebarContent({
  activeSection,
  onSelectSection,
  hasResults,
  reviewCount,
  onCloseMobile,
  showCloseButton,
}: Omit<SidebarProps, "mobileOpen"> & { showCloseButton?: boolean }) {
  return (
    <div className="flex h-full flex-col justify-between bg-[var(--sidebar)] text-[var(--sidebar-foreground)]">
      <div>
        <div className="flex items-center justify-between border-b border-[var(--sidebar-border)] px-4 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-sky-500/30 bg-sky-500/10 text-sky-400">
              <Activity className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-semibold tracking-tight text-foreground">
                PulseLens
              </p>
              <p className="text-[11px] text-muted-foreground">
                Review Intelligence
              </p>
            </div>
          </div>

          {showCloseButton ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>

        <nav aria-label="Dashboard sections" className="px-3 py-4">
          <p className="mb-2 px-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            Workspace
          </p>
          <ul className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectSection(item.id);
                      if (showCloseButton) onCloseMobile();
                    }}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm transition-colors",
                      isActive
                        ? "bg-sky-500/12 text-sky-300 ring-1 ring-sky-500/25"
                        : "text-muted-foreground hover:bg-[var(--sidebar-accent)] hover:text-foreground"
                    )}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon
                        className={cn(
                          "h-4 w-4 shrink-0",
                          isActive ? "text-sky-400" : "text-muted-foreground"
                        )}
                        aria-hidden="true"
                      />
                      <span className="font-medium">{item.label}</span>
                    </span>
                    {item.id === "results" && hasResults ? (
                      <span className="rounded border border-border bg-secondary px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-secondary-foreground">
                        {reviewCount}
                      </span>
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>

      <div className="border-t border-[var(--sidebar-border)] p-3">
        <div className="rounded-lg border border-border bg-card/60 p-3 text-xs">
          <div className="flex items-center gap-2 font-medium text-foreground">
            <ShieldCheck
              className="h-3.5 w-3.5 shrink-0 text-emerald-400"
              aria-hidden="true"
            />
            <span>Server-Side AI Proxy</span>
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
            Gemini API credentials and prompt guardrails execute exclusively on
            the Next.js server.
          </p>
        </div>
      </div>
    </div>
  );
}

export function Sidebar({
  activeSection,
  onSelectSection,
  hasResults,
  reviewCount,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (mobileOpen && !dialog.open) {
      dialog.showModal();
    } else if (!mobileOpen && dialog.open) {
      dialog.close();
    }
  }, [mobileOpen]);

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside
        aria-label="Primary sidebar"
        className="hidden w-64 shrink-0 border-r border-[var(--sidebar-border)] lg:block"
      >
        <div className="sticky top-0 h-dvh">
          <SidebarContent
            activeSection={activeSection}
            onSelectSection={onSelectSection}
            hasResults={hasResults}
            reviewCount={reviewCount}
            onCloseMobile={onCloseMobile}
          />
        </div>
      </aside>

      {/* Mobile accessible modal drawer */}
      <dialog
        ref={dialogRef}
        aria-label="Mobile navigation drawer"
        onClose={onCloseMobile}
        onClick={(event) => {
          if (event.target === dialogRef.current) {
            onCloseMobile();
          }
        }}
        className="m-0 h-dvh max-h-dvh w-72 max-w-[85vw] border-r border-[var(--sidebar-border)] bg-[var(--sidebar)] p-0 text-foreground backdrop:bg-black/70 lg:hidden"
      >
        <SidebarContent
          activeSection={activeSection}
          onSelectSection={onSelectSection}
          hasResults={hasResults}
          reviewCount={reviewCount}
          onCloseMobile={onCloseMobile}
          showCloseButton
        />
      </dialog>
    </>
  );
}
