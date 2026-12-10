    (function() {
      const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
      const dataEl = document.getElementById('catalog-data');
      if (!dataEl) return;
      let catalog = [];
      try {
        catalog = JSON.parse(dataEl.textContent);
      } catch (e) {
        console.error('Error parseando catálogo:', e);
        return;
      }

      const dialog = document.getElementById('practice-detail-dialog');
      if (!dialog) return;

      const elBadgeId = document.getElementById('modal-badge-id');
      const elBadgeLevel = document.getElementById('modal-badge-level');
      const elBadgeTime = document.getElementById('modal-badge-time');
      const elTitle = document.getElementById('modal-title');
      const elMission = document.getElementById('modal-mission');
      const elScenario = document.getElementById('modal-scenario');
      const elSetup = document.getElementById('modal-setup-list');
      const elRequirements = document.getElementById('modal-requirements-list');
      const elSignals = document.getElementById('modal-signals-table');
            const elQuestions = document.getElementById('modal-questions-list');
      const elOpenSimBtn = document.getElementById('modal-open-sim-btn');
      const elFooterSimBtn = document.getElementById('modal-footer-sim-btn');
      const elDlBtn = document.getElementById('modal-dl-btn');

      function setGuideTab(name) {
        dialog.querySelectorAll('[data-guide-panel]').forEach(panel => { panel.hidden = panel.dataset.guidePanel !== name; });
        dialog.querySelectorAll('.practice-guide-tabs [data-guide-tab]').forEach(button => {
          const active = button.dataset.guideTab === name;
          button.classList.toggle('is-active', active);
          button.setAttribute('aria-selected', String(active));
        });
        dialog.querySelector('.modal-body')?.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      }

      function showPractice(id) {
        const item = catalog.find(x => x.id === String(id).padStart(2, '0') || x.id === String(id));
        if (!item) return;

        elBadgeId.textContent = 'PRÁCTICA ' + item.id;
        elBadgeLevel.textContent = item.level.toUpperCase();
        elBadgeTime.innerHTML = window.ico('clock') + item.time + ' MIN';
        elTitle.textContent = item.title;
        elMission.textContent = item.objective || item.mission || item.goal;
        elScenario.textContent = item.scenario || '';
        const terms = document.getElementById('modal-terms');
        if (terms) {
          const entries = item.terms || [];
          terms.hidden = !entries.length;
          terms.innerHTML = entries.length ? '<h4>Palabras que conviene conocer</h4><dl>' + entries.map(entry => '<div><dt>' + esc(entry.term) + '</dt><dd>' + esc(entry.definition) + '</dd></div>').join('') + '</dl>' : '';
        }
        setGuideTab('summary');
        if (window.storyboard) { window.storyboard.destroy(); window.storyboard = null; }
        window.storyboard = window.Storyboard ? window.Storyboard.mount(document.getElementById('portal-story'), item) : null;
        window.PracticeGuide.mount(document.getElementById('portal-guide'), item);

        // Setup
        elSetup.innerHTML = (item.equipment || item.setup || []).map(s => '<li>' + s + '</li>').join('');

        // Requirements
        elRequirements.innerHTML = (item.goals || item.requirements || []).map(r => '<li>' + r + '</li>').join('');

        // Signals Table
        elSignals.innerHTML = (item.signals || []).map(s => {
          const kindBadge = s.kind === 'Entrada'
            ? '<span class="signal-tag input">%I Entrada</span>'
            : '<span class="signal-tag output">%Q Salida</span>';
          return '<tr>' +
            '<td><code>' + s.address + '</code></td>' +
            '<td><strong>' + s.name + '</strong>' + (s.device ? '<small class="signal-device">' + s.device + '</small>' : '') + '</td>' +
            '<td>' + kindBadge + (s.category ? '<small class="signal-class">' + s.category + '</small>' : '') + '</td>' +
            '<td>' + (s.role || 'Señal de proceso') + (s.meaning ? '<small class="signal-meaning">' + s.meaning + '</small>' : '') + '</td>' +
          '</tr>';
        }).join('');

        // Piezas del Ladder que pide la solución (sólo los tipos)
        const elLadderMin = document.getElementById('modal-laddermin');
        if (elLadderMin) {
          elLadderMin.innerHTML = (item.ladderMin || []).map(m => '<li><strong>' + m.name + '</strong><span>' + m.para + '</span></li>').join('');
          elLadderMin.closest('.modal-section').hidden = !(item.ladderMin || []).length;
        }

        // Questions
        elQuestions.innerHTML = (item.questions || []).map(q => '<li>' + q + '</li>').join('');

        // Links
        const simUrl = '../?practica=' + encodeURIComponent(item.file);
        elOpenSimBtn.href = simUrl;
        elFooterSimBtn.href = simUrl;
        elDlBtn.href = item.file;
        elDlBtn.setAttribute('download', item.file);

        if (!dialog.open) {
          dialog.showModal();
        }
        dialog.scrollTop = 0;
        const body = dialog.querySelector('.modal-body');
        if (body) body.scrollTop = 0;

        try {
          history.replaceState(null, '', '#p' + item.id);
        } catch (_) {}
      }

      // Event delegation for opening cards
      document.getElementById('practices-grid')?.addEventListener('click', function(e) {
        // If clicking a download link or simulator direct link, let default action happen
        if (e.target.closest('.card-direct-links')) return;

        const card = e.target.closest('.practice-card');
        if (card) {
          const id = card.dataset.id;
          if (id) {
            e.preventDefault();
            showPractice(id);
          }
        }
      });

      // Keyboard support for cards (Enter or Space)
      document.getElementById('practices-grid')?.addEventListener('keydown', function(e) {
        if (e.key === 'Enter' || e.key === ' ') {
          const card = e.target.closest('.practice-card');
          if (card && e.target === card) {
            e.preventDefault();
            const id = card.dataset.id;
            if (id) showPractice(id);
          }
        }
      });

      // Close modal on click of close button, backdrop, or [data-close]
      dialog.addEventListener('click', function(e) {
        const tab = e.target.closest('[data-guide-tab]');
        if (tab) {
          e.preventDefault();
          setGuideTab(tab.dataset.guideTab);
          return;
        }
        if (e.target === dialog || e.target.closest('[data-close]')) {
          dialog.close();
          try {
            history.replaceState(null, '', window.location.pathname + window.location.search);
          } catch (_) {}
        }
      });

      // Check URL parameters or hash on initial load
      function checkUrlTarget() {
        const hash = window.location.hash;
        if (hash) {
          const match = hash.match(/#p?([0-9]{1,2})/i);
          if (match) {
            showPractice(match[1]);
            return;
          }
        }
        const params = new URLSearchParams(window.location.search);
        const p = params.get('p') || params.get('practica');
        if (p) {
          const match = p.match(/([0-9]{1,2})/);
          if (match) {
            showPractice(match[1]);
          }
        }
      }

      window.addEventListener('hashchange', checkUrlTarget);
      checkUrlTarget();
    })();
