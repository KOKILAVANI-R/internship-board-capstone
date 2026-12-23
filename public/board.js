/* Front end wired to the API. Serve it from Express (app.use(express.static('public'))) so the
   page and the API share one origin and no CORS setup is needed. */
'use strict';

const API = '/api/internships';
const els = {
  status: document.getElementById('status'),
  list: document.getElementById('list'),
  more: document.getElementById('more'),
  dialog: document.getElementById('apply'),
  form: document.getElementById('apply-form'),
  formStatus: document.getElementById('form-status'),
};
let page = 1;
const filterEls = {
  q: document.getElementById('q'),
  domain: document.getElementById('domain'),
  mode: document.getElementById('mode'),
};
let request = 0; // ignore answers from an older search

/** Builds one card. textContent only, so data from the API can never run as HTML. */
function renderCard(item) {
  const li = document.createElement('li');
  li.className = 'card';
  const title = document.createElement('h2');
  title.textContent = item.title;
  const meta = document.createElement('p');
  meta.textContent = `${item.domain} · ${item.mode} · ${item.location}`;
  const summary = document.createElement('p');
  summary.textContent = item.summary;
  const skills = document.createElement('p');
  skills.textContent = `Skills: ${item.skills.join(', ')}`;
  const details = document.createElement('p');
  details.textContent = `${item.duration_weeks} weeks · ${item.openings} openings · Apply by ${item.apply_by}`;
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = item.applications_open ? 'Apply' : 'Applications closed';
  button.disabled = !item.applications_open;
  button.addEventListener('click', () => openApply(item));
  li.append(title, meta, summary, skills, details, button);
  return li;
}

function openApply(item) {
  els.form.reset();
  showFieldErrors({});
  els.formStatus.textContent = '';
  els.form.elements.internship_id.value = item.id;
  document.getElementById('apply-title').textContent = `Apply: ${item.title}`;
  els.dialog.showModal();
  document.getElementById('name').focus();
}

function queryString(n) {
  const params = new URLSearchParams({ page: n, pageSize: 10 });
  for (const [name, el] of Object.entries(filterEls)) if (el.value.trim()) params.set(name, el.value.trim());
  return params.toString();
}

async function loadPage(n) {
  const mine = ++request;
  els.list.setAttribute('aria-busy', 'true');
  els.status.textContent = 'Loading internships...';
  try {
    const { status, body } = await Net.fetchJson(`${API}?${queryString(n)}`);
    if (mine !== request) return;
    if (status !== 200) throw new Error(body?.error?.message || `HTTP ${status}`);
    if (n === 1) els.list.replaceChildren();
    for (const item of body.data) els.list.append(renderCard(item));
    const { total, totalPages } = body.pagination;
    els.more.hidden = n >= totalPages;
    els.status.textContent = total === 0
      ? 'No internships match. Try clearing the filters.'
      : `Showing ${els.list.children.length} of ${total}`;
    page = n;
  } catch (error) {
    els.status.textContent = 'We could not load internships. ';
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.textContent = 'Retry';
    retry.addEventListener('click', () => loadPage(n));
    els.status.append(retry);
  } finally {
    if (mine === request) els.list.setAttribute('aria-busy', 'false');
  }
}

function showFieldErrors(errors) {
  for (const field of ['name', 'email', 'portfolio_url', 'message']) {
    const p = document.getElementById(`${field}-error`);
    const input = document.getElementById(field);
    p.hidden = !errors[field];
    p.textContent = errors[field] || '';
    input.setAttribute('aria-invalid', errors[field] ? 'true' : 'false');
  }
}

els.form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(els.form));
  const check = ApplyRules.validateApplication(data);
  showFieldErrors(check.errors);
  if (!check.ok) {
    const first = ['name', 'email', 'portfolio_url', 'message'].find((field) => check.errors[field]);
    if (first) document.getElementById(first).focus();
    return;
  }
  const send = document.getElementById('send');
  send.disabled = true; // no double submits
  els.formStatus.textContent = 'Sending...';
  try {
    const { status, body } = await Net.fetchJson(`${API}/${encodeURIComponent(data.internship_id)}/applications`, {
      init: {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: data.name, email: data.email, portfolio_url: data.portfolio_url, message: data.message,
        }),
      },
    });
    if (status === 201) {
      els.formStatus.textContent = '';
      els.dialog.close();
      els.status.textContent = 'Application sent. Thank you!';
    } else if (status === 400) {
      const errors = {};
      for (const detail of body?.error?.details || []) errors[detail.field] = detail.message;
      showFieldErrors(errors);
      els.formStatus.textContent = 'Please fix the highlighted fields.';
    } else {
      els.formStatus.textContent = body?.error?.message || 'Something went wrong. Please try again.';
    }
  } catch (error) {
    els.formStatus.textContent = 'Please try again.';
  } finally {
    send.disabled = false;
  }
});

document.getElementById('cancel').addEventListener('click', () => els.dialog.close());
els.more.addEventListener('click', () => loadPage(page + 1));

// Filters: dropdowns search at once, typing waits 300 ms so we do not call the API on every key.
let timer;
filterEls.q.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => loadPage(1), 300); });
filterEls.domain.addEventListener('change', () => loadPage(1));
filterEls.mode.addEventListener('change', () => loadPage(1));
document.getElementById('filters').addEventListener('submit', (event) => event.preventDefault());
document.getElementById('clear').addEventListener('click', () => {
  for (const el of Object.values(filterEls)) el.value = '';
  loadPage(1);
});
loadPage(1);
