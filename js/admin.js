/**
 * admin.js
 * Frontend Admin Dashboard controller (admin.html).
 * Provides mock authentication (admin / admin123), sidebar navigation,
 * dashboard counters, activity logging, full CRUD for all portfolio sections,
 * image upload/URL support, and JSON export/import/reset.
 */

import {
  downloadPortfolioJson,
  importPortfolioJsonFile,
  loadPortfolioData,
  persistPortfolioData,
  resetPortfolioToDefault,
} from './data.js';
import {
  clearActivityLog,
  clearAdminAuthentication,
  getActivityLog,
  isAdminAuthenticated,
  recordActivity,
  setAdminAuthenticated,
} from './storage.js';
import {
  escapeHtml,
  formatTimeAgo,
  generateId,
  getIconSvg,
  hydrateIcons,
  initTheme,
  readImageFileAsDataUrl,
  sanitizeUrl,
  showToast,
} from './utils.js';

const DEMO_USERNAME = 'Ky Senghuo';
const DEMO_PASSWORD = 'adminsenghuo';

const PANEL_TITLES = {
  overview: 'Dashboard Overview',
  profile: 'Manage Profile',
  about: 'Manage About Section',
  skills: 'Manage Skills',
  projects: 'Manage Projects',
  experience: 'Manage Work Experience',
  education: 'Manage Education',
  social: 'Manage Social Links',
  settings: 'JSON Data & Settings',
};

let portfolioData = null;
let dataSource = 'json';
let confirmCallback = null;

/**
 * Persists changes to LocalStorage, logs activity, and refreshes UI.
 * @param {string} activityMessage
 */
function commitChanges(activityMessage) {
  persistPortfolioData(portfolioData);
  dataSource = 'localStorage';
  recordActivity(activityMessage);
  updateStorageStatus();
  renderOverview();
}

function updateStorageStatus() {
  const statusEl = document.getElementById('storageStatusText');
  if (!statusEl) return;
  statusEl.textContent =
    dataSource === 'localStorage'
      ? 'Storage: Saved in Browser LocalStorage'
      : 'Storage: Default data/portfolio.json';
}

/* ==========================================================================
   Modal & Confirmation Helpers
   ========================================================================== */

function openCrudModal(title, bodyHtml) {
  const modal = document.getElementById('crudModal');
  const titleEl = document.getElementById('crudModalTitle');
  const bodyEl = document.getElementById('crudModalBody');
  if (!modal || !titleEl || !bodyEl) return;

  titleEl.textContent = title;
  bodyEl.innerHTML = bodyHtml;
  hydrateIcons(bodyEl);
  modal.hidden = false;
  document.body.style.overflow = 'hidden';
}

function closeCrudModal() {
  const modal = document.getElementById('crudModal');
  if (!modal) return;
  modal.hidden = true;
  document.body.style.overflow = '';
}

function openConfirmModal(title, message, onConfirm) {
  const modal = document.getElementById('confirmModal');
  const titleEl = document.getElementById('confirmModalTitle');
  const msgEl = document.getElementById('confirmModalMessage');
  if (!modal || !titleEl || !msgEl) return;

  titleEl.textContent = title;
  msgEl.textContent = message;
  confirmCallback = onConfirm;
  modal.hidden = false;
}

function closeConfirmModal() {
  const modal = document.getElementById('confirmModal');
  if (!modal) return;
  modal.hidden = true;
  confirmCallback = null;
}

/* ==========================================================================
   Section Renderers
   ========================================================================== */

function renderOverview() {
  const setStat = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = String(val);
  };

  setStat('statProjects', portfolioData.projects.length);
  setStat('statSkills', portfolioData.skills.length);
  setStat('statExperience', portfolioData.experience.length);
  setStat('statEducation', portfolioData.education.length);

  const activityEl = document.getElementById('recentActivityList');
  if (!activityEl) return;

  const logs = getActivityLog();
  if (logs.length === 0) {
    activityEl.innerHTML = `<li class="activity-item"><span class="muted-copy">No recent edits yet. Start managing your portfolio!</span></li>`;
    return;
  }

  activityEl.innerHTML = logs
    .map(
      (entry) => `
        <li class="activity-item">
          <span>${escapeHtml(entry.action)}</span>
          <span class="activity-time">${escapeHtml(formatTimeAgo(entry.timestamp))}</span>
        </li>
      `
    )
    .join('');
}

function renderProfileForm() {
  const p = portfolioData.profile;
  document.getElementById('profileAvatarUrl').value = p.avatar || 'assets/images/profile-avatar.svg';
  document.getElementById('profileAvatarPreview').src = sanitizeUrl(p.avatar, 'assets/images/profile-avatar.svg');
  document.getElementById('profileName').value = p.name || '';
  document.getElementById('profileTitle').value = p.title || '';
  document.getElementById('profileShortIntro').value = p.shortIntro || '';
  document.getElementById('profileLocation').value = p.location || '';
  document.getElementById('profileAvailabilityText').value = p.availabilityText || '';
  document.getElementById('profileEmail').value = p.email || '';
  document.getElementById('profilePhone').value = p.phone || '';
  document.getElementById('profileTelegram').value = p.telegram || '';
  document.getElementById('profileIsAvailable').checked = p.isAvailable !== false;
}

function createPersonalInfoRow(label = '', value = '') {
  const row = document.createElement('div');
  row.className = 'dynamic-row';
  row.innerHTML = `
    <input type="text" class="info-label-input" placeholder="Label (e.g. Languages)" value="${escapeHtml(label)}" required>
    <input type="text" class="info-value-input" placeholder="Value (e.g. Khmer, English)" value="${escapeHtml(value)}" required>
    <button type="button" class="btn btn-sm btn-danger-outline remove-info-row" aria-label="Remove row">
      ${getIconSvg('trash')}
    </button>
  `;
  return row;
}

