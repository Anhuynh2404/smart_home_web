# Project Structure (`V0.2-dev`)

Aligned with `docs/SYSTEM_ARCHITECTURE.md` §2 (7-layer system architecture; 4 frontend layers implemented in Phase 1).

```
smart_home_web/
├── contracts/
│   ├── schemas/                 # 16 Draft 2020-12 JSON Schemas (15 entities + 1 BLOCKED door placeholder)
│   └── fixtures/                # Valid & invalid JSON test fixtures (Ajv-validated)
├── docs/                        # Approved Phase 0 specifications (V0.1.1-dev) + Phase 1 docs
├── reports/
│   ├── phase-0/                 # Preserved Phase 0 reports, ADR review, Gate 0 closure
│   └── phase-1/                 # Phase 1 implementation, test, defect, traceability, gate reports & screenshots
├── src/
│   ├── app/
│   │   ├── layouts/             # AppShell (sidebar/topbar/drawer), AuthLayout, ErrorBoundary
│   │   ├── providers/           # AppContext (theme, locale, mockRole, providerBundle)
│   │   └── router/              # AppRouter (all 15 approved routes + NotFound)
│   ├── domain/                  # Pure TypeScript ONLY (ESLint forbids React/Firebase/outer layers)
│   │   ├── contracts/           # DataProvider & FaceServiceProvider interfaces
│   │   ├── entities/            # Typed domain entities & enums matching contracts/schemas
│   │   └── services/            # commandStateMachine, staleData, stateSync, permissions
│   ├── data/
│   │   ├── mocks/               # Isolated MockDataProvider, MockFaceServiceProvider, 14 deterministic scenarios
│   │   └── providers/           # providerFactory (refuses silent mock activation in production)
│   ├── features/
│   │   ├── auth/                # WEB-P01 Login, WEB-P02 ForgotPassword
│   │   ├── dashboard/           # WEB-P03 Representative Overview Dashboard (with Recharts)
│   │   └── shared/              # ModulePlaceholderPage (WEB-P04..P15 shells), NotFoundPage
│   ├── i18n/
│   │   └── locales/{vi,en}/     # Structured Vietnamese & English translations (100% key parity)
│   ├── shared/
│   │   ├── components/          # 11 foundational reusable UI components
│   │   └── utilities/           # cn(), locale-aware formatNumber(), formatDateTime()
│   └── styles/                  # globals.css (Light/Dark CSS variable tokens, accessibility rules)
├── tests/
│   ├── unit/                    # Pure domain, RBAC, mock provider, i18n parity tests
│   ├── component/               # React Testing Library component & keyboard interaction tests
│   ├── contracts/               # Ajv JSON Schema positive & negative contract tests
│   └── e2e/                     # Playwright E2E, responsive & visual screenshot tests
└── tools/docs-check/            # Phase 0 documentation consistency verifier
```

## Enforced Dependency Boundaries (`eslint.config.js`)
1. `src/domain/**` cannot import `react`, `react-*`, `firebase`, `@/data/*`, `@/features/*`, `@/app/*`, or `@/shared/components/*`.
2. `src/features/**`, `src/shared/**`, and `src/app/**` cannot import `firebase` directly — all data access flows through `DataProvider` / `FaceServiceProvider`.
3. `src/data/mocks/**` is isolated and blocked from production builds by `vite.config.ts` and `providerFactory.ts`.
