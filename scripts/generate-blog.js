#!/usr/bin/env node
/*
 * IT Verse Solutions — weekly auto blog generator (100% free)
 * - Picks the next topic from topics.json (rotation tracked in state.json)
 * - Writes the article with the Gemini API FREE tier (GEMINI_API_KEY secret)
 * - Renders blog/<slug>.html from templates/post-template.html
 * - Prepends the post to assets/js/blog-data.js, regenerates the cards in
 *   blog.html and updates sitemap.xml
 * - Writes .last-post.json for scripts/post-social.js
 *
 * Test without an API key:  DRY_RUN=1 node scripts/generate-blog.js
 * If Gemini fails, the script exits non-zero and publishes NOTHING.
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SITE_URL = (process.env.SITE_URL || 'https://itverse.pk').replace(/\/$/, '');
const MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const CATEGORIES = ['Tech', 'IT Skills', 'Business/POS Tips', 'Training'];
const ICONS = { 'Tech': '🚀', 'IT Skills': '💻', 'Business/POS Tips': '📦', 'Training': '🎓' };
const CTA = {
  'Tech': ['Need software, a website or an app?', 'IT Verse Solutions builds POS products, mobile apps and custom software for businesses across Pakistan.', '../products.html', 'Explore Products'],
  'IT Skills': ['Start learning a skill that earns', 'Practical courses in Web Development, App Development, MERN Stack, Python, React JS and more — in Sahiwal.', '../training.html', 'See All Courses'],
  'Business/POS Tips': ['Try our POS free for 7 days', 'Separate POS systems for restaurants, pharmacies, general stores, cosmetics and garments — works without internet.', '../products.html', 'Explore POS Products'],
  'Training': ['Learn practically, earn confidently', 'Project-based IT training in Sahiwal, including AI Creator for Kids (ages 7-16) and FYP Consultancy.', '../training.html', 'See All Courses']
};


/* ---------- real cover photo library (assets/img/blog/*.jpg) ----------
 * Picks the photo that matches the blog type by topic/title keywords,
 * falling back to a sensible photo per category. No API key needed. */
const COVER_RULES = [
  [/pharmacy|medicine|medical store|tablet|generic/, 'pharmacy'],
  [/cosmetic|makeup|beauty product|lipstick|shade|skincare/, 'cosmetics'],
  [/beauty parlour|beauty parlor|salon|parlour|parlor/, 'beauty-parlour'],
  [/garment|cloth|fashion|boutique|size and colou?r|article number/, 'garments'],
  [/masjid|madrassa|mosque|donor|talaba/, 'masjid'],
  [/school|student management|teacher|attendance|homework|exam|fee collection/, 'school'],
  [/kids|children|child|parent|young learner|ages 7/, 'kids-ai'],
  [/restaurant|kitchen|dine|menu|table management|cafe|food business/, 'restaurant'],
  [/delivery|rider|online order|order-verse|orderverse|cod/, 'food-delivery'],
  [/general store|grocery|kirana|udhaar|khata|barcode billing|counter sale/, 'general-store'],
  [/freelanc|online earning|remote work|fiverr|upwork/, 'freelancing'],
  [/digital marketing|social media|seo|instagram marketing|facebook ads|content marketing/, 'digital-marketing'],
  [/mobile app|android app|ios app|app development|smartphone/, 'mobile-app'],
  [/web development|website|mern|react|javascript|python|java|c\+\+|programming|coding|software developer/, 'web-development'],
  [/training|course|learn|skill|career|fyp|final year|university/, 'training'],
  [/pos|inventory|stock|expiry|billing|sales report|business|profit|shop|store/, 'business-growth'],
  [/ai |artificial intelligence|tech|cloud|software|automation/, 'web-development']
];
const COVER_BY_CATEGORY = {
  'Tech': 'web-development', 'IT Skills': 'freelancing',
  'Business/POS Tips': 'business-growth', 'Training': 'training'
};
function selectCover(category, text) {
  const t = String(text || '').toLowerCase();
  for (const [re, name] of COVER_RULES) {
    if (re.test(t)) return `assets/img/blog/${name}.jpg`;
  }
  return `assets/img/blog/${COVER_BY_CATEGORY[category] || 'business-growth'}.jpg`;
}

