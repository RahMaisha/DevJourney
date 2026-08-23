# DevJourney Quick Start Guide

## 🚀 Run Your Project in 30 Seconds

### Windows (Recommended)

**Option 1: Using Node.js (Easiest)**
```powershell
cd DevJourney
npm start
```

**Option 2: Using Python**
```powershell
cd DevJourney
npm run python
# Open browser to http://localhost:8000
```

**Option 3: Live Server (VS Code)**
1. Open the project in VS Code
2. Install "Live Server" extension (if not already)
3. Right-click `public/index.html` →"Open with Live Server"

---

## ✨ What's Inside

### Home Tab
- Stats overview (progress bars for DSA, books, fundamentals, etc.)
- Monthly calendar with activity dots
- Quick log form to record what you learned
- Recent activity feed
- Yearly GitHub-style heatmap

### DSA / Neetcode Tab
- All 18 Neetcode categories pre-loaded
- Track solved problems with +/−
- Reorder categories with ▲▼
- Add custom categories
- Global progress bar

### Books Tab
- Track page progress
- Add chapters/sections as sub-items
- Check off completed sections

### Fundamentals Tab
- 6 learning phases
- Topics with priority reordering
- Resource branches (URLs to docs, YouTube, etc.)

### Projects Tab
- Organize by priority (high/mid/low)
- Stage tracking (Idea → In Progress → Review → Done)
- Per-project to-do lists
- GitHub repo URL field

### Skills Tab
- Job-focused skills
- Personal growth skills
- Level slider (0-100%)
- Reorderable

### Research Tab
- Track papers (to read, reading, done, paused)
- Add notes and sub-notes
- Links to papers

### Learn Later Tab
- Things you want to learn eventually
- Priority ordered
- Check off when started

### Journal Tab
- Dated entries alongside the rest of your tracking

### Guild Tab
- **Create a guild** and share the invite code, or **join** with someone else's
- A shared daily board: everyone sets their own target
- Ranked by whether you hit **your own** target, not by who solved most
- Shared weekly/monthly goals and a question & answer bank

### Settings Tab
- Theme (system / light / dark) and palette
- Rename the nav items
- Export, import, and reset your data

### Profile Tab
- Runes, plus the character sheet panels also shown on Home

---

## Your account

Sign-in is required — the tracker lives in your account, not in this browser.

- **Email + password**, or **Continue with GitHub** / **Continue with Google**
- Forgot your password, or want a magic link instead? Both are on the login screen
- **Log out** is at the bottom of the sidebar

Signing in with GitHub also lets the GitHub panel count your private
contributions. With just a username it reads public activity only.

---

## Sync, backup, and restore

Your tracker syncs to your account a moment after each change, and the bottom of
the sidebar says where it has got to:

| It says | It means |
|---|---|
| *Saving…* | pushing your change |
| *Saved* | safely in your account |
| *Offline — saved on this device* | cached locally, will retry |
| *Saved elsewhere — tap to resolve* | another device saved too; tap to choose |
| *Not saved — tap to retry* | the push failed; tap to try again |

Editing on two devices at once is never merged silently. The app shows what each
copy holds and asks which one to keep.

- **Export** → sidebar or Settings → downloads `devjourney-YYYY-MM-DD.json`
- **Import** → sidebar or Settings → pick a backup file. It replaces your
  tracker in your account, so it lands on every device, not just this one
- **Storage used** → this device's cache, shown in Settings; images dominate it

Images attached to projects are resized before saving.

---

## 🛠️ Tips

### Add Custom Neetcode Category
Click **+ Category** in DSA tab

### Reorder Anything
Use **▲▼** buttons on any card

### Edit Items
Click **✎** to edit, **✕** to delete

### Add Resources
In Fundamentals, click **+ resource** to add URL to docs/videos

---

## 🔧 Troubleshooting

**Page won't load?**
- Make sure you're running a local server (not opening file:// directly)
- Try a different port: `python -m http.server 3000 --directory public`

**Data not saving?**
- Check the sync line at the bottom of the sidebar — it says what happened
- *Saved elsewhere* means another device saved too; tap it and choose a copy
- Check the browser console for errors (F12)

**No Google or GitHub button on the login screen?**
- They only appear once the provider is enabled in Supabase. See
  [OAUTH_SETUP.md](OAUTH_SETUP.md) — each needs an OAuth app under your own
  GitHub or Google account.

**Clicking one gives redirect_uri_mismatch?**
- The callback URL registered with the provider must be exactly
  `https://phxamwnienyjadbglyuz.supabase.co/auth/v1/callback`
- Your app's own origin must also be listed under Supabase → Authentication →
  URL Configuration → Redirect URLs

**Signed up but can't log in?**
- If "Confirm email" is on in Supabase, click the verification link first

**Want to reset?**
- Settings → Reset — clears the tracker for your account, on every device
- Export a backup first if you might want it back

---

## 🎯 Next Steps

1. **Start logging** → Use quick log form on Home tab
2. **Track DSA** → Update solved count as you solve problems
3. **Add books** → Create your reading list
4. **Organize projects** → List all your coding projects
5. **Add your GitHub username** → Home tab, so commits and streak track themselves

Happy learning! 🚀
