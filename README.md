# Bisma & Asma Cosmetics

Next.js e-commerce storefront + admin for Pakistani makeup products.

## Stack

- Next.js (App Router)
- Neon / PostgreSQL + Prisma
- Better Auth (email/password, USER / ADMIN)
- Cash on Delivery (PKR)
- Vercel-ready

## Local setup

1. Copy `.env.example` to `.env` and set:
   - `DATABASE_URL` — Supabase **Transaction pooler** URI (port `6543`)
   - `DIRECT_URL` — Supabase **direct** URI (port `5432`) for migrate/seed
   - `BETTER_AUTH_SECRET` (`openssl rand -base64 32`)
   - `BETTER_AUTH_URL` / `NEXT_PUBLIC_APP_URL` (e.g. `http://localhost:3000`)
2. Install & migrate:

```bash
npm install
npx prisma generate
npx prisma migrate deploy
npm run db:seed
npm run dev
```

### Supabase connection strings

In Supabase → **Project Settings → Database → Connection string**:

| Env var | Mode | Port | Used for |
|---------|------|------|----------|
| `DATABASE_URL` | Transaction (pooler) | 6543 | App runtime / Vercel |
| `DIRECT_URL` | Session or Direct | 5432 | `prisma migrate` / `db:seed` |

Add both to Vercel Environment Variables (Production) when deploying.

## Default admin

- Email: `admin@bismaasma.pk`
- Password: `Admin123!ChangeMe` (change after first login)

## Features

- Guest storefront: shop, cart, COD checkout, order tracking
- Customer account: order history + status stepper
- Admin: categories, products (shades/stock), orders, profile, site logo + Facebook/Instagram links

## Deploy on Vercel

1. **Claim the database** (free permanent Postgres) if you used Prisma create-db: open the `CLAIM_URL` from your local `.env`, or create a Neon project and copy `DATABASE_URL`.
2. From the project folder:
   ```bash
   npx vercel login
   npx vercel link --yes --scope adeel3330s-projects
   npx vercel env add DATABASE_URL
   npx vercel env add BETTER_AUTH_SECRET
   npx vercel env add BETTER_AUTH_URL
   npx vercel env add NEXT_PUBLIC_APP_URL
   npm run db:seed   # once against production DATABASE_URL if needed
   npx vercel --prod --yes
   ```
3. Set `BETTER_AUTH_URL` and `NEXT_PUBLIC_APP_URL` to the final `https://….vercel.app` URL, then redeploy.
4. Sign in at `/login` with `admin@bismaasma.pk` / `Admin123!ChangeMe`.

## B&A Beauty catalogue

The 110-product catalogue lives in `prisma/catalogue.ts` (used by `npm run db:seed`).
To update an existing database without wiping orders/customers:

```bash
npx tsx scripts/sync-catalogue.ts --dry-run
npx tsx scripts/sync-catalogue.ts
```

## Integrations (all optional — see `.env.example`)

| Feature | Env vars | Without it |
|---------|----------|------------|
| Forgot-password emails | `EMAIL_MODE=live`, `RESEND_API_KEY`, `EMAIL_FROM` | `EMAIL_MODE=sandbox` (default): emails printed in the server log |
| Continue with Google | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (redirect URI `<BETTER_AUTH_URL>/api/auth/callback/google`) | Button shows "not set up yet" |
| WhatsApp Confirm / Cancel | `WHATSAPP_MODE=live`, `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_TEMPLATE_NAME`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET`; webhook `<APP_URL>/api/whatsapp/webhook` | `WHATSAPP_MODE=sandbox` (default): message printed in the log and shown as a preview with working Confirm / Cancel buttons on the order confirmation page |
| AI beauty assistant | `GOOGLE_GENERATIVE_AI_API_KEY` (free Gemini key from aistudio.google.com, optional `GEMINI_MODEL`) — or `AI_GATEWAY_API_KEY` for Vercel AI Gateway (needs a card on Vercel) | Chat shows "unavailable"; the reason is printed in the server log |
| Home-page map | Admin → Settings → store address, latitude, longitude | Map defaults to Lahore |
