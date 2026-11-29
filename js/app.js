/**
 * app.js
 * Main controller for the public portfolio website (index.html).
 * Loads portfolio data from LocalStorage or data/portfolio.json, renders
 * all sections, handles navigation, skill filtering, animations, CV download,
 * and contact form validation.
 */

import { loadPortfolioData } from './data.js';
import { initProjectsSection, renderProjectsGrid } from './projects.js';
import { initMotion, observeMotionElements } from './motion.js';
import {
  downloadGeneratedCv,
  escapeHtml,
  getIconSvg,
  hydrateIcons,
  initTheme,
  sanitizeUrl,
  showToast,
} from './utils.js';

const SKILL_CATEGORIES_ORDER = [
  'Programming',
  'Frameworks and Tools',
  'Database',
  'Office Skills',
];

let portfolioState = null;
let activeSkillCategory = 'All';

/**
 * Renders social media icon buttons into a container element.
 * @param {string} containerId
 * @param {Array} socialLinks
 */
function renderSocialIcons(containerId, socialLinks) {
  const container = document.getElementById(containerId);
  if (!container) return;

  container.innerHTML = (socialLinks || [])
    .map((item) => {
      const url = sanitizeUrl(item.url, '#');
      const label = escapeHtml(item.platform || 'Social');
      return `
        <a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer" class="social-btn" aria-label="${label}" title="${label}">
          ${getIconSvg(item.icon || 'globe')}
        </a>
      `;
    })
    .join('');
}

/**
 * Renders Hero section and Navbar/Footer brand metadata.
 * @param {object} profile
 * @param {Array} socialLinks
 */
function renderProfileAndHero(profile, socialLinks) {
  const name = profile.name || 'KY SENGHUO';
  const title = profile.title || 'Junior Software Developer';
  const location = profile.location || 'Phnom Penh, Cambodia';

  document.title = `${name} | ${title}`;

  const setText = (id, value) => {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  };

  setText('navBrandName', name);
  setText('heroName', name);
  setText('heroRole', title);
  setText('heroIntro', profile.shortIntro || '');
  setText('heroLocationText', location);
  setText('heroAvailabilityText', profile.availabilityText || 'Available for opportunities');
  setText('footerName', name);
  setText('footerTagline', `${title} • ${location}`);
  setText('copyrightName', name);
  setText('copyrightYear', String(new Date().getFullYear()));

  const availabilityBadge = document.getElementById('heroAvailability');
  if (availabilityBadge) {
    availabilityBadge.hidden = profile.isAvailable === false;
  }

  const avatarEl = document.getElementById('heroAvatar');
  if (avatarEl) {
    avatarEl.src = sanitizeUrl(profile.avatar, 'assets/images/profile-avatar.svg');
    avatarEl.alt = `${name} profile image`;
  }

  renderSocialIcons('heroSocialLinks', socialLinks);
  renderSocialIcons('contactSocialLinks', socialLinks);
  renderSocialIcons('footerSocialLinks', socialLinks);
}

/**
 * Renders About Me section.
 * @param {object} about
 */
function renderAbout(about) {
  const introEl = document.getElementById('aboutIntro');
  const objEl = document.getElementById('aboutObjective');
  const interestsEl = document.getElementById('aboutInterests');
  const infoEl = document.getElementById('aboutPersonalInfo');

  if (introEl) introEl.textContent = about.introduction || '';
  if (objEl) objEl.textContent = about.careerObjective || '';

  if (interestsEl) {
    interestsEl.innerHTML = (about.interests || [])
      .map((interest) => `<span class="tag-chip">${escapeHtml(interest)}</span>`)
      .join('');
  }

  if (infoEl) {
    infoEl.innerHTML = (about.personalInfo || [])
      .map(
        (row) => `
          <div class="personal-info-item">
            <dt>${escapeHtml(row.label)}</dt>
            <dd>${escapeHtml(row.value)}</dd>
          </div>
        `
      )
      .join('');
  }
}

/**
 * Renders grouped Skills cards and animates progress bars.
 * @param {Array} skills
 * @param {string} categoryFilter
 */
