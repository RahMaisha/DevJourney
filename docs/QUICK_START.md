# DevJourney Quick Start Guide

## 🚀 Run Your Project in 30 Seconds

### Windows (Recommended)

**Option 1: Using Node.js (Easiest)**
```powershell
cd e:\Personal_projects\personal-work-track
npm start
```

**Option 2: Using Python**
```powershell
cd e:\Personal_projects\personal-work-track
npm run python
# Open browser to http://localhost:8000
```

**Option 3: Live Server (VS Code)**
1. Open the project in VS Code
2. Install "Live Server" extension (if not already)
3. Right-click `public/index.html` →"Open with Live Server"

---

## 📁 New Project Structure

```
personal-work-track/
├── public/
│   └── index.html          ← Open this in your browser
├── src/
│   ├── app.js              ← App logic
│   ├── data.js             ← Data & storage
│   ├── render.js           ← UI rendering
│   └── style.css           ← Styling
├── docs/                   ← Documentation
├── README.md               ← Full docs
├── package.json            ← Project config
└── .gitignore              ← Git config
```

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

---

## 💾 Data & Export

- **Auto-saves** to browser localStorage
- **Export** → Click "↓ Export JSON" to download backup
- **Restore** → Paste JSON into browser console if needed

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
- Check browser console for errors (F12)
- Make sure localStorage isn't disabled

**Want to reset?**
- Open DevTools (F12) → Application → Storage → localStorage
- Delete "devjourney_v2"

---

## 🎯 Next Steps

1. **Start logging** → Use quick log form on Home tab
2. **Track DSA** → Update solved count as you solve problems
3. **Add books** → Create your reading list
4. **Organize projects** → List all your coding projects
5. **Export weekly** → Backup your progress

Happy learning! 🚀
