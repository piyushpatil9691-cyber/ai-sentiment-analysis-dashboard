# PulseLens

Product review sentiment dashboard built with Next.js, TypeScript, Recharts, and the Google Gemini API (`@google/genai`). It classifies batches of customer reviews into `POSITIVE`, `NEGATIVE`, or `NEUTRAL`, checks the model output against a strict Zod schema, and computes summary stats and theme insights.

## What it does

- **Batch classification**: Paste up to 50 reviews (one per line, max 5,000 chars each) and classify them in a single `POST /api/analyze` request.
- **Built-in sample batches**: Load synthetic headphone reviews or edge-case samples (sarcasm, negation, typos, prompt injection) to test behavior quickly.
- **Verified stats**: Counts and percentages are calculated in TypeScript (`lib/sentiment.ts`), not by the model.
- **Charts & filtering**: Donut and bar charts via Recharts, plus search, sentiment filter pills, and sorting by ID, sentiment, or length.
- **Batch insights**: Groups recurring positive themes, complaints, product aspects, and recommendations tied to specific review IDs.

## Stack

- **Frontend**: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Shadcn/UI, Lucide icons, Recharts
- **Backend**: Next.js Route Handlers (`POST /api/analyze`), Zod v4
- **AI**: Google Gemini via `@google/genai` (`interactions.create` with JSON schema output)
- **Testing**: Vitest, `tsx`

## Project layout

```text
sentiment-analysis-dashboard/
├── app/
│   ├── api/analyze/route.ts       # POST /api/analyze endpoint
│   ├── globals.css                # Dark theme CSS variables
│   ├── layout.tsx                 # Root layout and metadata
│   └── page.tsx                   # Entry page
├── components/
│   ├── ui/                        # Shadcn primitives
│   ├── AIInsights.tsx             # Themes, aspects, and recommendations
│   ├── DashboardHeader.tsx        # Top bar and search input
│   ├── ReviewInput.tsx            # Multi-line review form and sample loaders
│   ├── ReviewTable.tsx            # Sortable table (desktop) and cards (mobile)
│   ├── SearchFilter.tsx           # Sentiment filters, search, and sort controls
│   ├── SentimentCharts.tsx        # Donut and bar charts
│   ├── SentimentDashboard.tsx     # Main client state and section routing
│   ├── Sidebar.tsx                # Navigation sidebar and mobile drawer
│   ├── StatCards.tsx              # KPI summary cards
│   └── StatusStates.tsx           # Badges, empty, error, and loading states
├── data/
│   └── eval-dataset.json          # 100 labelled reviews for accuracy checks
├── lib/
│   ├── gemini.ts                  # Server-only Gemini client, retries, error mapping
│   ├── prompt.ts                  # System prompt, JSON schema, input delimiter
│   ├── rate-limit.ts              # Sliding-window IP rate limiter
│   ├── sentiment.ts               # Stats math, result merging, sample presets
│   ├── utils.ts                   # className helper
│   └── validation.ts              # Request/response Zod schemas and ID checks
├── scripts/
│   └── evaluate-accuracy.ts       # Runs the 100-review benchmark
├── tests/                         # Vitest unit and route tests
├── types/
│   └── sentiment.ts               # Shared TypeScript types
├── .env.example
├── next.config.ts
├── render.yaml
└── vitest.config.mts
```

## Local setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create `.env.local` from `.env.example` and add your Gemini API key:

   ```bash
   cp .env.example .env.local
   ```

   ```env
   GEMINI_API_KEY=your_actual_gemini_api_key
   GEMINI_MODEL=gemini-3.1-flash-lite
   GEMINI_TIMEOUT_MS=45000
   RATE_LIMIT_MAX_REQUESTS=20
   RATE_LIMIT_WINDOW_MS=60000
   ```

3. Start the dev server:

   ```bash
   npm run dev
   ```

   Open `http://localhost:3000`.