function renderSkills(skills, categoryFilter = activeSkillCategory) {
  activeSkillCategory = categoryFilter;
  const container = document.getElementById('skillsContainer');
  if (!container) return;

  const list = Array.isArray(skills) ? skills : [];

  // Preserve standard category order, plus any custom category names added via Admin
  const allCategories = [...SKILL_CATEGORIES_ORDER];
  list.forEach((skill) => {
    if (skill.category && !allCategories.includes(skill.category)) {
      allCategories.push(skill.category);
    }
  });

  const categoriesToShow =
    categoryFilter === 'All'
      ? allCategories
      : allCategories.filter((cat) => cat === categoryFilter);

  const blocks = categoriesToShow
    .map((category) => {
      const items = list.filter((s) => s.category === category);
      if (items.length === 0) return '';

      const cardsHtml = items
        .map((skill) => {
          const pct = Math.max(0, Math.min(100, Number(skill.proficiency) || 0));
          return `
            <article class="skill-card">
              <div class="skill-card-top">
                <div class="skill-name-wrap">
                  <span class="skill-icon-box">${getIconSvg(skill.icon || 'code')}</span>
                  <span class="skill-name">${escapeHtml(skill.name)}</span>
                </div>
                <span class="skill-percent">${pct}%</span>
              </div>
              <div class="skill-bar-track" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="${escapeHtml(skill.name)} proficiency">
                <div class="skill-bar-fill" data-width="${pct}"></div>
              </div>
            </article>
          `;
        })
        .join('');

      return `
        <div class="skill-category-block">
          <div class="skill-category-header">
            <h3 class="skill-category-title">${escapeHtml(category)}</h3>
            <span class="skill-count-badge">${items.length} ${items.length === 1 ? 'Skill' : 'Skills'}</span>
          </div>
          <div class="skills-grid">${cardsHtml}</div>
        </div>
      `;
    })
    .filter(Boolean)
    .join('');

  container.innerHTML =
    blocks || `<div class="empty-state">No skills added for this category yet.</div>`;

  animateSkillBars();
  observeMotionElements(container);
}

/**
 * Animates visible skill progress bars when they enter the viewport.
 */
function animateSkillBars() {
  const bars = document.querySelectorAll('.skill-bar-fill[data-width]');
  if (!bars.length) return;

  if (!('IntersectionObserver' in window)) {
    bars.forEach((bar) => {
      bar.style.width = `${bar.getAttribute('data-width')}%`;
      bar.classList.add('is-filled');
    });
    return;
  }

  const observer = new IntersectionObserver(
    (entries, obs) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const bar = entry.target;
          bar.style.width = `${bar.getAttribute('data-width')}%`;
          bar.classList.add('is-filled');
          obs.unobserve(bar);
        }
      });
    },
    { threshold: 0.15 }
  );

  bars.forEach((bar) => observer.observe(bar));
}

/**
 * Renders Work Experience timeline cards.
 * @param {Array} experienceList
 */
function renderExperience(experienceList) {
  const container = document.getElementById('experienceTimeline');
  if (!container) return;

  if (!Array.isArray(experienceList) || experienceList.length === 0) {
    container.innerHTML = `<div class="empty-state">No work experience records yet.</div>`;
    return;
  }

  container.innerHTML = experienceList
    .map(
      (exp) => `
        <article class="timeline-item glass-card">
          <div class="timeline-header">
            <div>
              <h3 class="timeline-role">${escapeHtml(exp.jobTitle)}</h3>
              <p class="timeline-company">${escapeHtml(exp.company)}${exp.location ? ` &bull; ${escapeHtml(exp.location)}` : ''}</p>
            </div>
            <span class="period-badge">${escapeHtml(exp.period)}</span>
          </div>
          <div class="timeline-columns">
            <div>
              <p class="timeline-list-title">Responsibilities</p>
              <ul class="bullet-list">
                ${(exp.responsibilities || []).map((item) => `<li>${escapeHtml(item)}</li>`).join('')}
              </ul>
            </div>
            <div>
              <p class="timeline-list-title">Key Achievements</p>
              <ul class="bullet-list">
                ${(exp.achievements || []).map((item) => `<li>${escapeHtml(item)}</li>`).join('')}
              </ul>
            </div>
          </div>
        </article>
      `
    )
    .join('');
}

/**
 * Renders Education cards.
 * @param {Array} educationList
 */
function renderEducation(educationList) {
  const container = document.getElementById('educationGrid');
  if (!container) return;

  if (!Array.isArray(educationList) || educationList.length === 0) {
    container.innerHTML = `<div class="empty-state">No education records yet.</div>`;
    return;
  }

  container.innerHTML = educationList
    .map(
      (edu) => `
        <article class="education-card glass-card">
          <div class="edu-icon-badge">${getIconSvg('graduation-cap')}</div>
          <div>
            <div class="edu-header">
              <h3 class="edu-degree">${escapeHtml(edu.degree)}</h3>
              <span class="period-badge">${escapeHtml(edu.period)}</span>
            </div>
            <p class="edu-university">${escapeHtml(edu.university)}${edu.location ? ` &bull; ${escapeHtml(edu.location)}` : ''}</p>
            <p class="edu-desc">${escapeHtml(edu.description)}</p>
          </div>
        </article>
      `
    )
    .join('');
}

