// Smart Search with Autocomplete & Fuzzy Matching
function initSmartSearch() {
    const searchInput = document.getElementById('search-input');
    if (!searchInput || typeof products === 'undefined') return;
    
    // Create autocomplete container
    const autocomplete = document.createElement('div');
    autocomplete.id = 'autocomplete';
    autocomplete.className = 'absolute top-full left-0 right-0 bg-white border border-slate-300 rounded-b-lg shadow-xl z-50 max-h-96 overflow-y-auto hidden';
    searchInput.parentElement.appendChild(autocomplete);
    
    // Build search index
    const searchIndex = products.map(p => ({
        id: p.id,
        text: `${p.grade || ''} ${p.category || ''} ${p.department || ''} ${p.description || ''}`.toLowerCase(),
        gradeLower: (p.grade || '').toLowerCase(),
        categoryLower: (p.category || '').toLowerCase(),
        grade: p.grade,
        category: p.category,
        image: typeof getProductImage === 'function' ? getProductImage(p) : p.image
    }));
    
    let debounceTimer;
    searchInput.addEventListener('input', (e) => {
        clearTimeout(debounceTimer);
        const query = e.target.value.toLowerCase().trim();
        
        if (query.length < 2) {
            autocomplete.classList.add('hidden');
            return;
        }
        
        debounceTimer = setTimeout(() => {
            const results = searchIndex
                .map(item => ({ ...item, score: smartSearchScore(query, item) }))
                .filter(item => item.score >= 0.45)
                .sort((a, b) => b.score - a.score)
                .slice(0, 6);
            
            if (results.length === 0) {
                autocomplete.innerHTML = '<div class="p-4 text-slate-400 text-sm text-center">No matches found</div>';
                autocomplete.classList.remove('hidden');
                return;
            }
            
            autocomplete.innerHTML = results.map(r => `
                <div class="flex items-center gap-3 p-3 hover:bg-slate-50 cursor-pointer border-b last:border-0" 
                     onclick="selectSearchResult('${r.id}')">
                    <img src="${r.image}" class="w-12 h-12 object-cover rounded" alt="${r.grade}">
                    <div class="flex-1">
                        <div class="font-bold text-sm text-slate-900">${r.grade}</div>
                        <div class="text-xs text-slate-500">${r.category}</div>
                    </div>
                    <i data-lucide="arrow-right" class="w-4 h-4 text-slate-400"></i>
                </div>
            `).join('');
            
            autocomplete.classList.remove('hidden');
            if (typeof lucide !== 'undefined') lucide.createIcons();
        }, 200);
    });
    
    // Close on outside click
    document.addEventListener('click', (e) => {
        if (!searchInput.contains(e.target) && !autocomplete.contains(e.target)) {
            autocomplete.classList.add('hidden');
        }
    });
}

function smartSearchScore(query, item) {
    if (item.gradeLower === query) return 3.0;
    if (item.gradeLower.startsWith(query)) return 2.5;
    if (item.gradeLower.includes(query)) return 2.0;
    if (item.categoryLower.includes(query)) return 1.6;
    if (item.text.includes(query)) return 1.3;

    // Multi-word token matching (e.g. "ss 304 sheet")
    const tokens = query.split(/\s+/).filter(Boolean);
    if (tokens.length > 1) {
        let matched = 0;
        for (const tok of tokens) {
            if (item.gradeLower.includes(tok)) matched += 1.2;
            else if (item.text.includes(tok)) matched += 1.0;
        }
        const tokenScore = matched / tokens.length;
        if (tokenScore >= 0.5) return tokenScore;
    }

    // Subsequence fuzzy fallback normalized by query length (not description length)
    let matchedChars = 0;
    let qIdx = 0;
    const target = item.gradeLower || item.text;
    for (let i = 0; i < target.length && qIdx < query.length; i++) {
        if (target[i] === query[qIdx]) {
            matchedChars++;
            qIdx++;
        }
    }
    return matchedChars / query.length;
}

function selectSearchResult(id) {
    document.getElementById('autocomplete')?.classList.add('hidden');
    openProductModal(id);
}

// Initialize on page load
document.addEventListener('DOMContentLoaded', initSmartSearch);