function renderAboutForm() {
  const a = portfolioData.about;
  document.getElementById('aboutIntroInput').value = a.introduction || '';
  document.getElementById('aboutObjectiveInput').value = a.careerObjective || '';
  document.getElementById('aboutInterestsInput').value = (a.interests || []).join(', ');

  const rowsWrap = document.getElementById('personalInfoRows');
  rowsWrap.innerHTML = '';
  (a.personalInfo || []).forEach((item) => {
    rowsWrap.appendChild(createPersonalInfoRow(item.label, item.value));
  });
}

function renderSkillsTable() {
  const tbody = document.getElementById('skillsTableBody');
  const filter = document.getElementById('adminSkillFilter')?.value || 'All';
  if (!tbody) return;

  const list =
    filter === 'All'
      ? portfolioData.skills
      : portfolioData.skills.filter((s) => s.category === filter);

  if (list.length === 0) {
    tbody.innerHTML = `<tr><td colspan="4" class="muted-copy">No skills found for this filter.</td></tr>`;
    return;
  }

  tbody.innerHTML = list
    .map(
      (skill) => `
        <tr>
          <td>
            <div class="skill-name-wrap">
              <span class="skill-icon-box">${getIconSvg(skill.icon || 'code')}</span>
              <strong>${escapeHtml(skill.name)}</strong>
            </div>
          </td>
          <td>${escapeHtml(skill.category)}</td>
          <td>
            <div class="mini-progress">
              <div class="mini-progress-track">
                <div class="mini-progress-fill" style="width:${Math.max(0, Math.min(100, Number(skill.proficiency) || 0))}%"></div>
              </div>
              <span>${Number(skill.proficiency) || 0}%</span>
            </div>
          </td>
          <td>
            <div class="table-actions">
              <button type="button" class="btn btn-sm btn-outline" data-edit-skill="${escapeHtml(skill.id)}">
                ${getIconSvg('edit')}<span>Edit</span>
              </button>
              <button type="button" class="btn btn-sm btn-danger-outline" data-delete-skill="${escapeHtml(skill.id)}">
                ${getIconSvg('trash')}<span>Delete</span>
              </button>
            </div>
          </td>
        </tr>
      `
    )
    .join('');
}

function renderProjectsTable() {
  const tbody = document.getElementById('projectsTableBody');
  const filter = document.getElementById('adminProjectFilter')?.value || 'All';
  if (!tbody) return;

  const list =
    filter === 'All'
      ? portfolioData.projects
      : portfolioData.projects.filter((p) => p.category === filter);

  if (list.length === 0) {
    tbody.innerHTML = `<tr><td colspan="4" class="muted-copy">No projects found for this filter.</td></tr>`;
    return;
  }

  tbody.innerHTML = list
    .map(
      (project) => `
        <tr>
          <td>
            <div class="table-thumb-cell">
              <img src="${escapeHtml(sanitizeUrl(project.image, 'assets/images/project-web-lms.svg'))}" alt="" class="table-thumb">
              <div>
                <strong>${escapeHtml(project.name)}</strong>
              </div>
            </div>
          </td>
          <td><span class="tech-tag">${escapeHtml(project.category)}</span></td>
          <td>${(project.technologies || []).slice(0, 4).map(escapeHtml).join(', ')}</td>
          <td>
            <div class="table-actions">
              <button type="button" class="btn btn-sm btn-outline" data-edit-project="${escapeHtml(project.id)}">
                ${getIconSvg('edit')}<span>Edit</span>
              </button>
              <button type="button" class="btn btn-sm btn-danger-outline" data-delete-project="${escapeHtml(project.id)}">
                ${getIconSvg('trash')}<span>Delete</span>
              </button>
            </div>
          </td>
        </tr>
      `
    )
    .join('');
}

function renderExperienceList() {
  const container = document.getElementById('experienceAdminList');
  if (!container) return;

  if (portfolioData.experience.length === 0) {
    container.innerHTML = `<div class="empty-state">No work experience records yet. Click "Add Experience" to create one.</div>`;
    return;
  }

  container.innerHTML = portfolioData.experience
    .map(
      (exp) => `
        <article class="admin-list-item">
          <div class="admin-list-meta">
            <h4>${escapeHtml(exp.jobTitle)}</h4>
            <p class="timeline-company">${escapeHtml(exp.company)} &bull; ${escapeHtml(exp.period)}</p>
            <p class="muted-copy">${(exp.responsibilities || []).length} responsibilities, ${(exp.achievements || []).length} achievements</p>
          </div>
          <div class="table-actions">
            <button type="button" class="btn btn-sm btn-outline" data-edit-exp="${escapeHtml(exp.id)}">
              ${getIconSvg('edit')}<span>Edit</span>
            </button>
            <button type="button" class="btn btn-sm btn-danger-outline" data-delete-exp="${escapeHtml(exp.id)}">
              ${getIconSvg('trash')}<span>Delete</span>
            </button>
          </div>
        </article>
      `
    )
    .join('');
}

function renderEducationList() {
  const container = document.getElementById('educationAdminList');
  if (!container) return;

  if (portfolioData.education.length === 0) {
    container.innerHTML = `<div class="empty-state">No education records yet. Click "Add Education" to create one.</div>`;
    return;
  }

  container.innerHTML = portfolioData.education
    .map(
      (edu) => `
        <article class="admin-list-item">
          <div class="admin-list-meta">
            <h4>${escapeHtml(edu.degree)}</h4>
            <p class="timeline-company">${escapeHtml(edu.university)} &bull; ${escapeHtml(edu.period)}</p>
            <p class="muted-copy">${escapeHtml(edu.description)}</p>
          </div>
          <div class="table-actions">
            <button type="button" class="btn btn-sm btn-outline" data-edit-edu="${escapeHtml(edu.id)}">
              ${getIconSvg('edit')}<span>Edit</span>
            </button>
            <button type="button" class="btn btn-sm btn-danger-outline" data-delete-edu="${escapeHtml(edu.id)}">
              ${getIconSvg('trash')}<span>Delete</span>
            </button>
          </div>
        </article>
      `
    )
    .join('');
}