function read(rel) { return fs.readFileSync(path.join(ROOT, rel), 'utf8'); }
function write(rel, content) {
  const full = path.join(ROOT, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content);
  console.log('  wrote', rel);
}
function esc(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function slugify(s) {
  return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
}
function fmtDate(iso) {
  const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const [y, m, d] = iso.split('-').map(Number);
  return `${String(d).padStart(2, '0')} ${months[m - 1]} ${y}`;
}

/* ---------- sanitize AI HTML: allow simple article tags only ---------- */
function sanitizeHtml(html) {
  let out = String(html || '');
  out = out.replace(/<!--[\s\S]*?-->/g, '');
  out = out.replace(/<(script|style|iframe|object|embed|form|input|button|link|meta)[\s\S]*?<\/\1>/gi, '');
  out = out.replace(/<(script|style|iframe|object|embed|form|input|button|link|meta)[^>]*\/?>/gi, '');
  const allowed = new Set(['p','h2','h3','ul','ol','li','strong','em','b','i','a','blockquote','br']);
  out = out.replace(/<\/?([a-zA-Z][a-zA-Z0-9]*)(\s[^>]*)?>/g, (tag, name, attrs) => {
    name = name.toLowerCase();
    if (!allowed.has(name)) return '';
    if (tag.startsWith('</')) return `</${name}>`;
    if (name === 'a') {
      const m = (attrs || '').match(/href\s*=\s*["']([^"']+)["']/i);
      const href = m ? m[1] : '';
      if (!/^(https?:\/\/|\.\.\/|\/)/i.test(href)) return '<a>';
      return `<a href="${esc(href)}">`;
    }
    return `<${name}>`;
  });
  return out.trim();
}

/* ---------- existing posts from blog-data.js ---------- */
function loadPosts() {
  const src = read('assets/js/blog-data.js');
  const m = src.match(/window\.BLOG_POSTS\s*=\s*(\[[\s\S]*\]);/);
  if (!m) throw new Error('Could not parse assets/js/blog-data.js');
  return JSON.parse(m[1]);
}

/* ---------- Gemini prompt with true IT Verse facts ---------- */
function buildPrompt(topic) {
  return `You are the blog writer for IT Verse Solutions, a software house and IT training institute in Sahiwal, Pakistan (since 2017, rated 4.9 on Google from 79 reviews). Tagline: "We don't just build products — we build futures."

Write ONE high-quality English blog article on this topic: "${topic.topic}"
Category: ${topic.category}

TRUE FACTS you may use (never invent other prices, offers or claims):
- Separate POS products (NOT modes of one software): Restaurant POS, General Store POS, Cosmetics POS, Pharmacy POS, Garments POS — each with 7-day free trial, works without internet, barcode, inventory, reports, cashier accounts, backup/restore.
- Order-verse POS: restaurant mobile app, live online orders, riders, COD + online payments, 14-day free trial.
- General Store App + Customer App: mobile apps for store owners and their customers.
- Masjid Accounts App: masjid/madrassa fund management, WhatsApp receipts, one month free use.
- IT Verse SMS (School Management System): online fee, attendance, homework, parent-teacher chat, exams/results, 7-day free trial, starting Rs. 3,500/month, cloud based.
- Beauty Parlour POS: coming soon / in development.
- Services: web development, app development, POS systems, LMS, desktop applications, digital marketing, graphic design, SEO, video editing.
- Training courses: Web Development, App Development, MERN Stack, React JS, Python, Java, C++, Office Management, FYP Consultancy, Data Science, and "AI Creator for Kids" for ages 7-16 (video editing, graphics, digital marketing, AI tools).
- Office: IT Verse Solutions, Plaza 27-J, Near Police Station, Farid Town, Sahiwal. Phone 040-2090918, WhatsApp 0324-4224538, email contact@itverse.pk, website itverse.pk.

RULES:
- 700-900 words. Practical, helpful, no hype, no fake statistics, no invented prices.
- Problem first, then solution. Mention IT Verse naturally once or twice, not like an advertisement.
- bodyHtml: only <p>, <h2>, <h3>, <ul>, <li>, <strong>, <em> tags. No <h1>, no images, no links, no inline styles.
- Social caption: 2-3 short lines in friendly English with 1 emoji, inviting people to read. Do NOT include the URL (it is added automatically).
- Hashtags: 5-8 relevant hashtags including #ITVerseSolutions.

Reply with ONLY a JSON object, no markdown fences:
{"title":"...","slug":"lowercase-hyphen-slug","category":"${topic.category}","excerpt":"1-2 sentence summary","metaDescription":"max 155 characters, searchable","keywords":"comma, separated, keywords","bodyHtml":"<p>...</p><h2>...</h2>...","socialCaption":"...","hashtags":"#Tag1 #Tag2"}`;
}

async function callGemini(prompt) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY secret is missing. Add it in GitHub repo Settings > Secrets and variables > Actions.');
  const models = [MODEL, 'gemini-3.8-flash', 'gemini-3.1-flash-lite'].filter((m,i,a)=>a.indexOf(m)===i);
  let lastErr;
  for (const model of models) {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.7, maxOutputTokens: 8192, responseMimeType: 'application/json' }
          })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(`Gemini API error ${res.status}: ${JSON.stringify(data).slice(0, 500)}`);
        const text = data.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || '';
        if (!text) throw new Error('Gemini returned an empty response.');
        if (model !== MODEL) console.log(`Used fallback model ${model}`);
        return text;
      } catch (e) {
        lastErr = e;
        console.log(`Gemini ${model} attempt ${attempt} failed: ${e.message.slice(0,160)}`);
        if (attempt < 3) await new Promise(r => setTimeout(r, attempt * 15000));
      }
    }
  }
  throw lastErr;
}

