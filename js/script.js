// ============================================================================
// TATVAM OVERSEAS INC - CORE SCRIPT (CORRECTED & CONSOLIDATED)
// ============================================================================

// Configuration
const CONFIG = {
    densities: {
        'SS 304': 7.93,
        'SS 316': 7.98,
        'SS 202': 7.80,
        'MS': 7.85,
        'Inconel': 8.44,
        'Monel': 8.80,
        'Hastelloy': 8.89
    },
    defaultDensity: 7.93
};

// 1. UTILITIES
function escapeHtml(unsafe) {
    if (!unsafe) return "";
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    };
    return String(unsafe).replace(/[&<>"']/g, m => map[m]);
}

const IMAGES = {
    sheets: [
        "assets/images/pool/sheets_prod.jpg"
    ],
    pipes: [
        "assets/images/pool/pipes.jpg"
    ],
    tubes: [
        "assets/images/pool/tubes.jpg"
    ],
    bars: [
        "assets/images/pool/bars.jpg"
    ],
    coils: [
        "assets/images/pool/coils.jpg"
    ],
    circles: [
        "assets/images/pool/ss-circles-discs.webp"
    ],
    plates: [
        "assets/images/pool/plates.jpg"
    ],
    flats: [
        "assets/images/pool/sheets_prod.jpg"
    ],
    fittings: [
        "assets/images/pool/fittings.jpg"
    ],
    flanges: [
        "assets/images/pool/flanges.jpg"
    ],
    nickel: [
        "assets/images/pool/nickel_alloy.jpg"
    ],
    general: [
        "assets/images/pool/sheets_prod.jpg"
    ]
};

function getProductImage(product) {
    if (product.image && !product.image.includes('placehold.co')) {
        return product.image;
    }

    const category = (product.category || "").toLowerCase();
    const grade = (product.grade || "").toLowerCase();

    if (category.includes('nickel') || grade.includes('inconel') || grade.includes('monel') || grade.includes('hastelloy')) return IMAGES.nickel[0];
    if (category.includes('flange')) return IMAGES.flanges[0];
    if (category.includes('fitting') || category.includes('fastener')) return IMAGES.fittings[0];
    if (category.includes('circle') || category.includes('ring') || category.includes('disc')) return IMAGES.circles[0];
    if (category.includes('pipe')) return IMAGES.pipes[0];
    if (category.includes('tube')) return IMAGES.tubes[0];
    if (category.includes('coil') || category.includes('slitting')) return IMAGES.coils[0];
    if (category.includes('plate')) return IMAGES.plates[0];
    if (category.includes('sheet') || category.includes('specialty')) return IMAGES.sheets[0];
    if (category.includes('flat') || category.includes('patti')) return IMAGES.flats[0];
    if (category.includes('bar') || category.includes('rod') || category.includes('wire')) return IMAGES.bars[0];

    return IMAGES.general[0];
}

// 2. INITIALIZATION
// Preloader with animated progress bar
(function() {
    const bar = document.getElementById('preloader-bar');
    const status = document.getElementById('preloader-status');
    if (!bar) return;

    const steps = [
        { pct: 20, label: 'Loading inventory...' },
        { pct: 45, label: 'Initialising components...' },
        { pct: 70, label: 'Preparing catalog...' },
        { pct: 90, label: 'Almost ready...' },
    ];
    let i = 0;
    const tick = setInterval(() => {
        if (i < steps.length) {
            bar.style.width = steps[i].pct + '%';
            if (status) status.textContent = steps[i].label;
            i++;
        }
    }, 280);

    window.addEventListener('load', () => {
        clearInterval(tick);
        bar.style.width = '100%';
        if (status) status.textContent = 'Welcome!';
        const preloader = document.getElementById('preloader');
        if (preloader) {
            setTimeout(() => {
                preloader.classList.add('opacity-0');
                setTimeout(() => preloader.style.display = 'none', 700);
            }, 300);
        }
    });
})();



document.addEventListener('DOMContentLoaded', () => {
    highlightActiveNav();

    // Hero Slider
    const slides = document.querySelectorAll('.slide');
    if (slides.length > 0) {
        let currentSlide = 0;
        setInterval(() => {
            slides[currentSlide].classList.remove('active');
            currentSlide = (currentSlide + 1) % slides.length;
            slides[currentSlide].classList.add('active');
        }, 5000);
    }

    // Render Home Content
    const homeProdGrid = document.getElementById('home-product-grid');
    if (homeProdGrid && typeof products !== 'undefined') {
        renderInventory(homeProdGrid, products.slice(0, 4));
    }
    
    const homeBlogGrid = document.getElementById('home-blog-grid');
    if (homeBlogGrid && typeof blogs !== 'undefined') {
        renderBlog(homeBlogGrid, blogs.slice(0, 3));
    }

    // Yield non-critical UI initialization to avoid long main-thread tasks during LCP
    setTimeout(() => {
        if (typeof lucide !== 'undefined') lucide.createIcons();
        if (typeof AOS !== 'undefined') AOS.init({ duration: 700, offset: 40, once: true });
        initChatWidget();
        initNewsletterInterceptor();
        initSmartSearch();
    }, 50);
});

// 3. NAVIGATION HIGHLIGHTING
function highlightActiveNav() {
    const currentPage = window.location.pathname.split("/").pop() || "index.html";
    
    document.querySelectorAll('.nav-link').forEach(link => {
        const href = link.getAttribute('href');
        if (href === currentPage) {
            link.classList.remove('text-slate-300', 'border-transparent');
            link.classList.add('text-white', 'border-emerald-500', 'font-bold');
        }
    });
    
    document.querySelectorAll('.mobile-link').forEach(link => {
        const href = link.getAttribute('href');
        if (href === currentPage) {
            link.classList.add('text-white', 'bg-slate-700', 'font-bold', 'border-l-4', 'border-emerald-500');
        }
    });
}

// ============================================================================
// 3. UNIVERSAL FLOATING WIDGET & CHAT SYSTEM (Consolidated & Premium)
// ============================================================================
class SmartFloatingWidget {
    constructor() {
        this.menuOpen = false;
        this.chatOpen = false;
        this.messages = [];
        this.init();
    }
    
    init() {
        if (document.getElementById('floating-widgets')) return;
        this.createWidgetDOM();
        this.loadQuickReplies();
        
        const chatForm = document.getElementById('chat-form');
        if (chatForm) {
            chatForm.addEventListener('submit', (e) => {
                e.preventDefault();
                const input = document.getElementById('chat-input');
                if (input && input.value.trim()) {
                    this.sendMessage(input.value);
                    input.value = '';
                }
            });
        }
        
        // Show notification badge on chat after 10s
        setTimeout(() => this.showWelcomeNotification(), 10000);
    }
    
    createWidgetDOM() {
        const container = document.createElement('div');
        container.id = 'floating-widgets';
        container.className = 'fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-50 flex flex-col gap-3 items-end font-sans';
        
        // Chat Window
        const chatWindow = document.createElement('div');
        chatWindow.id = 'chat-window';
        chatWindow.className = 'flex-col bg-white rounded-2xl shadow-2xl border border-slate-200 w-[calc(100vw-2rem)] sm:w-80 max-w-sm h-[65vh] sm:h-[480px] mb-2 overflow-hidden transition-all duration-300 origin-bottom-right scale-95 opacity-0';
        chatWindow.style.display = 'none';
        chatWindow.innerHTML = `
            <!-- Chat Header -->
            <div class="bg-gradient-to-r from-emerald-600 to-emerald-500 text-white p-4 flex justify-between items-center shrink-0">
                <div class="flex items-center gap-3">
                    <div class="w-8 h-8 bg-white rounded-full flex items-center justify-center text-emerald-600 font-bold">T</div>
                    <div>
                        <h4 class="font-bold text-xs leading-tight">Tatvam Assistant</h4>
                        <p class="text-[9px] text-emerald-100">Quote within 2-4 working hours (Mon-Sat, 9 AM-7 PM IST)</p>
                    </div>
                </div>
                <button id="chat-close-btn" class="text-white/80 hover:text-white">
                    <i data-lucide="x" class="w-4 h-4"></i>
                </button>
            </div>
            <!-- Chat Messages -->
            <div id="chat-messages" class="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50"></div>
            <!-- Quick Replies -->
            <div id="quick-replies" class="p-2 border-t border-slate-200 bg-white overflow-x-auto shrink-0 no-scrollbar">
                <div class="flex gap-1.5 min-w-max"></div>
            </div>
            <!-- Input Form -->
            <div class="p-3 border-t border-slate-200 bg-white shrink-0">
                <form id="chat-form" class="flex gap-2">
                    <input type="text" id="chat-input" placeholder="Ask about grades, stock..." 
                           class="flex-1 border border-slate-200 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-emerald-500 bg-slate-50">
                    <button type="submit" class="bg-emerald-600 text-white px-3 py-2 rounded-lg hover:bg-emerald-500 transition-colors flex items-center justify-center">
                        <i data-lucide="send" class="w-3.5 h-3.5"></i>
                    </button>
                </form>
            </div>
            <!-- AI Disclaimer -->
            <div class="px-3 py-1.5 bg-slate-100 border-t border-slate-200 text-center shrink-0">
                <p class="text-[9.5px] text-slate-500 font-medium">⚠️ AI Assistant can make mistakes. Please verify critical technical specs with our sales team.</p>
            </div>
        `;
        container.appendChild(chatWindow);
        
        // Single AI Assistant Toggle Button (opens chat directly)
        const toggleBtn = document.createElement('button');
        toggleBtn.id = 'chat-toggle';
        toggleBtn.className = 'bg-emerald-600 text-white rounded-full shadow-2xl hover:scale-105 transition-transform flex items-center gap-2.5 px-5 py-3.5 border-2 border-white ring-2 ring-emerald-100';
        toggleBtn.style.backgroundColor = '#047857';
        toggleBtn.setAttribute('aria-label', 'AI Assistant');
        toggleBtn.innerHTML = `
            <i data-lucide="message-square" class="w-5 h-5 shrink-0"></i>
            <span class="text-sm font-bold tracking-wide relative">
                AI Assistant
                <span id="chat-badge" class="hidden absolute -top-2.5 -right-3 bg-red-500 text-white text-[8px] font-bold w-4 h-4 rounded-full flex items-center justify-center">1</span>
            </span>
        `;
        container.appendChild(toggleBtn);
        
        document.body.appendChild(container);
        
        // Button listeners — toggle button directly opens chat
        toggleBtn.addEventListener('click', () => this.toggleChat());
        document.getElementById('chat-close-btn').addEventListener('click', () => this.toggleChat(false));
        
        if (typeof lucide !== 'undefined') lucide.createIcons();
    }
    
    
    toggleChat(show) {
        this.chatOpen = show !== undefined ? show : !this.chatOpen;
        const chatWindow = document.getElementById('chat-window');
        const badge = document.getElementById('chat-badge');
        
        if (this.chatOpen) {
            if (badge) badge.classList.add('hidden');
            chatWindow.style.display = 'flex';
            setTimeout(() => {
                chatWindow.classList.remove('scale-95', 'opacity-0');
                chatWindow.classList.add('scale-100', 'opacity-100');
            }, 10);
            
            if (this.messages.length === 0) {
                setTimeout(() => {
                    this.addBotMessage("👋 Hello! I'm your Tatvam AI Assistant. I can recommend grades, check stock guidelines, or connect you with sales.\n\n⚠️ *Note: AI suggestions are for guidance — please confirm critical material specs with our engineering team!*");
                }, 400);
            }
            // Scroll to bottom after opening
            setTimeout(() => {
                const msgs = document.getElementById('chat-messages');
                if (msgs) msgs.scrollTop = msgs.scrollHeight;
            }, 450);
        } else {
            chatWindow.classList.remove('scale-100', 'opacity-100');
            chatWindow.classList.add('scale-95', 'opacity-0');
            setTimeout(() => { chatWindow.style.display = 'none'; }, 300);
        }
    }
    
    showWelcomeNotification() {
        if (this.chatOpen) return;
        const badge = document.getElementById('chat-badge');
        if (badge) badge.classList.remove('hidden');
        
        // Pulse toggle button
        const toggle = document.getElementById('chat-toggle');
        if (toggle) {
            toggle.classList.add('animate-pulse');
            setTimeout(() => toggle.classList.remove('animate-pulse'), 3000);
        }
    }
    
    loadQuickReplies() {
        const replies = [
            { text: '💰 Get Price Quote', action: 'price' },
            { text: '📦 Check Stock', action: 'stock' },
            { text: '📞 Call Me Back', action: 'callback' },
            { text: '📧 Email Sales', action: 'email' }
        ];
        
        const container = document.querySelector('#quick-replies .flex');
        if (container) {
            container.innerHTML = replies.map(r => `
                <button type="button" class="quick-reply-btn bg-slate-100 border border-slate-200 text-slate-700 text-[10px] font-bold px-3 py-1.5 rounded-full hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-300 transition-all whitespace-nowrap">
                    ${r.text}
                </button>
            `).join('');
            
            // Event delegation
            container.querySelectorAll('button').forEach((btn, idx) => {
                btn.addEventListener('click', () => this.handleQuickReply(replies[idx].action));
            });
        }
    }
    
    sendMessage(text) {
        this.addUserMessage(text);
        
        // Show realistic typing animation
        this.showTypingIndicator();
        
        setTimeout(() => {
            this.hideTypingIndicator();
            const response = this.generateResponse(text);
            this.addBotMessage(response);
        }, 1100);
    }
    
    showTypingIndicator() {
        const container = document.getElementById('chat-messages');
        if (!container) return;
        
        // Prevent duplicates
        if (document.getElementById('chat-typing-indicator')) return;
        
        const indicator = document.createElement('div');
        indicator.id = 'chat-typing-indicator';
        indicator.className = 'flex justify-start';
        indicator.innerHTML = `
            <div class="bg-white border border-slate-200 rounded-2xl rounded-bl-none px-4 py-3 shadow-sm max-w-[70px] flex items-center justify-center gap-1.5">
                <span class="w-1.5 h-1.5 bg-emerald-600 rounded-full animate-bounce" style="animation-duration: 0.8s; animation-delay: 0.1s"></span>
                <span class="w-1.5 h-1.5 bg-emerald-600 rounded-full animate-bounce" style="animation-duration: 0.8s; animation-delay: 0.2s"></span>
                <span class="w-1.5 h-1.5 bg-emerald-600 rounded-full animate-bounce" style="animation-duration: 0.8s; animation-delay: 0.3s"></span>
            </div>
        `;
        container.appendChild(indicator);
        container.scrollTop = container.scrollHeight;
    }
    
    hideTypingIndicator() {
        const indicator = document.getElementById('chat-typing-indicator');
        if (indicator) {
            indicator.remove();
        }
    }

    addUserMessage(text) {
        this.messages.push({ type: 'user', text, time: new Date() });
        this.renderMessages();
    }
    
    addBotMessage(text) {
        this.messages.push({ type: 'bot', text, time: new Date() });
        this.renderMessages();
    }
    
    renderMessages() {
        const container = document.getElementById('chat-messages');
        if (!container) return;
        
        container.innerHTML = this.messages.map(m => {
            // Simple markdown-style formatter: **bold** and *italic*
            let formattedText = m.text
                .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                .replace(/\*(.*?)\*/g, '<em>$1</em>')
                .replace(/\n/g, '<br>');
            
            return `
                <div class="flex ${m.type === 'user' ? 'justify-end' : 'justify-start'}">
                    <div class="max-w-[85%] ${m.type === 'user' ? 'bg-emerald-600 text-white rounded-br-none' : 'bg-white border border-slate-200 text-slate-800 rounded-bl-none'} rounded-2xl px-3.5 py-2.5 shadow-sm text-[11px] leading-relaxed">
                        <p>${formattedText}</p>
                        <span class="text-[8px] ${m.type === 'user' ? 'text-emerald-100' : 'text-slate-400'} block mt-1.5 text-right">
                            ${m.time.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                        </span>
                    </div>
                </div>
            `;
        }).join('');
        
        container.scrollTop = container.scrollHeight;
    }
    
    generateResponse(input) {
        const lower = input.toLowerCase().trim();
        
        // Check for phone number or email capture first
        const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
        const phoneRegex = /(\+?\d{1,4}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/g;
        const hasEmail = emailRegex.test(lower);
        const hasPhone = phoneRegex.test(lower);
        
        if (hasEmail || hasPhone) {
            return `Thank you for sharing your contact details! 📝 I will forward them immediately to Mr. Kapil Jain and Mr. Tatva Jain in our Sales Department. They will connect with you via email/phone shortly to discuss your requirements.`;
        }

        // Greetings
        if (/^(hi|hello|hey|g'day|yo|hola|greetings|good\s*morning|good\s*afternoon|good\s*evening)/i.test(lower)) {
            return `👋 Hello! Welcome to **Tatvam Overseas Inc**.\n\nI am your virtual metals assistant. I can help you with:\n• Grades & technical specs (e.g., SS 304, SS 316, Inconel 625)\n• Warehouse stock & delivery timelines\n• MTC certifications & verification\n• Fast price quotes\n\nWhat can I help you find today?`;
        }

        // Specific grade responses
        if (lower.includes('304')) {
            return `🧬 **SS 304 / 304L (UNS S30400 / S30403)**:\nOur most popular austenitic stainless steel. Excellent corrosion resistance, formability, and weldability.\n• **Stocked Forms**: Sheets, Plates, Seamless Pipes, Tubes, Round Bars, and Coils.\n• **Applications**: Food processing, dairy, chemical tanks, and domestic appliances.\n\n*Would you like a quote or size chart for SS 304?*`;
        }
        if (lower.includes('316')) {
            return `🧬 **SS 316 / 316L (UNS S31600 / S31603)**:\nPremium Marine Grade. The addition of 2-3% Molybdenum increases resistance to chlorides (salts) and pitting.\n• **Stocked Forms**: Marine Plates, Seamless Pipes, Instrumentation Tubes, Round/Hex Bars, Flanges.\n• **Applications**: Pharmaceutical equipment, chemical processing, marine structures, and oil/gas.\n\n*Would you like a quote or size chart for SS 316?*`;
        }
        if (lower.includes('202') || lower.includes('201')) {
            return `🧬 **SS 202 / SS 201**:\nChromium-nickel-manganese alloy. A cost-effective alternative to SS 304 for moderate environments.\n• **Stocked Forms**: Decorative sheets, flats, rods, and coils.\n• **Applications**: Architectural trims, handrails, indoor fabrication, and kitchenware.\n\n*Would you like a quote or size chart for SS 202?*`;
        }
        if (lower.includes('904l') || lower.includes('904')) {
            return `🧬 **SS 904L (UNS N08904)**:\nSuper-austenitic stainless steel with low carbon and high alloy. Superior resistance to sulfuric, phosphoric, and acetic acids.\n• **Stocked Forms**: Plates, seamless tubes, and round bars.\n• **Applications**: Acid processing plants, heat exchangers, and seawater equipment.`;
        }
        if (lower.includes('2205') || lower.includes('duplex')) {
            return `🧬 **Duplex 2205 (UNS S32205 / S31803)**:\nA nitrogen-enhanced duplex stainless steel. Offers double the yield strength of standard austenitic grades and high resistance to stress corrosion cracking.\n• **Stocked Forms**: Plates, pipes, fittings, and flanges.\n• **Applications**: Oil & gas piping, chemical cargo tanks, and flue gas scrubbers.`;
        }
        if (lower.includes('625') || lower.includes('inconel 625')) {
            return `🚀 **Inconel 625 (UNS N06625)**:\nA nickel-chromium-molybdenum alloy. Renowned for its high strength, temperature resistance, and outstanding corrosion/oxidation resistance.\n• **Stocked Forms**: Seamless pipes, heat exchanger tubes, plates, round bars.\n• **Applications**: Exhaust systems, chemical processing, offshore oil & gas, marine engineering.`;
        }
        if (lower.includes('monel')) {
            return `🚀 **Monel 400 (UNS N04400)**:\nA nickel-copper alloy with high strength and excellent resistance to marine environments, hydrofluoric acid, and alkalis.\n• **Stocked Forms**: Round bars, pipes, and plates.\n• **Applications**: Marine fixtures, chemical valves, and electrical components.`;
        }
        if (lower.includes('hastelloy')) {
            return `🚀 **Hastelloy C276 (UNS N10276)**:\nA nickel-molybdenum-chromium alloy. Outstanding resistance to pitting, crevice corrosion, and strong reducing/oxidizing agents.\n• **Stocked Forms**: Plates, seamless tubes, round bars, and fittings.\n• **Applications**: Pollution control stack liners, chemical scrubbers, and pharmaceutical equipment.`;
        }
        if (lower.includes('p11') || lower.includes('p22') || lower.includes('p91') || lower.includes('chrome-moly') || lower.includes('alloy steel')) {
            return `⚙️ **Alloy Steel (ASTM A335 P11 / P22 / P91)**:\nChrome-Molybdenum alloy pipes engineered for high-temperature and high-pressure steam service.\n• **Stocked Forms**: Schedule seamless pipes, butt-weld fittings, and high-pressure forged flanges.\n• **Applications**: Power generation plants, boiler pipes, petroleum refineries.`;
        }
        if (lower.includes('grade') || lower.includes('product') || lower.includes('range') || lower.includes('sell') || lower.includes('stockist')) {
            return `📦 **Our Full Product Range**:\nWe stock and export a wide variety of materials:\n\n• **Stainless Steel**: SS 304, 304L, 316, 316L, 321, 310S, 317L, 904L, Duplex 2205, Super Duplex 2507.\n• **Nickel Alloys**: Inconel 600/625/718, Monel 400/K500, Hastelloy C276/B2, Alloy 20.\n• **Carbon & Alloy Steel**: ASTM A106 Gr. B, A335 P11/P22/P91, Low Temp A333 Gr. 6.\n\n• **Available Forms**: Sheets, plates, coils, slitting coils, seamless & welded pipes, instrumentation tubes, round/flat bars, flanges, and fittings.\n\n*Which material or form can we assist you with?*`;
        }

        // Pricing / quotes
        if (lower.includes('price') || lower.includes('cost') || lower.includes('rate') || lower.includes('quote') || lower.includes('quotation')) {
            return `💰 **Get a Fast Quotation**:\nPrices fluctuate daily based on LME raw metal rates (nickel, molybdenum, chrome). To get an accurate quote within 2-4 working hours (Mon-Sat, 9 AM-7 PM IST), please let me know:\n\n1. **Material Grade** (e.g., SS 316L)\n2. **Product Form** (e.g., Seamless Pipe)\n3. **Dimensions** (e.g., 2" NB, Sch 40)\n4. **Quantity** (e.g., 500 Meters)\n\nAlternatively, you can submit your RFQ sheet on our [Contact page](/contact) or WhatsApp it to +91 99303 01181.`;
        }

        // Stock availability
        if (lower.includes('stock') || lower.includes('availab') || lower.includes('ready') || lower.includes('warehouse')) {
            return `🏢 **Ready Stock in Mumbai**:\nWe maintain approx. **700 tons** of traceable inventory at our Mumbai warehouse facilities.\n\n• **Processing**: Custom cutting, shearing, slitting, and mirror-polishing arranged on request.\n• **Dispatch**: Pan-India delivery through trusted transport partners. Dispatch time depends on destination, shipping mode and working days.\n\nWhat size/grade and quantity do you need to check?`;
        }

        // Delivery / shipping
        if (lower.includes('delivery') || lower.includes('ship') || lower.includes('transit') || lower.includes('lead time') || lower.includes('time')) {
            return `📦 **Delivery & Logistics Timelines**:\n• **Pan-India Delivery**: Reliable transport partners across India.\n• **Maharashtra / Mumbai Region**: Regular transit routes.\n• **Global Exports**: End-to-end documentation, seaworthy packing, and shipping worldwide under CIF, FOB, CFR terms.`;
        }

        // MTC / Certification / Third Party Inspection
        if (lower.includes('certificate') || lower.includes('mtc') || lower.includes('tc') || lower.includes('test') || lower.includes('tpi') || lower.includes('inspect') || lower.includes('trace')) {
            return `✅ **MTC & Certification Traceability**:\n• Material is supplied with EN 10204 3.1 Mill Test Certificates showing heat number and chemical analysis.\n• PMI and dimensional checks arranged before dispatch as required.\n• PMI testing and third-party inspection can be arranged on request.\n• Need to verify an MTC? Visit our [MTC Verification page](/mtc)!`;
        }

        // Contact info / WhatsApp / address
        if (lower.includes('phone') || lower.includes('number') || lower.includes('whatsapp') || lower.includes('call') || lower.includes('contact') || lower.includes('address') || lower.includes('location') || lower.includes('office') || lower.includes('email') || lower.includes('write')) {
            return `📞 **Contact Our Sales Desk**:\n\n• **Main Phone / WhatsApp**: [+91 99303 01181](tel:+919930301181)\n• **Mr. Kamlesh Jain**: [+91 98195 90580](tel:+919819590580)\n• **Mr. Kapil Jain**: [+91 99303 01181](tel:+919930301181)\n• **Mr. Tatva Jain**: [+91 90828 34775](tel:+919082834775)\n\n• **Trading Office**: 39/41, Kamal Building, 1st Kumbharwada Lane, Near Round Temple, Bhandari Street, Kalbadevi, Mumbai - 400004.\n• **Registered Office**: 61, Jamnadas Building, Shop No. 5 & 6, 10th Khetwadi Back Road, Girgaon, Mumbai - 400004.\n• **Email**: sales@tatvamoverseasinc.com\n\n*Click any phone number above to call, or message us on WhatsApp!*`;
        }

        // Calculator
        if (lower.includes('calc') || lower.includes('weight') || lower.includes('formula') || lower.includes('density') || lower.includes('thick')) {
            return `🧮 **Weight Calculator**:\nYou can calculate the weight of sheets, plates, seamless pipes, and round bars instantly!\n\nSimply go to our [Inventory Page](/products), click on any product card, and use the **Smart Calculator** tab. It uses exact material densities (e.g. 7.93 for SS 304, 8.44 for Inconel) to give you accurate weights.`;
        }

        // General info
        if (lower.includes('about') || lower.includes('who are you') || lower.includes('firm') || lower.includes('history') || lower.includes('proprietor') || lower.includes('established') || lower.includes('iso')) {
            const expYears = new Date().getFullYear() - 1992;
            return `🏢 **About Tatvam Overseas Inc**:\nEstablished in **1992** (formerly Nagmani Metal), we are a stockist, dealer & supplier of stainless steel and alloy piping systems.\n\nSupplying industry since 1992 for over **${expYears} years** with statutory registrations and Mill Test Certificates.`;
        }

        // Thanks
        if (lower.includes('thank') || lower.includes('thanks') || lower.includes('ok') || lower.includes('okay') || lower.includes('great') || lower.includes('clear')) {
            return `👍 You are very welcome! If you need specific steel dimensions, pricing, or custom dispatch, please feel free to drop an inquiry on our contact form or contact us via WhatsApp.\n\nIs there anything else I can assist you with?`;
        }

        return `Thank you for your message. 📝\n\nTo help you best, could you please specify:\n1. **Material Grade** (e.g., SS 304, SS 316)\n2. **Product Form** (e.g., Sheet, Seamless Pipe)\n3. **Dimensions / Sizes**\n\nOr contact our sales desk directly at +91 99303 01181 or email sales@tatvamoverseasinc.com.`;
    }
    
    handleQuickReply(action) {
        switch(action) {
            case 'price':
                this.sendMessage('I need a price quote');
                break;
            case 'stock':
                this.sendMessage('Do you have this in stock?');
                break;
            case 'callback':
                window.location.href = '/contact';
                break;
            case 'email':
                window.location.href = 'mailto:sales@tatvamoverseasinc.com';
                break;
        }
    }
}

function initChatWidget() {
    window.floatingWidget = new SmartFloatingWidget();
}

// 5. RENDER HELPERS
function renderInventory(container, data) {
    if (!container || !data) return;
    
    container.innerHTML = data.map(p => `
        <div class="bg-white rounded-xl border hover:border-emerald-500 hover:shadow-lg transition-all cursor-pointer overflow-hidden" onclick="openProductModal('${p.id}')">
            <div class="h-48 bg-slate-100 relative">
                <img src="${getProductImage(p)}" class="w-full h-full object-cover" loading="lazy" alt="${escapeHtml(p.grade)}">
                <div class="absolute top-3 left-3 bg-slate-900/90 text-white text-xs font-bold px-2 py-1 rounded">${escapeHtml(p.category)}</div>
            </div>
            <div class="p-5">
                <h3 class="text-lg font-bold text-slate-900 mb-2">${escapeHtml(p.grade)}</h3>
                <p class="text-sm text-slate-500 line-clamp-2 mb-4">${escapeHtml(p.description)}</p>
                <div class="flex justify-between items-center text-xs font-bold text-emerald-600 uppercase">
                    View Specs <i data-lucide="arrow-right" class="w-4 h-4"></i>
                </div>
            </div>
        </div>
    `).join('');
    
    if (typeof lucide !== 'undefined') lucide.createIcons();
}

function renderBlog(container, data) {
    if (!container || !data) return;
    
    container.innerHTML = data.map(b => `
        <article class="bg-white rounded-xl border hover:shadow-lg transition-all cursor-pointer overflow-hidden" onclick="openBlogModal('${b.id}')">
            <div class="h-48 relative">
                <img src="${b.image}" class="w-full h-full object-cover" loading="lazy" alt="${escapeHtml(b.title)}">
                <span class="absolute top-3 right-3 bg-white/90 px-2 py-1 rounded text-xs font-bold text-emerald-700">${escapeHtml(b.category)}</span>
            </div>
            <div class="p-5">
                <div class="text-xs text-slate-400 mb-2">${escapeHtml(b.date)}</div>
                <h3 class="text-lg font-bold text-slate-900 mb-2 line-clamp-2">${escapeHtml(b.title)}</h3>
                <p class="text-sm text-slate-500 line-clamp-3">${escapeHtml(b.snippet)}</p>
            </div>
        </article>
    `).join('');
    
    if (typeof lucide !== 'undefined') lucide.createIcons();
}

// 6. MODAL SYSTEM WITH CALCULATOR
// ============================================================================
// 5. UPGRADED SMART CALCULATOR (Inside Modal)
// ============================================================================

let currentDensity = 7.93; // Default
let currentCalcMode = 'sheet'; // Default

function openProductModal(id) {
    if (typeof products === 'undefined') return;
    const p = products.find(prod => prod.id === id);
    if (!p) return;
    
    // 1. Get Density (Auto-detect from data)
    // Checks p.phys.Density -> "7.93 g/cm3" -> extracts 7.93
    const densityStr = p.phys?.Density || "7.85";
    currentDensity = parseFloat(densityStr.match(/[\d\.]+/)?.[0] || 7.85);

    // 2. Determine which calculator tabs are relevant for this product
    const cat = (p.category || '').toLowerCase();
    const forms = (p.forms || []).map(f => f.toLowerCase());

    // Map category → calc mode, defaulting to 'sheet'
    let relevantModes = [];
    if (cat.includes('pipe') || cat.includes('tube') ||
        forms.some(f => f.includes('pipe') || f.includes('tube'))) {
        relevantModes.push('pipe');
    }
    if (cat.includes('bar') || cat.includes('rod') || cat.includes('wire') ||
        forms.some(f => f.includes('bar') || f.includes('rod') || f.includes('wire'))) {
        relevantModes.push('bar');
    }
    if (cat.includes('coil') || cat.includes('slitting') ||
        forms.some(f => f.includes('coil') || f.includes('strip'))) {
        relevantModes.push('coil');
    }
    // Sheets/Plates/Circles/Flats/Flanges/Fittings/everything else → sheet calc
    if (relevantModes.length === 0 || cat.includes('sheet') || cat.includes('plate') ||
        cat.includes('circle') || cat.includes('flat') || cat.includes('flange') ||
        cat.includes('fitting') || cat.includes('specialty')) {
        if (!relevantModes.includes('sheet')) relevantModes.unshift('sheet');
    }

    currentCalcMode = relevantModes[0]; // default to first relevant tab

    const modal = document.getElementById('common-modal');
    const body = document.getElementById('modal-body');
    
    // 3. Generate Specs & Chem HTML
    const chemRows = p.chem ? Object.entries(p.chem).map(([k,v]) => 
        `<div class="flex justify-between border-b border-slate-100 py-1 text-xs"><span class="font-bold text-slate-700">${k}</span><span class="text-slate-600 text-right">${v}</span></div>`
    ).join('') : '<span class="text-xs text-slate-400">Contact for details</span>';

    const physRows = p.phys ? Object.entries(p.phys).map(([k,v]) =>
        `<div class="flex justify-between border-b border-slate-100 py-1 text-xs"><span class="font-bold text-slate-700">${k}</span><span class="text-slate-600 text-right">${v}</span></div>`
    ).join('') : '';

    const applicationsHtml = (p.applications && p.applications.length > 0) ? `
        <div>
            <h4 class="font-bold text-slate-900 mb-2 text-xs uppercase tracking-wider border-b border-slate-200 pb-1">Key Applications</h4>
            <div class="flex flex-wrap gap-1.5 pt-1">
                ${p.applications.map(app => `<span class="bg-slate-100 text-slate-700 text-[11px] font-medium px-2 py-0.5 rounded border border-slate-200">${app}</span>`).join('')}
            </div>
        </div>
    ` : '';

    const industriesHtml = (p.industries && p.industries.length > 0) ? `
        <div>
            <h4 class="font-bold text-slate-900 mb-2 text-xs uppercase tracking-wider border-b border-slate-200 pb-1">Industries Served</h4>
            <div class="flex flex-wrap gap-1.5 pt-1">
                ${p.industries.map(ind => `<span class="bg-emerald-50 text-emerald-800 text-[11px] font-semibold px-2 py-0.5 rounded border border-emerald-200">${ind}</span>`).join('')}
            </div>
        </div>
    ` : '';

    const highlightsHtml = (p.pros || p.cons) ? `
        <div class="bg-slate-50 p-3 rounded-lg border border-slate-200 space-y-1.5 text-xs">
            ${p.pros ? `<div class="text-emerald-700"><span class="font-bold">✓ Advantages:</span> ${p.pros}</div>` : ''}
            ${p.cons ? `<div class="text-slate-500"><span class="font-bold">ℹ Note:</span> ${p.cons}</div>` : ''}
        </div>
    ` : '';

    // 4. Modal HTML
    body.innerHTML = `
        <div class="grid md:grid-cols-2 gap-0 h-full">
            <div class="p-6 bg-slate-50/50 flex flex-col border-r border-slate-100">
                <div class="relative overflow-hidden rounded-lg shadow-md mb-4 bg-white border border-slate-200">
                    <img src="${getProductImage(p)}" class="w-full h-64 object-cover" alt="${escapeHtml(p.grade)}">
                    <span class="absolute top-3 left-3 bg-slate-900/90 backdrop-blur text-white text-[10px] font-bold px-2 py-1 rounded uppercase tracking-wider">${p.category || 'Product'}</span>
                </div>
                <h2 class="text-2xl font-black text-slate-900 mb-1 leading-tight">${p.grade}</h2>
                <div class="flex flex-wrap gap-2 mb-3">
                    <span class="inline-block bg-emerald-100 text-emerald-800 text-xs font-bold px-2 py-0.5 rounded">${p.department}</span>
                    ${p.forms ? p.forms.map(f => `<span class="inline-block bg-slate-100 text-slate-600 text-[11px] font-medium px-2 py-0.5 rounded border border-slate-200">${f}</span>`).join('') : ''}
                </div>
                <p class="text-sm text-slate-600 leading-relaxed mb-6">${p.description}</p>
                ${highlightsHtml}
                <div class="flex gap-3 mt-6 pt-4 border-t border-slate-200">
                    <a href="/contact" class="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 rounded text-center transition-colors text-sm shadow-md">Request Quote</a>
                    <a href="https://wa.me/919930301181?text=Inquiry%20for%20${encodeURIComponent(p.grade)}" target="_blank" rel="noopener noreferrer" class="flex-1 bg-white border border-slate-300 text-slate-700 font-bold py-3 rounded text-center transition-colors text-sm flex items-center justify-center gap-2 hover:bg-slate-50"><i data-lucide="message-circle" class="w-4 h-4 text-green-500"></i> WhatsApp</a>
                </div>
            </div>

            <div class="p-6 overflow-y-auto max-h-[85vh] no-scrollbar space-y-5">
                <!-- Calculator CTA -->
                <div class="bg-slate-900 text-white p-4 rounded-xl shadow-lg border border-slate-700 flex items-center gap-4">
                    <div class="w-10 h-10 bg-emerald-600 rounded-xl flex items-center justify-center shrink-0">
                        <i data-lucide="calculator" class="w-5 h-5 text-white"></i>
                    </div>
                    <div class="flex-1 min-w-0">
                        <div class="font-bold text-sm text-white">Weight Calculator</div>
                        <div class="text-xs text-slate-400">Calculate exact weight for this material grade</div>
                    </div>
                    <a href="/calculator" target="_blank"
                       class="shrink-0 bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-4 py-2 rounded-lg text-xs transition-all flex items-center gap-1.5 whitespace-nowrap">
                        <i data-lucide="external-link" class="w-3.5 h-3.5"></i> Open Tool
                    </a>
                </div>

                <div class="space-y-4">
                    <div>
                        <h4 class="font-bold text-slate-900 mb-2 text-xs uppercase tracking-wider border-b border-slate-200 pb-1">Specifications & Dimensions</h4>
                        <div class="text-xs text-slate-600 grid grid-cols-1 gap-1.5 bg-white p-3 rounded-lg border border-slate-200">
                            ${p.specs?.standards ? `<div><span class="font-bold text-slate-800">Standards:</span> ${p.specs.standards.join(", ")}</div>` : ''}
                            ${p.specs?.range ? `<div><span class="font-bold text-slate-800">Size / Range:</span> ${p.specs.range}</div>` : ''}
                            ${p.specs?.thicknessRange ? `<div><span class="font-bold text-slate-800">Thickness:</span> ${p.specs.thicknessRange}</div>` : ''}
                            ${p.specs?.finish ? `<div><span class="font-bold text-slate-800">Finish:</span> ${Array.isArray(p.specs.finish) ? p.specs.finish.join(", ") : p.specs.finish}</div>` : ''}
                        </div>
                    </div>

                    <div>
                        <h4 class="font-bold text-slate-900 mb-2 text-xs uppercase tracking-wider border-b border-slate-200 pb-1">Material Composition / Coating Specs</h4>
                        <div class="space-y-1 bg-white p-3 rounded-lg border border-slate-200">${chemRows}</div>
                    </div>

                    ${physRows ? `
                    <div>
                        <h4 class="font-bold text-slate-900 mb-2 text-xs uppercase tracking-wider border-b border-slate-200 pb-1">Physical & Mechanical Properties</h4>
                        <div class="space-y-1 bg-white p-3 rounded-lg border border-slate-200">${physRows}</div>
                    </div>
                    ` : ''}

                    ${applicationsHtml}
                    ${industriesHtml}
                </div>
            </div>
        </div>
    `;
    
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    setTimeout(() => modal.classList.add('active'), 10);
    
    // Initialize the correct tab inputs immediately
    switchTab(currentCalcMode);
    lucide.createIcons();
}

// Switch Tab Logic
function switchTab(mode) {
    currentCalcMode = mode;
    const container = document.getElementById('calc-inputs');
    const formulaDisplay = document.getElementById('calc-formula');
    
    // Update Tab UI
    document.querySelectorAll('.calc-tab').forEach(btn => {
        if(btn.innerText.toLowerCase() === mode) {
            btn.className = 'calc-tab flex-1 py-1 text-xs font-bold rounded bg-emerald-600 text-white transition-all';
        } else {
            btn.className = 'calc-tab flex-1 py-1 text-xs font-bold rounded text-slate-400 hover:text-white transition-all';
        }
    });

    // Inject Inputs based on Mode
    if (mode === 'sheet') {
        container.innerHTML = `
            <div class="grid grid-cols-3 gap-2">
                <input type="number" id="c-l" placeholder="Length (mm)" class="bg-slate-800 border border-slate-600 rounded p-2 text-sm text-white w-full" oninput="runCalc()">
                <input type="number" id="c-w" placeholder="Width (mm)" class="bg-slate-800 border border-slate-600 rounded p-2 text-sm text-white w-full" oninput="runCalc()">
                <input type="number" id="c-t" placeholder="Thk (mm)" class="bg-slate-800 border border-slate-600 rounded p-2 text-sm text-white w-full" oninput="runCalc()">
            </div>
            <input type="number" id="c-qty" placeholder="Quantity (Nos)" value="1" class="bg-slate-800 border border-slate-600 rounded p-2 text-sm text-white w-full" oninput="runCalc()">
        `;
        formulaDisplay.innerText = "Weight = L × W × T × Density / 10⁶";
    } 
    else if (mode === 'pipe') {
        container.innerHTML = `
            <div class="grid grid-cols-2 gap-2">
                <input type="number" id="c-od" placeholder="Outer Dia (mm)" class="bg-slate-800 border border-slate-600 rounded p-2 text-sm text-white w-full" oninput="runCalc()">
                <input type="number" id="c-wt" placeholder="Wall Thk (mm)" class="bg-slate-800 border border-slate-600 rounded p-2 text-sm text-white w-full" oninput="runCalc()">
            </div>
            <div class="grid grid-cols-2 gap-2">
                <input type="number" id="c-l" placeholder="Length (Meter)" value="6" class="bg-slate-800 border border-slate-600 rounded p-2 text-sm text-white w-full" oninput="runCalc()">
                <input type="number" id="c-qty" placeholder="Quantity" value="1" class="bg-slate-800 border border-slate-600 rounded p-2 text-sm text-white w-full" oninput="runCalc()">
            </div>
        `;
        formulaDisplay.innerText = "Weight = (OD-WT) × WT × 0.02466 × Density Factor × L";
    } 
    else if (mode === 'bar') {
        container.innerHTML = `
            <div class="grid grid-cols-2 gap-2">
                <input type="number" id="c-dia" placeholder="Diameter (mm)" class="bg-slate-800 border border-slate-600 rounded p-2 text-sm text-white w-full" oninput="runCalc()">
                <input type="number" id="c-l" placeholder="Length (Meter)" value="1" class="bg-slate-800 border border-slate-600 rounded p-2 text-sm text-white w-full" oninput="runCalc()">
            </div>
            <input type="number" id="c-qty" placeholder="Quantity (Nos)" value="1" class="bg-slate-800 border border-slate-600 rounded p-2 text-sm text-white w-full" oninput="runCalc()">
        `;
        formulaDisplay.innerText = "Weight = Dia² × 0.000785 × Density × L";
    }
    else if (mode === 'coil') {
        container.innerHTML = `
            <div class="grid grid-cols-2 gap-2">
                <input type="number" id="c-w" placeholder="Width (mm)" class="bg-slate-800 border border-slate-600 rounded p-2 text-sm text-white w-full" oninput="runCalc()">
                <input type="number" id="c-t" placeholder="Thickness (mm)" class="bg-slate-800 border border-slate-600 rounded p-2 text-sm text-white w-full" oninput="runCalc()">
            </div>
            <input type="number" id="c-l" placeholder="Length (Meter)" class="bg-slate-800 border border-slate-600 rounded p-2 text-sm text-white w-full" oninput="runCalc()">
        `;
        formulaDisplay.innerText = "Weight = W × T × L × Density / 1000";
    }
    runCalc();
}

// Calculation Logic
const calcHistory = []; // Capped at 10 entries

function runCalc() {
    let weight = 0;
    const qty = parseFloat(document.getElementById('c-qty')?.value) || 1;
    let formula = '';
    let params = {};
    
    if (currentCalcMode === 'sheet') {
        const l = parseFloat(document.getElementById('c-l')?.value) || 0;
        const w = parseFloat(document.getElementById('c-w')?.value) || 0;
        const t = parseFloat(document.getElementById('c-t')?.value) || 0;
        // Formula: L(mm) * W(mm) * T(mm) * Density / 1,000,000
        weight = (l * w * t * currentDensity / 1000000);
        formula = `${l} × ${w} × ${t} × ${currentDensity} ÷ 1,000,000`;
        params = { length: l, width: w, thickness: t, qty, type: 'Sheet' };
    }
    else if (currentCalcMode === 'pipe') {
        const od = parseFloat(document.getElementById('c-od')?.value) || 0;
        const wt = parseFloat(document.getElementById('c-wt')?.value) || 0;
        const l = parseFloat(document.getElementById('c-l')?.value) || 0;
        if (od > wt) {
            // Factor 0.02466 is for Carbon Steel (7.85). Adjust for current density.
            const densityFactor = currentDensity / 7.85;
            weight = (od - wt) * wt * 0.02466 * densityFactor * l;
            formula = `(${od} - ${wt}) × ${wt} × 0.02466 × ${densityFactor.toFixed(4)} × ${l}`;
            params = { outerDia: od, wallThickness: wt, length: l, qty, type: 'Pipe' };
        }
    }
    else if (currentCalcMode === 'bar') {
        const dia = parseFloat(document.getElementById('c-dia')?.value) || 0;
        const l = parseFloat(document.getElementById('c-l')?.value) || 0;
        const radCm = dia / 20;
        const vol = (Math.PI * radCm * radCm) * (l * 100);
        weight = (vol * currentDensity) / 1000;
        formula = `π × (${dia}/2)² × ${l} × ${currentDensity} ÷ 10`;
        params = { diameter: dia, length: l, qty, type: 'Bar' };
    }
    else if (currentCalcMode === 'coil') {
        const w = parseFloat(document.getElementById('c-w')?.value) || 0;
        const t = parseFloat(document.getElementById('c-t')?.value) || 0;
        const l = parseFloat(document.getElementById('c-l')?.value) || 0;
        // Width(mm) * Thk(mm) * Len(m) * Density / 1000
        weight = (w * t * l * currentDensity / 1000);
        formula = `${w} × ${t} × ${l} × ${currentDensity} ÷ 1,000`;
        params = { width: w, thickness: t, length: l, qty, type: 'Coil' };
    }

    weight = weight * qty;
    const output = document.getElementById('calc-output');
    if (output) {
        output.innerText = weight > 0 ? weight.toFixed(2) + " kg" : "0.00 kg";
        
        // Remove old export button if any
        const oldBtn = document.getElementById('calc-export');
        if (oldBtn) oldBtn.remove();
        
        if (weight > 0) {
            if (calcHistory.length >= 10) calcHistory.shift();
            calcHistory.push({
                timestamp: new Date().toLocaleString(),
                params,
                weight: weight.toFixed(2),
                formula
            });
            
            const exportBtn = document.createElement('button');
            exportBtn.id = 'calc-export';
            exportBtn.className = 'mt-2 text-xs bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1 rounded transition-all block w-fit shadow-md';
            exportBtn.innerHTML = '📋 Copy Result';
            exportBtn.onclick = exportCalcResult;
            output.parentElement.appendChild(exportBtn);
        }
    }
}

function exportCalcResult() {
    const last = calcHistory[calcHistory.length - 1];
    if (!last) return;
    
    const text = `
TATVAM OVERSEAS INC - Weight Calculation
=====================================
Date: ${last.timestamp}
Type: ${last.params.type}
Formula: ${last.formula}
Result: ${last.weight} kg
Density: ${currentDensity} g/cm³

Parameters:
${JSON.stringify(last.params, null, 2)}

---
Contact: sales@tatvamoverseasinc.com | +91 99303 01181
    `.trim();
    
    navigator.clipboard.writeText(text).then(() => {
        alert('✅ Calculation copied to clipboard!');
    }).catch(() => {
        // Fallback
        const textarea = document.createElement('textarea');
        textarea.value = text;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
        alert('✅ Calculation copied!');
    });
}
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
        text: `${p.grade} ${p.description} ${p.category} ${p.department}`.toLowerCase(),
        grade: p.grade,
        category: p.category,
        image: getProductImage(p)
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
            // Fuzzy search
            const results = searchIndex
                .map(item => {
                    const score = fuzzyScore(query, item.text);
                    return { ...item, score };
                })
                .filter(item => item.score > 0.3)
                .sort((a, b) => b.score - a.score)
                .slice(0, 5);
            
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
            lucide.createIcons();
        }, 300);
    });
    
    // Close on outside click
    document.addEventListener('click', (e) => {
        if (!searchInput.contains(e.target) && !autocomplete.contains(e.target)) {
            autocomplete.classList.add('hidden');
        }
    });
}

