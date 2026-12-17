// Pointing at a seat names that month's community in the middle of the circle and shows who it featured.
const hub = document.querySelector('[data-hub]');
if (hub) {
  const [name, note, faces] = [hub.querySelector('b'), hub.querySelector('span'), hub.querySelector('[data-hub-faces]')];
  const show = s => {
    name.textContent = s.dataset.seat; note.textContent = s.dataset.note;
    faces.replaceChildren(...JSON.parse(s.dataset.faces || '[]').map(([src, who], i) => {
      const img = new Image(); img.src = src; img.alt = who; img.style.setProperty('--i', i); return img;
    }));
  };
  const now = document.querySelector('.circle .now');
  document.querySelectorAll('[data-seat]').forEach(s => {
    s.addEventListener('pointerenter', () => show(s)); s.addEventListener('pointerleave', () => show(now));
    const a = s.closest('a'); a.addEventListener('focus', () => show(s)); a.addEventListener('blur', () => show(now));
  });
  show(now);
}
// Symbols move once as their row scrolls into view, so phones see it too.
const once = new IntersectionObserver(all => all.forEach(x => { if (x.isIntersecting) { x.target.classList.add('seen'); once.unobserve(x.target); } }), { threshold: .6 });
document.querySelectorAll('.paper, .over, .turnpage a').forEach(x => once.observe(x));
