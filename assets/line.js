// A line of photos that keeps moving on its own and never reaches an end.
// Pointing at it eases it to a stop so captions can be read; dragging, swiping or a sideways scroll moves it by hand.
// With reduced motion, or without this script, it stays a strip you can scroll.
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const PACE = innerWidth < 740 ? 34 : 48;        // pixels a second
  document.querySelectorAll('[data-line]').forEach((box, n) => {
    const track = box.firstElementChild, own = [...track.children], way = n % 2 ? -1 : 1;   // every other line runs the other way
    if (!track.animate || own.length < 2) return;
    let run = null, span = 0, rate = way, goal = way, frame = 0, drag = null, dragged = false, near = false;

    function lay() {
      const part = run ? run.currentTime / (span / PACE * 1000) : 500;      // 500 loops in, so it can be dragged back
      track.querySelectorAll('[data-copy]').forEach(x => x.remove());
      const a = own[0].getBoundingClientRect(), b = own[own.length - 1].getBoundingClientRect();
      span = b.right - a.left + parseFloat(getComputedStyle(track).columnGap);
      for (let i = 0; i < Math.ceil(box.clientWidth / span); i++) own.forEach(x => {
        const copy = x.cloneNode(true); copy.dataset.copy = ''; copy.setAttribute('aria-hidden', 'true');
        for (const a of [copy, ...copy.querySelectorAll('a')]) if (a.matches('a')) a.tabIndex = -1;
        track.append(copy);
      });
      if (near) wake();
      if (run) run.cancel();
      run = track.animate([{ transform: 'translate3d(0,0,0)' }, { transform: `translate3d(${-span}px,0,0)` }], { duration: span / PACE * 1000, iterations: Infinity });
      run.currentTime = part * span / PACE * 1000; run.playbackRate = rate;
      if (!near) run.pause();
    }
    const wake = () => track.querySelectorAll('img').forEach(i => { i.loading = 'eager'; });
    const move = px => { run.currentTime = Math.max(0, run.currentTime + px / PACE * 1000); };
    function glide(to) {
      goal = to;
      if (frame) return;
      let last = 0;
      const step = now => {
        const dt = Math.min(.05, last ? (now - last) / 1000 : .016); last = now;
        rate += (goal - rate) * (1 - Math.exp(-dt * 4.5));
        if (Math.abs(goal - rate) < .01) { rate = goal; frame = 0; } else frame = requestAnimationFrame(step);
        run.playbackRate = rate;
      };
      frame = requestAnimationFrame(step);
    }

    box.classList.add('running'); box.scrollLeft = 0; lay();
    box.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') glide(0); });
    box.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !drag) glide(way); });
    box.addEventListener('focusin', e => {
      if (!e.target.matches(':focus-visible')) return;
      glide(0); box.scrollLeft = 0;
      const it = own.find(x => x.contains(e.target)); if (it) run.currentTime = (Math.floor(run.currentTime / (span / PACE * 1000)) + Math.max(0, it.offsetLeft - 24) / span) * span / PACE * 1000;
    });
    box.addEventListener('focusout', () => glide(way));

    box.addEventListener('pointerdown', e => { if (e.button) return; drag = { x: e.clientX, t: e.timeStamp, v: 0, sum: 0 }; dragged = false; run.pause(); });
    addEventListener('pointermove', e => {
      if (!drag) return;
      const dx = e.clientX - drag.x, dt = Math.max(1, e.timeStamp - drag.t);
      drag.sum += dx; drag.v = drag.v * .6 + dx / dt * 400; drag.x = e.clientX; drag.t = e.timeStamp;
      if (!dragged && Math.abs(drag.sum) > 5) { dragged = true; box.classList.add('held'); }
      move(-dx);
    });
    const drop = e => {
      if (!drag) return;
      const flick = e.timeStamp - drag.t < 80 ? Math.max(-14, Math.min(14, -drag.v / PACE)) : 0;
      drag = null; box.classList.remove('held'); run.play();
      rate = dragged ? flick : 0; run.playbackRate = rate;
      glide(e.pointerType === 'mouse' && box.matches(':hover') ? 0 : way);
    };
    addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
    box.addEventListener('click', e => { if (dragged) { e.preventDefault(); e.stopPropagation(); dragged = false; } }, true);
    box.addEventListener('dragstart', e => e.preventDefault());
    box.addEventListener('wheel', e => { if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { e.preventDefault(); move(e.deltaX); } }, { passive: false });

    new IntersectionObserver(([x]) => { near = x.isIntersecting; if (near) { wake(); if (!drag) run.play(); run.playbackRate = rate; } else run.pause(); }, { rootMargin: '500px 0px' }).observe(box);
    let wait = 0, wide = innerWidth;
    addEventListener('resize', () => { if (innerWidth === wide) return; wide = innerWidth; clearTimeout(wait); wait = setTimeout(lay, 150); });
  });
})();
