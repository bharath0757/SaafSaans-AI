# Testing

## Pyramid

| Layer           | Where                                                          | What it proves                                                                                                                                                                                                                                                                                                               |
| --------------- | -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit            | `tests/domain`, `tests/lib`, `tests/services`                  | Pure logic, boundaries, error paths                                                                                                                                                                                                                                                                                          |
| Property-based  | `tests/domain/*` (fast-check)                                  | Invariants hold for any input: AQI stays in 0 to 500 and never falls as pollution rises; purifiers and better masks never raise exposure                                                                                                                                                                                     |
| Component       | `tests/components`, `tests/app`, `tests/hooks`                 | Rendering, interaction, states (loading, error, stale, offline), accessibility with axe                                                                                                                                                                                                                                      |
| API integration | `tests/api`                                                    | Validation, rate limiting (429), upstream failure, streaming, error hiding                                                                                                                                                                                                                                                   |
| Security        | `tests/proxy.test.ts`, `tests/lib/csp.test.ts`, `tests/config` | Nonce-based CSP, static security headers                                                                                                                                                                                                                                                                                     |
| End to end      | `e2e/` (Playwright)                                            | Smoke, boundaries, combinations, scenarios and accessibility across the real app, including `design-features.spec.ts` (weather, gas pills, header search, Locate me, mobile navigation) and `design-contrast.spec.ts`: axe with colour contrast for every AQI band in light and dark mode, landmarks, reduced motion and CSP |
| Mutation        | `npm run test:mutation` (Stryker, `src/domain`)                | The domain tests actually fail when the code is wrong                                                                                                                                                                                                                                                                        |

The release suite includes 587 Vitest cases and 166 Playwright cases.

## Running

```bash
npm test                 # all unit, component and API tests
npm run test:coverage    # same, with coverage and enforced thresholds
npm run test:e2e         # Playwright (needs `npx playwright install` once)
npm run test:mutation    # mutation testing for the domain model (slow; run on demand)
```

## Coverage gates (`vitest.config.ts`)

| Scope           | Statements and lines | Functions | Branches |
| --------------- | -------------------- | --------- | -------- |
| Whole project   | 97%                  | 90%       | 90%      |
| `src/domain/**` | 98%                  | 100%      | 93%      |

Thresholds only go up. The only exclusions are type-only modules and the root layout (covered end to end).

## Conventions

- Name tests as behaviour: "returns X when Y".
- Shared fixtures live in `tests/helpers` (`plan-input`, `llm-fixtures`, `dashboard-fixtures`).
- Upstream calls are mocked at the `safeFetch` boundary; the real network is never used in unit tests.
- Time is controlled with fake timers; there is no shared mutable state between tests.
- Characterize before refactoring: pin the current behaviour with a test, then change the code.
- A bug found by a new test gets a regression test in the same commit (for example: missing coordinates must
  be rejected, and noon must be labelled PM).

## Mutation testing

Stryker mutates the domain model (flipped operators, changed constants, removed conditions) and checks that
at least one test fails for each change. Latest full run: **94.5%** score, 409 killed, 2 timeouts, 22 survived,
2 not covered. Static (module-level constant) mutants are skipped with `ignoreStatic` to keep the run to about
15 minutes, so constants are guarded by the unit and property tests instead. The build breaks below 70%.
It runs weekly and on demand in `.github/workflows/mutation.yml`, not on every push.