/**
 * Renders Contact details list from profile data.
 * @param {object} profile
 */
function renderContactInfo(profile) {
  const list = document.getElementById('contactMethods');
  if (!list) return;

  const items = [
    {
      icon: 'mail',
      label: 'Email',
      value: profile.email || 'kysenghuo.dev@example.com',
      href: profile.email ? `mailto:${profile.email}` : null,
    },
    {
      icon: 'phone',
      label: 'Phone',
      value: profile.phone || '+855 12 000 000 (Placeholder)',
      href: null,
    },
    {
      icon: 'send',
      label: 'Telegram',
      value: profile.telegram || '@kysenghuo_placeholder',
      href: null,
    },
    {
      icon: 'map-pin',
      label: 'Location',
      value: profile.location || 'Phnom Penh, Cambodia',
      href: null,
    },
  ];

  list.innerHTML = items
    .map((item) => {
      const valueHtml = item.href
        ? `<a href="${escapeHtml(sanitizeUrl(item.href, '#'))}" class="contact-method-value">${escapeHtml(item.value)}</a>`
        : `<span class="contact-method-value">${escapeHtml(item.value)}</span>`;

      return `
        <li class="contact-method-item">
          <span class="contact-method-icon">${getIconSvg(item.icon)}</span>
          <div>
            <span class="contact-method-label">${escapeHtml(item.label)}</span>
            ${valueHtml}
          </div>
        </li>
      `;
    })
    .join('');
}

/**
 * Renders the full portfolio state onto index.html.
 * @param {object} data
 */
function renderPortfolio(data) {
  portfolioState = data;
  renderProfileAndHero(data.profile, data.socialLinks);
  renderAbout(data.about);
  renderSkills(data.skills, activeSkillCategory);
  renderProjectsGrid(data.projects);
  renderExperience(data.experience);
  renderEducation(data.education);
  renderContactInfo(data.profile);
  initMotion();
  observeMotionElements();
}

/**
 * Sets up navigation drawer, scrollspy active link highlight, and back-to-top button.
 */
function initNavigation() {
  const header = document.getElementById('header');
  const mobileBtn = document.getElementById('mobileMenuBtn');
  const mobileDrawer = document.getElementById('mobileDrawer');
  const backToTopBtn = document.getElementById('backToTopBtn');

  const toggleMobileDrawer = (open) => {
    if (!mobileDrawer || !mobileBtn) return;
    if (open) {
      mobileDrawer.hidden = false;
      requestAnimationFrame(() => {
        if (mobileBtn.getAttribute('aria-expanded') === 'true') mobileDrawer.classList.add('is-open');
      });
    } else {
      mobileDrawer.classList.remove('is-open');
      window.setTimeout(() => {
        if (!mobileDrawer.classList.contains('is-open')) mobileDrawer.hidden = true;
      }, 240);
    }
    mobileBtn.setAttribute('aria-expanded', String(open));
    const iconSpan = mobileBtn.querySelector('.btn-icon');
    if (iconSpan) iconSpan.innerHTML = getIconSvg(open ? 'x' : 'menu');
  };

  mobileBtn?.addEventListener('click', () => {
    const isOpen = mobileDrawer && !mobileDrawer.hidden;
    toggleMobileDrawer(!isOpen);
  });

  mobileDrawer?.addEventListener('click', (event) => {
    const link = event.target.closest('a');
    if (link) toggleMobileDrawer(false);
  });

  backToTopBtn?.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  const sections = Array.from(document.querySelectorAll('main section[id]'));
  const navLinks = Array.from(document.querySelectorAll('.nav-link, .mobile-nav-link'));

  const updateScrollState = () => {
    if (header) {
      header.classList.toggle('scrolled', window.scrollY > 24);
    }

    const scrollPos = window.scrollY + 140;
    let currentId = sections[0]?.id || 'home';
    for (const section of sections) {
      if (section.offsetTop <= scrollPos) {
        currentId = section.id;
      }
    }

    navLinks.forEach((link) => {
      const target = link.getAttribute('data-section');
      link.classList.toggle('active', target === currentId);
    });
  };

  window.addEventListener('scroll', updateScrollState, { passive: true });
  updateScrollState();
}