function mockArticle(topic) {
  const para = `<p>This is a DRY_RUN test article about ${esc(topic.topic)}. It verifies that the weekly automation can render a post page, update the blog listing and refresh the sitemap without calling the Gemini API. In the real weekly run, this text is replaced by a full 700-900 word article written by Gemini's free tier using the IT Verse facts built into the prompt.</p>`;
  return {
    title: topic.topic,
    slug: slugify(topic.topic),
    category: topic.category,
    excerpt: 'Dry-run test article generated locally to verify the automation pipeline end to end.',
    metaDescription: 'Dry-run test article for the IT Verse weekly blog automation.',
    keywords: 'IT Verse, blog automation, dry run',
    bodyHtml: para + '<h2>Why this test matters</h2>' + para + '<h2>What happens in the real run</h2>' + para + para,
    socialCaption: 'New on the IT Verse Blog! 📝 Read this week\'s article and tell us what you think.',
    hashtags: '#ITVerseSolutions #Sahiwal #TechPakistan'
  };
}

function cardHtml(p) {
  const cover = p.cover || selectCover(p.category, `${p.title} ${p.keywords || ''}`);
  const search = esc(`${p.title} ${p.excerpt} ${p.category} ${p.keywords || ''}`.toLowerCase());
  return `<article class="card blog-card" data-category="${esc(p.category)}" data-search="${search}">
      <a class="blog-cover" href="${p.url}"><img src="${cover}" alt="${esc(p.title)}" loading="lazy"><span class="pv-chip">${esc(p.category)}</span></a>
      <div class="blog-meta"><span>📅 ${fmtDate(p.date)}</span><span>⏱️ ${p.read} min read</span></div>
      <h3><a href="${p.url}">${esc(p.title)}</a></h3>
      <p>${esc(p.excerpt)}</p>
      <div class="card-actions"><a class="btn btn-outline btn-sm" href="${p.url}">Read Article →</a></div>
    </article>`;
}

