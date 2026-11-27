# Prince Cake — Vercel + Supabase

This folder is a standalone repository root. `frontend/` contains the React/Vite site. `backend/` contains its Node.js API, exposed through `api/index.js` as a Vercel Function. Supabase provides Postgres, Auth, and product image storage. The old ASP.NET server is not required for this deployment.

## Set up Supabase

1. Create a **new, empty** Supabase project. The initial migration creates the app tables; do not point it at the old production database without reviewing the schema first.
2. Copy the project URL, publishable/anon key, and secret/service-role key from Supabase. Keep the secret key on the server only.
3. If using Google sign-in, enable Google under Supabase Authentication → Providers and configure its OAuth client. Set the same Google client ID as `VITE_GOOGLE_CLIENT_ID` in Vercel.
4. Set the Supabase Authentication site URL to the Vercel deployment URL and add the production and preview URLs to the allowed redirect list as needed.
5. For public email registration and password reset, configure a custom SMTP provider in Supabase Auth. Supabase's default mail service is for testing and will not deliver to arbitrary customers.

The migration creates a public `product-images` storage bucket. Database tables have RLS enabled with no public policies; all reads and writes go through the Vercel API, which checks the caller's Supabase Auth token and admin role.

After the first admin has signed in, promote that account in the Supabase SQL editor:

```sql
update public.profiles
set role = 'Admin'
where email = 'admin@example.com';
```

Sign out and back in to refresh the admin UI.

## Push this folder to a new GitHub repository

Run these commands **inside this folder**, not the parent PrinceCake directory:

```bash
git remote add origin https://github.com/YOUR-ACCOUNT/YOUR-NEW-REPO.git
git push -u origin main
```

This folder already has its own Git repository and an initial commit. Create a new empty GitHub repository first, without a generated README or license. Commit any further local changes before pushing. `.gitignore` excludes `.env`, `node_modules`, and `dist`. Review `git status` before the first push.

## Migrations with GitHub Actions

Add these encrypted secrets to the GitHub repository's **production** environment:

| Secret | Value |
| --- | --- |
| `SUPABASE_ACCESS_TOKEN` | Scoped Supabase personal access token for this project |
| `SUPABASE_DB_PASSWORD` | New project's database password |
| `SUPABASE_PROJECT_ID` | New project's reference ID from its dashboard URL |

Create a GitHub environment named `production` and put the secrets there. The workflow at `.github/workflows/migrate.yml` runs on changes to `supabase/migrations/` pushed to `main`, or manually from Actions. It links the project and runs `supabase db push --yes --remote`. Wait for its first successful run before sending traffic to the Vercel deployment. Add future schema changes as new timestamped SQL files; do not edit an already applied migration. [Supabase's environment guide](https://supabase.com/docs/guides/deployment/managing-environments) describes the same CLI and GitHub Actions flow.

## Deploy one Vercel project

1. Import the new GitHub repository into Vercel. Set **Root Directory** to the repository root. The included `vercel.json` builds `frontend/` to `dist/` and routes `/api/*` to the Node API.
2. Add these Vercel environment variables for Production (and corresponding Preview values if desired):

   | Variable | Value |
   | --- | --- |
   | `SUPABASE_URL` | Project URL |
   | `SUPABASE_ANON_KEY` | Publishable/anon key |
   | `SUPABASE_SERVICE_ROLE_KEY` | Secret/service-role key |
   | `VITE_GOOGLE_CLIENT_ID` | Google OAuth client ID, if using Google sign-in |
   | `VITE_API_BASE_URL` | Leave unset for same-origin `/api` requests |

3. Deploy. Only variables prefixed `VITE_` enter the browser bundle. Never prefix the Supabase secret key with `VITE_`.

For local development, copy `.env.example` to `.env.local`, fill in keys, install dependencies with `npm ci`, install the Vercel CLI, and run `npm run dev`. `npm run build` builds the frontend; `npm run check` also checks the API JavaScript syntax.

## Telegram order notifications

The admin orders page at `/admin/orders` shows both order types in separate sections. Each new order also sends a message to the configured Telegram chat with its type, reference number, amount, and a link to its section in the admin page.

1. Open [BotFather](https://t.me/BotFather) and run `/newbot` to obtain a bot token.
2. Open your new bot and press **Start** for a private chat, or add it to a private staff group and send `/start@YOUR_BOT_USERNAME` there.
3. Run the following in PowerShell to list chat IDs from recent messages. The token prompt hides the input. Pick the ID of the chat where you sent the command.

   ```powershell
   $botToken = Read-Host 'Telegram bot token' -MaskInput
   try {
     $updates = Invoke-RestMethod "https://api.telegram.org/bot$botToken/getUpdates"
     $updates.result | ForEach-Object { $_.message.chat } | Select-Object id, title, type -Unique
   } finally {
     Remove-Variable botToken
   }
   ```

4. Add the following server environment variables to the Vercel **Production** environment and redeploy.

   | Variable | Value |
   | --- | --- |
   | `TELEGRAM_BOT_TOKEN` | Token from BotFather |
   | `TELEGRAM_CHAT_ID` | ID of the private chat or staff group, including any minus sign |
   | `TELEGRAM_SITE_URL` | Optional HTTPS origin of your custom domain. Defaults to Vercel's production URL when available |

5. Place one test order of each type and confirm the messages arrive in Telegram. If a send fails, the order remains in the dashboard. Check the Vercel Function logs for Telegram errors.

## Before accepting orders

1. Confirm the first migration Action succeeded and `/api/health` returns `{ "ok": true }` on the deployed URL. Confirm `/api/products` responds without a 503 error.
2. Register the shop owner, promote their row in `public.profiles` with the SQL above, sign in again, and verify admin pages load.
3. In the admin pages, add products, delivery fees for the governorates you serve, and cake occasions/sizes/flavors with their prices. The migration creates empty catalog tables; checkout cannot complete without a matching delivery fee.
4. Test registration, login, password reset email, one product order, one custom cake order, and the admin order inbox on the deployed domain.
5. Product uploads and custom cake design images pass through the Vercel Function. Keep each request's total image data below 4 MB. For larger or many images, use a direct-to-Supabase upload flow before launch.
6. If you use a domain other than `www.princecake.com`, replace the URLs in `frontend/index.html` used for social/SEO metadata before launch.

## Migration boundaries

The SQL migration creates a fresh schema. It does **not** copy existing ASP.NET database rows, users, passwords, or product images. Existing account passwords cannot be reused in Supabase Auth without a separate account migration. Admin order notifications now appear in the site inbox; Firebase browser push was removed. Both checkouts offer payment on delivery only; they record pending orders and do not charge cards or wallets. Discount usage limits are not enforced atomically by the current API, so do not launch limited-use coupon campaigns until this is implemented.
