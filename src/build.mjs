// Dựng trang web tĩnh từ content/ và media/ ra thư mục dist/.
// Chạy: npm run build. Biến SITE_URL ghi đè địa chỉ trong content/studio.json.
import { readFile, writeFile, mkdir, rm, readdir, copyFile, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, parse, extname } from 'node:path';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { ui } from './ui.mjs';

const OUT = 'dist';
const PREVIEW = process.argv.includes('--preview'); // liên kết kèm index.html để mở không cần máy chủ
const LANGS = ['vi', 'en'];
const LANG_NAMES = { vi: 'Tiếng Việt', en: 'English' };
const IMG = ['.png', '.jpg', '.jpeg', '.webp', '.avif'];
const VID = ['.mp4', '.webm'];
const MB = 1024 * 1024;

const json = async (p) => {
  try { return JSON.parse(await readFile(p, 'utf8')); }
  catch (e) { throw new Error(`Tệp ${p} bị lỗi cú pháp: ${e.message}`); }
};
const studio = await json('content/studio.json');
const siteUrl = new URL((process.env.SITE_URL || studio.siteUrl).replace(/\/*$/, '/'));

// ---------- An toàn: mọi chữ đều được thoát, mọi liên kết ngoài phải là https ----------
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
function safeUrl(u) {
  const x = new URL(u);
  if (x.protocol !== 'https:') throw new Error(`Liên kết phải bắt đầu bằng https:// (${u})`);
  return x.href;
}
if (studio.email && !/^[^\s@<>"?&]+@[^\s@<>"?&]+\.[a-z]{2,}$/i.test(studio.email)) throw new Error(`Email không hợp lệ: ${studio.email}`);
const LINK_NAMES = { steam: 'Steam', itch: 'itch.io', discord: 'Discord', youtube: 'YouTube', facebook: 'Facebook', tiktok: 'TikTok', x: 'X', bluesky: 'Bluesky', github: 'GitHub' };
const links = Object.entries(studio.links).filter(([, u]) => u).map(([k, u]) => ({ key: k, name: LINK_NAMES[k] || k, url: safeUrl(u) }));
const steam = links.find((l) => l.key === 'steam');

// ---------- Ảnh và video ----------
await rm(OUT, { recursive: true, force: true });
await mkdir(join(OUT, 'assets/m'), { recursive: true });
const hash = (buf) => createHash('sha256').update(buf).digest('hex').slice(0, 10);
const cache = new Map();

async function image(file) {
  if (cache.has(file)) return cache.get(file);
  const buf = await readFile(file);
  const meta = await sharp(buf).metadata().catch(() => { throw new Error(`Không đọc được ảnh ${file}`); });
  const turned = (meta.orientation || 1) >= 5;
  const [w, h] = turned ? [meta.height, meta.width] : [meta.width, meta.height];
  const base = `assets/m/${parse(file).name.toLowerCase().replace(/[^a-z0-9-]+/g, '-')}-${hash(buf)}`;
  const widths = [...new Set([640, 1280, 1920].map((x) => Math.min(x, w)))];
  // sharp bỏ hết EXIF, kể cả toạ độ GPS, khi xuất ảnh mới
  await Promise.all(widths.map((x) => sharp(buf).rotate().resize(x).webp({ quality: 82 }).toFile(join(OUT, `${base}-${x}.webp`))));
  const res = { base, widths, w, h, file, src: `${base}-${widths.at(-1)}.webp` };
  cache.set(file, res);
  return res;
}
async function video(file) {
  const buf = await readFile(file);
  if (buf.length > 95 * MB) throw new Error(`Video ${file} nặng hơn 95 MB, GitHub không nhận. Hãy nén lại.`);
  if (buf.length > 25 * MB) console.warn(`Lưu ý: ${file} nặng ${Math.round(buf.length / MB)} MB, người xem trên điện thoại sẽ tải chậm.`);
  const ext = extname(file).toLowerCase();
  const src = `assets/m/${parse(file).name.toLowerCase().replace(/[^a-z0-9-]+/g, '-')}-${hash(buf)}${ext}`;
  await copyFile(file, join(OUT, src));
  return { src, type: ext === '.webm' ? 'video/webm' : 'video/mp4' };
}
// Tìm tệp theo tên ô, đuôi nào cũng được: slot('media/games/x', 'cover') nhận cover.jpg, cover.png, cover.mp4...
async function slot(dir, name) {
  if (!existsSync(dir)) return {};
  const files = (await readdir(dir)).sort();
  const pick = (exts) => files.find((f) => parse(f).name.toLowerCase() === name && exts.includes(extname(f).toLowerCase()));
  const i = pick(IMG), v = pick(VID);
  return { img: i && (await image(join(dir, i))), vid: v && (await video(join(dir, v))) };
}
// ---------- Nội dung ----------
const games = [];
for (const f of (await readdir('content/games')).filter((f) => f.endsWith('.json'))) {
  const g = await json(join('content/games', f)), slug = parse(f).name, dir = join('media/games', slug);
  games.push({ ...g, slug, cover: await slot(dir, 'cover'), logo: (await slot(dir, 'logo')).img, art: await slot(dir, 'splash') });
}
games.sort((a, b) => a.order - b.order);
// Chưa có splash art thì đầu trang dùng tạm ảnh bìa
for (const g of games) if (!g.art.img && !g.art.vid) g.art = g.cover;
const studioLogo = (await slot('media/studio', 'logo')).img;
const team = await slot('media/studio', 'studio');

// ---------- Tài nguyên giao diện ----------
for (const f of ['style.css', 'main.js', 'stage.js']) {
  const b = await readFile(join('src', f));
  ui[f] = `assets/${parse(f).name}-${hash(b)}${extname(f)}`;
  await writeFile(join(OUT, ui[f]), b);
}
await mkdir(join(OUT, 'assets/fonts'), { recursive: true });
for (const f of await readdir('src/fonts')) await copyFile(join('src/fonts', f), join(OUT, 'assets/fonts', f));
for (const f of await readdir('src/brand')) await copyFile(join('src/brand', f), join(OUT, 'assets', f));
await sharp('src/brand/icon.svg', { density: 300 }).resize(180).png().toFile(join(OUT, 'assets/icon-180.png'));
await sharp('src/brand/og.jpg').resize(1200, 630, { fit: 'cover' }).jpeg({ quality: 84 }).toFile(join(OUT, 'assets/og.jpg'));

// ---------- Khung trang ----------
const CSP = ["default-src 'none'", "script-src 'self'", "style-src 'self'", "img-src 'self'", "media-src 'self'", "font-src 'self'", "manifest-src 'self'", "base-uri 'none'", "form-action 'none'"].join('; ');
const pages = [];

function makeCtx(lang, path, absolute) {
  const depth = path.split('/').length - 1;
  const root = absolute ? siteUrl.pathname : '../'.repeat(depth) || './';
  const t = (o) => (typeof o === 'string' ? ui[o][lang] : o[lang]);
  const asset = (p) => root + p;
  const page = (p = '') => root + (lang === 'en' ? 'en/' : '') + p + (PREVIEW ? 'index.html' : '');
  const pic = (i, alt, sizes = '100vw', attrs = 'loading="lazy"') =>
    `<img src="${asset(i.src)}" srcset="${i.widths.map((w) => `${asset(`${i.base}-${w}.webp`)} ${w}w`).join(', ')}" sizes="${sizes}" width="${i.w}" height="${i.h}" alt="${esc(alt)}" decoding="async" ${attrs}>`;
  return { lang, path, root, t, T: (o) => esc(t(o)), asset, page, pic };
}
const ext = (l, cls = '') => `<a href="${esc(l.url)}"${cls && ` class="${cls}"`} rel="noopener noreferrer me">${esc(l.name)}</a>`;
const paras = (a) => a.map((p) => `<p>${esc(p)}</p>`).join('');

async function render(path, { title, desc, body, cls = '', only, noindex, absolute, ld }) {
  for (const lang of only || LANGS) {
    const c = makeCtx(lang, (lang === 'en' ? 'en/' : '') + path, absolute);
    const langHref = (l) => c.root + (l === 'en' ? 'en/' : '') + (noindex ? '' : path) + (PREVIEW ? 'index.html' : '');
    const ttl = title ? `${title(c)} | ${studio.name}` : studio.name;
    const url = (l) => siteUrl.href + (l === 'en' ? 'en/' : '') + path;
    const item = (id) => `<li><a href="${path === '' ? '' : c.page()}#${id}">${c.T(id)}</a></li>`;
    const data = ld?.(c);
    const html = `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<meta name="referrer" content="strict-origin-when-cross-origin">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(ttl)}</title>
<meta name="description" content="${esc(desc(c))}">
${noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${url(lang)}">
${LANGS.map((l) => `<link rel="alternate" hreflang="${l}" href="${url(l)}">`).join('\n')}
<link rel="alternate" hreflang="x-default" href="${url('vi')}">`}
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(studio.name)}">
<meta property="og:title" content="${esc(ttl)}">
<meta property="og:description" content="${esc(desc(c))}">
<meta property="og:url" content="${url(lang)}">
<meta property="og:image" content="${siteUrl.href}assets/og.jpg">
<meta property="og:locale" content="${lang === 'vi' ? 'vi_VN' : 'en_GB'}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0b0d0e">
<link rel="icon" href="${c.asset('assets/icon.svg')}" type="image/svg+xml">
<link rel="apple-touch-icon" href="${c.asset('assets/icon-180.png')}">
<link rel="preload" href="${c.asset('assets/fonts/archivo-latin-standard-normal.woff2')}" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${c.asset(ui['style.css'])}">
<script src="${c.asset(ui['main.js'])}" defer></script>${cls === 'home' && !team.img && !team.vid ? `\n<script src="${c.asset(ui['stage.js'])}" defer></script>` : ''}
${data ? `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>` : ''}
</head>
<body class="${cls || 'no-hero'}">
<a class="skip" href="#main">${c.T('skip')}</a>
<header class="top">
<a class="brand" href="${c.page()}">${studioLogo ? c.pic(studioLogo, studio.name, '200px', '') : 'HAICHO'}</a>
<nav id="nav" aria-label="${c.T('menu')}"><ul>
<li><details class="drop"><summary>${c.T('games')}</summary><ul>
${games.map((g) => `<li><a href="${path === '' ? '' : c.page()}#${g.slug}">${esc(c.t(g.title))}</a></li>`).join('\n')}
</ul></details></li>
${item('about')}${item('contact')}
</ul></nav>
<details class="drop lang"><summary><span class="vh">${c.T('language')}: </span><span lang="${lang}">${LANG_NAMES[lang]}</span></summary><ul>
${LANGS.map((l) => `<li><a href="${langHref(l)}" lang="${l}" hreflang="${l}"${l === lang ? ' aria-current="true"' : ''}>${LANG_NAMES[l]}</a></li>`).join('\n')}
</ul></details>
${steam ? `<a class="btn top-cta" href="${esc(steam.url)}" rel="noopener noreferrer">${c.T('wishlistShort')}</a>` : `<a class="btn top-cta" href="${path === '' ? '' : c.page()}#games">${c.T('seeGames')}</a>`}
<button class="menu-btn" type="button" aria-expanded="false" aria-controls="nav"><span class="vh">${c.T('menu')}</span></button>
</header>
<main id="main" tabindex="-1">
${body(c)}
</main>
<footer class="foot" id="contact">
<h2>${c.T('contact')}</h2>
<ul class="reach">${studio.email ? `<li><a href="mailto:${esc(studio.email)}">${esc(studio.email)}</a></li>` : ''}${links.map((l) => `<li>${ext(l)}</li>`).join('')}</ul>
<p class="foot-logo" aria-hidden="true">HAICHO</p>
<p>© ${new Date().getUTCFullYear()} ${esc(studio.name)}. ${c.T('rights')}</p>
<p><a href="${c.page('privacy/')}">${c.T('privacy')}</a></p>
</footer>
</body>
</html>
`;
    const out = absolute ? path : join(c.path, 'index.html');
    await mkdir(join(OUT, parse(out).dir), { recursive: true });
    await writeFile(join(OUT, out), html);
    if (!noindex) pages.push(url(lang));
  }
}

// ---------- Trang chủ ----------
// Ô xám giữ chỗ khi chưa có ảnh: đúng khung của ảnh thật, thả tệp vào media/ là tự thay
const ph = (file, size) => `<div class="ph">${studio.showSlotNames ? `<span>${esc(file)}<br>${esc(size)}</span>` : ''}</div>`;
const moving = (c, { img, vid }, cls) => `<video class="${cls}" muted loop playsinline autoplay preload="metadata"${img ? ` poster="${c.asset(img.src)}"` : ''}><source src="${c.asset(vid.src)}" type="${vid.type}"></video>`;
// Khung ảnh: lớp ô vuông tan dần do main.js thêm vào
const plate = (c, { img, vid }, file, size, sizes, tag = 'div') => `<${tag} class="plate">${vid ? moving(c, { img, vid }, 'cover') : img ? c.pic(img, '', sizes, 'class="cover" loading="lazy"') : ph(file, size).replace(/div/g, tag)}</${tag}>`;
const cover = (c, g, sizes, tag) => plate(c, g.cover, `${g.slug}/cover.jpg`, '1920 × 1080', sizes, tag);
// "UptoHell: Culi" tách thành hai dòng, dòng sau là tên riêng của phần
const split = (title) => esc(title).replace(/: (.+)$/, ': <span>$1</span>');
const own = (title) => esc(title.split(': ').at(-1));
const say = (c, g) => (c.t(g.short) ? `<p>${c.T(g.short)}</p>` : '');
const [now, ...next] = games;

await render('', {
  desc: (c) => c.t(studio.tagline), cls: 'home',
  ld: () => ({ '@context': 'https://schema.org', '@type': 'Organization', name: studio.name, url: siteUrl.href, foundingDate: studio.founded, logo: siteUrl.href + 'assets/icon-180.png', sameAs: links.map((l) => l.url) }),
  body: (c) => `
<section class="hero" aria-label="${c.T('ourGames')}">
<h1 class="vh">${esc(studio.name)}: ${esc(c.t(studio.tagline).replace(/\.$/, ''))}</h1>
<ul class="slides">${games.map((g, i) => `<li class="slide" id="splash-${g.slug}">${g.art.vid ? moving(c, g.art, 'splash') : g.art.img ? c.pic(g.art.img, '', '100vw', `class="splash" draggable="false" ${i ? 'loading="lazy"' : 'fetchpriority="high"'}`) : ph(`${g.slug}/splash.jpg`, '2560 × 1440').replace('class="ph"', 'class="ph splash"')}
<div class="slide-text"><p class="sub">${c.T(g.status)}</p><h2${g.logo ? ' class="has-logo"' : ''}>${g.logo ? c.pic(g.logo, c.t(g.title), '40rem', 'draggable="false"') : split(c.t(g.title))}</h2>${say(c, g)}<p><a class="btn framed" href="#${g.slug}" draggable="false">${c.T('seeGame')}</a></p></div></li>`).join('\n')}</ul>
<div class="pager" data-prev="${c.T('prev')}" data-next="${c.T('next')}" data-pause="${c.T('pause')}" data-play="${c.T('play')}"><ul>${games.map((g) => `<li><a href="#splash-${g.slug}">${esc(c.t(g.title))}</a></li>`).join('')}</ul></div>
</section>
<section class="pale list" id="games">
<h2>${c.T('ourGames')}</h2>
<ul class="cards">${games.map((g) => `<li><a href="#${g.slug}">${cover(c, g, '(min-width: 62rem) 30vw, 90vw', 'span')}<span class="state">${c.T(g.status)}</span><strong>${esc(c.t(g.title))}</strong>${c.t(g.short) ? `<span>${c.T(g.short)}</span>` : ''}</a></li>`).join('\n')}</ul>
</section>
<section class="band dark full" id="${now.slug}">${cover(c, now, '100vw')}
<div class="text"><h2>${split(c.t(now.title))}</h2><p class="sub">${c.T(now.status)}</p>${say(c, now)}${steam ? `<p><a class="btn" href="${esc(steam.url)}" rel="noopener noreferrer">${c.T('wishlist')}</a></p>` : next.length ? `<p><a class="btn" href="#${next[0].slug}">${c.T('nextGames')}</a></p>` : ''}</div>
</section>
<section class="band pale" id="about"><div class="bits"></div>
<div class="text"><h2>${c.T(studio.about.title)}</h2><p class="sub">${esc(c.t(studio.tagline).replace(/\.$/, ''))}</p>${paras(c.t(studio.about.body))}<p><a class="btn" href="#contact">${c.T('contact')}</a></p></div>
${team.img || team.vid ? plate(c, team, '', '', '(min-width: 62rem) 45vw, 100vw') : `<div class="plate stage" aria-hidden="true"><canvas></canvas><p><span>HAICHO</span> <span>Studio</span></p></div>`}
</section>
${next.map((g, i) => `<section class="band ${i % 2 ? 'pale blocky' : 'gold flip'}" id="${g.slug}">${i % 2 ? `<p class="ghost" aria-hidden="true">${own(c.t(g.title))}</p>` : ''}<div class="bits"></div>
<div class="text"><h2>${split(c.t(g.title))}</h2><p class="sub">${c.T(g.status)}</p>${say(c, g)}</div>
${cover(c, g, '(min-width: 62rem) 45vw, 100vw')}
</section>`).join('\n')}`
});

await render('privacy/', {
  title: (c) => c.t('privacy'), desc: (c) => c.t('privacyBody')[0],
  body: (c) => `<div class="wrap page"><h1>${c.T('privacy')}</h1><div class="prose">${paras(c.t('privacyBody'))}<p><a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement" rel="noopener noreferrer">${c.T('githubPolicy')}</a></p></div></div>`
});
await render('404.html', {
  only: ['vi'], absolute: true, noindex: true, title: (c) => c.t('notFound'), desc: (c) => c.t('notFoundBody'),
  body: (c) => `<div class="wrap page lost"><h1>${c.T('notFound')}</h1><p class="lead">${c.T('notFoundBody')}</p><p lang="en">${esc(ui.notFound.en)}. ${esc(ui.notFoundBody.en)}</p><p><a class="btn" href="${c.page()}">${c.T('backHome')}</a></p></div>`
});

// ---------- Tệp cho máy tìm kiếm ----------
await writeFile(join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="utf-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map((p) => `<url><loc>${p}</loc></url>`).join('\n')}\n</urlset>\n`);
await writeFile(join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${siteUrl.href}sitemap.xml\n`);
await writeFile(join(OUT, '.nojekyll'), '');
console.log(`Xong: ${pages.length} trang, ${cache.size} ảnh, địa chỉ ${siteUrl.href}`);