async function main() {
  const topics = JSON.parse(read('topics.json'));
  const state = JSON.parse(read('state.json'));
  const topic = topics[state.nextIndex % topics.length];
  console.log(`Topic #${state.nextIndex % topics.length}: [${topic.category}] ${topic.topic}`);

  let article;
  if (process.env.DRY_RUN === '1') {
    console.log('DRY_RUN=1 — using mock article, no API call.');
    article = mockArticle(topic);
  } else {
    const raw = await callGemini(buildPrompt(topic));
    try {
      article = JSON.parse(raw.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, ''));
    } catch (e) {
      throw new Error('Gemini did not return valid JSON. Nothing published. Raw start: ' + raw.slice(0, 300));
    }
  }

  /* ---- fill defaults for optional fields some models omit ---- */
  if (!article.socialCaption || String(article.socialCaption).trim().length < 10)
    article.socialCaption = `New on the IT Verse Blog: ${article.title || topic.topic}. Read the full article on itverse.pk and tell us what you think.`;
  if (!article.hashtags) article.hashtags = '#ITVerseSolutions #Sahiwal #Pakistan';
  if (!article.keywords) article.keywords = 'IT Verse Solutions, Sahiwal, Pakistan';
  if (!article.metaDescription) article.metaDescription = String(article.excerpt || article.title || topic.topic).slice(0, 155);
  if (!article.excerpt) article.excerpt = String(article.metaDescription || article.title || topic.topic);

  /* ---- validate ---- */
  for (const field of ['title', 'excerpt', 'metaDescription', 'keywords', 'bodyHtml', 'socialCaption']) {
    if (!article[field] || String(article[field]).trim().length < 10) {
      throw new Error(`Article field "${field}" is missing/too short. Nothing published.`);
    }
  }
  if (!CATEGORIES.includes(article.category)) article.category = topic.category;
  article.bodyHtml = sanitizeHtml(article.bodyHtml);
  const wordCount = article.bodyHtml.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
  if (wordCount < 250) throw new Error(`Article too short (${wordCount} words). Nothing published.`);
  console.log(`Article OK: "${article.title}" (${wordCount} words)`);

  const posts = loadPosts();
  let slug = slugify(article.slug || article.title);
  if (posts.some(p => p.slug === slug) || fs.existsSync(path.join(ROOT, 'blog', slug + '.html'))) {
    slug = `${slug}-${new Date().toISOString().slice(0, 10)}`;
  }
  const today = new Date().toISOString().slice(0, 10);
  const post = {
    slug, title: article.title.trim(), category: article.category, date: today,
    excerpt: article.excerpt.trim(), keywords: article.keywords.trim(), icon: topic.icon || ICONS[article.category] || '📝',
    cover: selectCover(article.category, `${topic.topic} ${article.title} ${article.keywords}`),
    read: Math.max(3, Math.round(wordCount / 200)), url: `blog/${slug}.html`
  };
  const postUrl = `${SITE_URL}/blog/${slug}.html`;

  /* ---- render post page ---- */
  const related = posts.slice(0, 3).map(q =>
    `<a class="blog-rel" href="${q.slug}.html"><span class="blog-rel-icon"><img src="../${q.cover || selectCover(q.category, q.title)}" alt="" loading="lazy"></span>` +
    `<span><small>${esc(q.category)} · ${fmtDate(q.date)}</small><b>${esc(q.title)}</b></span></a>`).join('');
  const [ctaTitle, ctaText, ctaLink, ctaBtn] = CTA[article.category];
  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org', '@type': 'BlogPosting', headline: post.title,
    description: article.metaDescription, datePublished: today, dateModified: today,
    author: { '@type': 'Organization', name: 'IT Verse Solutions', url: SITE_URL },
    publisher: { '@type': 'Organization', name: 'IT Verse Solutions', logo: { '@type': 'ImageObject', url: `${SITE_URL}/assets/img/logo.png` } },
    image: `${SITE_URL}/${post.cover}`, mainEntityOfPage: postUrl, articleSection: article.category
  });
  let page = read('templates/post-template.html');
  const fill = {
    TITLE: esc(post.title), META_DESCRIPTION: esc(article.metaDescription.slice(0, 160)),
    KEYWORDS: esc(article.keywords), POST_URL: postUrl, JSON_LD: jsonLd,
    CATEGORY: esc(article.category), EXCERPT: esc(post.excerpt), ICON: post.icon,
    COVER_PATH: post.cover, COVER_URL: `${SITE_URL}/${post.cover}`,
    DATE_FORMATTED: fmtDate(today), READ_MINUTES: post.read, BODY_HTML: article.bodyHtml,
    CTA_TITLE: esc(ctaTitle), CTA_TEXT: esc(ctaText), CTA_LINK: ctaLink, CTA_BTN: esc(ctaBtn),
    RELATED_HTML: related
  };
  for (const [k, v] of Object.entries(fill)) page = page.split(`{{${k}}}`).join(String(v));
  if (/\{\{[A-Z_]+\}\}/.test(page)) throw new Error('Template placeholder left unfilled. Nothing published.');
  write(`blog/${slug}.html`, page);

  /* ---- prepend data + regenerate listing cards ---- */
  const all = [post, ...posts];
  write('assets/js/blog-data.js',
    '/* IT Verse blog posts data — newest first. The weekly automation prepends new posts here. */\n' +
    'window.BLOG_POSTS = ' + JSON.stringify(all, null, 2) + ';\n');
  let listing = read('blog.html');
  const cards = '\n' + all.map(cardHtml).join('\n') + '\n';
  if (!listing.includes('<!-- BLOG_CARDS_START -->')) throw new Error('blog.html card markers not found.');
  listing = listing.replace(/<!-- BLOG_CARDS_START -->[\s\S]*?<!-- BLOG_CARDS_END -->/,
    `<!-- BLOG_CARDS_START -->${cards}<!-- BLOG_CARDS_END -->`);
  write('blog.html', listing);

  /* ---- sitemap ---- */
  const pages = [['index.html','1.0'],['about.html','0.8'],['services.html','0.9'],['products.html','0.9'],
                 ['training.html','0.9'],['blog.html','0.9'],['contact.html','0.8']];
  let sm = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';
  for (const [u, pr] of pages) sm += `  <url><loc>${SITE_URL}/${u}</loc><changefreq>weekly</changefreq><priority>${pr}</priority></url>\n`;
  for (const p of all) sm += `  <url><loc>${SITE_URL}/blog/${p.slug}.html</loc><lastmod>${p.date}</lastmod><changefreq>monthly</changefreq><priority>0.7</priority></url>\n`;
  sm += '</urlset>\n';
  write('sitemap.xml', sm);

  /* ---- state + social handoff ---- */
  state.nextIndex = (state.nextIndex + 1) % topics.length;
  state.lastPublished = { slug, date: today, title: post.title };
  write('state.json', JSON.stringify(state, null, 2) + '\n');
  write('.last-post.json', JSON.stringify({
    title: post.title, url: postUrl, slug, category: article.category,
    caption: article.socialCaption.trim(),
    hashtags: (article.hashtags || '#ITVerseSolutions').trim(),
    coverUrl: `${SITE_URL}/${post.cover}`, coverPath: post.cover
  }, null, 2) + '\n');

  console.log(`Published: ${postUrl}`);
}

main().catch(err => {
  console.error('ERROR:', err.message);
  process.exit(1);
});
