# Enabling Google and GitHub sign-in

Supabase does not proxy these for you — each provider needs an app registered
under *your* account, and the client ID and secret pasted into Supabase. Until
that is done, the app hides the buttons rather than offering ones that fail.

Everything below is done in a browser. Nothing here changes the code.

## The one URL you need

Both providers send the browser back to Supabase, not to your app:

```
https://phxamwnienyjadbglyuz.supabase.co/auth/v1/callback
```

This is the **callback / redirect URI** the provider asks for. Paste it exactly
— a trailing slash or `http` instead of `https` will fail with a mismatch error.

---

## GitHub

1. Go to **github.com → Settings → Developer settings → OAuth Apps → New OAuth App**
   (direct link: <https://github.com/settings/developers>)
2. Fill in:
   - **Application name** — DevJourney
   - **Homepage URL** — `https://dev-journey-blond.vercel.app`
   - **Authorization callback URL** — the callback URL above

   The homepage URL is only shown to people on the consent screen; the callback
   is the one that has to be exact.
3. **Register application**
4. Copy the **Client ID**, then **Generate a new client secret** and copy that too.
   The secret is shown once.
5. In Supabase → **Authentication → Providers → GitHub**: toggle on, paste both,
   **Save**.

## Google

1. Go to **console.cloud.google.com** → create or pick a project
2. **APIs & Services → OAuth consent screen** — configure it first, or credential
   creation is blocked. External, app name, your email, save. It can stay in
   Testing; add your own Google address under **Test users**.
3. **APIs & Services → Credentials → Create credentials → OAuth client ID**
   - **Application type** — Web application
   - **Authorised redirect URIs** — add the callback URL above
4. Copy the **Client ID** and **Client secret**
5. In Supabase → **Authentication → Providers → Google**: toggle on, paste both,
   **Save**.

---

## Then, in Supabase

**Authentication → URL Configuration**

- **Site URL** — `https://dev-journey-blond.vercel.app`
- **Redirect URLs** — every origin you open the app from, one per line:

```
https://dev-journey-blond.vercel.app
http://localhost:8321
```

Both are needed: the first for the deployed app, the second for local work. A
provider will not return to an origin that is not on this list, and the failure
is silent.

**Authentication → Providers → Email** — turn **Confirm email** off if you want
sign-up to log you straight in. With it on, an account is created but cannot log
in until the verification link is clicked; the app says so rather than failing
silently.

**Authentication → Policies** — worth enabling leaked password protection now
that there are passwords. It checks new ones against HaveIBeenPwned.

---

## Checking it worked

Reload the app. The buttons appear on their own — the login screen asks Supabase
which providers are live (`/auth/v1/settings`) and renders only those.

If a button is still missing, the provider did not save. If clicking one lands on
a **redirect_uri_mismatch**, the callback URL in the provider does not match the
one above exactly.
