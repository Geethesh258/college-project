// Page skeleton and micro-interactions for Applications page
(function(){
  document.documentElement.classList.add('apps-loading');
  // show skeleton briefly until load
  window.addEventListener('load', () => {
    setTimeout(() => {
      document.documentElement.classList.remove('apps-loading');
      document.documentElement.classList.add('apps-ready');
      // fade-in cards
      document.querySelectorAll('.kanban-card').forEach((c,i)=>{
        c.style.opacity = 0;
        c.style.transform = 'translateY(6px)';
        c.style.transition = 'opacity .22s ease, transform .22s ease';
        setTimeout(()=>{ c.style.opacity=1; c.style.transform='none'; }, 60 + i*30);
      });
    }, 220);
  });

  // Improve keyboard accessibility for modal close (Esc)
  document.addEventListener('keydown', (e)=>{
    if (e.key === 'Escape') {
      const overlay = document.getElementById('app-modal-overlay');
      if (overlay && overlay.classList.contains('visible')) closeModal();
    }
  });
})();
