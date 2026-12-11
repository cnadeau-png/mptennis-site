// Runs on every Cloudflare deploy (see "build" in wrangler.jsonc). Safe to run many times.
// From blog/posts.json it:
//   1. writes the post list into blog/index.html, so crawlers that skip scripts see every post
//   2. rebuilds sitemap.xml
//   3. tidies each post: clean addresses (no .html), Cade's bio box on gear and string posts, basic schema
// To add a post: create blog/<slug>.html and add it to blog/posts.json. Nothing else.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = f => readFileSync(new URL(f, root), 'utf8');
const write = (f, s) => { if (read(f) !== s) writeFileSync(new URL(f, root), s); };
const SITE = 'https://mptennis.ca';
const BIO = 'Highest UTR 11.23. Former NCAA team captain who played No. 1 singles and No. 1 doubles. Competes in pro and Pro UTR events. Tennis Canada Club Pro 1.';
const CADE = `{ "@type": "Person", "@id": "${SITE}/#cade", "name": "Cade Nadeau", "url": "${SITE}/#cade", "jobTitle": "Head Coach, MPTennis", "description": "${BIO}" }`;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const between = (s, name, body) => {
  const re = new RegExp(`(<!-- ${name}:start -->)[\\s\\S]*?(<!-- ${name}:end -->)`);
  if (!re.test(s)) throw new Error(`missing ${name} markers`);
  return s.replace(re, (_, a, b) => `${a}\n${body}\n        ${b}`);
};
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const niceDate = d => { const [y, m, day] = d.split('-').map(Number); return `${MONTHS[m - 1]} ${day}, ${y}`; };

const cleanLinks = s => s
  .replace(/(https:\/\/(?:www\.)?mptennis\.ca\/(?:blog|tools)\/[a-z0-9-]+)\.html/g, '$1')
  .replace(/href="((?:\.\.\/|\.\/)?(?:(?:blog|tools)\/)?(?!index\b)[a-z0-9-]+)\.html(#[^"]*)?"/g, (_, p, h = '') => `href="${p}${h}"`);

const posts = JSON.parse(read('blog/posts.json'))
  .filter(p => p.external || existsSync(new URL(`blog/${p.slug}.html`, root)))
  .sort((a, b) => (b.date || '').localeCompare(a.date || ''));

// 1. Blog list
const cards = posts.map(p => {
  const fix = "if(this.src.indexOf('maxresdefault')>-1)this.src=this.src.replace('maxresdefault','hqdefault')";
  const thumb = p.cover
    ? `<img src="${esc(p.cover)}" alt="${esc(p.title)}" loading="lazy" onload="if(this.naturalWidth<=120){${fix}}" onerror="${fix}">`
    : `<div class="post-thumb-fallback">${esc(p.initial || 'MP')}</div>`;
  const meta = [p.category && `<span>${esc(p.category)}</span>`, p.date && `<span class="dot"></span><span class="date">${niceDate(p.date)}</span>`].filter(Boolean).join('');
  const link = p.external ? `href="${esc(p.external)}" target="_blank" rel="noopener"` : `href="/blog/${p.slug}"`;
  return `        <a class="post-card" ${link}><div class="post-thumb">${thumb}</div><div class="post-meta">${meta}</div><h2><span>${esc(p.title)}</span></h2>${p.excerpt ? `<p class="excerpt">${esc(p.excerpt)}</p>` : ''}<span class="read-more">Read more →</span></a>`;
}).join('\n');
write('blog/index.html', between(read('blog/index.html'), 'posts', cards));

// 2. Sitemap
const own = posts.filter(p => !p.external);
const urls = [['/'], ['/blog/', own[0]?.date], ['/ask-us/'], ['/rally-notes/'], ['/tools/swingweight-estimator'], ['/tools/swingweight-calculator'], ['/shop/'],
  ...own.map(p => [`/blog/${p.slug}`, p.updated || p.date])];
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<!-- Built by scripts/build-blog.mjs. Do not edit by hand. -->
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(([u, d]) => `  <url><loc>${SITE}${u}</loc>${d ? `<lastmod>${d}</lastmod>` : ''}</url>`).join('\n')}
</urlset>
`);

// 3. Posts
const bioBox = `    <!-- cade-bio -->
    <aside class="author-box" aria-label="About the author">
      <img src="/assets/cade-bio.jpg" alt="Cade Nadeau, MPTennis" loading="lazy" width="88" height="88"/>
      <div>
        <h3>About Cade Nadeau</h3>
        <p>${BIO} He tests the gear on court himself, then tells you who it's really for.</p>
        <p><a href="https://www.youtube.com/@mptennis" target="_blank" rel="noopener">Watch his reviews on YouTube</a></p>
      </div>
    </aside>

`;
for (const p of own) {
  const f = `blog/${p.slug}.html`;
  let s = cleanLinks(read(f));
  const byCade = /By <strong>Cade Nadeau<\/strong>/.test(s);
  s = s.replace(/\{\s*"@type":\s*"Person",\s*"name":\s*"Cade Nadeau",\s*"url":\s*"https:\/\/mptennis\.ca\/#cade"\s*\}/g, () => CADE)
    .replace(/"author":\s*\{\s*"@id":\s*"https:\/\/mptennis\.ca\/#cade"\s*\}/g, () => `"author": ${CADE}`);
  if (byCade && !s.includes('application/ld+json')) {
    const data = `{ "@context": "https://schema.org", "@type": "BlogPosting", "headline": ${JSON.stringify(p.title)}, "description": ${JSON.stringify(p.excerpt || '')}, "datePublished": "${p.date}", "author": ${CADE}, "publisher": { "@type": "Organization", "@id": "${SITE}/#organization", "name": "MPTennis" }, "mainEntityOfPage": "${SITE}/blog/${p.slug}" }`;
    s = s.replace('</head>', () => `  <script type="application/ld+json">${data}</script>\n</head>`);
  }
  if (byCade && ['Gear', 'Strings'].includes(p.category) && !s.includes('<!-- cade-bio -->'))
    s = s.replace(/ *<div class="post-footer">/, m => bioBox + m);
  write(f, s);
}
for (const f of ['index.html', 'tools/swingweight-estimator.html', 'tools/swingweight-calculator.html', 'blog/_template.html'])
  write(f, cleanLinks(read(f)));
console.log(`Blog build: ${posts.length} posts, ${urls.length} sitemap addresses`);
