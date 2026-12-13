# Amora AI — UI/UX & Web Functionality Update

## Scope

This update is limited to the authenticated workspace and shared data/network behavior used by workspace features. The following files were intentionally left unchanged:

- `src/pages/Landing.jsx`
- `src/landing-legacy.css`
- `src/pages/Auth.jsx`

The existing landing page and quick demo-account cards are preserved.

## Changes

### UI/UX

- Reworked the authenticated dashboard into a clearer welcome, primary-action, metrics, next-steps, and recent-activity layout.
- Added responsive dashboard cards and a mobile-friendly activity table.
- Improved workspace visual consistency for navigation, cards, headings, forms, data tables, alerts, buttons, and upload areas. Styles are scoped to `.app-shell` so the public landing and authentication pages are not affected.
- Improved mobile navigation with Escape-to-close behavior, keyboard focus containment, focus restoration, and background scroll locking.
- Added clearer route-loading feedback and reduced-motion support.

### Functionality & performance

- Split authenticated feature pages into route-level lazy-loaded chunks. The landing page and authentication pages remain eager and unchanged.
- Made key-directory registration best-effort so a network round trip does not block local ECDSA evidence signing.
- Added a 15-second timeout to Supabase fetch requests while preserving caller cancellation.
- Switched workspace data ownership context lookups to the locally persisted Supabase session. Actual database authorization remains enforced by PostgreSQL RLS.
- Propagated database read/update/delete errors instead of silently presenting failed requests as empty data.
- Improved dashboard partial-failure handling, retry behavior, date formatting, and malformed timestamp-proof handling.
- Added explicit loading and partial-data feedback on the case-sharing page.
- Added visible error feedback for keystore loading, key rotation, and clipboard operations.
- Bumped the service-worker cache version so deployed clients can refresh the updated shell.

## Verification status

Static JSX/JavaScript parsing and CSS parsing were run successfully in the editing environment.

A full dependency install, production build, Vitest suite, and Playwright suite could not be run here because npm registry requests failed with DNS `EAI_AGAIN`. Run the following commands in an environment with npm registry access before deployment:

```bash
npm ci
npm run lint
npm run test:unit
npm run test:integration
npm run build
npm run test:e2e
npm run test:a11y
```

Do not consider this update production-verified until those commands pass against the intended Supabase environment.

## Environment variables

The previous archive included a `.env.vercel` file containing environment values. That file has been removed from this delivery to avoid redistributing credentials. Configure the following variables in Vercel Environment Variables or a private local `.env` file instead. Use `.env.example` as the template:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `GROQ_API_KEY` (server-side only; never prefix with `VITE_`)
- `GROQ_MODELS`
- `SUPABASE_SERVICE_ROLE_KEY` (server-side scripts only; never expose to the browser)
