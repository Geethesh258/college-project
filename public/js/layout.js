// Layout utilities and interactions

// Toast notification system
class Toast {
  constructor() {
    this.container = document.createElement('div');
    this.container.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      z-index: 9999;
      pointer-events: none;
    `;
    document.body.appendChild(this.container);
  }

  show(message, type = 'success', duration = 3000) {
    const toast = document.createElement('div');
    
    const typeColors = {
      success: { bg: 'var(--success-light)', text: 'var(--success-dark)', icon: 'fa-check-circle' },
      error: { bg: 'var(--error-light)', text: 'var(--error-dark)', icon: 'fa-exclamation-circle' },
      warning: { bg: 'var(--warning-light)', text: 'var(--warning-dark)', icon: 'fa-warning' },
      info: { bg: 'var(--info-light)', text: 'var(--info-dark)', icon: 'fa-info-circle' }
    };

    const colors = typeColors[type] || typeColors.info;

    toast.innerHTML = `
      <div style="
        background: ${colors.bg};
        color: ${colors.text};
        padding: 12px 16px;
        border-radius: var(--radius-lg);
        border-left: 4px solid ${colors.text};
        display: flex;
        align-items: center;
        gap: 12px;
        box-shadow: var(--shadow-md);
        animation: slideIn var(--transition-base) ease-out;
        pointer-events: auto;
        max-width: 400px;
      ">
        <i class="fas ${colors.icon}" style="flex-shrink: 0;"></i>
        <span>${message}</span>
      </div>
    `;

    this.container.appendChild(toast);

    if (duration > 0) {
      setTimeout(() => {
        toast.style.animation = 'slideIn var(--transition-base) ease-out reverse';
        setTimeout(() => toast.remove(), 150);
      }, duration);
    }

    return toast;
  }
}

const toast = new Toast();
window.toast = toast;

// Modal utilities
function openModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) {
    modal.style.display = 'flex';
    document.body.style.overflow = 'hidden';
  }
}

function closeModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) {
    modal.style.display = 'none';
    document.body.style.overflow = '';
  }
}

// Expose globally
window.openModal = openModal;
window.closeModal = closeModal;

// Close modal when clicking on overlay
document.addEventListener('click', function(e) {
  if (e.target.classList.contains('modal-overlay')) {
    e.target.style.display = 'none';
    document.body.style.overflow = '';
  }
});

// Collapsible sections
document.querySelectorAll('.collapsible-header').forEach(header => {
  header.addEventListener('click', function() {
    const collapsible = this.parentElement;
    collapsible.classList.toggle('active');
  });
});

// Form validation helpers
function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validatePassword(password) {
  return password.length >= 8;
}

window.validateEmail = validateEmail;
window.validatePassword = validatePassword;

// Loading spinner
function showLoading(container) {
  const spinner = document.createElement('div');
  spinner.className = 'spinner';
  if (container) {
    container.appendChild(spinner);
  }
  return spinner;
}

function hideLoading(spinner) {
  if (spinner && spinner.parentElement) {
    spinner.remove();
  }
}

window.showLoading = showLoading;
window.hideLoading = hideLoading;

// Smooth scroll to element
function smoothScroll(elementId) {
  const element = document.getElementById(elementId);
  if (element) {
    element.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

window.smoothScroll = smoothScroll;

// Page transition animation
function fadeInPage() {
  document.body.style.animation = 'fadeIn var(--transition-base) ease-out';
}

window.addEventListener('load', fadeInPage);
