let dragApplicationId = null;

function onDragStart(evt, id) {
  dragApplicationId = id;
  evt.dataTransfer.setData('text/plain', String(id));
}

function onDragOver(evt) {
  evt.preventDefault();
}

async function onDrop(evt, status) {
  evt.preventDefault();
  const id = dragApplicationId || Number(evt.dataTransfer.getData('text/plain'));
  if (!id) return;
  try {
    const res = await fetch('/applications/update', {
      method: 'POST', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({ id, status })
    });
    const data = await res.json();
    if (data && data.success) {
      // Move DOM card to new column
      const card = document.querySelector(`.kanban-card[data-id='${id}']`);
      const col = document.querySelector(`.kanban-column[data-status='${status}'] .column-body`);
      if (card && col) col.prepend(card);
      showToast('Status updated');
    } else {
      showToast('Update failed', true);
    }
  } catch (e) { showToast('Network error', true); }
}

function openApplication(id) {
  const modal = document.getElementById('app-modal');
  const overlay = document.getElementById('app-modal-overlay');
  const content = document.getElementById('modal-content');
  overlay.classList.add('visible');
  modal.classList.add('visible');
  content.innerHTML = 'Loading...';
  // lock body scroll
  document.body.classList.add('modal-open');
  fetch(`/applications/details/${id}`).then(r => r.json()).then(json => {
    if (!json.success) return content.innerHTML = '<div class="muted">Not found</div>';
    const app = json.application;
    const notes = (json.notes || []).map(n=>`<li><strong>${n.created_at}</strong>: ${n.note}</li>`).join('');
    const reminders = (json.reminders || []).map(r=>`<li>${r.remind_at}: ${r.title}</li>`).join('');
    const ats = (typeof app.ats_score !== 'undefined' && app.ats_score !== null) ? Number(app.ats_score) : null;
    const atsClass = ats === null ? 'ats-none' : (ats >= 80 ? 'ats-high' : (ats >= 60 ? 'ats-med' : 'ats-low'));
    const logo = app.company_logo ? `<img class="modal-logo" src="${app.company_logo}" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex'"/>` : '';
    const initials = (app.company || '').split(' ').map(w=>w[0]).join('').slice(0,2).toUpperCase() || (app.company||'').slice(0,1).toUpperCase();
    content.innerHTML = `
      <div class="modal-header">
        <div class="modal-logo-wrap">
          ${logo}
          <div class="modal-logo-fallback">${initials}</div>
        </div>
        <div class="modal-title">
          <h3>${app.role}</h3>
          <div class="muted">${app.company}</div>
        </div>
        <button class="modal-close-btn" onclick="closeApplicationModal()">✕</button>
      </div>
      <div class="modal-body">
        <div class="modal-meta">
          <div class="ats-badge ${atsClass}">${ats !== null ? ats + '%' : '-'}</div>
          <div class="status-pill">${app.status || '-'}</div>
          <div class="applied-line"><strong>Applied:</strong> ${app.date_applied || '-'}</div>
        </div>
        <div class="modal-sections">
          <section>
            <h4>Notes</h4>
            <ul>${notes}</ul>
            <textarea id="note-text" placeholder="Add a quick note"></textarea>
            <div class="modal-actions"><button class="primary-btn" onclick="(function(){ addNote(${app.id}, document.getElementById('note-text').value); })()">Add Note</button></div>
          </section>
          <section>
            <h4>Reminders</h4>
            <ul>${reminders}</ul>
            <input id="remind-title" placeholder="Reminder title" />
            <input id="remind-at" type="datetime-local" />
            <textarea id="remind-msg" placeholder="Message (optional)"></textarea>
            <div class="modal-actions"><button class="secondary-btn" onclick="(function(){ addReminder(${app.id}, document.getElementById('remind-title').value, document.getElementById('remind-msg').value, document.getElementById('remind-at').value); })()">Set Reminder</button></div>
          </section>
        </div>
      </div>
      <div class="modal-footer">
        <button class="secondary-btn" onclick="closeApplicationModal()">Cancel</button>
        <button class="primary-btn" onclick="closeApplicationModal()">Close</button>
      </div>
    `;
  }).catch(()=>{ content.innerHTML = '<div class="muted">Error loading</div>'; });
}

function closeApplicationModal() { 
  const modal = document.getElementById('app-modal');
  const overlay = document.getElementById('app-modal-overlay');
  overlay.classList.remove('visible');
  modal.classList.remove('visible');
  document.body.classList.remove('modal-open');
}

window.openApplication = openApplication;
window.closeApplicationModal = closeApplicationModal;

async function toggleSave(evt, jobId, btn) {
  evt.stopPropagation(); evt.preventDefault();
  const icon = btn.querySelector('i');
  const adding = icon.classList.contains('fa-regular');
  try {
    const url = adding ? '/applications/saved/add' : '/applications/saved/remove';
    const res = await fetch(url, { method: 'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ job_id: jobId }) });
    const json = await res.json();
    if (json.success) {
      icon.classList.toggle('fa-regular'); icon.classList.toggle('fa-solid');
      showToast(adding ? 'Saved' : 'Removed');
    }
  } catch (e) { showToast('Network error', true); }
}

async function addNote(applicationId, text) {
  try {
    const res = await fetch('/applications/note', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ application_id: applicationId, note: text }) });
    const j = await res.json();
    if (j.success) showToast('Note added');
    else showToast('Note failed', true);
  } catch (e) { showToast('Network error', true); }
}

async function addReminder(applicationId, title, message, remindAt) {
  try {
    const res = await fetch('/applications/reminder', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ application_id: applicationId, title, message, remind_at: remindAt }) });
    const j = await res.json();
    if (j.success) showToast('Reminder created');
    else showToast('Failed to create reminder', true);
  } catch (e) { showToast('Network error', true); }
}

function showToast(text, isError) {
  const t = document.createElement('div');
  t.className = 'toast' + (isError ? ' error' : '');
  t.textContent = text;
  Object.assign(t.style, {position:'fixed',right:'18px',bottom:'18px',padding:'10px 14px',background:isError?'#f97373':'#0ea5a4',color:'#fff',borderRadius:'8px',zIndex:9999});
  document.body.appendChild(t);
  setTimeout(()=>t.remove(),2500);
}