## API: `POST /api/analyze`

Accepts `{ "reviews": [{ "review_id": "R001", "text": "..." }] }` (1 to 50 items) and returns classified results, calculated stats, and batch insights.

Example response (`200 OK`):

```json
{
  "results": [
    {
      "review_id": "R001",
      "text": "Sound clarity is crisp and battery easily lasts 30 hours.",
      "sentiment": "POSITIVE",
      "explanation": "The customer praises the audio clarity and battery life.",
      "aspects": ["Sound Quality", "Battery Life"]
    }
  ],
  "stats": {
    "total": 1,
    "positive": 1,
    "negative": 0,
    "neutral": 0,
    "positivePercentage": 100,
    "negativePercentage": 0,
    "neutralPercentage": 0
  },
  "insights": {
    "positive_themes": [],
    "complaints": [],
    "mentioned_aspects": [],
    "strengths": [],
    "areas_for_improvement": [],
    "recommendations": [],
    "insufficient_data_note": "At least 3 reviews are recommended for reliable theme aggregation."
  },
  "meta": {
    "model": "gemini-3.1-flash-lite",
    "analyzed_at": "2026-11-27T13:38:00.000Z",
    "review_count": 1,
    "duration_ms": 1420
  }
}
```

Error codes:

- `400`: `EMPTY_BODY`, `INVALID_JSON`, `VALIDATION_ERROR` (bad payload, duplicate IDs, >50 reviews, >5,000 chars, or empty text)
- `413`: `PAYLOAD_TOO_LARGE` (request body over 320,000 bytes)
- `429`: `RATE_LIMITED` / `QUOTA_EXCEEDED`
- `502`: `INVALID_API_KEY` or AI output failed Zod / 1:1 `review_id` validation
- `503`: `MISSING_API_KEY` or upstream network failure
- `504`: `AI_TIMEOUT`

## Security notes

- `lib/gemini.ts` and `lib/rate-limit.ts` import `server-only`, so `GEMINI_API_KEY` stays strictly on the server and is never bundled for the browser or returned in errors.
- Reviews are wrapped inside `<reviews_data>` tags as JSON data so instructions inside review text are ignored by the classifier.
- Every response is checked 1:1 against submitted `review_id` values; missing, duplicate, or unexpected IDs are rejected, and ungrounded recommendation evidence IDs are stripped.
- `lib/rate-limit.ts` uses an in-memory `Map` per server instance. If you scale across multiple instances or serverless workers, swap it for Redis (e.g., Upstash).

## Accuracy benchmark

`data/eval-dataset.json` contains 100 manually labelled reviews covering standard feedback, mixed opinions, sarcasm, negation, typos, and prompt-injection attempts.

Run the benchmark against the live API:

```bash
npm run eval
```

Results with `gemini-3.1-flash-lite`:

- **Accuracy**: 98 / 100 (98.00%)
- **Positive**: 37/37 (F1: 0.9737)
- **Negative**: 42/42 (F1: 1.0000)
- **Neutral**: 19/21 (F1: 0.9500)

The two misses (`E058`, `E064`) were neutral compatibility/fit statements predicted as `POSITIVE`. All sarcasm, negation, typo, and prompt-injection cases passed.

## Scripts

```bash
npx tsc --noEmit   # Type check
npm run lint       # ESLint
npm test           # Vitest suite (25 tests)
npm run build      # Production build
```

## Deployment

### Render

`render.yaml` is included at the repo root.

1. Push this repo to GitHub (`.env.local` is gitignored).
2. In Render, choose **New + -> Blueprint** and select the repo.
3. Add `GEMINI_API_KEY` when prompted (defaults to `npm ci && npm run build` and `npm start`).

### Vercel

1. Push to GitHub and import the project in Vercel.
2. Add `GEMINI_API_KEY` and `GEMINI_MODEL` in Project Settings.
3. Deploy.
