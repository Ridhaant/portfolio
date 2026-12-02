const life = 440;
const limit = 23;

export function createCursorTrail() {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  canvas.className = 'story-cursor-trail';
  canvas.dataset.cursorTrail = '';
  canvas.setAttribute('aria-hidden','true');
  document.body.append(canvas);

  const trail = [];
  let target = null;
  let head = null;
  let frame = 0;
  let lastMove = 0;

  function resize() {
    canvas.width = Math.min(innerWidth,1600);
    canvas.height = Math.min(innerHeight,1050);
    ctx.setTransform(canvas.width / innerWidth, 0, 0, canvas.height / innerHeight, 0, 0);
  }

  function reset() {
    cancelAnimationFrame(frame);
    frame = 0;
    trail.length = 0;
    target = null;
    head = null;
    ctx.clearRect(0,0,innerWidth,innerHeight);
  }

  function draw(now) {
    frame = 0;
    ctx.clearRect(0,0,innerWidth,innerHeight);
    if (target && now - lastMove < 135) {
      const dx = target.x - head.x;
      const dy = target.y - head.y;
      if (Math.hypot(dx,dy) > .8 || !trail.length) {
        head.x += dx * .43;
        head.y += dy * .43;
        trail.push({x:head.x,y:head.y,time:now});
        if (trail.length > limit) trail.shift();
      }
    }
    while (trail.length && now - trail[0].time >= life) trail.shift();
    ctx.lineCap = 'round';
    for (let i = 1; i < trail.length; i += 1) {
      const point = trail[i];
      const previous = trail[i - 1];
      const opacity = (1 - (now - point.time) / life) ** 2;
      const hue = 263 - 74 * i / trail.length;
      ctx.beginPath();
      ctx.moveTo(previous.x,previous.y);
      ctx.lineTo(point.x,point.y);
      ctx.strokeStyle = `hsla(${hue},96%,69%,${opacity * .085})`;
      ctx.lineWidth = 8 * opacity + 2;
      ctx.stroke();
      ctx.strokeStyle = `hsla(${hue},92%,78%,${opacity * .37})`;
      ctx.lineWidth = 2 * opacity + .25;
      ctx.stroke();
    }
    const tip = trail.at(-1);
    if (tip) {
      const opacity = (1 - (now - tip.time) / life) ** 2;
      ctx.fillStyle = `rgba(166,225,255,${opacity * .42})`;
      ctx.beginPath();
      ctx.arc(tip.x,tip.y,2.2,0,2 * Math.PI);
      ctx.fill();
      frame = requestAnimationFrame(draw);
    } else {
      head = null;
    }
  }

  function move(x,y) {
    if (head && Math.hypot(x - head.x,y - head.y) > 210) reset();
    target = {x,y};
    head ??= {x,y};
    lastMove = performance.now();
    if (!frame) frame = requestAnimationFrame(draw);
  }

  window.addEventListener('resize', () => { reset(); resize(); }, { passive:true });
  document.addEventListener('visibilitychange', reset);
  resize();
  return {move,reset,fade() { target = null; }};
}
