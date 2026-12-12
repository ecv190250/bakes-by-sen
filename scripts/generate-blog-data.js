// Cloudflare Pages: set Build command to `node scripts/generate-blog-data.js`
// and Build output directory to `.` so the generated index ships with the site.
const fs = require('node:fs');
const path = require('node:path');

const repositoryRoot = path.resolve(__dirname, '..');
const blogDirectory = path.join(repositoryRoot, 'blog');
const outputPath = path.join(repositoryRoot, 'blog-posts.json');

if (!fs.existsSync(blogDirectory)) {
    throw new Error(`Blog directory not found: ${blogDirectory}`);
}

const postFiles = fs.readdirSync(blogDirectory, { withFileTypes: true })
    .filter(entry => entry.isFile() && entry.name.toLowerCase().endsWith('.md'))
    .map(entry => entry.name)
    .sort((a, b) => a.localeCompare(b));

if (postFiles.length === 0) {
    throw new Error('No Markdown posts found in blog/. Refusing to generate an empty recipe index.');
}

const posts = postFiles.map(name => ({
    name,
    content: fs.readFileSync(path.join(blogDirectory, name), 'utf8')
}));

const data = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    posts
};

fs.writeFileSync(outputPath, `${JSON.stringify(data)}\n`, 'utf8');
console.log(`Generated ${path.relative(repositoryRoot, outputPath)} with ${posts.length} Markdown posts.`);