function fuzzyScore(query, text) {
    // Simple fuzzy matching algorithm
    let score = 0;
    let queryIndex = 0;
    
    for (let i = 0; i < text.length && queryIndex < query.length; i++) {
        if (text[i] === query[queryIndex]) {
            score += 1;
            queryIndex++;
        }
    }
    
    // Boost exact substring matches
    if (text.includes(query)) score += query.length;
    
    return score / Math.max(query.length, text.length);
}

function selectSearchResult(id) {
    document.getElementById('autocomplete')?.classList.add('hidden');
    openProductModal(id);
}

// initSmartSearch is called from the main DOMContentLoaded handler above

function openBlogModal(id) {
    try {
        if (typeof blogs === 'undefined') return;
        const post = blogs.find(b => b.id === id);
        if (!post) return;
        
        const modal = document.getElementById('common-modal');
        const body = document.getElementById('modal-body');
        
        if (!modal || !body) return;
        
        // Remove old width constraints if any and apply new modal styles
        const modalContent = modal.querySelector('.modal-content');
        if (modalContent) {
            modalContent.className = 'modal-content relative w-[95%] max-w-4xl max-h-[90vh] flex flex-col bg-slate-50 rounded-2xl overflow-hidden shadow-2xl';
        }
        
        const style = typeof getCategoryStyle === 'function' ? getCategoryStyle(post.category) : {bg: 'bg-emerald-100', text: 'text-emerald-700'};
        const authorHtml = typeof blogAuthor === 'function' ? blogAuthor(post.date, post.readingTime || '5 min read') : '';
        const ctaHtml = typeof blogCTA === 'function' ? blogCTA() : '';
        const relatedHtml = typeof relatedPostsHTML === 'function' && post.relatedIds ? relatedPostsHTML(post.relatedIds) : '';

        body.className = "flex flex-col h-full overflow-y-auto no-scrollbar relative";
        
        // Generate the TOC dynamically from content structure if applicable, or just let content handle it
        
        body.innerHTML = `
            <!-- Cover Header -->
            <div class="relative h-[250px] md:h-[400px] shrink-0 w-full overflow-hidden">
                <img src="${post.coverImage || post.image}" class="absolute inset-0 w-full h-full object-cover" alt="${escapeHtml(post.title)}">
                <div class="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/60 to-transparent"></div>

                <div class="absolute bottom-0 left-0 w-full p-6 md:p-12 text-white">
                    <nav class="flex text-[10px] md:text-xs font-bold uppercase tracking-wider text-emerald-400 mb-4" aria-label="Breadcrumb">
                        <ol class="inline-flex items-center space-x-1 md:space-x-2">
                            <li class="inline-flex items-center"><a href="/blog" class="hover:text-white transition-colors flex items-center gap-1"><i data-lucide="home" class="w-3 h-3"></i> Knowledge Base</a></li>
                            <li><span class="mx-1 text-slate-500">/</span></li>
                            <li><span class="hover:text-white transition-colors cursor-pointer" onclick="closeModal(); filterBlogs('${post.category}')">${escapeHtml(post.category)}</span></li>
                        </ol>
                    </nav>
                    <h1 class="text-3xl md:text-5xl font-black mb-4 leading-tight">${escapeHtml(post.title)}</h1>
                    <div class="flex items-center gap-4 text-xs md:text-sm text-slate-300 font-medium">
                        <span class="flex items-center gap-1"><i data-lucide="calendar" class="w-4 h-4"></i> ${escapeHtml(post.date)}</span>
                        <span class="w-1 h-1 rounded-full bg-slate-500"></span>
                        <span class="flex items-center gap-1"><i data-lucide="clock" class="w-4 h-4"></i> ${escapeHtml(post.readingTime || '5 min read')}</span>
                    </div>
                </div>
            </div>

            <!-- Content Area -->
            <div class="bg-slate-50 p-6 md:p-12 flex-grow">
                <div class="max-w-3xl mx-auto">
                    ${authorHtml}
                    
                    <div class="prose prose-slate prose-emerald max-w-none 
                        prose-headings:font-black prose-headings:tracking-tight 
                        prose-h2:text-2xl md:prose-h2:text-3xl prose-h2:mt-10 prose-h2:mb-4 prose-h2:text-slate-900
                        prose-h3:text-xl md:prose-h3:text-2xl prose-h3:mt-8 prose-h3:mb-3 prose-h3:text-slate-800
                        prose-p:leading-relaxed prose-p:text-slate-600 prose-p:mb-6
                        prose-ul:my-6 prose-li:text-slate-600
                        prose-a:text-emerald-600 prose-a:font-bold prose-a:no-underline hover:prose-a:underline
                        prose-strong:text-slate-900
                        prose-table:overflow-x-auto prose-table:block md:prose-table:table prose-table:w-full prose-table:border-collapse
                        prose-th:bg-slate-900 prose-th:text-white prose-th:p-3 prose-th:text-left prose-th:text-sm
                        prose-td:p-3 prose-td:border-b prose-td:border-slate-200 prose-td:text-sm prose-td:text-slate-700
                        marker:text-emerald-500 prose-blockquote:border-l-4 prose-blockquote:border-emerald-500 prose-blockquote:bg-emerald-50/50 prose-blockquote:p-4 prose-blockquote:italic">
                        ${post.content}
                    </div>
                    
                    ${ctaHtml}
                    ${relatedHtml}
                </div>
            </div>
        `;
        
        modal.classList.remove('hidden');
        modal.classList.add('flex');
        setTimeout(() => modal.classList.add('active'), 10);
        
        if (typeof lucide !== 'undefined') lucide.createIcons();
        
    } catch (error) {
        console.error('Error opening blog modal:', error);
    }
}
function closeModal() {
const modal = document.getElementById('common-modal');
if (!modal) return;
modal.classList.remove('active');
setTimeout(() => {
    modal.classList.remove('flex');
    modal.classList.add('hidden');
}, 300);
}
// Close modal on outside click
document.getElementById('common-modal')?.addEventListener('click', (e) => {
if (e.target === document.getElementById('common-modal')) {
closeModal();
}
});
// Note: Mobile menu toggle is handled by js/components.js renderHeader()
// Fallback removed to prevent double-toggling.
// Back to top button
window.addEventListener('scroll', function() {
const backToTop = document.getElementById('backToTop');
if (backToTop) {
if (window.scrollY > 500) {
backToTop.classList.remove('opacity-0', 'pointer-events-none');
} else {
backToTop.classList.add('opacity-0', 'pointer-events-none');
}
}
});

function initNewsletterInterceptor() {
    // Newsletter form is now handled by components.js via #newsletter-form ID.
    // This function is kept as a no-op for backward compatibility.
}

// Exit intent popup removed — dark pattern, not appropriate for a B2B industrial supplier.