function renderSocialTable() {
  const tbody = document.getElementById('socialTableBody');
  if (!tbody) return;

  if (portfolioData.socialLinks.length === 0) {
    tbody.innerHTML = `<tr><td colspan="4" class="muted-copy">No social links configured yet.</td></tr>`;
    return;
  }

  tbody.innerHTML = portfolioData.socialLinks
    .map(
      (item) => `
        <tr>
          <td>
            <div class="skill-name-wrap">
              <span class="skill-icon-box">${getIconSvg(item.icon || 'globe')}</span>
              <strong>${escapeHtml(item.platform)}</strong>
            </div>
          </td>
          <td>${escapeHtml(item.label || '')}</td>
          <td><a href="${escapeHtml(sanitizeUrl(item.url, '#'))}" target="_blank" rel="noopener noreferrer" class="muted-copy">${escapeHtml(item.url)}</a></td>
          <td>
            <div class="table-actions">
              <button type="button" class="btn btn-sm btn-outline" data-edit-social="${escapeHtml(item.id)}">
                ${getIconSvg('edit')}<span>Edit</span>
              </button>
              <button type="button" class="btn btn-sm btn-danger-outline" data-delete-social="${escapeHtml(item.id)}">
                ${getIconSvg('trash')}<span>Delete</span>
              </button>
            </div>
          </td>
        </tr>
      `
    )
    .join('');
}

function renderAllPanels() {
  updateStorageStatus();
  renderOverview();
  renderProfileForm();
  renderAboutForm();
  renderSkillsTable();
  renderProjectsTable();
  renderExperienceList();
  renderEducationList();
  renderSocialTable();
}

/* ==========================================================================
   CRUD Modals (Skills, Projects, Experience, Education, Social Links)
   ========================================================================== */

