# SaafSaans

**Clearer choices for smog days** — a GenAI assistant that helps families and communities navigate severe winter smog and urban air pollution.

[![CI](https://github.com/bharath0757/saafsaans-ai/actions/workflows/ci.yml/badge.svg)](https://github.com/bharath0757/saafsaans-ai/actions/workflows/ci.yml)
[![CodeQL](https://github.com/bharath0757/saafsaans-ai/actions/workflows/codeql.yml/badge.svg)](https://github.com/bharath0757/saafsaans-ai/actions/workflows/codeql.yml)

## Chosen vertical and persona

Winter smog and urban air pollution. An Indian household planning its commute, outdoor errands and indoor routine is the primary user. Community organizers can print a shared action pack.

[Open the live assistant](https://saaf-saans-ai.vercel.app/)

## Problem

Families in smog-affected Indian cities need plain-language guidance: when to go out, how to cut indoor exposure, and which low-emission swaps actually help — with numbers they can trust.

## Solution

SaafSaans combines live air-quality context (Open-Meteo), a **deterministic Impact Engine** for every figure, and optional GenAI for personalised explanations. With no API key, a rule-based planner still works. The browser stores the household profile and sends it to the plan API when generating guidance. Configured AI providers receive the plan context.

## Build status

| Phase              | Status | Notes                                                                                     |
| ------------------ | ------ | ----------------------------------------------------------------------------------------- |
| 1 Foundation       | Done   | Scaffold, AQI domain, CSP, health API, CI                                                 |
| 2 Impact Engine    | Done   | CPCB breakpoints, IAQ mass balance, exposure dose, actions, impact                        |
| 3 Services & API   | Done   | Open-Meteo clients, LLMProvider (Gemini/Anthropic/Rule-based), API                        |
| 4 Experience       | Done   | Accessible UI, Onboarding, AQI ladder, 24h strip, Tabs, Impact card                       |
| 5 Community & chat | Done   | Community Action Pack (`/community`), print styles, collective impact, chat scope guard   |
| 6 Hardening        | Done   | Playwright E2E suites, axe-core audits, bundle check (<150 KB JS), audits, v1.0.0 release |

## Problem-statement traceability

| Requirement                   | Feature                                       | File(s)                                                                        | Test                                                                                             | Status |
| ----------------------------- | --------------------------------------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ | ------ |
| Suggest low-emission routines | Daily plan generation & UI                    | `src/components/dashboard/RoutineTab.tsx`, `src/app/api/plan/route.ts`         | `tests/components/PlanTabs.test.tsx`, `tests/api/routes.test.ts`, `e2e/flow.spec.ts`             | Done   |
| Indoor air quality hacks      | Indoor mass-balance + purifiers               | `src/components/dashboard/IndoorTab.tsx`, `src/domain/indoor.ts`               | `tests/components/PlanTabs.test.tsx`, `tests/domain/indoor.test.ts`                              | Done   |
| Sustainable alternatives      | Transport / fuel swaps                        | `src/components/dashboard/SwapsTab.tsx`, `src/domain/transport.ts`             | `tests/components/PlanTabs.test.tsx`, `tests/domain/transport.test.ts`                           | Done   |
| Tailored to location          | Open-Meteo AQI + Geocoding APIs               | `src/components/onboarding/StepLocation.tsx`, `src/services/air-quality.ts`    | `tests/components/OnboardingWizard.test.tsx`, `tests/services/air-quality.test.ts`               | Done   |
| Find any place                | Header city search and Locate me              | `src/components/navigation/HeaderSearch.tsx`, `src/hooks/useDeviceLocation.ts` | `tests/components/header-search.test.tsx`, `e2e/design-features.spec.ts`                         |
| Weather and gas readings      | Optional weather card and CO/SO2/NO2/O3 pills | `src/services/weather.ts`, `src/components/dashboard/hourly-metrics.ts`        | `tests/services/weather.test.ts`, `tests/services/gases.test.ts`                                 |
| Explain direct impact         | Impact Engine (dose + CO2e)                   | `src/components/dashboard/ImpactCards.tsx`, `src/domain/impact.ts`             | `tests/components/ImpactCards.test.tsx`, `tests/domain/impact.test.ts`                           | Done   |
| Community action pack         | Printable pack & collective impact            | `src/app/community/page.tsx`, `src/domain/collective.ts`                       | `tests/components/CommunityPage.test.tsx`, `tests/domain/collective.test.ts`, `e2e/flow.spec.ts` | Done   |
| Follow-up chat                | Grounded streaming drawer with scope guard    | `src/components/chat/ChatDrawer.tsx`, `src/domain/scope-guard.ts`              | `tests/components/ChatDrawer.test.tsx`, `tests/domain/scope-guard.test.ts`, `e2e/flow.spec.ts`   | Done   |
| Offline resilience            | LocalStorage cached data & stale indicators   | `src/hooks/useDashboardData.ts`, `src/components/feedback/OfflineNotice.tsx`   | `tests/hooks/useDashboardData.test.ts`                                                           | Done   |
| Right-now verdict             | AQI band + action sentence                    | `src/components/dashboard/VerdictHero.tsx`, `src/domain/aqi.ts`                | `tests/components/VerdictHero.test.tsx`, `tests/domain/aqi.test.ts`                              | Done   |
| Accessibility audits          | WCAG 2.2 AA compliance + axe-core scans       | `src/app/`, `src/components/`                                                  | `e2e/a11y.spec.ts`, `tests/components/*.test.tsx` (0 violations)                                 | Done   |
| Bundle size &lt; 150 KB       | First-load JS performance budget check        | `scripts/check-bundle-size.mjs`                                                | `npm run check:bundle` (124.8 KB)                                                                | Done   |
| Repo &lt; 10 MB               | Size guard (< 5 MB budget)                    | `scripts/check-size.mjs`                                                       | `npm run check:size` (1.238 MB)                                                                  | Done   |

## How it works

```mermaid
flowchart TB
  user[Household] --> ui[Accessible UI: dashboard, onboarding, chat]
  ui --> local[(Browser storage: profile and place, validated)]
  ui --> api[API routes: validated and rate limited]
  api --> aq[Open-Meteo: air quality and weather]
  api --> impact[Impact Engine: deterministic numbers]
  impact --> llm[LLMProvider: Claude, Gemini or rule-based]
  llm --> plan[Schema-validated plan]
  plan --> ui
```

## Impact Engine

The Impact Engine is fully deterministic, unit-tested, and property-tested:

- **Pollutant sub-indices ($I_p$):** CPCB linear interpolation table across PM2.5 and PM10 24-hr breakpoints (`src/domain/pollutants.ts`).
- **Indoor IAQ:** Single-zone steady-state mass-balance equation $C_{in} = \frac{P \cdot a \cdot C_{out} + S/V}{a + k_d + \text{CADR}/V}$ (`src/domain/indoor.ts`).
- **Inhaled Dose:** Micro-environment activity-weighted intake $\text{Dose} = \sum (C_i / \text{APF}_{\text{mask}} \times \text{Rate} \times \text{Hours})$ (`src/domain/exposure.ts`).
- **Sustainable Alternatives:** Modal shifts (walk, cycle, 2-wheeler, car, bus, metro) computing PM2.5 exposure deltas and $\text{g CO}_2\text{e/pkm}$ (`src/domain/transport.ts`), and cooking fuel clean transitions (`src/domain/actions.ts`).
- **All formulas, ranges, and primary sources cited:** [ASSUMPTIONS.md](docs/ASSUMPTIONS.md). The LLM never invents numbers.

## Features

- **Live reading card:** "Real-time air quality" for the chosen place, with a coloured hero (tinted by the AQI band),
  a large animated AQI, band chip, PM2.5 and PM10 readings, a scale with a position knob, current weather
  (temperature, humidity, wind) and a mascot that reacts to the air.
- **Find a place:** a header search for any city or locality, and "Locate me" for the device position
  (rounded to about 10 km before it is used).
- **Action cards:** what to do now, the next step of your routine, and the best window to go out.
- **Hourly forecast:** one card with pills for AQI, PM2.5 and PM10 (and CO, SO2, NO2 and O3 when the provider
  has them), tall bars coloured by band, and a table view.
- **Daily plan and impact:** a personalised routine, indoor and swap suggestions, and before/after exposure with
  the formulas, assumptions and sources one tap away. The numbers come from the Impact Engine, never from the model.
- **Community Action Pack, grounded chat, English / Hindi / Telugu,** offline and stale-data handling,
  dark mode, reduced-motion, high-contrast and print support.

## Tech stack

| Choice                                         | Why                                 |
| ---------------------------------------------- | ----------------------------------- |
| Next.js 16 App Router                          | Vercel-ready, Proxy CSP nonces      |
| TypeScript strict + `noUncheckedIndexedAccess` | Fewer silent undefined bugs         |
| Tailwind 3 + `tokens.ts`                       | One colour source; no large UI kits |
| Zod 4                                          | Env and API validation              |
| Vitest + axe + fast-check                      | Unit, a11y, property tests          |

## Quick start

```bash
npm ci
cp .env.example .env.local
npm run dev
```

The rule-based planner works without an AI provider key. Live readings require access to Open-Meteo.

## Evaluation criteria map

### Code quality

Structure, readability and maintainability are enforced by tools, not just convention:

| Check                                                                                                                                       | Result                          | Command                               |
| ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- | ------------------------------------- |
| ESLint (strict): complexity ≤ 8, ≤ 50 lines per function, ≤ 250 lines per file, ≤ 4 params, cognitive complexity ≤ 12, no duplicate strings | 0 violations                    | `npm run lint`                        |
| TypeScript `strict` + `noUncheckedIndexedAccess`                                                                                            | 0 errors                        | `npm run typecheck`                   |
| Architecture rules (domain imports nothing; UI never imports services; no cycles)                                                           | 0 violations across 106 modules | `npm run depcruise`                   |
| Duplication (jscpd, threshold 1%)                                                                                                           | 0.83%                           | `npm run jscpd`                       |
| TSDoc on exported functions                                                                                                                 | 113 of 113                      | see `docs/CODE_MAP.md`                |
| Suppressions, type assertions, non-null assertions                                                                                          | none                            | `grep -rn "eslint-disable" src tests` |

Layering and conventions are described in [docs/CODE_MAP.md](docs/CODE_MAP.md); decisions are recorded in
[docs/adr](docs/adr). Run everything with `npm run quality`.

### Security

Nonce CSP (`src/proxy.ts`), static headers, Zod env, rate limiter, redacting logger, Dependabot, CodeQL, `SECURITY.md`.

**Verify:** `npm audit --omit=dev --audit-level=high` and `tests/lib/csp.test.ts`

### Efficiency

No web fonts, SVG icons only, repo budget 5 MB, TTL caching of air-quality and geocoding responses (`src/lib/cache.ts`), first-load JS under 150 KB.

**Verify:** `npm run check:size`

### Testing

| Layer                                  | Size                                                                                                                                      | Notes                                                             |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Unit, component and API tests (Vitest) | 587 tests in 74 files                                                                                                                     | Domain, services, routes, components, hooks, security headers     |
| Property-based tests (fast-check)      | AQI, exposure, indoor air, masks, transport                                                                                               | Invariants hold for any input                                     |
| End to end (Playwright)                | 8 spec files (166 tests), including axe accessibility and colour contrast for every AQI band in light and dark, and the redesign features | `npm run test:e2e`                                                |
| Coverage                               | 99.07% statements and lines, 94.82% branches, 93.63% functions                                                                            | Thresholds enforced in CI: 97/97/90/90; `src/domain` 98/98/100/93 |

Error paths are tested on purpose: invalid JSON, oversized or invalid bodies, rate limiting (429), upstream
failures, malformed or schema-invalid model output (falls back to the rule-based planner), offline and stale
data. Details and conventions: [docs/TESTING.md](docs/TESTING.md).

**Verify:** `npm run test:coverage`

### Accessibility

`jsx-a11y` strict, axe on home shell, skip link, focus rings, dark + `forced-colors` CSS hooks, CVD-aware AQI shapes.

**Verify:** `npm run test -- tests/components/HomeHero.test.tsx`

### Problem-statement alignment

Traceability table above; educational-estimate disclaimer in footer.

## Testing summary

`npm run test:coverage` runs all 587 unit, component and API tests and fails if coverage drops below the
thresholds in `vitest.config.ts`. Mutation testing of the domain model (`npm run test:mutation`, Stryker) scored
**94.5%**: 411 of 435 mutants were caught. Per file: actions, aqi, collective and cooking 100%; exposure 95%,
indoor 94%, transport 94%, pollutants 94%, impact 90%, scope guard 89%, mask 88%. The remaining survivors are
mostly equivalent mutants (labels that no output reads). The check also runs weekly in CI (`mutation.yml`).

## Security and privacy

See `SECURITY.md`. There are no accounts and nothing about a household is stored on the server. Your location and household profile are saved only in your browser (`localStorage`). To build a plan, the profile (including flags such as a respiratory condition) and a rounded location are sent in the request to `/api/plan`, used in memory to compute the result, and never stored or logged. The logger redacts these fields.

## Accessibility statement

Target WCAG 2.2 AA. Fully audited with `vitest-axe` and Playwright `axe-core`: landmarks, single `h1`, skip link, dual-encoding (text + icon/shape + colour), accessible tables, focus indicators, dark + `forced-colors` CSS hooks, and zero axe-core violations across all routes.

## Performance and size

Tracked repo must stay under 5 MB (`check:size`). First-load JS budget (< 150 KB compressed) is verified on production builds via `npm run check:bundle` (current: 124.8 KB).

## Project structure — where to look first

| Look here                  | For                                                  |
| -------------------------- | ---------------------------------------------------- |
| `src/domain/aqi.ts`        | National AQI bands                                   |
| `src/design/tokens.ts`     | Colours, type and shapes                             |
| `src/components/dashboard` | The live card, hourly chart, plan and impact         |
| `src/hooks`                | Data loading, city search, device location, count-up |
| `src/services/weather.ts`  | Optional current weather (never blocks air quality)  |
| `src/proxy.ts`             | CSP nonce                                            |
| `src/app/api/health`       | Health probe                                         |
| `docs/CODE_MAP.md`         | Layers, conventions, where to look                   |
| `docs/TESTING.md`          | Test pyramid and gates                               |
| `docs/ARCHITECTURE.md`     | Diagrams and layers                                  |
| `docs/ASSUMPTIONS.md`      | Cited constants                                      |

## Release

SaafSaans v1.0.0 is fully hardened, unit-tested, E2E-tested with Playwright, audited for accessibility, and verified across all Indian AQI bands.

## Contributing and licence

See `CONTRIBUTING.md`. MIT — `LICENSE`.
