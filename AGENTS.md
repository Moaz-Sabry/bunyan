# Bunyan application

The live application is https://bunyan-pi-gilt.vercel.app.

- GitHub repository: `Moaz-Sabry/bunyan`; production branch: `main`.
- Vercel builds the Next.js application under `hosting/standalone/`. Root `app/`, `components/`, and `hooks/` are the source mirror used by the legacy Sites version.
- Apply requested application changes to the shipping Next.js source and keep corresponding root source files synchronized.
- The user wants completed changes published to the existing application URL. A commit on a separate branch or a downloadable HTML prototype does not update the application. Verify the production deployment before reporting an update as live.
- Preserve the existing cloud database, authentication, API routes and financial records when changing the interface.
- `lightweight/` on the `binaa-lightweight` branch is an offline prototype; it is not the live application.
