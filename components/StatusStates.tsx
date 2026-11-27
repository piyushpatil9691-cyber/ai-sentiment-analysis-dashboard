import type { LucideIcon } from "lucide-react";
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Loader2,
  MinusCircle,
  RotateCcw,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { SentimentLabel } from "@/types/sentiment";

interface SentimentBadgeProps {
  sentiment: SentimentLabel;
  className?: string;
}

const SENTIMENT_STYLES: Record<
  SentimentLabel,
  {
    label: string;
    classes: string;
    icon: typeof CheckCircle2;
  }
> = {
  POSITIVE: {
    label: "POSITIVE",
    classes: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
    icon: CheckCircle2,
  },
  NEGATIVE: {
    label: "NEGATIVE",
    classes: "border-red-500/30 bg-red-500/10 text-red-400",
    icon: XCircle,
  },
  NEUTRAL: {
    label: "NEUTRAL",
    classes: "border-amber-500/30 bg-amber-500/10 text-amber-400",
    icon: MinusCircle,
  },
};

export function SentimentBadge({ sentiment, className }: SentimentBadgeProps) {
  const config = SENTIMENT_STYLES[sentiment];
  const Icon = config.icon;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium tracking-wide",
        config.classes,
        className
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{config.label}</span>
    </span>
  );
}

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({
  icon: Icon = BarChart3,
  title,
  description,
  actionLabel,
  onAction,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-card/40 px-6 py-10 text-center">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-secondary text-muted-foreground">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>
      <h2 className="text-sm font-semibold text-foreground">{title}</h2>
      <p className="mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">
        {description}
      </p>
      {actionLabel && onAction ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onAction}
          className="mt-4"
        >
          {actionLabel}
        </Button>
      ) : null}
    </div>
  );
}

interface ErrorStateProps {
  title?: string;
  message: string;
  code?: string;
  retryable?: boolean;
  onRetry?: () => void;
  onDismiss?: () => void;
}

export function ErrorState({
  title = "Analysis Request Failed",
  message,
  code,
  retryable = false,
  onRetry,
  onDismiss,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200 sm:flex-row sm:items-start sm:justify-between"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle
          className="mt-0.5 h-5 w-5 shrink-0 text-red-400"
          aria-hidden="true"
        />
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-semibold text-red-100">{title}</h2>
            {code ? (
              <span className="rounded border border-red-500/30 bg-red-950/60 px-1.5 py-0.5 font-mono text-[11px] text-red-300">
                {code}
              </span>
            ) : null}
          </div>
          <p className="leading-relaxed text-red-200/90">{message}</p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
        {retryable && onRetry ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onRetry}
            className="border-red-500/40 bg-red-950/40 text-red-100 hover:bg-red-900/50"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </Button>
        ) : null}
        {onDismiss ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onDismiss}
            className="text-red-200 hover:bg-red-950/50 hover:text-red-100"
          >
            Dismiss
          </Button>
        ) : null}
      </div>
    </div>
  );
}

interface LoadingStateProps {
  reviewCount?: number;
}

export function LoadingState({ reviewCount }: LoadingStateProps) {
  return (
    <div className="space-y-4" aria-busy="true" aria-live="polite">
      <div className="flex items-center gap-3 rounded-lg border border-sky-500/25 bg-sky-500/5 px-4 py-3 text-sm text-sky-300">
        <Loader2
          className="h-4 w-4 shrink-0 animate-spin text-sky-400"
          aria-hidden="true"
        />
        <span>
          {reviewCount
            ? `Analyzing ${reviewCount} review${reviewCount === 1 ? "" : "s"} with Gemini AI and validating structured classifications...`
            : "Running sentiment classification with Gemini AI..."}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Card key={index} className="border-border bg-card">
            <CardHeader className="pb-2">
              <Skeleton className="h-4 w-24 bg-muted" />
            </CardHeader>
            <CardContent className="space-y-2">
              <Skeleton className="h-8 w-16 bg-muted" />
              <Skeleton className="h-3 w-32 bg-muted" />
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="border-border bg-card">
          <CardHeader>
            <Skeleton className="h-5 w-40 bg-muted" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-56 w-full bg-muted" />
          </CardContent>
        </Card>
        <Card className="border-border bg-card">
          <CardHeader>
            <Skeleton className="h-5 w-40 bg-muted" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-56 w-full bg-muted" />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
