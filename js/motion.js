/** Lightweight motion enhancements for the public portfolio. */
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let revealObserver;
let effectsInitialized = false;
let typingTimer;

export function initMotion() {
  initHeroReveal();
  initTyping();
  if (effectsInitialized || reduceMotion.matches) return;
  effectsInitialized = true;
  initParticles();
  initCursor();
  initSpotlights();
}

export function observeMotionElements(root = document) {
  const targets = root.querySelectorAll('[data-reveal], .project-card, .skill-card, .timeline-item, .education-card, .social-btn');
  root.querySelectorAll('.about-story .about-block').forEach((block, index) => {
    block.classList.add('about-block-reveal');
    block.style.setProperty('--reveal-delay', `${index * 90}ms`);
  });
  if (reduceMotion.matches) {
    targets.forEach((el) => el.classList.add('is-visible'));
    return;
  }
  if (!('IntersectionObserver' in window)) {
    targets.forEach((el) => el.classList.add('is-visible'));
    return;
  }
  revealObserver ||= new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-visible');
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -36px 0px' });

  targets.forEach((el, index) => {
    if (el.classList.contains('is-visible')) return;
    if (!el.hasAttribute('data-reveal')) el.dataset.reveal = 'fade-up';
    el.style.setProperty('--reveal-delay', `${Math.min(index % 6, 5) * 70}ms`);
    revealObserver.observe(el);
  });
}

function initHeroReveal() {
  const hero = document.querySelector('.hero-content');
  const heading = document.getElementById('heroName');
  if (heading && !heading.querySelector('.word-inner') && !reduceMotion.matches) {
    const words = heading.textContent.trim().split(/\s+/);
    heading.innerHTML = words.map((word, index) =>
      `<span class="word-reveal"><span class="word-inner" style="--word-delay:${index * 90}ms">${escapeText(word)}</span></span>`
    ).join(' ');
    heading.dataset.wordsWrapped = 'true';
    requestAnimationFrame(() => heading.classList.add('is-text-revealed'));
  }
  if (hero) {
    hero.querySelectorAll('.hero-greeting, .hero-badges, #heroName, #heroRole, .hero-description, .hero-cta, .hero-social')
      .forEach((el, index) => {
        el.classList.add('hero-stagger');
        el.style.setProperty('--hero-delay', `${index * 90}ms`);
      });
    requestAnimationFrame(() => document.body.classList.add('hero-ready'));
  }
}

function escapeText(value) {
  return value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
}

function initTyping() {
  const heading = document.getElementById('heroRole');
  if (!heading || reduceMotion.matches) return;
  if (heading.dataset.typingReady && heading.querySelector('.typing-text')) return;
  window.clearTimeout(typingTimer);
  const original = heading.textContent.trim();
  heading.classList.add('typing-subtitle');
  heading.setAttribute('aria-label', original);
  heading.innerHTML = '<span class="typing-text" aria-hidden="true"></span><span class="typing-cursor" aria-hidden="true"></span>';
  heading.dataset.typingReady = 'true';
  const output = heading.querySelector('.typing-text');
  const titles = [...new Set([original, 'Frontend Developer', 'Web Developer', 'IT Enthusiast'])];
  let word = 0;
  let position = 0;
  let deleting = false;
  const tick = () => {
    const value = titles[word];
    position += deleting ? -1 : 1;
    output.textContent = value.slice(0, position);
    let delay = deleting ? 42 : 76;
    if (!deleting && position === value.length) { deleting = true; delay = 1800; }
    else if (deleting && position === 0) { deleting = false; word = (word + 1) % titles.length; delay = 280; }
    typingTimer = window.setTimeout(tick, delay);
  };
  typingTimer = window.setTimeout(tick, 450);
}

