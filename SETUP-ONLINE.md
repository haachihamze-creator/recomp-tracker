# Turning on online accounts (Supabase)

Until you do this, the app keeps working **on each device only** (on-device accounts, no leaderboard).
After this, everyone gets Google / email sign-in, cloud sync, daily backups, the top-10 leaderboard and the AI coach chat.

Total time: about 30–40 minutes. Everything here is free.

---

## Step 1: Create your Supabase project (5 min)

1. Go to **supabase.com** → **Start your project** → sign up (GitHub or email).
2. Click **New project**.
   - Name: `recomp`
   - Database password: click **Generate**, then **save it somewhere safe**.
   - Region: the one closest to you.
3. Click **Create new project** and wait about 2 minutes.

## Step 2: Create the database (2 min)

1. In your project, click **SQL Editor** (left menu) → **New query**.
2. Open the file `supabase/schema.sql` from this folder (in VS Code), select everything (Ctrl+A), copy (Ctrl+C).
3. Paste it into the SQL Editor and click **Run**.
4. You should see **"Success. No rows returned."**

## Step 3: Tell the app where your project is (2 min)

1. In Supabase, click **Connect** (top of the page), or go to **Project Settings → API Keys**.
2. Copy the **Project URL** (looks like `https://abcd1234.supabase.co`).
3. Copy the **Publishable key** (starts with `sb_publishable_`).
   **Never** copy the *secret* key anywhere in the app.
4. Send both to Claude, or paste them yourself into `js/config.js`:
   ```js
   supabaseUrl: 'https://abcd1234.supabase.co',
   supabaseKey: 'sb_publishable_...',
   ```
   Also fill in `ownerName`, `contactEmail` and `jurisdiction` (they appear in the Privacy Policy).

## Step 4: Set your website address in Supabase (2 min)

1. Supabase → **Authentication** → **URL Configuration**.
2. **Site URL**: your Netlify link, e.g. `https://sam-recomp.netlify.app`
3. **Redirect URLs** → **Add URL**, add both:
   - `https://sam-recomp.netlify.app/**`
   - `http://127.0.0.1:5500/**` (so it also works from VS Code Live Server)
4. Click **Save**.

## Step 5: Turn on Google sign-in (10–15 min)

**In Supabase first:**
1. **Authentication → Sign In / Providers → Google**. Keep this page open; copy the **Callback URL** shown there
   (it looks like `https://abcd1234.supabase.co/auth/v1/callback`).

**Then in Google Cloud:**
2. Go to **console.cloud.google.com** and sign in with your Google account.
3. Create a project (top bar → project picker → **New project** → name `Recomp` → Create).
4. Open **Google Auth Platform** (search for it at the top). Click **Get started** and fill in:
   app name `Recomp`, your support email, audience **External**, your contact email → **Create**.
5. Go to **Clients** → **Create client**:
   - Application type: **Web application**
   - **Authorized JavaScript origins** → add `https://sam-recomp.netlify.app` (your Netlify link, no slash at the end)
   - **Authorized redirect URIs** → paste the **Callback URL** from step 1
   - Click **Create**. Copy the **Client ID** and **Client secret**.
6. Go to **Audience** → **Publish app** (so anyone can sign in, not only test users).

**Back in Supabase:**
7. On the Google provider page: switch **Enable** on, paste the **Client ID** and **Client secret**, click **Save**.

## Step 6: Turn on the AI coach (5 min)

1. Get a free Gemini key at **aistudio.google.com/apikey** (if you don't have one yet).
2. Supabase → **Edge Functions** → **Secrets** (or **Manage secrets**):
   - Key: `GEMINI_API_KEY` Value: your Gemini key → **Save**.
3. Supabase → **Edge Functions** → **Deploy a new function** → **Via Editor**.
   - Name it exactly: `api`
   - Delete the example code, then paste **all** of `supabase/functions/api/index.ts`.
   - Click **Deploy function**.

## Step 7: Upload the new version to Netlify

1. Ask Claude to refresh the `upload-to-netlify` folder (or it already did).
2. Netlify → **Projects** → your project → **Deploys** → drag the `upload-to-netlify` folder onto the page.
3. Open your Netlify link, tap **Continue with Google**. Done! 🎉

---

## Later: Sign in with Apple

Needs an Apple Developer account ($99/year). After you have one, follow
Supabase's guide: **Authentication → Sign In / Providers → Apple** (it links to the steps),
then set `appleEnabled: true` in `js/config.js` and re-upload to Netlify.

## Good to know

- **Email confirmation:** Supabase sends a confirm link to people who sign up with email. On the free plan
  the number of emails per hour is limited. Google sign-in has no limit.
- **Leaderboard:** each person decides if they appear (off by default). Only nickname + weekly points are shown.
- **Backups:** a backup is made automatically each day (last 30 kept). Settings → Your data → Restore.
- **Privacy Policy & Terms:** a plain-language starting point is built in. Have a lawyer review it before you
  sell the app or advertise it publicly.
- **Exercise pictures** come from the open-source free-exercise-db project. Its author says the pictures
  may not all be public domain: fine for personal use; check before running the app as a paid business.
