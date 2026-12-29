#!/usr/bin/env node
/*
 * IT Verse Solutions — post the new blog article to social media via Buffer.
 *
 * Uses Buffer's CURRENT GraphQL API (https://api.buffer.com) with a personal
 * API key. The old REST API (api.bufferapp.com/1) is being retired on
 * 1 February 2027 and new accounts cannot use it, so it is not used here.
 *
 * Buffer FREE plan = 3 channels (Facebook Page + Instagram + LinkedIn).
 * TikTok is not included in the free 3 channels — post there manually.
 *
 * Secret needed (GitHub repo Settings > Secrets and variables > Actions):
 *   BUFFER_API_KEY — buffer.com > Settings > API > Personal Access > New Key
 *                    (leave all permissions ticked, choose 1 year expiry)
 * Channels are found automatically from the account — no profile/channel
 * IDs to copy. If the secret is missing, this script logs clearly and
 * exits 0 (the blog itself is already published; social is optional).
 *
 * Test: DRY_RUN=1 node scripts/post-social.js   (prints payload, sends nothing)
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const API_BASE = process.env.BUFFER_API_BASE || 'https://api.buffer.com';
const UPLOAD_BASE = process.env.BUFFER_UPLOAD_BASE || 'https://uploads.buffer.com';
const WANTED_SERVICES = ['facebook', 'instagram', 'linkedin'];

async function graphql(apiKey, query) {
  const res = await fetch(API_BASE, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({ query })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || (data.errors && data.errors.length)) {
    const msg = (data.errors || []).map(e => e.message).join('; ') || `HTTP ${res.status}`;
    throw new Error(`Buffer API error: ${msg}`);
  }
  return data.data;
}

/* Find the connected Facebook / Instagram / LinkedIn channels automatically. */
async function findChannels(apiKey) {
  const account = await graphql(apiKey, 'query { account { organizations { id name } } }');
  const orgs = (account && account.account && account.account.organizations) || [];
  const found = [];
  for (const org of orgs) {
    const data = await graphql(apiKey,
      `query { channels(input: { organizationId: ${JSON.stringify(org.id)} }) { id name service } }`);
    for (const ch of (data && data.channels) || []) {
      if (WANTED_SERVICES.includes(String(ch.service).toLowerCase())) {
        found.push({ ...ch, organizationId: org.id });
      }
    }
  }
  return found;
}

/* Upload the blog cover image to Buffer so Instagram posts have an image. */
async function uploadCover(apiKey, organizationId) {
  const file = path.join(ROOT, 'assets', 'img', 'blog-cover.png');
  if (!fs.existsSync(file)) return null;
  const bytes = fs.readFileSync(file);
  const meta = [
    `filename ${Buffer.from('blog-cover.png').toString('base64')}`,
    `organizationId ${Buffer.from(organizationId).toString('base64')}`
  ].join(',');
  const res = await fetch(`${UPLOAD_BASE}/uploads`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Tus-Resumable': '1.0.0',
      'Content-Type': 'application/offset+octet-stream',
      'Upload-Length': String(bytes.length),
      'Upload-Metadata': meta
    },
    body: bytes
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.id) {
    console.log('Cover image upload failed (continuing without image):',
      res.status, JSON.stringify(data).slice(0, 300));
    return null;
  }
  return data.id;
}

async function createPost(apiKey, channel, text, assetId) {
  const assets = assetId ? `assets: [{ image: { id: ${JSON.stringify(assetId)} } }]` : '';
  const query = `mutation {
    createPost(input: {
      text: ${JSON.stringify(text)}
      channelId: ${JSON.stringify(channel.id)}
      schedulingType: automatic
      mode: shareNow
      ${assets}
    }) {
      ... on PostActionSuccess { post { id status } }
      ... on MutationError { message }
    }
  }`;
  const data = await graphql(apiKey, query);
  const result = data && data.createPost;
  if (!result || result.message) {
    throw new Error(result ? result.message : 'Empty response from Buffer');
  }
  return result.post;
}

async function main() {
  const lastPostPath = path.join(ROOT, '.last-post.json');
  if (!fs.existsSync(lastPostPath)) {
    console.log('No .last-post.json found — nothing to post. (Run generate-blog.js first.)');
    return;
  }
  const post = JSON.parse(fs.readFileSync(lastPostPath, 'utf8'));
  const text = `${post.caption}\n\n👉 Read here: ${post.url}\n\n${post.hashtags}`;

  if (process.env.DRY_RUN === '1') {
    console.log('DRY_RUN=1 — would post via Buffer GraphQL API to Facebook / Instagram / LinkedIn:\n---\n' + text + '\n---');
    console.log('Cover image:', post.coverUrl);
    return;
  }

  // BUFFER_ACCESS_TOKEN kept as a fallback name for older setups.
  const apiKey = process.env.BUFFER_API_KEY || process.env.BUFFER_ACCESS_TOKEN;
  if (!apiKey) {
    console.log('Buffer secret not set (BUFFER_API_KEY).');
    console.log('Skipping social post — blog is published at:', post.url);
    console.log('See README.md "Step 4: Buffer" to enable Facebook + Instagram + LinkedIn auto-posting.');
    return;
  }

  const channels = await findChannels(apiKey);
  if (channels.length === 0) {
    console.error('No Facebook/Instagram/LinkedIn channels found in this Buffer account.');
    console.error('Connect them in Buffer first, then re-run. Blog is live at', post.url);
    process.exit(1);
  }

  const assetId = await uploadCover(apiKey, channels[0].organizationId);

  let ok = 0;
  const failures = [];
  for (const channel of channels) {
    const service = String(channel.service).toLowerCase();
    if (service === 'instagram' && !assetId) {
      failures.push('instagram: cover image upload failed, Instagram needs an image');
      continue;
    }
    try {
      await createPost(apiKey, channel, text, assetId);
      ok++;
      console.log(`Posted to ${service} (${channel.name}).`);
    } catch (err) {
      failures.push(`${service}: ${err.message}`);
    }
  }

  console.log(`Buffer: ${ok}/${channels.length} channel(s) posted. Blog URL: ${post.url}`);
  if (failures.length) {
    console.error('Some channels failed:\n- ' + failures.join('\n- '));
    console.error('Blog is live — you can post the link manually on the failed channel(s) this week.');
    process.exit(1);
  }
}

main().catch(err => {
  console.error('ERROR:', err.message);
  process.exit(1);
});