/**
 * Sets up skill filter tabs, CV download buttons, and contact form validation.
 */
function initInteractions() {
  const skillsFilterBar = document.getElementById('skillsFilterBar');
  skillsFilterBar?.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-skill-category]');
    if (!btn || !portfolioState) return;

    skillsFilterBar.querySelectorAll('.filter-pill').forEach((pill) => {
      pill.classList.remove('active');
      pill.setAttribute('aria-selected', 'false');
    });
    btn.classList.add('active');
    btn.setAttribute('aria-selected', 'true');

    renderSkills(portfolioState.skills, btn.getAttribute('data-skill-category') || 'All');
  });

  const handleCvDownload = () => {
    if (!portfolioState) return;
    downloadGeneratedCv(portfolioState);
    showToast('CV generated and downloaded successfully.', 'success');
  };

  document.getElementById('heroDownloadCvBtn')?.addEventListener('click', handleCvDownload);
  document.getElementById('aboutDownloadCvBtn')?.addEventListener('click', handleCvDownload);

  const contactForm = document.getElementById('contactForm');
  contactForm?.addEventListener('submit', (event) => {
    event.preventDefault();

    const nameInput = document.getElementById('contactName');
    const emailInput = document.getElementById('contactEmail');
    const subjectInput = document.getElementById('contactSubject');
    const messageInput = document.getElementById('contactMessage');
    const banner = document.getElementById('contactSuccessBanner');

    const fields = [
      {
        input: nameInput,
        errorEl: document.getElementById('contactNameError'),
        validate: (v) => (v.trim().length >= 2 ? '' : 'Please enter your name (at least 2 characters).'),
      },
      {
        input: emailInput,
        errorEl: document.getElementById('contactEmailError'),
        validate: (v) =>
          /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim())
            ? ''
            : 'Please enter a valid email address.',
      },
      {
        input: subjectInput,
        errorEl: document.getElementById('contactSubjectError'),
        validate: (v) => (v.trim().length >= 3 ? '' : 'Please enter a subject (at least 3 characters).'),
      },
      {
        input: messageInput,
        errorEl: document.getElementById('contactMessageError'),
        validate: (v) => (v.trim().length >= 10 ? '' : 'Please enter a message (at least 10 characters).'),
      },
    ];

    let hasError = false;
    fields.forEach(({ input, errorEl, validate }) => {
      const msg = validate(input.value);
      if (errorEl) errorEl.textContent = msg;
      input.classList.toggle('invalid', Boolean(msg));
      if (msg) hasError = true;
    });

    if (hasError) {
      if (banner) banner.hidden = true;
      showToast('Please fix the highlighted fields before sending.', 'error');
      return;
    }

    if (banner) {
      banner.textContent = `Thank you, ${nameInput.value.trim()}! Your message has been validated in this frontend demo (no backend email server connected).`;
      banner.hidden = false;
    }

    showToast('Message validated and sent (Demo Mode).', 'success');
    contactForm.reset();
  });
}

/**
 * Observes .reveal elements for smooth scroll-in animations.
 */
function initScrollReveal() {
  const targets = document.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window)) {
    targets.forEach((el) => el.classList.add('is-visible'));
    return;
  }

  const observer = new IntersectionObserver(
    (entries, obs) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          obs.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.1 }
  );

  targets.forEach((el) => observer.observe(el));
}

/**
 * Bootstraps the portfolio page.
 */
async function bootstrap() {
  hydrateIcons(document);
  initTheme(['themeToggle']);
  initNavigation();
  initProjectsSection();
  initInteractions();
  initScrollReveal();

  try {
    const { data } = await loadPortfolioData();
    renderPortfolio(data);
  } catch (error) {
    console.error('Error loading portfolio data:', error);
    showToast(error.message || 'Unable to load portfolio data.', 'error');
  } finally {
    const loader = document.getElementById('pageLoader');
    if (loader) {
      loader.classList.add('fade-out');
      window.setTimeout(() => loader.remove(), 360);
    }
  }

  // Sync changes live if user edits data in Admin tab
  window.addEventListener('storage', async (event) => {
    if (event.key === 'portfolio_2026_data_v1') {
      try {
        const { data } = await loadPortfolioData();
        renderPortfolio(data);
        showToast('Portfolio updated from Admin Dashboard.', 'info');
      } catch {
        // Ignore transient parse errors
      }
    }
  });
}

document.addEventListener('DOMContentLoaded', bootstrap);
