# Financial Dashboard

A read-only aggregation dashboard that pulls saved state from the [Auto Calculator](https://magic-man-us.github.io/HowMuchCarCanIAfford/) and [Home Calculator](https://magic-man-us.github.io/HowMuchHouseCanIAfford/) to show your combined financial picture.

## What It Shows

- **Combined monthly obligations** — housing + auto + other debt in one view
- **Total DTI** — all obligations against income with health indicators
- **Monthly cash flow** — income minus all costs with visual allocation bar
- **Obligations breakdown** — horizontal bar chart of every cost component
- **Side-by-side summaries** — housing vs auto detail cards with edit links
- **5-year cost projection** — combined long-term cost analysis
- **Income allocation** — visual split of where your money goes

## How It Works

Both calculators auto-save inputs to `localStorage` on the same GitHub Pages domain (`magic-man-us.github.io`). The dashboard reads those saved states and computes aggregated numbers — no inputs needed, no backend, fully client-side.

- `car-calc-state` — saved by the Auto Calculator
- `home-calc-state` — saved by the Home Calculator

If either calculator hasn't been used yet, the dashboard shows a prompt to open it.

## Tech Stack

- React 18 + Vite
- Zero dependencies beyond React
- Client-side only — reads localStorage, no API calls
- CSP-hardened

## Getting Started

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
npm run preview
```