function openSkillModal(existing = null) {
  const isEdit = Boolean(existing);
  const categories = ['Programming', 'Frameworks and Tools', 'Database', 'Office Skills'];
  const icons = ['code', 'palette', 'terminal', 'server', 'cpu', 'smartphone', 'layers', 'layout', 'git-branch', 'github', 'database', 'flame', 'file-text', 'table', 'clipboard', 'bar-chart'];

  openCrudModal(
    isEdit ? 'Edit Skill' : 'Add New Skill',
    `
      <form id="skillModalForm" class="styled-form" novalidate>
        <div class="form-group">
          <label for="skillNameInput">Skill Name <span class="required">*</span></label>
          <input type="text" id="skillNameInput" value="${escapeHtml(existing?.name || '')}" required>
        </div>
        <div class="form-row-2">
          <div class="form-group">
            <label for="skillCategoryInput">Category <span class="required">*</span></label>
            <select id="skillCategoryInput" required>
              ${categories.map((cat) => `<option value="${escapeHtml(cat)}" ${existing?.category === cat ? 'selected' : ''}>${escapeHtml(cat)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label for="skillProficiencyInput">Proficiency (0-100%) <span class="required">*</span></label>
            <input type="number" id="skillProficiencyInput" min="0" max="100" value="${Number(existing?.proficiency ?? 80)}" required>
          </div>
        </div>
        <div class="form-group">
          <label for="skillIconInput">Icon</label>
          <select id="skillIconInput">
            ${icons.map((ic) => `<option value="${ic}" ${existing?.icon === ic ? 'selected' : ''}>${ic}</option>`).join('')}
          </select>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-outline" data-close-crud>Cancel</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Save Changes' : 'Add Skill'}</button>
        </div>
      </form>
    `
  );

  document.querySelector('[data-close-crud]')?.addEventListener('click', closeCrudModal);
  document.getElementById('skillModalForm')?.addEventListener('submit', (event) => {
    event.preventDefault();
    const name = document.getElementById('skillNameInput').value.trim();
    const category = document.getElementById('skillCategoryInput').value;
    const proficiency = Number(document.getElementById('skillProficiencyInput').value);
    const icon = document.getElementById('skillIconInput').value;

    if (!name || Number.isNaN(proficiency) || proficiency < 0 || proficiency > 100) {
      showToast('Please enter a valid skill name and proficiency between 0 and 100.', 'error');
      return;
    }

    if (isEdit) {
      const idx = portfolioData.skills.findIndex((s) => s.id === existing.id);
      if (idx !== -1) {
        portfolioData.skills[idx] = { ...existing, name, category, proficiency, icon };
      }
      commitChanges(`Updated skill "${name}"`);
      showToast(`Skill "${name}" updated.`, 'success');
    } else {
      portfolioData.skills.push({ id: generateId('skill'), name, category, proficiency, icon });
      commitChanges(`Added skill "${name}"`);
      showToast(`Skill "${name}" added.`, 'success');
    }

    renderSkillsTable();
    closeCrudModal();
  });
}

function openProjectModalForm(existing = null) {
  const isEdit = Boolean(existing);
  const categories = ['Web Development', 'Mobile Development', 'Desktop Application', 'Database', 'Other'];

  openCrudModal(
    isEdit ? 'Edit Project' : 'Add New Project',
    `
      <form id="projectModalForm" class="styled-form" novalidate>
        <div class="form-row-2">
          <div class="form-group">
            <label for="projNameInput">Project Name <span class="required">*</span></label>
            <input type="text" id="projNameInput" value="${escapeHtml(existing?.name || '')}" required>
          </div>
          <div class="form-group">
            <label for="projCategoryInput">Category <span class="required">*</span></label>
            <select id="projCategoryInput" required>
              ${categories.map((cat) => `<option value="${escapeHtml(cat)}" ${existing?.category === cat ? 'selected' : ''}>${escapeHtml(cat)}</option>`).join('')}
            </select>
          </div>
        </div>

        <div class="form-group">
          <label for="projImageInput">Thumbnail Image URL / Path</label>
          <input type="text" id="projImageInput" value="${escapeHtml(existing?.image || 'assets/images/project-web-lms.svg')}">
          <div class="avatar-upload-row" style="margin-top:6px;">
            <label for="projImageUpload" class="btn btn-sm btn-secondary upload-label">
              ${getIconSvg('upload')}<span>Upload Thumbnail Image</span>
            </label>
            <input type="file" id="projImageUpload" accept="image/*" hidden>
          </div>
        </div>

        <div class="form-group">
          <label for="projDescInput">Short Description <span class="required">*</span></label>
          <textarea id="projDescInput" rows="2" required>${escapeHtml(existing?.description || '')}</textarea>
        </div>

        <div class="form-group">
          <label for="projDetailsInput">Full Project Details</label>
          <textarea id="projDetailsInput" rows="3">${escapeHtml(existing?.details || '')}</textarea>
        </div>

        <div class="form-group">
          <label for="projTechInput">Technologies Used (comma-separated) <span class="required">*</span></label>
          <input type="text" id="projTechInput" placeholder="HTML5, CSS3, JavaScript, MySQL" value="${escapeHtml((existing?.technologies || []).join(', '))}" required>
        </div>

        <div class="form-group">
          <label for="projHighlightsInput">Key Highlights (one per line)</label>
          <textarea id="projHighlightsInput" rows="3">${escapeHtml((existing?.highlights || []).join('\n'))}</textarea>
        </div>

        <div class="form-row-2">
          <div class="form-group">
            <label for="projGithubInput">GitHub URL</label>
            <input type="url" id="projGithubInput" placeholder="https://github.com/..." value="${escapeHtml(existing?.githubUrl || '')}">
          </div>
          <div class="form-group">
            <label for="projLiveInput">Live Demo URL</label>
            <input type="url" id="projLiveInput" placeholder="https://demo.example.com/..." value="${escapeHtml(existing?.liveUrl || '')}">
          </div>
        </div>

        <div class="modal-footer">
          <button type="button" class="btn btn-outline" data-close-crud>Cancel</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Save Project' : 'Create Project'}</button>
        </div>
      </form>
    `
  );

  document.querySelector('[data-close-crud]')?.addEventListener('click', closeCrudModal);
  document.getElementById('projImageUpload')?.addEventListener('change', async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readImageFileAsDataUrl(file, 760);
      document.getElementById('projImageInput').value = dataUrl;
      showToast('Thumbnail image loaded. Click Save to keep changes.', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  document.getElementById('projectModalForm')?.addEventListener('submit', (event) => {
    event.preventDefault();
    const name = document.getElementById('projNameInput').value.trim();
    const category = document.getElementById('projCategoryInput').value;
    const image = document.getElementById('projImageInput').value.trim() || 'assets/images/project-web-lms.svg';
    const description = document.getElementById('projDescInput').value.trim();
    const details = document.getElementById('projDetailsInput').value.trim();
    const technologies = document
      .getElementById('projTechInput')
      .value.split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    const highlights = document
      .getElementById('projHighlightsInput')
      .value.split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    const githubUrl = document.getElementById('projGithubInput').value.trim() || '#';
    const liveUrl = document.getElementById('projLiveInput').value.trim() || '#';

    if (!name || !description || technologies.length === 0) {
      showToast('Project name, description, and at least one technology are required.', 'error');
      return;
    }

    const payload = {
      id: existing?.id || generateId('proj'),
      name,
      category,
      image,
      description,
      details: details || description,
      technologies,
      highlights,
      githubUrl,
      liveUrl,
    };

    if (isEdit) {
      const idx = portfolioData.projects.findIndex((p) => p.id === existing.id);
      if (idx !== -1) portfolioData.projects[idx] = payload;
      commitChanges(`Updated project "${name}"`);
      showToast(`Project "${name}" updated.`, 'success');
    } else {
      portfolioData.projects.unshift(payload);
      commitChanges(`Added project "${name}"`);
      showToast(`Project "${name}" created.`, 'success');
    }

    renderProjectsTable();
    closeCrudModal();
  });
}

function openExperienceModal(existing = null) {
  const isEdit = Boolean(existing);

  openCrudModal(
    isEdit ? 'Edit Experience' : 'Add Work Experience',
    `
      <form id="expModalForm" class="styled-form" novalidate>
        <div class="form-row-2">
          <div class="form-group">
            <label for="expTitleInput">Job Title <span class="required">*</span></label>
            <input type="text" id="expTitleInput" value="${escapeHtml(existing?.jobTitle || '')}" required>
          </div>
          <div class="form-group">
            <label for="expCompanyInput">Company Name <span class="required">*</span></label>
            <input type="text" id="expCompanyInput" value="${escapeHtml(existing?.company || '')}" required>
          </div>
        </div>
        <div class="form-row-2">
          <div class="form-group">
            <label for="expPeriodInput">Employment Period <span class="required">*</span></label>
            <input type="text" id="expPeriodInput" placeholder="Jun 2025 - Dec 2025" value="${escapeHtml(existing?.period || '')}" required>
          </div>
          <div class="form-group">
            <label for="expLocationInput">Location</label>
            <input type="text" id="expLocationInput" placeholder="Phnom Penh, Cambodia" value="${escapeHtml(existing?.location || '')}">
          </div>
        </div>
        <div class="form-group">
          <label for="expRespInput">Responsibilities (one per line) <span class="required">*</span></label>
          <textarea id="expRespInput" rows="4" required>${escapeHtml((existing?.responsibilities || []).join('\n'))}</textarea>
        </div>
        <div class="form-group">
          <label for="expAchInput">Achievements (one per line)</label>
          <textarea id="expAchInput" rows="3">${escapeHtml((existing?.achievements || []).join('\n'))}</textarea>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-outline" data-close-crud>Cancel</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Save Changes' : 'Add Experience'}</button>
        </div>
      </form>
    `
  );

  document.querySelector('[data-close-crud]')?.addEventListener('click', closeCrudModal);
  document.getElementById('expModalForm')?.addEventListener('submit', (event) => {
    event.preventDefault();
    const jobTitle = document.getElementById('expTitleInput').value.trim();
    const company = document.getElementById('expCompanyInput').value.trim();
    const period = document.getElementById('expPeriodInput').value.trim();
    const location = document.getElementById('expLocationInput').value.trim();
    const responsibilities = document
      .getElementById('expRespInput')
      .value.split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    const achievements = document
      .getElementById('expAchInput')
      .value.split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    if (!jobTitle || !company || !period || responsibilities.length === 0) {
      showToast('Job title, company, period, and at least one responsibility are required.', 'error');
      return;
    }

    const payload = {
      id: existing?.id || generateId('exp'),
      jobTitle,
      company,
      period,
      location,
      responsibilities,
      achievements,
    };

    if (isEdit) {
      const idx = portfolioData.experience.findIndex((e) => e.id === existing.id);
      if (idx !== -1) portfolioData.experience[idx] = payload;
      commitChanges(`Updated experience "${jobTitle}"`);
      showToast('Work experience updated.', 'success');
    } else {
      portfolioData.experience.unshift(payload);
      commitChanges(`Added experience "${jobTitle}"`);
      showToast('Work experience added.', 'success');
    }

    renderExperienceList();
    closeCrudModal();
  });
}

function openEducationModal(existing = null) {
  const isEdit = Boolean(existing);

  openCrudModal(
    isEdit ? 'Edit Education' : 'Add Education',
    `
      <form id="eduModalForm" class="styled-form" novalidate>
        <div class="form-group">
          <label for="eduDegreeInput">Degree <span class="required">*</span></label>
          <input type="text" id="eduDegreeInput" value="${escapeHtml(existing?.degree || '')}" required>
        </div>
        <div class="form-group">
          <label for="eduUniversityInput">University / Institution <span class="required">*</span></label>
          <input type="text" id="eduUniversityInput" value="${escapeHtml(existing?.university || '')}" required>
        </div>
        <div class="form-row-2">
          <div class="form-group">
            <label for="eduPeriodInput">Study Period <span class="required">*</span></label>
            <input type="text" id="eduPeriodInput" placeholder="2022 - 2026" value="${escapeHtml(existing?.period || '')}" required>
          </div>
          <div class="form-group">
            <label for="eduLocationInput">Location</label>
            <input type="text" id="eduLocationInput" placeholder="Phnom Penh, Cambodia" value="${escapeHtml(existing?.location || '')}">
          </div>
        </div>
        <div class="form-group">
          <label for="eduDescInput">Description <span class="required">*</span></label>
          <textarea id="eduDescInput" rows="3" required>${escapeHtml(existing?.description || '')}</textarea>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-outline" data-close-crud>Cancel</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Save Changes' : 'Add Education'}</button>
        </div>
      </form>
    `
  );

  document.querySelector('[data-close-crud]')?.addEventListener('click', closeCrudModal);
  document.getElementById('eduModalForm')?.addEventListener('submit', (event) => {
    event.preventDefault();
    const degree = document.getElementById('eduDegreeInput').value.trim();
    const university = document.getElementById('eduUniversityInput').value.trim();
    const period = document.getElementById('eduPeriodInput').value.trim();
    const location = document.getElementById('eduLocationInput').value.trim();
    const description = document.getElementById('eduDescInput').value.trim();

    if (!degree || !university || !period || !description) {
      showToast('Degree, university, period, and description are required.', 'error');
      return;
    }

    const payload = {
      id: existing?.id || generateId('edu'),
      degree,
      university,
      period,
      location,
      description,
    };

    if (isEdit) {
      const idx = portfolioData.education.findIndex((e) => e.id === existing.id);
      if (idx !== -1) portfolioData.education[idx] = payload;
      commitChanges(`Updated education "${degree}"`);
      showToast('Education record updated.', 'success');
    } else {
      portfolioData.education.unshift(payload);
      commitChanges(`Added education "${degree}"`);
      showToast('Education record added.', 'success');
    }

    renderEducationList();
    closeCrudModal();
  });
}

function openSocialModal(existing = null) {
  const isEdit = Boolean(existing);
  const icons = ['github', 'linkedin', 'facebook', 'send', 'globe', 'mail'];

  openCrudModal(
    isEdit ? 'Edit Social Link' : 'Add Social Link',
    `
      <form id="socialModalForm" class="styled-form" novalidate>
        <div class="form-row-2">
          <div class="form-group">
            <label for="socialPlatformInput">Platform Name <span class="required">*</span></label>
            <input type="text" id="socialPlatformInput" placeholder="GitHub" value="${escapeHtml(existing?.platform || '')}" required>
          </div>
          <div class="form-group">
            <label for="socialIconInput">Icon</label>
            <select id="socialIconInput">
              ${icons.map((ic) => `<option value="${ic}" ${existing?.icon === ic ? 'selected' : ''}>${ic}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="form-group">
          <label for="socialUrlInput">Profile URL <span class="required">*</span></label>
          <input type="url" id="socialUrlInput" placeholder="https://github.com/username" value="${escapeHtml(existing?.url || '')}" required>
        </div>
        <div class="form-group">
          <label for="socialLabelInput">Handle / Display Label</label>
          <input type="text" id="socialLabelInput" placeholder="@username" value="${escapeHtml(existing?.label || '')}">
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-outline" data-close-crud>Cancel</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Save Changes' : 'Add Social Link'}</button>
        </div>
      </form>
    `
  );

  document.querySelector('[data-close-crud]')?.addEventListener('click', closeCrudModal);
  document.getElementById('socialModalForm')?.addEventListener('submit', (event) => {
    event.preventDefault();
    const platform = document.getElementById('socialPlatformInput').value.trim();
    const icon = document.getElementById('socialIconInput').value;
    const url = document.getElementById('socialUrlInput').value.trim();
    const label = document.getElementById('socialLabelInput').value.trim();

    if (!platform || !url) {
      showToast('Platform name and URL are required.', 'error');
      return;
    }

    const payload = {
      id: existing?.id || generateId('social'),
      platform,
      icon,
      url,
      label,
    };

    if (isEdit) {
      const idx = portfolioData.socialLinks.findIndex((s) => s.id === existing.id);
      if (idx !== -1) portfolioData.socialLinks[idx] = payload;
      commitChanges(`Updated social link "${platform}"`);
      showToast(`Social link "${platform}" updated.`, 'success');
    } else {
      portfolioData.socialLinks.push(payload);
      commitChanges(`Added social link "${platform}"`);
      showToast(`Social link "${platform}" added.`, 'success');
    }

    renderSocialTable();
    closeCrudModal();
  });
}

/* ==========================================================================
   Navigation & Event Wiring
   ========================================================================== */

function switchTab(tabName) {
  document.querySelectorAll('.sidebar-link').forEach((btn) => {
    btn.classList.toggle('active', btn.getAttribute('data-tab') === tabName);
  });

  document.querySelectorAll('.admin-panel').forEach((panel) => {
    const isTarget = panel.id === `panel-${tabName}`;
    panel.hidden = !isTarget;
    panel.classList.toggle('active', isTarget);
    panel.classList.remove('panel-entering');
    if (isTarget) requestAnimationFrame(() => panel.classList.add('panel-entering'));
  });

  const titleEl = document.getElementById('activePanelTitle');
  if (titleEl) {
    titleEl.textContent = PANEL_TITLES[tabName] || 'Dashboard';
  }

  // Close mobile sidebar drawer after selecting a tab
  const sidebar = document.getElementById('adminSidebar');
  const backdrop = document.getElementById('sidebarBackdrop');
  sidebar?.classList.remove('open');
  if (backdrop) backdrop.hidden = true;
}

function initSidebarAndTabs() {
  const sidebarNav = document.getElementById('sidebarNav');
  const sidebar = document.getElementById('adminSidebar');
  const backdrop = document.getElementById('sidebarBackdrop');

  sidebarNav?.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-tab]');
    if (!btn) return;
    switchTab(btn.getAttribute('data-tab'));
  });

  const toggleSidebar = (open) => {
    sidebar?.classList.toggle('open', open);
    if (backdrop) backdrop.hidden = !open;
  };

  document.getElementById('openSidebarBtn')?.addEventListener('click', () => toggleSidebar(true));
  document.getElementById('closeSidebarBtn')?.addEventListener('click', () => toggleSidebar(false));
  backdrop?.addEventListener('click', () => toggleSidebar(false));

  document.querySelector('[data-quick-action="add-project"]')?.addEventListener('click', () => {
    switchTab('projects');
    openProjectModalForm();
  });
  document.querySelector('[data-quick-action="add-skill"]')?.addEventListener('click', () => {
    switchTab('skills');
    openSkillModal();
  });
  document.querySelector('[data-quick-action="add-experience"]')?.addEventListener('click', () => {
    switchTab('experience');
    openExperienceModal();
  });
  document.querySelector('[data-quick-action="go-settings"]')?.addEventListener('click', () => {
    switchTab('settings');
  });
}

