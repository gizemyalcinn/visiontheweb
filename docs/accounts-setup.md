# Setting up accounts (Supabase + Google)

Accounts are off until these steps are done. The site works the same without them.

## 1. Create the Supabase project

1. Sign in at [supabase.com](https://supabase.com) and create a new project.
2. Choose the **Central EU (Frankfurt)** region. The privacy page says data is kept there.
3. Use a strong database password and keep it in a password manager. The site never needs it.

## 2. Create the tables, rules and photo storage

1. Open **SQL Editor → New query**.
2. Paste the whole of [`supabase/schema.sql`](../supabase/schema.sql) and press **Run**.
3. Check **Table Editor → drafts**: it should show “RLS enabled”. Check **Storage**: a private bucket named `photos` should exist.

## 3. Create the Google sign-in client

1. In [Google Cloud Console](https://console.cloud.google.com/), create a project (or pick one).
2. **APIs & Services → OAuth consent screen**: choose *External*, fill in the app name (visiontheweb), support email and the site URL `https://visiontheweb.vercel.app`, and add the privacy page `https://visiontheweb.vercel.app/en/privacy/`. Scopes: only `openid`, `email` and `profile`.
3. **Credentials → Create credentials → OAuth client ID → Web application**:
   - Authorized JavaScript origins: `https://visiontheweb.vercel.app`
   - Authorized redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback` (Supabase shows the exact address on its Google provider page).
4. Copy the **Client ID** and **Client secret**.

## 4. Turn on Google in Supabase

1. **Authentication → Sign In / Providers → Google**: enable it and paste the Client ID and Client secret.
2. Turn **Email** sign-in **off**, so Google is the only way in.
3. **Authentication → URL Configuration**:
   - Site URL: `https://visiontheweb.vercel.app/tr/`
   - Redirect URLs (exactly these, no wildcards):
     - `https://visiontheweb.vercel.app/tr/`
     - `https://visiontheweb.vercel.app/en/`
     - `http://localhost:5528/tr/` and `http://localhost:5528/en/` (only for local development)

## 5. Connect the site

1. **Project Settings → API Keys**: copy the project URL and the **publishable** (anon) key.
   Never copy the **secret / service_role** key anywhere in this project.
2. Put both values in [`lib/cloud-config.js`](../lib/cloud-config.js).
3. Add the project to `connect-src` in the Content‑Security‑Policy in [`vercel.json`](../vercel.json):
   `https://<project-ref>.supabase.co`
4. Push to `main`. Vercel deploys it, and the **Sign in** button appears in the workshop.

## Security checklist

- [ ] RLS is enabled on `public.drafts`, and the four “own drafts” policies exist.
- [ ] The `photos` bucket is **not** public.
- [ ] Only the Google provider is enabled.
- [ ] The redirect URL list contains only the site's own pages.
- [ ] Only the publishable key is in the code. The secret key is not used anywhere.
- [ ] Optional: in **Authentication → Attack Protection**, keep the default rate limits.
