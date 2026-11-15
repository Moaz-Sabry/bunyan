# Bunyan application

The live application is https://bunyan-pi-gilt.vercel.app.

- GitHub repository: `Moaz-Sabry/bunyan`; production branch: `main`.
- Vercel builds the Next.js application under `hosting/standalone/`. Root `app/`, `components/`, and `hooks/` are the source mirror used by the legacy Sites version.
- Apply requested application changes to the shipping Next.js source and keep corresponding root source files synchronized.
- The user wants completed changes published to the existing application URL. A separate branch or a downloadable HTML prototype does not update this application. Verify the production deployment before reporting an update as live.
- Preserve the cloud database, authentication, API routes and financial records when changing the interface.
- Current design preference: retain the original warm beige background, Cairo typography, glass-style icons, layouts and all existing program features. Keep the decorative tower photograph removed. Remove decorative hover/click/icon/card entrance animations; retain functional loading indicators and static directional icons. Do not redesign or reduce features without an explicit user request.
- The prior appearance/behavior reference is commit `7db024da8490b0b74f9dafa44e720882343db597`; the unwanted redesign was commit `6de1bd650639fa7315d3b29d1788267bdae99c84`.
- `lightweight/` on `binaa-lightweight` is an offline prototype, not the live app.
