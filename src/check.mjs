// Kiểm tra dist/ trước khi đưa lên mạng: liên kết hỏng, mã chèn thẳng trong trang, tài nguyên từ nơi khác.
import { readdir, readFile, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
const studio = JSON.parse(await readFile('content/studio.json', 'utf8'));
const base = new URL((process.env.SITE_URL || studio.siteUrl).replace(/\/*$/, '/')).pathname;
const errors = [];
const files = (await readdir('dist', { recursive: true })).map((f) => join('dist', f));
for (const f of files.filter((f) => f.endsWith('.html'))) {
  const html = await readFile(f, 'utf8');
  const bad = (m) => errors.push(`${f}: ${m}`);
  if (!html.includes('http-equiv="Content-Security-Policy"')) bad('thiếu chính sách bảo mật nội dung');
  if (/<script(?![^>]*(src=|ld\+json))/.test(html) || /\son[a-z]+=/i.test(html.replace(/>[^<]*</g, '><')) || /<[^>]+\sstyle=/.test(html)) bad('có mã hoặc kiểu chèn thẳng trong trang');
  if ((html.match(/<h1/g) || []).length !== 1) bad('phải có đúng một tiêu đề h1');
  for (const m of html.matchAll(/<(a|img|script|source|video|link)\b[^>]*?\s(?:href|src|poster)="([^"]+)"/g)) {
    const [, tag, u] = m;
    if (/^(https:|mailto:)/.test(u)) { if (!['a', 'link'].includes(tag)) bad(`tải tài nguyên từ nơi khác: ${u}`); continue; }
    if (/^[a-z]+:/i.test(u)) { bad(`liên kết không an toàn: ${u}`); continue; }
    const [path, id] = u.split('#');
    let t = !path ? f : path.startsWith('/') ? join('dist', path.slice(base.length)) : resolve(dirname(f), path);
    if (path && (path.endsWith('/') || t === 'dist')) t = join(t, 'index.html');
    if (!existsSync(t)) bad(`liên kết hỏng: ${u}`);
    else if (id && !(await readFile(t, 'utf8')).includes(`id="${id}"`)) bad(`không có mục #${id}`);
  }
}
let total = 0;
for (const f of files) { const s = await stat(f); if (s.isFile()) total += s.size; }
if (total > 900 * 1024 * 1024) errors.push('Trang nặng quá 900 MB, GitHub Pages chỉ nhận tới 1 GB.');
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log(`Ổn: ${files.filter((f) => f.endsWith('.html')).length} trang, ${(total / 1048576).toFixed(1)} MB.`);
