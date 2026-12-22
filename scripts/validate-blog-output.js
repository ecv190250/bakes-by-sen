const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const siteOrigin = (process.env.SITE_ORIGIN || 'https://bakes-by-sen.pages.dev').replace(/\/+$/, '');
const data = JSON.parse(fs.readFileSync(path.join(root, 'blog-posts.json'), 'utf8'));
const adsenseScript = '<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-2164805655987807" crossorigin="anonymous"></script>';
const sourceFiles = fs.readdirSync(path.join(root, 'blog')).filter(name => name.toLowerCase().endsWith('.md'));
const sitemap = fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8');
const sitemapUrls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);

const homeHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
assert.ok(homeHtml.includes(adsenseScript), 'homepage should include the AdSense verification script');
assert.equal(data.schemaVersion, 2, 'blog-posts.json should use schema version 2');
assert.equal(data.posts.length, sourceFiles.length, 'every CMS Markdown file should appear in the generated index');
assert.equal(new Set(sitemapUrls).size, sitemapUrls.length, 'sitemap URLs must be unique');
assert.ok(sitemapUrls.includes(`${siteOrigin}/`), 'sitemap must include the homepage');

for (const post of data.posts) {
    assert.match(post.url, /^\/posts\/[a-z0-9-]+\/$/, `invalid post route for ${post.name}`);
    assert.ok(post.content && post.content.length > 0, `missing Markdown source in index for ${post.name}`);
    assert.ok(sitemapUrls.includes(`${siteOrigin}${post.url}`), `sitemap is missing ${post.url}`);

    const slug = post.url.split('/')[2];
    const articlePath = path.join(root, 'posts', slug, 'index.html');
    assert.ok(fs.existsSync(articlePath), `missing static page for ${post.url}`);
    const html = fs.readFileSync(articlePath, 'utf8');
    assert.match(html, /<h1>[^<]+<\/h1>/, `page needs an initial-HTML article heading: ${post.url}`);
    assert.match(html, /<meta name="description" content="[^"]+">/, `page needs a unique description: ${post.url}`);
    assert.match(html, /<meta name="robots" content="index,follow,max-image-preview:large">/, `page should be indexable: ${post.url}`);

    const canonical = html.match(/<link rel="canonical" href="([^"]+)"\s*\/?\s*>/);
    assert.ok(canonical, `page needs a canonical URL: ${post.url}`);
    assert.equal(canonical[1], `${siteOrigin}${post.url}`, `canonical URL should match the page route: ${post.url}`);

    const jsonLdMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    assert.ok(jsonLdMatch, `page needs BlogPosting structured data: ${post.url}`);
    const structuredData = JSON.parse(jsonLdMatch[1]);
    assert.equal(structuredData['@type'], 'BlogPosting', `wrong structured-data type: ${post.url}`);
    assert.equal(structuredData.url, `${siteOrigin}${post.url}`, `structured-data URL should match the page route: ${post.url}`);
    assert.ok(html.includes(adsenseScript), `generated page should include the AdSense script: ${post.url}`);
    assert.equal((html.match(/<script\b/gi) || []).length, 3, `generated page should contain AdSense, JSON-LD, and Giscus scripts: ${post.url}`);
    assert.match(html, /<script src="https:\/\/giscus\.app\/client\.js"/, `page should preserve the Giscus comment system: ${post.url}`);
    assert.match(html, /data-repo="ecv190250\/bakes-by-sen"[\s\S]*data-mapping="specific"/, `Giscus should use the existing repository discussion configuration: ${post.url}`);
    assert.doesNotMatch(html, /<[^>]*\son[a-z]+\s*=|(?:href|src)\s*=\s*["']\s*javascript:/i, `unsafe HTML survived sanitization: ${post.url}`);
}

const recipeFiles = fs.readdirSync(path.join(root, 'recipes')).filter(name => name.toLowerCase().endsWith('.html'));
assert.equal(sitemapUrls.length, 1 + recipeFiles.length + data.posts.length, 'sitemap should include home, existing recipe pages, and every CMS post');
for (const recipeFile of recipeFiles) {
    const url = `${siteOrigin}/recipes/${encodeURIComponent(recipeFile)}`;
    assert.ok(sitemapUrls.includes(url), `sitemap is missing existing recipe page ${recipeFile}`);
    const recipeHtml = fs.readFileSync(path.join(root, 'recipes', recipeFile), 'utf8');
    assert.ok(recipeHtml.includes(adsenseScript), `recipe page should include the AdSense script: ${recipeFile}`);
}

const notFoundHtml = fs.readFileSync(path.join(root, '404.html'), 'utf8');
assert.match(notFoundHtml, /<meta name="robots" content="noindex,follow">/, '404 page should not be indexed');

for (let index = 1; index < data.posts.length; index++) {
    const previous = data.posts[index - 1].dateIso ? Date.parse(data.posts[index - 1].dateIso) : 0;
    const current = data.posts[index].dateIso ? Date.parse(data.posts[index].dateIso) : 0;
    assert.ok(previous >= current, 'generated blog index should keep newer posts first');
}

console.log(`Validated ${data.posts.length} indexable post pages and ${sitemapUrls.length} sitemap URLs.`);
