// Trang vẫn đọc được đầy đủ khi tắt JavaScript. Tệp này chỉ thêm menu điện thoại, ánh đèn trên sàn và nút dừng video.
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

// Danh sách ngôn ngữ: bấm ra ngoài hoặc nhấn Esc thì đóng lại
const lang = document.querySelector('.lang');
document.addEventListener('click', (e) => { if (!lang.contains(e.target)) lang.open = false; });
lang.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && lang.open) { e.stopPropagation(); lang.open = false; lang.querySelector('summary').focus(); }
});

const onBar = () => bar.classList.toggle('solid', scrollY > 40);
addEventListener('scroll', onBar, { passive: true });
onBar();

// Vệt đèn trên sàn đi theo con trỏ
const floor = document.querySelector('.floor');
if (floor && !calm && matchMedia('(hover: hover)').matches) {
  let x = 0.6, y = 0.36, tx = x, ty = y, run = 0;
  const step = () => {
    x += (tx - x) * 0.08; y += (ty - y) * 0.08;
    floor.style.setProperty('--x', `${(x * 100).toFixed(2)}%`);
    floor.style.setProperty('--y', `${(y * 100).toFixed(2)}%`);
    run = Math.abs(tx - x) + Math.abs(ty - y) > 0.002 ? requestAnimationFrame(step) : 0;
  };
  floor.parentElement.addEventListener('pointermove', (e) => {
    const r = floor.getBoundingClientRect();
    tx = (e.clientX - r.left) / r.width; ty = (e.clientY - r.top) / r.height;
    if (!run) run = requestAnimationFrame(step);
  });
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
