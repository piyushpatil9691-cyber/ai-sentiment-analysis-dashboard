import {
  CheckCircle2,
  MessageSquareText,
  MinusCircle,
  XCircle,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { SentimentStats } from "@/types/sentiment";

interface StatCardsProps {
  stats: SentimentStats;
  hasResults: boolean;
}

export function StatCards({ stats, hasResults }: StatCardsProps) {
  const cards = [
    {
      title: "Total Reviews",
      value: hasResults ? stats.total.toLocaleString() : "—",
      detail: hasResults
        ? "Validated in current batch"
        : "Submit reviews to populate",
      icon: MessageSquareText,
      iconColor: "text-sky-400",
      accentBar: "bg-sky-400",
    },
    {
      title: "Positive Reviews",
      value: hasResults ? stats.positive.toLocaleString() : "—",
      detail: hasResults
        ? `${stats.positivePercentage.toFixed(1)}% of analyzed reviews`
        : "No classifications yet",
      icon: CheckCircle2,
      iconColor: "text-emerald-400",
      accentBar: "bg-emerald-500",
    },
    {
      title: "Negative Reviews",
      value: hasResults ? stats.negative.toLocaleString() : "—",
      detail: hasResults
        ? `${stats.negativePercentage.toFixed(1)}% of analyzed reviews`
        : "No classifications yet",
      icon: XCircle,
      iconColor: "text-red-400",
      accentBar: "bg-red-500",
    },
    {
      title: "Neutral Reviews",
      value: hasResults ? stats.neutral.toLocaleString() : "—",
      detail: hasResults
        ? `${stats.neutralPercentage.toFixed(1)}% of analyzed reviews`
        : "No classifications yet",
      icon: MinusCircle,
      iconColor: "text-amber-400",
      accentBar: "bg-amber-500",
    },
  ];

  return (
    <section aria-label="Sentiment summary metrics">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Card
              key={card.title}
              className="relative overflow-hidden border-border bg-card py-4 transition-colors hover:border-white/15"
            >
              <div
                className={`absolute inset-x-0 top-0 h-0.5 ${card.accentBar} opacity-80`}
                aria-hidden="true"
              />
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1">
                <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  {card.title}
                </CardTitle>
                <Icon className={`h-4 w-4 ${card.iconColor}`} aria-hidden="true" />
              </CardHeader>
              <CardContent className="space-y-1">
                <div className="text-2xl font-semibold tabular-nums tracking-tight text-foreground">
                  {card.value}
                </div>
                <p className="text-xs text-muted-foreground">{card.detail}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
