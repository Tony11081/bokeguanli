# NEWUOOTD Luxury Commerce (Next.js + Prisma + Stripe)

## Tech stack
- Next.js App Router (TypeScript, Tailwind v4)
- Prisma + PostgreSQL
- Zustand for client state (bag + checkout)
- Stripe Checkout (PayPal later)
- Invoice/Pay link mode (default) with hosted PayPal/Stripe links

## Environment
Copy `.env.example` to `.env` and fill:
- `DATABASE_URL`
- `NEXTAUTH_URL`, `NEXTAUTH_SECRET`
- `NEXT_PUBLIC_SITE_URL` (e.g., `https://yourdomain.com`)
- Analytics (optional): `NEXT_PUBLIC_ANALYTICS_PROVIDER` (`none` | `ga4` | `posthog`), `NEXT_PUBLIC_GA_ID`, `NEXT_PUBLIC_POSTHOG_KEY`, `NEXT_PUBLIC_POSTHOG_HOST`
- `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`
- `PAYMENT_MODE` (`invoice` default, set to `stripe` to enable Stripe checkout UI)
- `NEXT_PUBLIC_PAYMENT_MODE` (same as above for client toggles)
- Optional: `ADMIN_PAYMENT_LINK_TOKEN` to allow setting hosted payment links via API
- Optional: `ADMIN_PASSWORD` to enable password sign-in for admins
- SMTP (for request and payment-link emails): `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `SUPPORT_EMAIL`
- Admin access allowlist: `ADMIN_EMAILS` (comma-separated)
- Inventory alerts: `NEXT_PUBLIC_LOW_STOCK_THRESHOLD` (default 5)
- Optional: Google/Email auth, S3 storage, PayPal keys
- AI import (OpenRouter): `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`, `OPENROUTER_SITE_URL`, `OPENROUTER_APP_NAME`, `AI_IMPORT_ENABLED`
  - Preview signing + limits: `AI_PREVIEW_SECRET`, `AI_PREVIEW_TTL_SECONDS`, `AI_RATE_LIMIT_PER_MINUTE`, `AI_CONCURRENCY_LIMIT`
  - Cost estimate + validation: `AI_COST_PER_1K_TOKENS_USD`, `AI_EST_OUTPUT_TOKENS`, `AI_IMAGE_TOKEN_BONUS`, `AI_IMAGE_VALIDATE_TIMEOUT_MS`, `IMPORT_VALIDATE_IMAGES`

## Setup and scripts
```bash
npm install
# Stop any running dev server before generating Prisma client
npx prisma generate
npx prisma db push           # or prisma migrate deploy in production
npm run db:seed              # demo data
npm run dev
```
Build/start and checks:
```bash
npm run lint
npm run typecheck
npm run build
npm run start
```

## Stripe (production-ready)
- Checkout session uses DB prices only; metadata carries the order number.
- Webhook: `POST /api/stripe/webhook` (raw body, signature verified, idempotent on `stripeSessionId`).
- Success page resolves the real order by `session_id` or order number/email. Mocks are disabled in production.
- In production, missing Stripe keys/DB returns clear errors instead of mocks.

### Test the webhook locally
```bash
stripe listen --forward-to localhost:3000/api/stripe/webhook
# In another shell, run the app and create a checkout through the UI
# or trigger a test event:
stripe trigger checkout.session.completed
```

## Database
- Schema: `prisma/schema.prisma` (includes `stripeSessionId` on orders).
- Use `prisma db push` for local dev; use migrations for deployment.
- Seed script: `npm run db:seed`.

## Admin console
- Visit `/admin` after signing in with an email listed in `ADMIN_EMAILS`.
- Admin password sign-in is enabled when `ADMIN_PASSWORD` + `ADMIN_EMAILS` are set.
- Products: `/admin/products` (bulk actions + CSV/Excel import + AI assist).
- Discounts: `/admin/discounts`.
- Orders: `/admin/orders` (status updates + CSV export).
- Requests: `/admin/requests` (send payment links).

CSV/Excel import expects headers like: `title`, `slug`, `price`, `currency`, `description`, `category_slug`, `category_name`, `tags`, `image_urls`, `inventory`, `is_new`, `is_best_seller`, `is_active`.
Use `|` or `;` as the separator inside `tags` and `image_urls`.
Download templates at `/templates/products-template.csv` and `/templates/products-template.xlsx`.

## AI import (OpenRouter)
- Enable AI assist by setting `OPENROUTER_API_KEY` and `AI_IMPORT_ENABLED=true`.
- Default model is `anthropic/claude-sonnet-4.5` (override with `OPENROUTER_MODEL`).
- In `/admin/products`, toggle "AI assist" before uploading CSV/Excel to translate Chinese, generate titles from images, and categorize.
- Use "Preview AI" to review the normalized rows, then enable "Use preview results" to import without re-running AI.
- Preview results are signed with `AI_PREVIEW_SECRET` and expire after `AI_PREVIEW_TTL_SECONDS`.

Uploads are saved to `/public/uploads` by default. To use object storage, set `S3_BUCKET`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`. Optional: `S3_ENDPOINT` (R2/MinIO), `S3_PUBLIC_URL` (CDN), `S3_FORCE_PATH_STYLE=true` (R2).

## Inventory alerts
- PDP shows "Notify me" when inventory is 0.
- When inventory transitions from 0 to positive, pending subscribers receive a back-in-stock email.
- Admin product table highlights low-stock inventory using `NEXT_PUBLIC_LOW_STOCK_THRESHOLD`.

## Analytics
- Set `NEXT_PUBLIC_ANALYTICS_PROVIDER=ga4` with `NEXT_PUBLIC_GA_ID` or `NEXT_PUBLIC_ANALYTICS_PROVIDER=posthog` with `NEXT_PUBLIC_POSTHOG_KEY`.
- Page views + key events are tracked (search, PDP view, add to bag, submit request).

## Health endpoint
- `GET /api/health` returns version + database connectivity.

## QA checklist
1) Home -> Search -> PDP -> Add to bag -> Bag
2) Checkout: Address -> Shipping -> Payment (Stripe Checkout) -> Success
3) Track order with the order number/email just used

## Tests
- `npm run lint`
- `npm run typecheck`
- `npx playwright install` (one-time)
- `npx playwright test`