function initParticles() {
  const canvas = document.getElementById('heroParticles');
  const hero = document.getElementById('home');
  const context = canvas?.getContext('2d', { alpha: true });
  if (!canvas || !hero || !context) return;
  const colors = ['99,102,241', '14,165,233', '6,182,212'];
  const pointer = { x: -1000, y: -1000 };
  let particles = [];
  let width = 0;
  let height = 0;
  let frame = 0;
  let lastFrame = 0;
  const resize = () => {
    const bounds = hero.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    width = bounds.width;
    height = bounds.height;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    const mobile = width < 700;
    const count = Math.max(18, Math.min(mobile ? 38 : 82, Math.round(width * height / (mobile ? 21000 : 13500))));
    particles = Array.from({ length: count }, () => ({
      x: Math.random() * width, y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.22, vy: (Math.random() - 0.5) * 0.22,
      radius: 0.8 + Math.random() * 1.2, color: colors[Math.floor(Math.random() * colors.length)],
    }));
  };
  const onPointer = (event) => {
    const bounds = canvas.getBoundingClientRect();
    pointer.x = event.clientX - bounds.left;
    pointer.y = event.clientY - bounds.top;
  };
  const draw = (time) => {
    frame = 0;
    if (document.hidden || (lastFrame && time - lastFrame < 28)) { schedule(); return; }
    lastFrame = time;
    context.clearRect(0, 0, width, height);
    for (let i = 0; i < particles.length; i += 1) {
      const p = particles[i];
      const dx = pointer.x - p.x;
      const dy = pointer.y - p.y;
      const distance = Math.hypot(dx, dy);
      if (distance < 115 && distance > 0) {
        p.vx -= (dx / distance) * 0.0012;
        p.vy -= (dy / distance) * 0.0012;
      }
      p.vx = Math.max(-0.26, Math.min(0.26, p.vx * 0.999));
      p.vy = Math.max(-0.26, Math.min(0.26, p.vy * 0.999));
      p.x += p.vx; p.y += p.vy;
      if (p.x < 0 || p.x > width) p.vx *= -1;
      if (p.y < 0 || p.y > height) p.vy *= -1;
      context.beginPath();
      context.fillStyle = `rgba(${p.color},0.58)`;
      context.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      context.fill();
      for (let j = i + 1; j < particles.length; j += 1) {
        const q = particles[j];
        const gap = Math.hypot(p.x - q.x, p.y - q.y);
        if (gap < 112) {
          context.beginPath();
          context.strokeStyle = `rgba(99,145,235,${(1 - gap / 112) * 0.13})`;
          context.lineWidth = 0.7;
          context.moveTo(p.x, p.y); context.lineTo(q.x, q.y); context.stroke();
        }
      }
    }
    schedule();
  };
  const schedule = () => { if (!frame && !document.hidden) frame = requestAnimationFrame(draw); };
  const onVisibility = () => {
    if (document.hidden && frame) { cancelAnimationFrame(frame); frame = 0; }
    else { lastFrame = 0; schedule(); }
  };
  resize();
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(hero);
  else window.addEventListener('resize', resize, { passive: true });
  hero.addEventListener('pointermove', onPointer, { passive: true });
  hero.addEventListener('pointerleave', () => { pointer.x = -1000; pointer.y = -1000; }, { passive: true });
  document.addEventListener('visibilitychange', onVisibility);
  schedule();
}

function initCursor() {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const follower = document.querySelector('.cursor-follower');
  if (!follower) return;
  let x = 0; let y = 0; let frame = 0;
  document.addEventListener('pointermove', (event) => {
    x = event.clientX; y = event.clientY;
    if (!frame) frame = requestAnimationFrame(() => {
      follower.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      follower.classList.add('is-visible');
      frame = 0;
    });
  }, { passive: true });
  document.addEventListener('pointerover', (event) => {
    follower.classList.toggle('is-hover-card', Boolean(event.target.closest('.project-card')));
    follower.classList.toggle('is-hover-interactive', Boolean(event.target.closest('a, button')));
  }, { passive: true });
  document.addEventListener('pointerleave', () => follower.classList.remove('is-visible'));
}

function initSpotlights() {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  document.addEventListener('pointermove', (event) => {
    const card = event.target.closest('.project-card');
    if (!card) return;
    const bounds = card.getBoundingClientRect();
    card.style.setProperty('--mouse-x', `${event.clientX - bounds.left}px`);
    card.style.setProperty('--mouse-y', `${event.clientY - bounds.top}px`);
  }, { passive: true });
}
