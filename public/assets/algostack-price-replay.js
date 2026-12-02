(() => {
  'use strict';

  const panel = document.querySelector('[data-algostack-price]');
  const canvas = panel?.querySelector('[data-price-trace]');
  const ctx = canvas?.getContext('2d');
  if (!ctx) return;

  const prices = [124.80, 124.82, 124.79, 124.76, 124.77, 124.76, 124.81, 124.91, 124.88,
    124.93, 124.96, 124.91, 125.02, 125.07, 125.05, 124.97, 124.98, 125.04, 125.08,
    125.03, 125.12, 125.21, 125.16, 125.23, 125.28, 125.24, 125.30];
  const buyAbove = 125;
  const sellBelow = 124.72;
  const firstTarget = 125.24;
  const initialSequence = 8340;
  const last = prices.length - 1;
  const crossing = prices.findIndex((price, index) => index > 0 && prices[index - 1] <= buyAbove && price > buyAbove);
  const target = prices.findIndex((price, index) => index > crossing && price >= firstTarget);
  const buyColor = '#7df1bb';
  const levels = [
    {value:firstTarget, color:'#93d7ff', dash:[2,6]},
    {value:buyAbove, color:buyColor, dash:[8,4]},
    {value:sellBelow, color:'#f791a7', dash:[9,4,2,4]},
  ];

  const valueSlot = panel.querySelector('[data-price-value]');
  const sequenceSlot = panel.querySelector('[data-price-sequence]');
  const signalSlot = panel.querySelector('[data-price-signal]');
  const message = panel.querySelector('[data-telegram-message]');
  const levelsButton = panel.querySelector('[data-price-levels]');
  const replayButton = panel.querySelector('[data-price-replay]');
  const motionQuery = matchMedia('(prefers-reduced-motion: reduce)');
  const width = canvas.width, height = canvas.height;
  const pad = 19;
  const x = index => pad + (width - 2 * pad) * index / last;
  const y = value => height - pad - (height - 2 * pad) * ((value - 124.65) / .72);
  const clamp = number => Math.max(0, Math.min(1, number));
  let shown = true;
  let indexDrawn = -1;
  let scrollProgress = 0;
  let displayedProgress = 0;
  let replayFrame = 0;

  function line(fromX, fromY, toX, toY) {
    ctx.beginPath();
    ctx.moveTo(fromX,fromY);
    ctx.lineTo(toX,toY);
    ctx.stroke();
  }

  function draw(progress, force = false) {
    displayedProgress = clamp(progress);
    const index = Math.min(last, Math.round(displayedProgress * last));
    if (!force && index === indexDrawn) return;
    indexDrawn = index;
    const price = prices[index];
    const crossed = index >= crossing;
    const delivered = index >= crossing + 5;
    panel.dataset.priceState = index >= target ? 'target' : delivered ? 'delivered' : crossed ? 'crossed' : 'waiting';
    panel.style.setProperty('--alert-travel', String(clamp((index - crossing) / 5)));
    valueSlot.textContent = `₹${price.toFixed(2)}`;
    sequenceSlot.textContent = String(initialSequence + index).padStart(5,'0');
    const signal = index >= target ? 'First target reached' : delivered ? 'Telegram alert shown' : crossed ? 'Buy Above crossed · Telegram notification' : 'Waiting for a crossing';
    if (signalSlot.textContent !== signal) signalSlot.textContent = signal;
    message.hidden = !crossed;

    ctx.clearRect(0,0,width,height);
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#6c5e7959';
    for (let i=1; i<5; i++) line(pad, i * height/5, width-pad, i * height/5);
    for (let i=1; i<7; i++) line(i * width/7, pad, i * width/7, height-pad);
    if (shown) {
      ctx.lineWidth = 2;
      for (const {value,color,dash} of levels) {
        ctx.strokeStyle = color;
        ctx.setLineDash(dash);
        line(pad,y(value),width-pad,y(value));
      }
      ctx.setLineDash([]);
    }

    ctx.beginPath();
    ctx.moveTo(x(0),y(prices[0]));
    for (let i=1; i<=index; i++) ctx.lineTo(x(i),y(prices[i]));
    ctx.strokeStyle = '#ead0ff';
    ctx.lineWidth = 3.5;
    ctx.lineJoin = 'round';
    ctx.shadowBlur = 10;
    ctx.shadowColor = '#bd7dfa';
    ctx.stroke();
    ctx.shadowBlur = 0;

    if (crossed && shown) {
      const crossingFraction = (buyAbove - prices[crossing - 1]) / (prices[crossing] - prices[crossing - 1]);
      const crossingX = x(crossing - 1 + crossingFraction);
      ctx.strokeStyle = buyColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(crossingX,y(buyAbove),8,0,Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffd0ae';
    ctx.beginPath();
    ctx.arc(x(index),y(price),5,0,Math.PI * 2);
    ctx.fill();
  }

  function update(progress) {
    scrollProgress = progress;
    if (!replayFrame) draw(progress);
  }

  levelsButton.addEventListener('click', () => {
    shown = !shown;
    levelsButton.setAttribute('aria-pressed', String(shown));
    draw(displayedProgress,true);
  });

  replayButton.addEventListener('click', () => {
    cancelAnimationFrame(replayFrame);
    if (motionQuery.matches) { replayFrame = 0; draw(1); return; }
    const start = performance.now();
    function replay(now) {
      if (!panel.hasAttribute('data-visible')) { replayFrame = 0; draw(scrollProgress); return; }
      const progress = clamp((now - start) / 3300);
      draw(progress);
      replayFrame = progress < 1 ? requestAnimationFrame(replay) : 0;
    }
    draw(0);
    replayFrame = requestAnimationFrame(replay);
  });

  window.portfolioPriceReplay = {update};
  draw(0);
})();