function initFormsAndActions() {
  // Profile Avatar live URL & file upload
  const avatarUrlInput = document.getElementById('profileAvatarUrl');
  const avatarPreview = document.getElementById('profileAvatarPreview');

  avatarUrlInput?.addEventListener('input', () => {
    avatarPreview.src = sanitizeUrl(avatarUrlInput.value, 'assets/images/profile-avatar.svg');
  });

  document.getElementById('profileAvatarUpload')?.addEventListener('change', async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readImageFileAsDataUrl(file, 500);
      avatarUrlInput.value = dataUrl;
      avatarPreview.src = dataUrl;
      showToast('Profile image loaded. Save Profile to persist.', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  document.getElementById('resetAvatarBtn')?.addEventListener('click', () => {
    const def = 'assets/images/profile-avatar.svg';
    avatarUrlInput.value = def;
    avatarPreview.src = def;
  });

  // Save Profile
  document.getElementById('profileForm')?.addEventListener('submit', (event) => {
    event.preventDefault();
    const name = document.getElementById('profileName').value.trim();
    const title = document.getElementById('profileTitle').value.trim();
    const shortIntro = document.getElementById('profileShortIntro').value.trim();
    const location = document.getElementById('profileLocation').value.trim();
    const email = document.getElementById('profileEmail').value.trim();

    if (!name || !title || !shortIntro || !location || !email) {
      showToast('Please fill in all required profile fields.', 'error');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showToast('Please enter a valid email address.', 'error');
      return;
    }

    portfolioData.profile = {
      ...portfolioData.profile,
      name,
      title,
      shortIntro,
      location,
      email,
      avatar: avatarUrlInput.value.trim() || 'assets/images/profile-avatar.svg',
      availabilityText: document.getElementById('profileAvailabilityText').value.trim() || 'Available for opportunities',
      phone: document.getElementById('profilePhone').value.trim(),
      telegram: document.getElementById('profileTelegram').value.trim(),
      isAvailable: document.getElementById('profileIsAvailable').checked,
    };

    commitChanges('Updated profile details');
    showToast('Profile updated and saved to LocalStorage.', 'success');
  });

  // Dynamic Personal Info rows in About
  const infoRowsWrap = document.getElementById('personalInfoRows');
  document.getElementById('addPersonalInfoRowBtn')?.addEventListener('click', () => {
    infoRowsWrap.appendChild(createPersonalInfoRow());
  });
  infoRowsWrap?.addEventListener('click', (event) => {
    const btn = event.target.closest('.remove-info-row');
    if (btn) btn.closest('.dynamic-row')?.remove();
  });

  // Save About
  document.getElementById('aboutForm')?.addEventListener('submit', (event) => {
    event.preventDefault();
    const introduction = document.getElementById('aboutIntroInput').value.trim();
    const careerObjective = document.getElementById('aboutObjectiveInput').value.trim();
    const interests = document
      .getElementById('aboutInterestsInput')
      .value.split(',')
      .map((item) => item.trim())
      .filter(Boolean);

    const personalInfo = Array.from(infoRowsWrap.querySelectorAll('.dynamic-row'))
      .map((row) => ({
        label: row.querySelector('.info-label-input')?.value.trim() || '',
        value: row.querySelector('.info-value-input')?.value.trim() || '',
      }))
      .filter((item) => item.label && item.value);

    if (!introduction || !careerObjective) {
      showToast('Introduction and career objective are required.', 'error');
      return;
    }

    portfolioData.about = {
      introduction,
      careerObjective,
      interests,
      personalInfo,
    };

    commitChanges('Updated About section');
    showToast('About section saved to LocalStorage.', 'success');
  });

  // Skills filter & CRUD delegation
  document.getElementById('adminSkillFilter')?.addEventListener('change', renderSkillsTable);
  document.getElementById('addSkillBtn')?.addEventListener('click', () => openSkillModal());
  document.getElementById('skillsTableBody')?.addEventListener('click', (event) => {
    const editBtn = event.target.closest('[data-edit-skill]');
    if (editBtn) {
      const skill = portfolioData.skills.find((s) => s.id === editBtn.getAttribute('data-edit-skill'));
      if (skill) openSkillModal(skill);
      return;
    }

    const delBtn = event.target.closest('[data-delete-skill]');
    if (delBtn) {
      const id = delBtn.getAttribute('data-delete-skill');
      const skill = portfolioData.skills.find((s) => s.id === id);
      if (!skill) return;
      openConfirmModal('Delete Skill', `Are you sure you want to delete "${skill.name}"?`, () => {
        portfolioData.skills = portfolioData.skills.filter((s) => s.id !== id);
        commitChanges(`Deleted skill "${skill.name}"`);
        renderSkillsTable();
        showToast(`Skill "${skill.name}" deleted.`, 'success');
      });
    }
  });

  // Projects filter & CRUD delegation
  document.getElementById('adminProjectFilter')?.addEventListener('change', renderProjectsTable);
  document.getElementById('addProjectBtn')?.addEventListener('click', () => openProjectModalForm());
  document.getElementById('projectsTableBody')?.addEventListener('click', (event) => {
    const editBtn = event.target.closest('[data-edit-project]');
    if (editBtn) {
      const project = portfolioData.projects.find((p) => p.id === editBtn.getAttribute('data-edit-project'));
      if (project) openProjectModalForm(project);
      return;
    }

    const delBtn = event.target.closest('[data-delete-project]');
    if (delBtn) {
      const id = delBtn.getAttribute('data-delete-project');
      const project = portfolioData.projects.find((p) => p.id === id);
      if (!project) return;
      openConfirmModal('Delete Project', `Are you sure you want to delete "${project.name}"?`, () => {
        portfolioData.projects = portfolioData.projects.filter((p) => p.id !== id);
        commitChanges(`Deleted project "${project.name}"`);
        renderProjectsTable();
        showToast(`Project "${project.name}" deleted.`, 'success');
      });
    }
  });

  // Experience CRUD delegation
  document.getElementById('addExperienceBtn')?.addEventListener('click', () => openExperienceModal());
  document.getElementById('experienceAdminList')?.addEventListener('click', (event) => {
    const editBtn = event.target.closest('[data-edit-exp]');
    if (editBtn) {
      const exp = portfolioData.experience.find((e) => e.id === editBtn.getAttribute('data-edit-exp'));
      if (exp) openExperienceModal(exp);
      return;
    }

    const delBtn = event.target.closest('[data-delete-exp]');
    if (delBtn) {
      const id = delBtn.getAttribute('data-delete-exp');
      const exp = portfolioData.experience.find((e) => e.id === id);
      if (!exp) return;
      openConfirmModal('Delete Experience', `Remove "${exp.jobTitle}" at ${exp.company}?`, () => {
        portfolioData.experience = portfolioData.experience.filter((e) => e.id !== id);
        commitChanges(`Deleted experience "${exp.jobTitle}"`);
        renderExperienceList();
        showToast('Work experience deleted.', 'success');
      });
    }
  });

  // Education CRUD delegation
  document.getElementById('addEducationBtn')?.addEventListener('click', () => openEducationModal());
  document.getElementById('educationAdminList')?.addEventListener('click', (event) => {
    const editBtn = event.target.closest('[data-edit-edu]');
    if (editBtn) {
      const edu = portfolioData.education.find((e) => e.id === editBtn.getAttribute('data-edit-edu'));
      if (edu) openEducationModal(edu);
      return;
    }

    const delBtn = event.target.closest('[data-delete-edu]');
    if (delBtn) {
      const id = delBtn.getAttribute('data-delete-edu');
      const edu = portfolioData.education.find((e) => e.id === id);
      if (!edu) return;
      openConfirmModal('Delete Education', `Remove "${edu.degree}"?`, () => {
        portfolioData.education = portfolioData.education.filter((e) => e.id !== id);
        commitChanges(`Deleted education "${edu.degree}"`);
        renderEducationList();
        showToast('Education record deleted.', 'success');
      });
    }
  });

  // Social Links CRUD delegation
  document.getElementById('addSocialBtn')?.addEventListener('click', () => openSocialModal());
  document.getElementById('socialTableBody')?.addEventListener('click', (event) => {
    const editBtn = event.target.closest('[data-edit-social]');
    if (editBtn) {
      const social = portfolioData.socialLinks.find((s) => s.id === editBtn.getAttribute('data-edit-social'));
      if (social) openSocialModal(social);
      return;
    }

    const delBtn = event.target.closest('[data-delete-social]');
    if (delBtn) {
      const id = delBtn.getAttribute('data-delete-social');
      const social = portfolioData.socialLinks.find((s) => s.id === id);
      if (!social) return;
      openConfirmModal('Delete Social Link', `Delete "${social.platform}" link?`, () => {
        portfolioData.socialLinks = portfolioData.socialLinks.filter((s) => s.id !== id);
        commitChanges(`Deleted social link "${social.platform}"`);
        renderSocialTable();
        showToast(`Social link "${social.platform}" deleted.`, 'success');
      });
    }
  });

  // Activity clear
  document.getElementById('clearActivityBtn')?.addEventListener('click', () => {
    clearActivityLog();
    renderOverview();
    showToast('Activity log cleared.', 'info');
  });

  // JSON Export / Import / Reset
  const handleExport = () => {
    if (!portfolioData) return;
    downloadPortfolioJson(portfolioData);
    recordActivity('Exported portfolio.json');
    renderOverview();
    showToast('Exported portfolio.json successfully.', 'success');
  };

  document.getElementById('exportJsonBtn')?.addEventListener('click', handleExport);
  document.getElementById('topbarExportBtn')?.addEventListener('click', handleExport);

  document.getElementById('importJsonInput')?.addEventListener('change', async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const imported = await importPortfolioJsonFile(file);
      portfolioData = imported;
      dataSource = 'localStorage';
      recordActivity(`Imported JSON from "${file.name}"`);
      renderAllPanels();
      showToast('JSON imported and saved to LocalStorage.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      event.target.value = '';
    }
  });

  document.getElementById('resetDefaultBtn')?.addEventListener('click', () => {
    openConfirmModal(
      'Reset to Default Data',
      'This will erase all LocalStorage edits and restore the original data/portfolio.json baseline. Continue?',
      async () => {
        try {
          portfolioData = await resetPortfolioToDefault();
          dataSource = 'json';
          recordActivity('Reset portfolio to default JSON');
          renderAllPanels();
          showToast('Portfolio reset to default data/portfolio.json.', 'success');
        } catch (err) {
          showToast(err.message, 'error');
        }
      }
    );
  });

  // Modal Close & Confirm wiring
  document.getElementById('closeCrudModal')?.addEventListener('click', closeCrudModal);
  document.getElementById('crudModal')?.addEventListener('click', (event) => {
    if (event.target.id === 'crudModal') closeCrudModal();
  });

  document.getElementById('closeConfirmModal')?.addEventListener('click', closeConfirmModal);
  document.getElementById('confirmCancelBtn')?.addEventListener('click', closeConfirmModal);
  document.getElementById('confirmProceedBtn')?.addEventListener('click', async () => {
    const fn = confirmCallback;
    closeConfirmModal();
    if (typeof fn === 'function') await fn();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      closeCrudModal();
      closeConfirmModal();
    }
  });
}

