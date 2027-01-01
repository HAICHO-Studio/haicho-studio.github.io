// Trang vẫn đọc được đầy đủ khi tắt JavaScript. Tệp này chỉ thêm menu điện thoại, chuyển động khi cuộn và nút dừng video.
document.documentElement.classList.add('js');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

const bar = document.querySelector('.top');
const menu = document.querySelector('.menu-btn');
const setMenu = (open) => { menu.setAttribute('aria-expanded', String(open)); bar.classList.toggle('open', open); };
menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
document.querySelector('#nav').addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') { setMenu(false); menu.focus(); }
});

// Danh sách mở rộng (game, ngôn ngữ): rê chuột là mở, bấm ra ngoài hoặc nhấn Esc thì đóng
const drops = [...document.querySelectorAll('.drop')];
const mouse = matchMedia('(hover: hover) and (min-width: 48.01rem)');
for (const d of drops) {
  let hovered = false;
  d.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && mouse.matches && !d.open) { d.open = true; hovered = true; } });
  d.addEventListener('pointerleave', () => { if (hovered) { d.open = false; hovered = false; } });
  d.querySelector('summary').addEventListener('click', (e) => { if (hovered) { e.preventDefault(); hovered = false; } });
  d.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && d.open) { e.stopPropagation(); d.open = false; d.querySelector('summary').focus(); }
  });
}
document.addEventListener('click', (e) => { for (const d of drops) if (!d.contains(e.target) || e.target.closest('.drop a')) d.open = false; });

// Từng khu: --p chạy từ -1 (vừa ló ra ở dưới) tới 1 (vừa khuất ở trên), CSS dùng để trôi chữ nền, ô vuông và ảnh
const bands = [...document.querySelectorAll('.band')];
if (bands.length && !calm) {
  let busy = false;
  const move = () => {
    busy = false;
    for (const b of bands) {
      const r = b.getBoundingClientRect();
      if (r.bottom > -100 && r.top < innerHeight + 100) b.style.setProperty('--p', (1 - 2 * (r.top + r.height) / (innerHeight + r.height)).toFixed(4));
    }
  };
  const ask = () => { if (!busy) { busy = true; requestAnimationFrame(move); } };
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', ask);
  move();
}

// Khung ảnh: lớp ô vuông tan dần khi cuộn tới, sau đó ô dưới con trỏ sáng lên
if (!calm) {
  const show = new IntersectionObserver((list) => {
    for (const { target, isIntersecting } of list) if (isIntersecting) { target.classList.add('in'); show.unobserve(target); }
  }, { rootMargin: '0px 0px -18% 0px' });
  for (const el of document.querySelectorAll('.text > *, .list h2, .cards li')) { el.classList.add('rise'); show.observe(el); }
  for (const plate of document.querySelectorAll('.plate')) {
    const cells = document.createElement('div');
    cells.className = 'cells';
    const COLS = 12, ROWS = 8;
    for (let n = 0; n < COLS * ROWS; n++) {
      const i = document.createElement('i');
      i.style.transitionDelay = `${Math.round((n % COLS) * 35 + Math.random() * 420)}ms`;
      cells.append(i);
    }
    plate.append(cells);
    show.observe(cells);
    cells.addEventListener('transitionend', () => setTimeout(() => {
      if (cells.classList.contains('live')) return;
      cells.classList.add('live');
      for (const i of cells.children) i.style.transitionDelay = '';
    }, 900), { once: true });
    let last;
    plate.addEventListener('pointermove', (e) => {
      if (!cells.classList.contains('live')) return;
      const r = cells.getBoundingClientRect();
      const c = cells.children[Math.floor((e.clientY - r.top) / r.height * ROWS) * COLS + Math.floor((e.clientX - r.left) / r.width * COLS)];
      if (!c || c === last) return;
      last = c;
      c.classList.add('on');
      setTimeout(() => c.classList.remove('on'), 60);
    });
  }
}

// Video nền: tôn trọng cài đặt giảm chuyển động, video đầu trang luôn có nút dừng
if (calm) for (const v of document.querySelectorAll('video')) { v.removeAttribute('autoplay'); v.pause(); }
const bg = document.querySelector('video.hero-media');
const toggle = document.querySelector('.vid-toggle');
if (bg && toggle) {
  const sync = () => { toggle.textContent = bg.paused ? toggle.dataset.play : toggle.dataset.pause; };
  bg.addEventListener('play', sync);
  bg.addEventListener('pause', sync);
  toggle.addEventListener('click', () => (bg.paused ? bg.play() : bg.pause()));
  sync();
}
