
          (function() {
            const form = document.querySelector('.aggregation-form');
            const progress = document.getElementById('aggregation-progress');
            const progressBar = document.getElementById('progress-bar');
            const progressStatus = document.getElementById('progress-status');
            const progressCounts = document.getElementById('progress-counts');
            const viewControls = document.getElementById('aggregation-view-controls');
            const summaryBox = document.getElementById('aggregation-summary');
            const exactSection = document.getElementById('exact-matches-section');
            const relatedSection = document.getElementById('related-matches-section');
            const fetchedSection = document.getElementById('fetched-jobs-section');
            const emptyState = document.getElementById('aggregation-empty-state');
            const exactList = document.getElementById('exact-matches-list');
            const relatedList = document.getElementById('related-matches-list');
            const fetchedList = document.getElementById('fetched-jobs-list');
            const exactCount = document.getElementById('exact-matches-count');
            const relatedCount = document.getElementById('related-matches-count');
            const fetchedCount = document.getElementById('fetched-jobs-count');
            const exactCountPill = document.getElementById('exact-count-pill');
            const relatedCountPill = document.getElementById('related-count-pill');
            const allCountPill = document.getElementById('all-count-pill');
            const fetchedSummaryCopy = document.getElementById('fetched-summary-copy');
            const emptyFetchedCount = document.getElementById('empty-fetched-count');
            const showFetchedJobsBtn = document.getElementById('show-fetched-jobs-btn');
            const showExactMatchesBtn = document.getElementById('show-exact-matches-btn');
            const showRelatedMatchesBtn = document.getElementById('show-related-matches-btn');
            const loadMoreFetchedJobsBtn = document.getElementById('load-more-fetched-jobs-btn');

            const VIEW_BATCH_SIZE = 20;
            let fetchedJobsCache = [];
            let exactJobsCache = [];
            let relatedJobsCache = [];
            let visibleFetchedCount = VIEW_BATCH_SIZE;

            form.addEventListener('submit', async function(event) {
              event.preventDefault();

              progress.style.display = 'block';
              summaryBox.style.display = 'none';
              exactSection.style.display = 'none';
              relatedSection.style.display = 'none';
              fetchedSection.style.display = 'none';
              emptyState.style.display = 'none';
              viewControls.style.display = 'none';
              exactList.innerHTML = renderSkeletonCards(3);
              relatedList.innerHTML = renderSkeletonCards(3);
              fetchedList.innerHTML = renderSkeletonCards(6);
              progressBar.style.width = '5%';
              progressStatus.textContent = 'Fetching jobs...';

              try {
                const formData = new FormData(form);
                const response = await fetch('/aggregation/run-json', {
                  method: 'POST',
                  body: new URLSearchParams(formData)
                });

                if (!response.ok) {
                  throw new Error('Aggregation failed');
                }

                progressStatus.textContent = 'Processing results...';
                progressBar.style.width = '60%';

                const data = await response.json();
                const stats = data.stats || {};
                const fetchedJobs = Array.isArray(data.fetchedJobs) ? data.fetchedJobs : [];
                const filteredJobs = Array.isArray(data.filteredJobs) ? data.filteredJobs : [];
                const exactJobs = Array.isArray(data.metadata && data.metadata.exactMatchPreviews) ? data.metadata.exactMatchPreviews : filteredJobs;
                const relatedJobs = Array.isArray(data.metadata && data.metadata.relatedMatchPreviews) ? data.metadata.relatedMatchPreviews : [];

                console.log('Fetched Jobs:', fetchedJobs.length);
                console.log('Filtered Jobs:', filteredJobs.length);

                fetchedJobsCache = fetchedJobs;
                exactJobsCache = exactJobs;
                relatedJobsCache = relatedJobs;
                visibleFetchedCount = VIEW_BATCH_SIZE;

                progressCounts.textContent = `Fetched: ${stats.fetched || data.fetched || 0} · Title matched: ${stats.titleMatched || data.titleMatched || 0} · Location matched: ${stats.locationMatched || data.locationMatched || 0} · Inserted: ${stats.inserted || data.inserted || 0}`;

                renderCards();

                viewControls.style.display = 'flex';
                summaryBox.style.display = 'block';
                exactSection.style.display = 'block';
                relatedSection.style.display = 'block';
                fetchedSection.style.display = 'block';
                emptyState.style.display = fetchedJobs.length > 0 && filteredJobs.length === 0 ? 'block' : 'none';
                emptyFetchedCount.textContent = String(fetchedJobs.length || 0);

                progressBar.style.width = '100%';
                progressStatus.textContent = 'Completed';
              } catch (error) {
                progressStatus.textContent = 'Error';
                progressCounts.textContent = error.message;
                progressBar.style.width = '0%';
              }
            });

            function escapeHtml(value) {
              if (value === null || value === undefined) return '';
              return String(value)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;');
            }

            function getInitials(name) {
              const words = String(name || '').trim().split(/\s+/).filter(Boolean);
              if (words.length === 0) return 'J';
              return words.slice(0, 2).map(word => word.charAt(0)).join('').toUpperCase();
            }

            function renderJobCard(job) {
              const logoUrl = String(job.company_logo || '').trim();
              const initials = getInitials(job.company || 'Job');
              const applyUrl = String(job.apply_link || job.applyUrl || '#').trim() || '#';
              const postedText = job.posted_time ? new Date(job.posted_time).toLocaleDateString() : 'Recently posted';
              const remoteBadge = job.remote || String(job.location || '').toLowerCase().includes('remote') ? '<span class="badge badge-remote">Remote</span>' : '';
              const exactBadge = job.titleMatch && job.locationMatch ? '<span class="badge badge-exact">Exact Match</span>' : '';
              const relatedBadge = (job.titleMatch || job.locationMatch) && !(job.titleMatch && job.locationMatch) ? '<span class="badge badge-related">Related Match</span>' : '';
              const jobIdValue = job.job_id || job.id || '';

              return `<article class="job-card">
                <div class="job-card-header">
                  <div style="display:flex; gap:0.85rem; align-items:flex-start; min-width:0;">
                    <div class="logo-wrap" style="width:52px; height:52px; flex:0 0 52px; border-radius:14px; overflow:hidden; background:#e5e7eb; display:flex; align-items:center; justify-content:center; font-weight:800; color:#0f172a;">
                      ${logoUrl ? `<img class="company-logo" src="${escapeHtml(logoUrl)}" alt="${escapeHtml(job.company || 'company')} logo" style="width:100%; height:100%; object-fit:cover;" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">` : ''}
                      <div class="logo-fallback" style="${logoUrl ? 'display:none;' : 'display:flex;'} width:100%; height:100%; align-items:center; justify-content:center;">${escapeHtml(initials)}</div>
                    </div>
                    <div style="min-width:0;">
                      <p class="job-company">${escapeHtml(job.company || 'Unknown Company')}</p>
                      <h3>${escapeHtml(job.title || 'Untitled Job')}</h3>
                      <div style="display:flex; flex-wrap:wrap; gap:0.4rem; margin-bottom:0.4rem;">
                        ${remoteBadge}
                        ${exactBadge}
                        ${relatedBadge}
                      </div>
                      <div class="job-meta" style="display:flex; flex-wrap:wrap; gap:0.85rem; font-size:0.92rem;">
                        <span><strong>Location:</strong> ${escapeHtml(job.location || 'Not specified')}</span>
                        <span><strong>Salary:</strong> ${escapeHtml(job.salary || 'Not specified')}</span>
                      </div>
                      <div style="margin-top:0.6rem; display:flex; flex-wrap:wrap; gap:0.45rem; align-items:center;">
                        <span class="status-pill status-success">${escapeHtml(job.source || 'source')}</span>
                        <span class="status-pill">${escapeHtml(postedText)}</span>
                      </div>
                    </div>
                  </div>
                </div>
                <div class="job-actions" style="display:flex; gap:0.65rem; flex-wrap:wrap; margin-top:1rem;">
                  <a class="primary-btn" href="${escapeHtml(applyUrl)}" target="_blank" rel="noopener noreferrer">Apply</a>
                  <form action="/applications/add" method="POST" style="margin:0; display:inline-flex;">
                    <input type="hidden" name="job_id" value="${escapeHtml(jobIdValue)}">
                    <input type="hidden" name="company" value="${escapeHtml(job.company || '')}">
                    <input type="hidden" name="role" value="${escapeHtml(job.title || '')}">
                    <input type="hidden" name="status" value="Saved">
                    <input type="hidden" name="return_to" value="/aggregation">
                    <button class="secondary-btn" type="submit">Save</button>
                  </form>
                </div>
              </article>`;
            }

            function renderSkeletonCards(count) {
              return Array.from({ length: count }, () => `
                <article class="job-card" aria-hidden="true">
                  <div style="display:flex; gap:0.85rem; align-items:flex-start;">
                    <div style="width:52px; height:52px; border-radius:14px; background:linear-gradient(90deg,#e5e7eb,#f3f4f6,#e5e7eb); background-size:200% 100%; animation: shimmer 1.2s infinite;"></div>
                    <div style="flex:1; min-width:0; display:grid; gap:0.55rem;">
                      <div style="width:62%; height:16px; border-radius:999px; background:linear-gradient(90deg,#e5e7eb,#f3f4f6,#e5e7eb); background-size:200% 100%; animation: shimmer 1.2s infinite;"></div>
                      <div style="width:44%; height:12px; border-radius:999px; background:linear-gradient(90deg,#e5e7eb,#f3f4f6,#e5e7eb); background-size:200% 100%; animation: shimmer 1.2s infinite;"></div>
                      <div style="width:88%; height:12px; border-radius:999px; background:linear-gradient(90deg,#e5e7eb,#f3f4f6,#e5e7eb); background-size:200% 100%; animation: shimmer 1.2s infinite;"></div>
                      <div style="display:flex; gap:0.5rem; flex-wrap:wrap; margin-top:0.4rem;">
                        <div style="width:70px; height:22px; border-radius:999px; background:#e5e7eb;"></div>
                        <div style="width:90px; height:22px; border-radius:999px; background:#e5e7eb;"></div>
                      </div>
                    </div>
                  </div>
                </article>
              `).join('');
            }

            function renderCards() {
              const exactJobs = exactJobsCache.slice();
              const relatedJobs = relatedJobsCache.slice();
              const fetchedJobs = fetchedJobsCache.slice(0, visibleFetchedCount);

              exactList.innerHTML = exactJobs.length > 0
                ? exactJobs.map(renderJobCard).join('')
                : '<div class="card" style="padding:0.9rem; grid-column:1/-1;">No exact matches yet.</div>';

              relatedList.innerHTML = relatedJobs.length > 0
                ? relatedJobs.map(renderJobCard).join('')
                : '<div class="card" style="padding:0.9rem; grid-column:1/-1;">No related matches yet.</div>';

              fetchedList.innerHTML = fetchedJobs.length > 0
                ? fetchedJobs.map(renderJobCard).join('')
                : '<div class="card" style="padding:0.9rem; grid-column:1/-1;">No fetched jobs were returned.</div>';

              const remaining = fetchedJobsCache.length - visibleFetchedCount;
              loadMoreFetchedJobsBtn.style.display = remaining > 0 ? 'inline-flex' : 'none';
              loadMoreFetchedJobsBtn.textContent = remaining > 0 ? `Load More (${remaining} remaining)` : 'Load More';

              fetchedCount.textContent = String(fetchedJobsCache.length);
              exactCount.textContent = String(exactJobsCache.length);
              relatedCount.textContent = String(relatedJobsCache.length);
              exactCountPill.textContent = `Exact Matches: ${exactJobsCache.length}`;
              relatedCountPill.textContent = `Related Matches: ${relatedJobsCache.length}`;
              allCountPill.textContent = `All Fetched Jobs: ${fetchedJobsCache.length}`;
              fetchedSummaryCopy.textContent = fetchedJobsCache.length > 0
                ? `Fetched ${fetchedJobsCache.length} jobs from live sources. Use the sections below to review exact matches, related matches, and the full fetched set.`
                : 'No jobs were fetched.';
            }

            showFetchedJobsBtn.addEventListener('click', function() {
              exactSection.style.display = 'none';
              relatedSection.style.display = 'none';
              fetchedSection.style.display = 'block';
            });

            showExactMatchesBtn.addEventListener('click', function() {
              exactSection.style.display = 'block';
              relatedSection.style.display = 'none';
              fetchedSection.style.display = 'none';
            });

            showRelatedMatchesBtn.addEventListener('click', function() {
              exactSection.style.display = 'none';
              relatedSection.style.display = 'block';
              fetchedSection.style.display = 'none';
            });

            loadMoreFetchedJobsBtn.addEventListener('click', function() {
              visibleFetchedCount += VIEW_BATCH_SIZE;
              renderCards();
            });
          })();
        