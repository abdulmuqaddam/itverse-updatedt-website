#!/usr/bin/env node
/*
 * IT Verse Solutions — post the new blog article to social media via Buffer.
 *
 * Buffer FREE plan = 3 channels (use Facebook Page + Instagram + LinkedIn),
 * 10 queued posts per channel, API access included. TikTok is NOT included
 * in the free 3 channels — post there manually if you want.
 *
 * Secrets needed (GitHub repo Settings > Secrets and variables > Actions):
 *   BUFFER_ACCESS_TOKEN  — from buffer.com > Settings > API / developer apps
 *   BUFFER_PROFILE_IDS   — comma-separated channel/profile IDs from Buffer API
 * If the secrets are missing, this script logs clearly and exits 0
 * (the blog itself is already published; social posting is optional).
 *
 * Test: DRY_RUN=1 node scripts/post-social.js   (prints payload, sends nothing)
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');

async function main() {
  const lastPostPath = path.join(ROOT, '.last-post.json');
  if (!fs.existsSync(lastPostPath)) {
    console.log('No .last-post.json found — nothing to post. (Run generate-blog.js first.)');
    return;
  }
  const post = JSON.parse(fs.readFileSync(lastPostPath, 'utf8'));
  const text = `${post.caption}\n\n👉 Read here: ${post.url}\n\n${post.hashtags}`;

  if (process.env.DRY_RUN === '1') {
    console.log('DRY_RUN=1 — would post to Buffer:\n---\n' + text + '\n---');
    console.log('Media link:', post.url);
    console.log('Media photo (needed for Instagram):', post.coverUrl);
    return;
  }

  const token = process.env.BUFFER_ACCESS_TOKEN;
  const profileIds = (process.env.BUFFER_PROFILE_IDS || '')
    .split(',').map(s => s.trim()).filter(Boolean);

  if (!token || profileIds.length === 0) {
    console.log('Buffer secrets not set (BUFFER_ACCESS_TOKEN / BUFFER_PROFILE_IDS).');
    console.log('Skipping social post — blog is published at:', post.url);
    console.log('See README.md "Step 4: Buffer" to enable Facebook + Instagram + LinkedIn auto-posting.');
    return;
  }

  const body = new URLSearchParams();
  body.append('access_token', token);
  for (const id of profileIds) body.append('profile_ids[]', id);
  body.append('text', text);
  body.append('media[link]', post.url);
  body.append('media[photo]', post.coverUrl); // Instagram requires an image
  body.append('now', 'true');

  const res = await fetch('https://api.bufferapp.com/1/updates/create.json', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString()
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.success === false) {
    console.error('Buffer API error:', res.status, JSON.stringify(data).slice(0, 500));
    console.error('Blog is live at', post.url, '— you can post the link manually this week.');
    process.exit(1);
  }
  console.log(`Posted to ${profileIds.length} Buffer channel(s): Facebook / Instagram / LinkedIn.`);
  console.log('Blog URL:', post.url);
}

main().catch(err => {
  console.error('ERROR:', err.message);
  process.exit(1);
});
