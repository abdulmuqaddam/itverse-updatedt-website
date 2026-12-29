# IT Verse Solutions — Website (Final)

Static website: HTML, CSS, Bootstrap 5, JavaScript, GSAP animations. No server needed.

## Deploy
Upload ALL files/folders in this zip to your hosting `public_html` folder (keep the folder structure). Take a backup of the old website first.

## Pages
index (Home), about, services, products, training, contact.

## Google Play Store links
Mobile app buttons (Order-verse, General Store App, Customer App, Masjid Accounts) currently point to `#`.
Search in `products.html` for `TODO: paste Google Play Store link here` and replace the `href="#"` right after it with your Play Store link.

## Google reviews slider
Home and About show an auto-playing review slider (random order on every visit) with real client reviews and a 4.9★ / 79 reviews badge linking to your Google Maps profile.
Note: showing LIVE Google reviews automatically requires a Google Places API key or a paid reviews-widget service — static hosting alone cannot fetch them. To add more real reviews, open `assets/js/main.js`, find the `REVIEWS` array, and paste new reviews in the same format.

## SEO
Every page has searchable title, meta description, keywords, Open Graph/Twitter tags, canonical URL and LocalBusiness schema (address, phone, social links, Google Maps, 4.9 rating).

## Social links (already set)
Facebook, Instagram, TikTok, LinkedIn and Google Maps links are live in the footer, About and Contact pages.

## Editing text
Open any .html file in a text editor and edit the visible text. Products are in products.html, courses in training.html.

## Blog
`blog.html` listing (search + category filter) with articles in `blog/` and data in
`assets/js/blog-data.js`. A separate free automation package
(IT-Verse-Blog-Automation.zip) publishes one new article every week via GitHub Actions
+ Gemini free tier, uploads it by FTP, and posts it to Facebook/Instagram/LinkedIn
through Buffer's free plan. See that package's README for setup.
