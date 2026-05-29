async function fetchUnread() {
  try {
    const r = await fetch('/notifications/unread');
    const j = await r.json();
    const badge = document.getElementById('notif-badge');
    if (badge) {
      badge.textContent = j.unread > 0 ? j.unread : '';
      badge.style.display = j.unread > 0 ? 'inline-block' : 'none';
    }
  } catch (e) { /* ignore */ }
}

function openNotification(url) {
  if (!url) return;
  window.location.href = url;
}

async function markRead(event, id) {
  if (event) event.stopPropagation();
  await fetch('/notifications/mark-read', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ id }) });
  fetchUnread();
  location.reload();
}

async function markAllRead(event) {
  if (event) event.stopPropagation();
  await fetch('/notifications/mark-all-read', { method: 'POST' });
  fetchUnread();
  location.reload();
}

async function dismissNotification(event, id) {
  if (event) event.stopPropagation();
  await fetch('/notifications/dismiss', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ id }) });
  fetchUnread();
  location.reload();
}

async function archiveNotification(event, id) {
  if (event) event.stopPropagation();
  await fetch('/notifications/archive', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ id }) });
  fetchUnread();
  location.reload();
}

// Poll every 20 seconds
setInterval(fetchUnread, 20000);
window.addEventListener('load', fetchUnread);
