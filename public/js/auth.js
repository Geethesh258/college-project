/* ============================================
   AUTH PAGE - CLIENT SIDE INTERACTIONS
   ============================================ */

document.addEventListener('DOMContentLoaded', () => {
  initPasswordToggle();
  initPasswordStrength();
  initFormValidation();
  initOAuthHandlers();
});

/* ============================================
   PASSWORD TOGGLE
   ============================================ */

function initPasswordToggle() {
  const toggleButtons = document.querySelectorAll('.toggle-password');

  toggleButtons.forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const input = btn.parentElement.querySelector('input[type="password"], input[type="text"]');
      const icon = btn.querySelector('i');

      if (input.type === 'password') {
        input.type = 'text';
        icon.classList.remove('fa-eye');
        icon.classList.add('fa-eye-slash');
      } else {
        input.type = 'password';
        icon.classList.remove('fa-eye-slash');
        icon.classList.add('fa-eye');
      }
    });
  });
}

/* ============================================
   PASSWORD STRENGTH INDICATOR
   ============================================ */

function initPasswordStrength() {
  const passwordInputs = document.querySelectorAll('input[name="password"]');

  passwordInputs.forEach(input => {
    input.addEventListener('input', () => {
      const strength = calculatePasswordStrength(input.value);
      updatePasswordStrengthUI(input, strength);
    });
  });
}

function calculatePasswordStrength(password) {
  let strength = 0;

  if (password.length >= 8) strength += 1;
  if (password.length >= 12) strength += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) strength += 1;
  if (/\d/.test(password)) strength += 1;
  if (/[^A-Za-z0-9]/.test(password)) strength += 1;

  if (strength <= 1) return 'weak';
  if (strength <= 3) return 'medium';
  return 'strong';
}

function updatePasswordStrengthUI(input, strength) {
  const container = input.closest('.form-group');
  if (!container) return;

  let strengthIndicator = container.querySelector('.password-strength');

  if (!strengthIndicator) {
    strengthIndicator = document.createElement('div');
    strengthIndicator.className = 'password-strength';
    strengthIndicator.innerHTML = `
      <div class="strength-bar"></div>
      <div class="strength-bar"></div>
      <div class="strength-bar"></div>
      <div class="strength-bar"></div>
      <div class="strength-bar"></div>
    `;
    input.parentElement.appendChild(strengthIndicator);

    const strengthText = document.createElement('div');
    strengthText.className = 'password-strength-text';
    strengthIndicator.appendChild(strengthText);
  }

  const bars = strengthIndicator.querySelectorAll('.strength-bar');
  const textEl = strengthIndicator.querySelector('.password-strength-text') || 
                 strengthIndicator.parentElement.querySelector('.password-strength-text');

  bars.forEach(bar => bar.classList.remove('weak', 'medium', 'strong'));

  if (strength === 'weak') {
    bars[0].classList.add('weak');
    if (textEl) textEl.textContent = 'Weak password';
  } else if (strength === 'medium') {
    bars[0].classList.add('medium');
    bars[1].classList.add('medium');
    bars[2].classList.add('medium');
    if (textEl) textEl.textContent = 'Medium password';
  } else if (strength === 'strong') {
    bars.forEach(bar => bar.classList.add('strong'));
    if (textEl) textEl.textContent = 'Strong password';
  }
}

/* ============================================
   FORM VALIDATION
   ============================================ */

function initFormValidation() {
  const forms = document.querySelectorAll('form');

  forms.forEach(form => {
    form.addEventListener('submit', (e) => {
      if (!validateForm(form)) {
        e.preventDefault();
      }
    });
  });
}

function validateForm(form) {
  const errors = [];
  const email = form.querySelector('input[type="email"]');
  const password = form.querySelector('input[name="password"]');
  const confirmPassword = form.querySelector('input[name="confirm_password"]');

  // Email validation
  if (email) {
    if (!email.value.trim()) {
      errors.push('Email is required');
    } else if (!isValidEmail(email.value)) {
      errors.push('Please enter a valid email address');
    }
  }

  // Password validation
  if (password) {
    if (!password.value.trim()) {
      errors.push('Password is required');
    } else if (password.value.length < 8) {
      errors.push('Password must be at least 8 characters');
    }
  }

  // Confirm password validation
  if (confirmPassword) {
    if (!confirmPassword.value.trim()) {
      errors.push('Please confirm your password');
    } else if (password && confirmPassword.value !== password.value) {
      errors.push('Passwords do not match');
    }
  }

  if (errors.length > 0) {
    showError(errors);
    return false;
  }

  return true;
}

