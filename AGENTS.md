# Bunyan application

The live application is https://bunyan-pi-gilt.vercel.app.

- GitHub repository: `Moaz-Sabry/bunyan`; production branch: `main`.
- Vercel builds the Next.js application under `hosting/standalone/`. Root `app/`, `components/`, and `hooks/` are the source mirror used by the legacy Sites version.
- Apply requested application changes to the shipping Next.js source and keep corresponding root source files synchronized.
- The user wants completed changes published to the existing application URL. A separate branch or a downloadable HTML prototype does not update this application. Verify the production deployment before reporting an update as live.
- Preserve the cloud database, authentication, API routes and financial records when changing the interface.
- Current design preference: retain the approved reference structure with the latest explicit overrides on both admin and owner interfaces: light beige and brown only (no green accents), locally hosted Noto Sans Arabic to approximate the generated reference lettering, compact operation cards and details, clear drawn material icons (money looks like money, bricks like bricks), replacing realistic photos, direct work-items navigation, and no visible operation time or time inputs. Profile must offer logout and omit last-login display. Remove trailing greeting punctuation, last-action metadata, repeat and payment-statement actions inside operations; keep reports separately accessible. Preserve authentication, permissions, financial calculations and stored history. Verify at 320 and 390 pixels.
- The prior appearance/behavior reference is commit `7db024da8490b0b74f9dafa44e720882343db597`; the unwanted redesign was commit `6de1bd650639fa7315d3b29d1788267bdae99c84`.
- `lightweight/` on `binaa-lightweight` is an offline prototype, not the live app.

- Current navigation: payment statements belong exclusively to Reports. Do not repeat Reports or Work Items under More, or restore a separate Data Management page. Display “بنيان / أعمال برج العاصمة” without a decorative project chevron. Work item and directory editing happens inline, preserving role permissions. Category parts are persisted as category-config records in catalog_items; changing parts affects new entries while renaming synchronizes linked records atomically and preserves amounts, references and allocations. Party suggestions must be an in-app searchable list, not a browser datalist.

- Latest override: numeric full dates (day/month/year), bold near-black text, distinct brown income and copper expense amounts, narrower work-item cards. Name the operation section “حركة الخزنة”, with All/Expenses/Receipts pills inside it; do not repeat receipts/expenses in More. Add-operation actions only on Home/cash sections, never Items/Reports. Hide all create-due actions while preserving stored dues. Every ledger/receipt/expense/item report needs PDF/print, clear X exits and actual cash balance; item statements open directly and close back to items. Installed app and in-app branding use the same بُنيان wordmark/building logo.
