# Bunyan application

The live application is https://bunyan-pi-gilt.vercel.app.

- GitHub repository: `Moaz-Sabry/bunyan`; production branch: `main`.
- Vercel builds the Next.js application under `hosting/standalone/`. Root `app/`, `components/`, and `hooks/` are the source mirror used by the legacy Sites version.
- Apply requested application changes to the shipping Next.js source and keep corresponding root source files synchronized.
- The user wants completed changes published to the existing application URL. A separate branch or a downloadable HTML prototype does not update this application. Verify the production deployment before reporting an update as live.
- Preserve the cloud database, authentication, API routes and financial records when changing the interface.
- Current design preference: match the second approved light mockup precisely, not a loose reinterpretation. Use a centered mobile Bunyan brand/project name with avatar and notification bell; greeting; single balance card above side-by-side income/expense; action/search/filter row; compact operation list and four-item bottom navigation. Desktop uses a six-item sidebar, search/user top bar, project/tower greeting, four-part summary including actual cash spend ratio, transaction table and 30-day cumulative cashflow side by side. Preserve every existing feature through menus and retain the owner profile, credentials, permissions and records. Verify phone layouts at 320 and 390 pixels.
- The prior appearance/behavior reference is commit `7db024da8490b0b74f9dafa44e720882343db597`; the unwanted redesign was commit `6de1bd650639fa7315d3b29d1788267bdae99c84`.
- `lightweight/` on `binaa-lightweight` is an offline prototype, not the live app.
