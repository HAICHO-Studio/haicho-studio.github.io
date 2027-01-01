// Trang vẫn đọc được đầy đủ khi tắt JavaScript. Tệp này chỉ thêm menu điện thoại, dãy splash đầu trang và chuyển động khi cuộn.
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
  const reveal = (rootMargin) => new IntersectionObserver((list, self) => {
    for (const { target, isIntersecting } of list) if (isIntersecting) { target.classList.add('in'); self.unobserve(target); }
  }, { rootMargin });
  const show = reveal('0px 0px -18% 0px'), showText = reveal('0px'); // chữ hiện ngay khi vào màn hình, kể cả cửa sổ thấp
  for (const el of document.querySelectorAll('.text > *, .list h2, .cards li')) { el.classList.add('rise'); showText.observe(el); }
  for (const plate of document.querySelectorAll('.plate:not(.stage)')) {
    const cells = document.createElement('div');
    cells.className = 'cells';
    // Ô luôn vuông: chia bề rộng thành số ô chẵn rồi lấy đúng cạnh đó cho chiều cao
    let cols = 0, side = 1;
    const lay = () => {
      const w = plate.clientWidth + 4, h = plate.clientHeight + 4;
      cols = Math.max(6, Math.round(w / Math.min(64, Math.max(30, w / 14)))); side = w / cols;
      cells.style.gridTemplateColumns = `repeat(${cols}, ${side}px)`; cells.style.gridAutoRows = `${side}px`;
      cells.replaceChildren(...Array.from({ length: cols * Math.ceil(h / side) }, (_, n) => {
        const i = document.createElement('i');
        if (!cells.classList.contains('live')) i.style.transitionDelay = `${Math.round((n % cols) / cols * 420 + Math.random() * 420)}ms`;
        return i;
      }));
    };
    new ResizeObserver(lay).observe(plate);
    lay();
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
      const c = cells.children[Math.floor((e.clientY - r.top) / side) * cols + Math.floor((e.clientX - r.left) / side)];
      if (!c || c === last) return;
      last = c;
      c.classList.add('on');
      setTimeout(() => c.classList.remove('on'), 60);
    });
  }
}

// Đầu trang: dãy splash art. Vuốt và cuộn ngang là của trình duyệt, phần dưới thêm tự chuyển theo giờ, mũi tên, kéo chuột và thanh tên game
const hero = document.querySelector('.hero');
if (hero) {
  const track = hero.querySelector('.slides'), slides = [...track.children], pager = hero.querySelector('.pager'), tabs = [...pager.querySelectorAll('a')];
  let at = -1, stopped = calm, spent = 0;
  pager.style.setProperty('--n', slides.length);
  let hold = () => false;
  const go = (n) => track.scrollTo({ left: ((n + slides.length) % slides.length) * track.clientWidth, behavior: calm ? 'auto' : 'smooth' });
  // Chỉ video của game đang xem được chạy
  const play = () => {
    slides.forEach((s, i) => { const v = s.querySelector('video'); if (v) { if (i === at && !stopped) v.play().catch(() => {}); else v.pause(); } });
  };
  const sync = () => {
    const x = track.scrollLeft / track.clientWidth;
    if (!calm) slides.forEach((s, i) => s.style.setProperty('--s', Math.max(-1, Math.min(1, i - x)).toFixed(4)));
    pager.style.setProperty('--at', x.toFixed(4));
    const n = Math.round(x);
    if (n !== at) { at = n; tabs.forEach((t, i) => (i === n ? t.setAttribute('aria-current', 'true') : t.removeAttribute('aria-current'))); spent = 0; const v = slides[n].querySelector('video'); if (v) v.currentTime = 0; play(); }
  };
  track.addEventListener('scroll', () => requestAnimationFrame(sync), { passive: true });
  new ResizeObserver(() => { track.scrollLeft = Math.max(at, 0) * track.clientWidth; sync(); }).observe(track);
  tabs.forEach((t, i) => t.addEventListener('click', (e) => { e.preventDefault(); go(i); }));
  if (slides.length > 1) {
    for (const [name, step] of [['prev', -1], ['next', 1]]) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = `arrow ${name}`; b.setAttribute('aria-label', pager.dataset[name]);
      b.addEventListener('click', () => go(at + step));
      hero.append(b);
    }
    // Tự chuyển: ảnh ở lại 7 giây, video ở lại hết độ dài của nó (ít nhất 6, nhiều nhất 20 giây)
    const stay = () => { const v = slides[at].querySelector('video'); return v ? Math.min(20, Math.max(6, v.duration || 7)) * 1000 : 7000; };
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'auto';
    const label = () => { button.setAttribute('aria-label', stopped ? pager.dataset.play : pager.dataset.pause); button.classList.toggle('off', stopped); pager.style.setProperty('--t', stopped ? 1 : 0); };
    button.addEventListener('click', () => { stopped = !stopped; spent = 0; label(); play(); });
    pager.append(button);
    label();
    let inView = true, last = 0;
    new IntersectionObserver(([x]) => { inView = x.intersectionRatio > .4; }, { threshold: [0, .4, .41] }).observe(hero);
    const tick = (now) => {
      const step = Math.min(now - last, 100);
      last = now;
      // Dừng đếm khi đang kéo, khi đã cuộn qua khỏi đầu trang hoặc khi người dùng bàn phím đang đứng trong khung
      if (!stopped && inView && !hold() && !hero.querySelector(':focus-visible')) {
        spent += step;
        pager.style.setProperty('--t', Math.min(1, spent / stay()).toFixed(3));
        if (spent >= stay()) { spent = 0; go(at + 1); }
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    hero.addEventListener('keydown', (e) => { const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (step) { e.preventDefault(); go(at + step); } });
    // Kéo bằng chuột: qua một phần sáu bề rộng, hoặc hất nhanh, thì sang game kế
    let from = null, moved = 0, t0 = 0;
    let touching = false;
    for (const [ev, on] of [['touchstart', true], ['touchend', false], ['touchcancel', false]]) track.addEventListener(ev, () => { touching = on; spent = 0; }, { passive: true });
    hold = () => from !== null || touching;
    track.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && !e.button) { from = { x: e.clientX, left: track.scrollLeft, n: at }; moved = 0; t0 = e.timeStamp; } });
    addEventListener('pointermove', (e) => {
      if (!from) return;
      moved = e.clientX - from.x;
      if (Math.abs(moved) > 6) { track.classList.add('drag'); track.scrollLeft = from.left - moved; }
    });
    const drop = (e) => {
      if (!from) return;
      const far = Math.abs(moved) > track.clientWidth / 6 || (Math.abs(moved) > 40 && e.timeStamp - t0 < 300);
      const n = Math.max(0, Math.min(slides.length - 1, from.n + (far ? -Math.sign(moved) : 0)));
      from = null;
      if (!track.classList.contains('drag')) return;
      go(n);
      // Trả lại chế độ tự khớp khung sau khi trượt xong, để không bị giật
      const done = () => track.classList.remove('drag');
      if ('onscrollend' in window && !calm) track.addEventListener('scrollend', done, { once: true });
      setTimeout(done, calm ? 0 : 1200);
    };
    addEventListener('pointerup', drop);
    addEventListener('pointercancel', drop);
    track.addEventListener('click', (e) => { if (Math.abs(moved) > 6) { e.preventDefault(); moved = 0; } }, true);
  }
  sync();
}
if (calm) for (const v of document.querySelectorAll('.plate video')) { v.removeAttribute('autoplay'); v.pause(); }