function isValidEmail(email) {
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return re.test(email);
}

/* ============================================
   ERROR & SUCCESS NOTIFICATIONS
   ============================================ */

function showError(errors) {
  if (Array.isArray(errors)) {
    Swal.fire({
      icon: 'error',
      title: 'Validation Error',
      html: errors.map(e => `<p>${e}</p>`).join(''),
      confirmButtonColor: '#6366f1',
      customClass: {
        container: 'swal-container',
        popup: 'swal-popup',
        title: 'swal-title',
        htmlContainer: 'swal-content'
      }
    });
  } else {
    Swal.fire({
      icon: 'error',
      title: 'Error',
      text: errors,
      confirmButtonColor: '#6366f1'
    });
  }
}

function showSuccess(title, message) {
  Swal.fire({
    icon: 'success',
    title: title,
    text: message,
    confirmButtonColor: '#6366f1'
  });
}

/* ============================================
   OAUTH HANDLERS
   ============================================ */

function initOAuthHandlers() {
  const googleBtn = document.querySelector('[data-oauth="google"]');
  const githubBtn = document.querySelector('[data-oauth="github"]');

  if (googleBtn) {
    googleBtn.addEventListener('click', (e) => {
      e.preventDefault();
      window.location.href = '/auth/google';
    });
  }

  if (githubBtn) {
    githubBtn.addEventListener('click', (e) => {
      e.preventDefault();
      window.location.href = '/auth/github';
    });
  }
}

/* ============================================
   BUTTON LOADING STATE
   ============================================ */

document.addEventListener('submit', (e) => {
  if (e.target.tagName === 'FORM') {
    const submitBtn = e.target.querySelector('button[type="submit"]');
    if (submitBtn && !submitBtn.disabled) {
      submitBtn.classList.add('btn-loading');
      submitBtn.disabled = true;
    }
  }
});

/* ============================================
   ADD ICONS TO FORM INPUTS
   ============================================ */

function addInputIcons() {
  const emailInputs = document.querySelectorAll('input[type="email"]');
  const passwordInputs = document.querySelectorAll('input[type="password"]');
  const nameInputs = document.querySelectorAll('input[name="name"]');

  emailInputs.forEach(input => {
    if (!input.parentElement.classList.contains('form-input-wrapper')) {
      const wrapper = document.createElement('div');
      wrapper.className = 'form-input-wrapper';
      input.parentElement.replaceChild(wrapper, input);
      wrapper.appendChild(input);
      wrapper.innerHTML = '<i class="fas fa-envelope"></i>' + wrapper.innerHTML;
    }
  });

  passwordInputs.forEach(input => {
    if (!input.parentElement.classList.contains('form-input-wrapper')) {
      const wrapper = document.createElement('div');
      wrapper.className = 'form-input-wrapper with-toggle';
      input.parentElement.replaceChild(wrapper, input);
      wrapper.appendChild(input);
      const btn = document.createElement('button');
      btn.className = 'toggle-password';
      btn.type = 'button';
      btn.innerHTML = '<i class="fas fa-eye"></i>';
      wrapper.appendChild(btn);
      wrapper.innerHTML = '<i class="fas fa-lock"></i>' + wrapper.innerHTML;
    }
  });

  nameInputs.forEach(input => {
    if (!input.parentElement.classList.contains('form-input-wrapper')) {
      const wrapper = document.createElement('div');
      wrapper.className = 'form-input-wrapper';
      input.parentElement.replaceChild(wrapper, input);
      wrapper.appendChild(input);
      wrapper.innerHTML = '<i class="fas fa-user"></i>' + wrapper.innerHTML;
    }
  });
}

// Initialize input icons
addInputIcons();
