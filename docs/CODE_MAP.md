# Code map

Where to look first, how the code is layered, and the conventions it follows.

## Layers (enforced by `npm run depcruise`)

| Layer           | Path                                           | Contains                                                                                                                                       | May import                                                    |
| --------------- | ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Domain          | `src/domain`                                   | Pure logic: AQI bands, pollutant sub-indices, exposure, indoor air model, masks, transport, actions, impact, community model, chat scope guard | nothing outside `domain`                                      |
| Infrastructure  | `src/lib`                                      | Env validation, logger, rate limiter, TTL cache, outbound HTTP guard, CSP, errors, `Result`                                                    | `domain`                                                      |
| Services        | `src/services`                                 | Open-Meteo air quality and geocoding, LLM providers (Anthropic, Gemini, rule-based)                                                            | `domain`, `lib`                                               |
| API routes      | `src/app/api`                                  | Thin handlers: rate limit, parse, call a service, shape the response                                                                           | `services`, `domain`, `lib`                                   |
| UI              | `src/components`, `src/app/*.tsx`, `src/hooks` | Accessible components and the data hook                                                                                                        | `domain`, `lib`, `hooks`, `i18n`, `design` (never `services`) |
| Design and i18n | `src/design`, `src/i18n`                       | Colour and type tokens; English, Hindi and Telugu dictionaries                                                                                 | none                                                          |

The rules live in `.dependency-cruiser.cjs`. A violation fails `npm run quality` and CI.

## Data flow

```
Browser ──► /api/air-quality ──► services/air-quality ──► Open-Meteo
        └─► /api/plan ──► domain (Impact Engine) ──► services/llm ──► plan (schema-validated)
                                                     └─ rule-based fallback if no key or on any failure
        └─► /api/chat ──► domain/scope-guard ──► services/llm (streamed)
```

The model never produces numbers: `domain/impact.ts` computes exposure and emissions, and the LLM only
words the result (see `docs/adr/`).

## Conventions

- **Failures are values or typed errors.** Routes throw `AppError`; `handleRouteError` is the single place that
  turns errors into responses and hides unexpected ones behind a generic 500.
- **Validate at the edge.** Every request body and query goes through Zod (`parseOrBadRequest`,
  `readJsonBody`); every LLM reply is validated before use.
- **Small units.** ESLint limits: complexity 8, 50 lines per function, 250 lines per file, 4 parameters.
- **Documented exports.** Every exported function has TSDoc. Units appear in names (`doseUg`, `pm25UgM3`).
- **No magic numbers in `domain` and `services`.** Constants carry their source in `src/domain/constants`
  and `docs/ASSUMPTIONS.md`.
- **Accessible by default.** `jsx-a11y` strict lint, axe in component and Playwright tests.

## Where to look first

| Question                                 | File                                                                     |
| ---------------------------------------- | ------------------------------------------------------------------------ |
| How is AQI computed?                     | `src/domain/pollutants.ts`, `src/domain/aqi.ts`                          |
| How are impact figures derived?          | `src/domain/impact.ts`, `src/domain/exposure.ts`, `src/domain/indoor.ts` |
| Where is a number's source?              | `src/domain/constants/`, `docs/ASSUMPTIONS.md`                           |
| How is a request validated and limited?  | `src/app/api/_lib/api-helpers.ts`                                        |
| How does the LLM stay safe and optional? | `src/services/llm/` (`shared.ts`, `provider.ts`, `rule-based.ts`)        |
| Where is the CSP set?                    | `src/proxy.ts`, `src/lib/csp.ts`                                         |
| How does offline fallback work?          | `src/hooks/useDashboardData.ts`                                          |
