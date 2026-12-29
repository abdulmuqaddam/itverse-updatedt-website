# IT Verse Blog Automation — 100% Free Weekly Auto Blog

Har hafte (Monday 10:00 AM Pakistan time) ek naya blog article **khud** likha jayega,
website par publish hoga, aur Facebook + Instagram + LinkedIn par post bhi ho jayega.
**Total cost: Rs. 0** — sab free tiers hain.

## System kaise kaam karta hai

1. **GitHub Actions** (free) har Monday automation chalata hai.
2. **Gemini API free tier** (Google, credit card nahi chahiye) topic par 700–900 words ka article likhta hai.
   Topics `topics.json` mein hain — 52 topics (poora saal), Tech / IT Skills / Business-POS Tips / Training rotation mein.
3. Article `blog/<slug>.html` ban kar repo mein commit hota hai aur **FTP se hosting** (`public_html`) par upload ho jata hai.
   Blog listing (`blog.html`), `assets/js/blog-data.js` aur `sitemap.xml` bhi khud update ho jate hain.
4. **Buffer free plan** (3 channels) se Facebook, Instagram aur LinkedIn par post ho jata hai, blog link + cover image ke saath.

> ⚠️ **Secrets kabhi chat/WhatsApp par mat bhejein.** API keys aur passwords sirf GitHub ke
> **Settings → Secrets and variables → Actions** mein khud add karein.

---

## Setup (ek dafa, taqreeban 20 minute)

### Step 1: GitHub repository banayein
1. [github.com](https://github.com) par free account banayein (agar nahi hai).
2. **New repository** banayein, naam masalan `itverse-website`. **Private** rakhein (recommended).
3. Is package ki **saari files** (website + `scripts/` + `templates/` + `.github/` + `topics.json` + `state.json`)
   repo mein upload karein. Folder structure bilkul aise hi rakhein — khaas tor par `.github/workflows/weekly-blog.yml`.
   - Upload ka asan tareeqa: repo page par **Add file → Upload files**, saari files/folders drag kar dein.
   - Note: `.github` hidden folder hai; drag karte waqt confirm karein ke woh bhi upload hua.

### Step 2: Free Gemini API key lein
1. [aistudio.google.com](https://aistudio.google.com) par Google account se login karein.
2. **Get API key → Create API key** — free hai, credit card nahi mangta.
3. Key copy kar lein (kisi ko bhejni nahi hai).

### Step 3: GitHub Secrets add karein
Repo mein: **Settings → Secrets and variables → Actions → New repository secret**

| Secret name | Value |
|---|---|
| `GEMINI_API_KEY` | Step 2 wali key |
| `FTP_HOST` | Hosting ka FTP host (masalan `ftp.itverse.pk` — cPanel → FTP Accounts mein milta hai) |
| `FTP_USERNAME` | FTP username |
| `FTP_PASSWORD` | FTP password |
| `FTP_SERVER_DIR` | *(optional)* Agar website `public_html` ke ilawa kisi folder mein hai to woh likhein, warna secret banayein hi nahi |
| `BUFFER_API_KEY` | Step 4 se milega (sirf ek secret — channels khud mil jayenge, IDs copy nahi karni) |

Agar FTP secrets na bhi dein to article repo mein commit ho jayega, lekin website par upload nahi hoga.
Buffer secret na dein to blog publish hoga, sirf social post skip hoga.

### Step 4: Buffer free account (Facebook + Instagram + LinkedIn)
1. [buffer.com](https://buffer.com) par free account banayein, email verify karein.
2. **Connect channels**: Facebook Page, Instagram (Business/Creator account), LinkedIn.
   Free plan mein **3 channels** hain — yehi teen rakhein. **TikTok free plan mein shamil nahi**,
   wahan post manual karna hoga (ya 3 channels mein TikTok ko kisi ek ki jagah rakhein).
3. API key banayein: Buffer **Settings → API → Personal Access → + New Key**.
   Saari permissions tick rehne dein (default) aur expiry **1 year** choose karein.
   **Note:** Buffer ki purani REST API 1 February 2027 ko band ho rahi hai — yeh system
   nayi GraphQL API use karta hai, is liye sirf yeh ek `BUFFER_API_KEY` secret chahiye.
   Channel/profile IDs copy karne ki zaroorat nahi, script khud dhoondh leta hai.
4. Key ko Step 3 wale `BUFFER_API_KEY` secret mein add kar dein. Key expire honay se
   pehle (1 saal baad) nayi key bana kar secret update karna hoga.

### Step 5: Pehla test run
1. Repo mein **Actions** tab → **Weekly Blog (Free Auto Publish)** → **Run workflow**.
2. 1–2 minute mein run complete hoga. Green tick = sab theek.
3. Check karein: `https://itverse.pk/blog.html` par naya article, aur Facebook/Instagram/LinkedIn par post.
4. Us ke baad har **Monday 10:00 AM PKT** khud chalega. Kuch karne ki zaroorat nahi.

---

## Roz-marra istemal

- **Schedule badalna ho** (din/time): `.github/workflows/weekly-blog.yml` mein cron line badlein.
  Cron UTC mein hota hai: Pakistan time = UTC + 5. Masalan Wednesday 11 AM PKT = `0 6 * * 3`.
- **Naye topics add karne hon**: `topics.json` mein nayi entries add kar dein
  (`{"topic": "...", "category": "Tech|IT Skills|Business/POS Tips|Training", "icon": "🚀"}`).
  Rotation `state.json` se track hoti hai; 52 topics ke baad dobara shuru ho jayegi.
- **Model badalna ho**: repo **Settings → Secrets and variables → Actions → Variables** mein
  `GEMINI_MODEL` variable add kar dein (default: `gemini-2.5-flash-lite`, free tier).
- **Article edit karna ho**: `blog/<slug>.html` file repo mein edit kar ke commit karein,
  phir wohi file hosting par bhi upload kar dein.

## Troubleshooting

| Masla | Hal |
|---|---|
| Workflow red / fail | Actions tab mein run khol kar error parhein. Aksar wajah: `GEMINI_API_KEY` ghalat ya missing. |
| Gemini quota error | Free tier ki rozana limit hafte mein 1 blog ke liye bohat zyada hai; agar phir bhi aaye to agle din dobara Run workflow karein. |
| FTP upload fail | `FTP_HOST/USERNAME/PASSWORD` check karein; cPanel mein FTP account test karein. Kuch hosts FTPS mangte hain — hosting support se poochein. |
| Blog publish, social post nahi | `BUFFER_API_KEY` secret aur Buffer mein connected channels check karein; Instagram ke liye account Business/Creator hona chahiye aur Facebook Page se linked. |
| Naya article listing mein nahi | Browser cache clear karein (Ctrl+F5). `blog.html` upload hua ya nahi, FTP step ka log dekhein. |

## Files ki tafseel

- `.github/workflows/weekly-blog.yml` — weekly schedule + saare steps
- `scripts/generate-blog.js` — topic choose, Gemini se article, page/listing/sitemap update
- `scripts/post-social.js` — Buffer se Facebook/Instagram/LinkedIn post
- `templates/post-template.html` — article page ka design (website theme)
- `topics.json` — 52 topics · `state.json` — rotation ki position
- Baqi saari files website ki hain (`index.html`, `blog.html`, `blog/`, `assets/`, …)
  — **repo hi website ka source of truth hai**, website mein tabdeeli yahin se karein.

## Local test (optional, bina API key)
```bash
DRY_RUN=1 node scripts/generate-blog.js   # mock article se poora pipeline test
DRY_RUN=1 node scripts/post-social.js     # social payload print, kuch send nahi hota
```
