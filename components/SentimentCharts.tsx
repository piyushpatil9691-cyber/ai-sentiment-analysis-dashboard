"use client";

import { useSyncExternalStore } from "react";
import { BarChart3, PieChart as PieChartIcon } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { EmptyState } from "@/components/StatusStates";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { SentimentStats } from "@/types/sentiment";

interface SentimentChartProps {
  stats: SentimentStats;
  hasResults: boolean;
}

const CHART_COLORS = {
  Positive: "#22c55e",
  Negative: "#ef4444",
  Neutral: "#f59e0b",
} as const;

const TOOLTIP_CONTENT_STYLE = {
  backgroundColor: "#161b26",
  borderColor: "rgba(255,255,255,0.12)",
  borderRadius: "8px",
  fontSize: "12px",
  color: "#f1f5f9",
} as const;

const subscribeNoop = () => () => {};

function useIsMounted() {
  return useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false
  );
}

export function SentimentChart({ stats, hasResults }: SentimentChartProps) {
  const mounted = useIsMounted();

  const data = [
    {
      name: "Positive",
      value: stats.positive,
      percentage: stats.positivePercentage,
      color: CHART_COLORS.Positive,
    },
    {
      name: "Negative",
      value: stats.negative,
      percentage: stats.negativePercentage,
      color: CHART_COLORS.Negative,
    },
    {
      name: "Neutral",
      value: stats.neutral,
      percentage: stats.neutralPercentage,
      color: CHART_COLORS.Neutral,
    },
  ].filter((d) => d.value > 0);

  return (
    <Card className="border-border bg-card">
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-semibold text-foreground">
          Sentiment Distribution
        </CardTitle>
        <CardDescription className="text-xs text-muted-foreground">
          Share of positive, negative, and neutral classifications
        </CardDescription>
      </CardHeader>
      <CardContent>
        {!hasResults ? (
          <EmptyState
            icon={PieChartIcon}
            title="No distribution data yet"
            description="Submit a batch of reviews to visualize the sentiment share across your dataset."
          />
        ) : !mounted ? (
          <div className="h-[260px] w-full rounded-md bg-muted/30" />
        ) : (
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="46%"
                  innerRadius={58}
                  outerRadius={88}
                  paddingAngle={2}
                  stroke="#12161f"
                  strokeWidth={2}
                >
                  {data.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={TOOLTIP_CONTENT_STYLE}
                  itemStyle={{ color: "#f1f5f9" }}
                  formatter={(value, name) => {
                    const numeric = Number(value ?? 0);
                    const pct =
                      stats.total > 0
                        ? ((numeric / stats.total) * 100).toFixed(1)
                        : "0.0";
                    return [`${numeric} (${pct}%)`, String(name)];
                  }}
                />
                <Legend
                  verticalAlign="bottom"
                  height={32}
                  iconType="circle"
                  iconSize={8}
                  formatter={(value) => (
                    <span className="text-xs text-slate-300">{value}</span>
                  )}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function SentimentBarChart({ stats, hasResults }: SentimentChartProps) {
  const mounted = useIsMounted();

  const data = [
    {
      label: "Positive",
      count: stats.positive,
      percentage: stats.positivePercentage,
      fill: CHART_COLORS.Positive,
    },
    {
      label: "Negative",
      count: stats.negative,
      percentage: stats.negativePercentage,
      fill: CHART_COLORS.Negative,
    },
    {
      label: "Neutral",
      count: stats.neutral,
      percentage: stats.neutralPercentage,
      fill: CHART_COLORS.Neutral,
    },
  ];

  return (
    <Card className="border-border bg-card">
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-semibold text-foreground">
          Sentiment Volume by Class
        </CardTitle>
        <CardDescription className="text-xs text-muted-foreground">
          Absolute review count for each sentiment category
        </CardDescription>
      </CardHeader>
      <CardContent>
        {!hasResults ? (
          <EmptyState
            icon={BarChart3}
            title="No review counts to compare"
            description="Analyze one or more reviews to render category volume comparisons."
          />
        ) : !mounted ? (
          <div className="h-[260px] w-full rounded-md bg-muted/30" />
        ) : (
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data}
                margin={{ top: 12, right: 16, left: -12, bottom: 4 }}
              >
                <CartesianGrid
                  stroke="rgba(255,255,255,0.06)"
                  strokeDasharray="3 3"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fill: "#94a3b8", fontSize: 12 }}
                  axisLine={{ stroke: "rgba(255,255,255,0.1)" }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: "#94a3b8", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: "rgba(255,255,255,0.03)" }}
                  contentStyle={TOOLTIP_CONTENT_STYLE}
                  itemStyle={{ color: "#f1f5f9" }}
                  formatter={(value) => [`${Number(value ?? 0)} reviews`, "Count"]}
                />
                <Legend
                  verticalAlign="bottom"
                  height={28}
                  formatter={() => (
                    <span className="text-xs text-slate-300">
                      Analyzed Reviews
                    </span>
                  )}
                />
                <Bar
                  dataKey="count"
                  name="Reviews"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={56}
                >
                  {data.map((entry) => (
                    <Cell key={entry.label} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