/* ==========================================================================
   Authentication & Bootstrap
   ========================================================================== */

async function enterDashboard() {
  const loginView = document.getElementById('loginView');
  const dashboardView = document.getElementById('dashboardView');

  loginView.hidden = true;
  dashboardView.hidden = false;

  try {
    const loaded = await loadPortfolioData();
    portfolioData = loaded.data;
    dataSource = loaded.source;
    renderAllPanels();
  } catch (err) {
    showToast(err.message || 'Failed to load portfolio data.', 'error');
  }
}

function showLoginView() {
  document.getElementById('loginView').hidden = false;
  document.getElementById('dashboardView').hidden = true;
}

function initAuth() {
  const loginForm = document.getElementById('loginForm');
  const loginError = document.getElementById('loginError');

  loginForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const username = document.getElementById('loginUsername').value.trim();
    const password = document.getElementById('loginPassword').value;

    if (username === DEMO_USERNAME && password === DEMO_PASSWORD) {
      loginError.hidden = true;
      setAdminAuthenticated(username);
      recordActivity('Logged into Admin Dashboard');
      await enterDashboard();
      showToast('Welcome back, Admin!', 'success');
    } else {
      loginError.textContent = 'Invalid credentials. Demo login is admin / admin123.';
      loginError.hidden = false;
      showToast('Invalid username or password.', 'error');
    }
  });

  document.getElementById('logoutBtn')?.addEventListener('click', () => {
    clearAdminAuthentication();
    showLoginView();
    showToast('Logged out of Admin Dashboard.', 'info');
  });
}

async function bootstrap() {
  hydrateIcons(document);
  initTheme(['loginThemeToggle', 'adminThemeToggle']);
  initSidebarAndTabs();
  initFormsAndActions();
  initAuth();

  if (isAdminAuthenticated()) {
    await enterDashboard();
  } else {
    showLoginView();
  }
}

document.addEventListener('DOMContentLoaded', bootstrap);
