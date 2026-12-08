/**
 * Tatvam Overseas Inc - Context-Aware FAQ Accordion (faq-context.js)
 * - Keeps all static <details> FAQs in the DOM (never shuffles) for SEO/JSON-LD parity
 * - Compact default view: shows first 3 FAQs + "Show More Questions (+X)" button
 * - Intent detection via ?q=, hash, and document.referrer -> auto-expands & badges matching FAQ
 * - Optional category filter pills when 5+ FAQs exist on the page
 */
(function () {
  'use strict';

  function getIntent() {
    const params = new URLSearchParams(window.location.search);
    const q = (params.get('q') || '').toLowerCase();
    const hash = (window.location.hash || '').toLowerCase();
    const ref = (document.referrer || '').toLowerCase();

    if (q === 'rate' || q === 'price' || q === 'bhav' || hash.includes('rate') || hash.includes('price') || hash.includes('ticker') || /price|bhav|nickel/.test(ref)) {
      return 'rate';
    }
    if (q === 'grade' || q === 'rust' || hash.includes('grade') || /202-vs-304|304-vs-316l|difference|finishes/.test(ref)) {
      return 'grade';
    }
    if (q === 'weight' || hash.includes('weight') || /calculator|weight|sizes/.test(ref)) {
      return 'weight';
    }
    if (q === 'mtc' || hash.includes('mtc') || /mtc|10204|ibr/.test(ref)) {
      return 'mtc';
    }
    return null;
  }

  function classifyFaq(text) {
    const t = text.toLowerCase();
    if (/price|rate|bhav|cost|quote|validity|nickel|payment|expensive|rupee|kg/.test(t)) return 'rate';
    if (/weight|density|formula|thickness|4x8|5x10|gauge|mtc|10204|certificate|pmi|inspection|ibr/.test(t)) return 'weight';
    if (/202|304|316|grade|rust|corrosion|magnet|finish|inconel|321|310|309/.test(t)) return 'grade';
    return 'all';
  }

  function initFaqContainer(container) {
    const items = Array.from(container.children).filter((el) => el.querySelector('details'));
    if (items.length === 0) return;

    const intent = getIntent();
    let matchedItem = null;

    items.forEach((item) => {
      const summaryText = (item.querySelector('summary')?.textContent || '').trim();
      const bodyText = (item.querySelector('details > div')?.textContent || '').trim();
      const cat = item.dataset.faqCat || classifyFaq(summaryText + ' ' + bodyText);
      item.dataset.faqCat = cat;

      if (!matchedItem && intent) {
        const isMatch =
          (intent === 'rate' && cat === 'rate') ||
          (intent === 'grade' && cat === 'grade') ||
          (intent === 'weight' && (/weight|density|formula|4x8|5x10/.test((summaryText + ' ' + bodyText).toLowerCase()))) ||
          (intent === 'mtc' && (/mtc|10204|certificate|pmi|inspection|ibr/.test((summaryText + ' ' + bodyText).toLower())));
        if (isMatch) matchedItem = item;
      }
    });

    // If an intent matched, ensure that item is visible & expanded with badge
    if (matchedItem) {
      items.forEach((el) => {
        const d = el.querySelector('details');
        if (d) d.open = el === matchedItem;
      });
      const summary = matchedItem.querySelector('summary');
      if (summary && !summary.querySelector('.toi-faq-badge')) {
        const badge = document.createElement('span');
        badge.className = 'toi-faq-badge ml-2 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 shrink-0';
        badge.textContent = 'Relevant to your search';
        const firstSpan = summary.querySelector('span');
        if (firstSpan) firstSpan.appendChild(badge);
      }
      matchedItem.classList.add('ring-2', 'ring-emerald-500/40');
    } else {
      // Expand #1 FAQ by default if none are open
      const anyOpen = items.some((el) => el.querySelector('details')?.open);
      if (!anyOpen && items[0]?.querySelector('details')) {
        items[0].querySelector('details').open = true;
      }
    }

    // Compact view: show first 3 (plus matchedItem if index >= 3), collapse rest behind Show More
    let expandedAll = items.length <= 3;
    let showMoreBtn = null;

    function applyVisibility(activeFilter) {
      let visibleCount = 0;
      let hiddenCount = 0;
      items.forEach((item, idx) => {
        const cat = item.dataset.faqCat || 'all';
        const matchesFilter =
          activeFilter === 'all' ||
          cat === activeFilter ||
          (activeFilter === 'weight' && cat === 'weight');

        if (!matchesFilter) {
          item.style.display = 'none';
          return;
        }

        if (activeFilter === 'all' && !expandedAll && idx >= 3 && item !== matchedItem) {
          item.style.display = 'none';
          hiddenCount++;
        } else {
          item.style.display = '';
          visibleCount++;
        }
      });

      if (showMoreBtn) {
        if (activeFilter === 'all' && !expandedAll && hiddenCount > 0) {
          showMoreBtn.style.display = '';
          showMoreBtn.textContent = `Show More Questions (+${hiddenCount})`;
        } else {
          showMoreBtn.style.display = 'none';
        }
      }
    }

    // Add optional filter pills for 5+ FAQs
    if (items.length >= 5) {
      const pillBar = document.createElement('div');
      pillBar.className = 'flex flex-wrap gap-2 mb-4';
      const pills = [
        { key: 'all', label: 'All' },
        { key: 'rate', label: 'Bhav & Quote' },
        { key: 'grade', label: 'Grade & Rust' },
        { key: 'weight', label: 'Weight & MTC' },
      ];
      pills.forEach((p, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = p.label;
        btn.dataset.filter = p.key;
        btn.className = i === 0
          ? 'px-3 py-1 rounded-full text-xs font-bold bg-emerald-600 text-white transition-colors cursor-pointer'
          : 'px-3 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-600 hover:bg-slate-200 transition-colors cursor-pointer';
        btn.addEventListener('click', () => {
          pillBar.querySelectorAll('button').forEach((b) => {
            const active = b === btn;
            b.className = active
              ? 'px-3 py-1 rounded-full text-xs font-bold bg-emerald-600 text-white transition-colors cursor-pointer'
              : 'px-3 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-600 hover:bg-slate-200 transition-colors cursor-pointer';
          });
          applyVisibility(p.key);
        });
        pillBar.appendChild(btn);
      });
      container.parentNode.insertBefore(pillBar, container);
    }

    if (items.length > 3) {
      showMoreBtn = document.createElement('button');
      showMoreBtn.type = 'button';
      showMoreBtn.className = 'mt-4 w-full py-2.5 px-4 rounded-xl border border-slate-200 bg-slate-50 hover:bg-emerald-50 hover:border-emerald-300 text-slate-700 hover:text-emerald-700 text-xs font-bold transition-colors cursor-pointer';
      showMoreBtn.addEventListener('click', () => {
        expandedAll = true;
        applyVisibility('all');
      });
      container.parentNode.insertBefore(showMoreBtn, container.nextSibling);
    }

    applyVisibility('all');
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('section, div').forEach((el) => {
      // Target the direct wrapper of FAQ <details> cards (must have >= 2 direct children with <details>)
      const directDetails = Array.from(el.children).filter((c) => c.querySelector(':scope > details, :scope > .group'));
      if (directDetails.length >= 2 && !el.dataset.faqInit) {
        el.dataset.faqInit = '1';
        initFaqContainer(el);
      }
    });
  });
})();
