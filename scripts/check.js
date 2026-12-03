import fs from 'node:fs';
for (const f of ['api/[...path].js','public/index.html','vercel.json']) if (!fs.existsSync(f)) throw new Error(`Missing ${f}`);
console.log('Doraemon Vercel project files verified.');
