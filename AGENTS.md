# Bunyan application

The live application is https://bunyan-pi-gilt.vercel.app.

- GitHub repository: `Moaz-Sabry/bunyan`; production branch: `main`.
- Vercel builds the Next.js application under `hosting/standalone/`. Root `app/`, `components/`, and `hooks/` are the source mirror used by the legacy Sites version.
- Apply requested application changes to the shipping Next.js source and keep corresponding root source files synchronized.
- The user wants completed changes published to the existing application URL. A separate branch or a downloadable HTML prototype does not update this application. Verify the production deployment before reporting an update as live.
- Preserve the cloud database, authentication, API routes and financial records when changing the interface.
- Current design preference: the user explicitly approved the new cream/beige and rich brown design preview on 20 November 2026, covering all interfaces. Use rounded white cards, clear Arabic typography, three finance summary cards, subtle small tower background, and restrained interaction feedback. Phone layout is the highest priority: stacked cards, touch-friendly controls and no page-level horizontal overflow. Preserve all existing features and financial calculations.
- The prior appearance/behavior reference is commit `7db024da8490b0b74f9dafa44e720882343db597`; the unwanted redesign was commit `6de1bd650639fa7315d3b29d1788267bdae99c84`.
- `lightweight/` on `binaa-lightweight` is an offline prototype, not the live app.
