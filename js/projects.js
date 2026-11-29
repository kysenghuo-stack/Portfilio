/**
 * projects.js
 * Handles project category filtering, project card rendering,
 * and the interactive Project Details modal on index.html.
 */

import { escapeHtml, getIconSvg, sanitizeUrl } from './utils.js';
import { observeMotionElements } from './motion.js';

let currentProjects = [];
let activeCategory = 'All';
let filterTransitionToken = 0;
let modalCloseTimer;

/**
 * Renders the project cards grid based on active category filter.
 * @param {Array} projects
 * @param {string} category
 */
export function renderProjectsGrid(projects, category = activeCategory, animateEntrance = false) {
  currentProjects = Array.isArray(projects) ? projects : [];
  activeCategory = category;

  const grid = document.getElementById('projectsGrid');
  if (!grid) return;

  const filtered =
    activeCategory === 'All'
      ? currentProjects
      : currentProjects.filter((project) => project.category === activeCategory);

  if (filtered.length === 0) {
    grid.innerHTML = `
      <div class="empty-state" style="grid-column: 1 / -1;">
        No projects found in "${escapeHtml(activeCategory)}".
      </div>
    `;
    return;
  }

  grid.innerHTML = filtered
    .map((project, index) => {
      const thumb = sanitizeUrl(project.image, 'assets/images/project-web-lms.svg');
      const github = sanitizeUrl(project.githubUrl, '#');
      const live = sanitizeUrl(project.liveUrl, '#');
      const techTags = (project.technologies || [])
        .map((tech) => `<span class="tech-tag">${escapeHtml(tech)}</span>`)
        .join('');

      return `
        <article class="project-card${animateEntrance ? ' is-filtering-in' : ''}" style="--filter-delay:${index * 70}ms" data-project-id="${escapeHtml(project.id)}">
          <div class="project-thumb-wrap">
            <img src="${escapeHtml(thumb)}" alt="${escapeHtml(project.name)} preview" class="project-thumb" loading="lazy">
            <span class="project-category-badge">${escapeHtml(project.category)}</span>
          </div>
          <div class="project-body">
            <h3 class="project-title">${escapeHtml(project.name)}</h3>
            <p class="project-desc">${escapeHtml(project.description)}</p>
            <div class="tech-tags">${techTags}</div>
            <div class="project-actions">
              <a href="${escapeHtml(github)}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline" aria-label="View GitHub repository for ${escapeHtml(project.name)}">
                <span class="btn-icon">${getIconSvg('github')}</span>
                <span>GitHub</span>
              </a>
              <a href="${escapeHtml(live)}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-secondary" aria-label="Open live demo for ${escapeHtml(project.name)}">
                <span class="btn-icon">${getIconSvg('external-link')}</span>
                <span>Live Demo</span>
              </a>
              <button type="button" class="btn btn-sm btn-primary btn-details" data-action="view-project" data-id="${escapeHtml(project.id)}">
                <span class="btn-icon">${getIconSvg('eye')}</span>
                <span>Details</span>
              </button>
            </div>
          </div>
        </article>
      `;
    })
    .join('');
  observeMotionElements(grid);
}

/**
 * Opens the project detail modal for the given project ID.
 * @param {string} projectId
 */
export function openProjectModal(projectId) {
  const modal = document.getElementById('projectModal');
  const body = document.getElementById('projectModalBody');
  if (!modal || !body) return;
  window.clearTimeout(modalCloseTimer);
  modalCloseTimer = undefined;

  const project = currentProjects.find((p) => p.id === projectId);
  if (!project) return;

  const thumb = sanitizeUrl(project.image, 'assets/images/project-web-lms.svg');
  const github = sanitizeUrl(project.githubUrl, '#');
  const live = sanitizeUrl(project.liveUrl, '#');

  const highlights = Array.isArray(project.highlights) && project.highlights.length > 0
    ? `
      <div class="project-modal-highlights">
        <p class="timeline-list-title">Key Highlights</p>
        <ul class="bullet-list">
          ${project.highlights.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}
        </ul>
      </div>
    `
    : '';

  body.innerHTML = `
    <img src="${escapeHtml(thumb)}" alt="${escapeHtml(project.name)}" class="project-modal-thumb">
    <div class="project-modal-meta">
      <span class="section-tag" style="margin-bottom:0;">${escapeHtml(project.category)}</span>
    </div>
    <h2 id="projectModalTitle" class="project-modal-title">${escapeHtml(project.name)}</h2>
    <p class="project-modal-desc">${escapeHtml(project.details || project.description)}</p>
    <div class="tech-tags">
      ${(project.technologies || []).map((t) => `<span class="tech-tag">${escapeHtml(t)}</span>`).join('')}
    </div>
    ${highlights}
    <div class="project-modal-links">
      <a href="${escapeHtml(github)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline">
        <span class="btn-icon">${getIconSvg('github')}</span>
        <span>View Source on GitHub</span>
      </a>
      <a href="${escapeHtml(live)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary">
        <span class="btn-icon">${getIconSvg('external-link')}</span>
        <span>Open Live Demo</span>
      </a>
    </div>
  `;

  modal.hidden = false;
  document.body.style.overflow = 'hidden';
  requestAnimationFrame(() => {
    if (!modal.hidden && !modalCloseTimer) modal.classList.add('is-open');
  });
}

/**
 * Closes the project details modal.
 */
export function closeProjectModal() {
  const modal = document.getElementById('projectModal');
  if (!modal) return;
  modal.classList.remove('is-open');
  modalCloseTimer = window.setTimeout(() => {
    modal.hidden = true;
    modalCloseTimer = undefined;
  }, 260);
  document.body.style.overflow = '';
}

/**
 * Initializes filter tab clicks and project detail modal event delegation.
 */
export function initProjectsSection() {
  const filtersEl = document.getElementById('projectFilters');
  const gridEl = document.getElementById('projectsGrid');
  const modalEl = document.getElementById('projectModal');
  const closeBtn = document.getElementById('closeProjectModal');

  filtersEl?.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-category]');
    if (!btn) return;

    filtersEl.querySelectorAll('.filter-pill').forEach((pill) => {
      pill.classList.remove('active');
      pill.setAttribute('aria-selected', 'false');
    });
    btn.classList.add('active');
    btn.setAttribute('aria-selected', 'true');

    const category = btn.getAttribute('data-category') || 'All';
    const request = ++filterTransitionToken;
    const cards = gridEl?.querySelectorAll('.project-card');
    if (!cards?.length) {
      renderProjectsGrid(currentProjects, category, true);
      return;
    }
    cards.forEach((card) => card.classList.add('is-filtering-out'));
    window.setTimeout(() => {
      if (request === filterTransitionToken) renderProjectsGrid(currentProjects, category, true);
    }, 190);
  });

  gridEl?.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-action="view-project"]');
    if (!btn) return;
    const id = btn.getAttribute('data-id');
    if (id) openProjectModal(id);
  });

  closeBtn?.addEventListener('click', closeProjectModal);
  modalEl?.addEventListener('click', (event) => {
    if (event.target === modalEl) closeProjectModal();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && modalEl && !modalEl.hidden) {
      closeProjectModal();
    }
  });
}
