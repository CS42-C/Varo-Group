// Hover or touch the release curve to read both lines on one day.
(() => {
  const svg = document.getElementById('curve'), data = JSON.parse(document.getElementById('curvedata').textContent);
  const cross = document.getElementById('cross'), box = svg.parentElement, tip = document.createElement('div');
  tip.className = 'tip'; tip.hidden = true; box.append(tip);
  const pct = v => Math.round(v * 100) + '%';
  svg.addEventListener('pointermove', e => {
    const r = svg.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 760;
    const d = Math.max(0, Math.min(60, Math.round((x - 66) / (674 / 60)))), cx = 66 + d * 674 / 60;
    cross.setAttribute('x1', cx); cross.setAttribute('x2', cx); cross.removeAttribute('hidden');
    tip.textContent = `Day ${d}: early ${pct(data.early[d])}, after ${pct(data.after[d])}`; tip.hidden = false;
    tip.style.left = Math.max(0, Math.min(r.width - tip.offsetWidth, cx / 760 * r.width - (d > 30 ? tip.offsetWidth + 10 : -10))) + 'px';
  });
  svg.addEventListener('pointerleave', () => { tip.hidden = true; cross.setAttribute('hidden', ''); });
})();
