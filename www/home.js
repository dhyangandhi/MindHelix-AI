<script/>
        
        /* theme */
        (function () {
            try {
                var saved = localStorage.getItem('mindhelix_theme') || 'dark';
                document.documentElement.setAttribute('data-theme', saved);
                if (saved === 'light') {
                    document.documentElement.classList.add('light-theme');
                }
            } catch (e) {}
        })();

        /* ====================================================================
           THEME & AUTH STATE INITIALIZATION
           ==================================================================== */
        function syncThemeIcon(theme) {
            var icon = document.getElementById('themeIcon');
            if (!icon) return;
            icon.className = theme === 'light' ? 'bx bx-moon' : 'bx bx-sun';
        }

        function toggleTheme() {
            var html = document.documentElement;
            var current = html.getAttribute('data-theme') || 'dark';
            var next = current === 'light' ? 'dark' : 'light';
            html.setAttribute('data-theme', next);
            if (next === 'light') {
                html.classList.add('light-theme');
                document.body.classList.add('light-theme');
            } else {
                html.classList.remove('light-theme');
                document.body.classList.remove('light-theme');
            }
            try {
                localStorage.setItem('mindhelix_theme', next);
            } catch (e) {}
            syncThemeIcon(next);
        }

        function isUserLoggedIn() {
            try {
                var raw = localStorage.getItem('user');
                if (!raw) return false;
                var parsed = JSON.parse(raw);
                return Boolean(parsed && (parsed.email || parsed.username || parsed.id || parsed.name));
            } catch (e) {
                return false;
            }
        }

        function updateAuthActionButtons() {
            var loginBtn = document.getElementById('navLoginBtn');
            var registerBtn = document.getElementById('navRegisterBtn');
            var accountLoginBtn = document.getElementById('navAccountLoginBtn');
            var mobileLogin = document.getElementById('mobileLoginBtn');
            var mobileReg = document.getElementById('mobileRegisterBtn');
            var mobileAccountLogin = document.getElementById('mobileAccountLoginBtn');

            if (loginBtn) {
                loginBtn.style.display = '';
                if (isUserLoggedIn()) loginBtn.title = 'Sign In or Switch Account';
                else loginBtn.removeAttribute('title');
            }
            if (registerBtn) registerBtn.style.display = '';
            if (accountLoginBtn) accountLoginBtn.style.display = 'none';

            if (mobileLogin) mobileLogin.style.display = '';
            if (mobileReg) mobileReg.style.display = '';
            if (mobileAccountLogin) mobileAccountLogin.style.display = 'none';
        }

        async function syncAuthButtons() {
            updateAuthActionButtons();
            var isAdmin = false;
            try {
                var res = await fetch('/api/auth/me', { credentials: 'same-origin' });
                if (res.ok) {
                    var info = await res.json();
                    if (info && info.authenticated && info.user) {
                        isAdmin = Boolean(info.isAdmin);
                        try { localStorage.setItem('user', JSON.stringify(info.user)); } catch (e) {}
                    } else if (info && info.authenticated === false) {
                        isAdmin = false;
                    }
                }
            } catch (e) {}

            document.querySelectorAll('[data-admin-only="true"]').forEach(function (el) {
                el.style.display = isAdmin ? '' : 'none';
            });

            updateAuthActionButtons();
        }

        /* ====================================================================
           TRIAL ACCESS HANDLER & LOGIN MODAL
           ==================================================================== */
        function showHomeLoginModal() {
            var modal = document.getElementById('homeLoginModal');
            if (modal) modal.classList.add('open');
        }

        function closeHomeLoginModal() {
            var modal = document.getElementById('homeLoginModal');
            if (modal) modal.classList.remove('open');
        }

        function handleTryAiClick(event) {
            if (event) event.preventDefault();
            if (isUserLoggedIn()) {
                window.location.href = '/ai';
                return;
            }
            try {
                var expired = localStorage.getItem('ai_trial_expired');
                var deadline = parseInt(localStorage.getItem('ai_trial_deadline') || '0', 10);
                if (expired === 'true' || (deadline > 0 && Date.now() >= deadline)) {
                    showHomeLoginModal();
                    return;
                }
            } catch (e) {}
            window.location.href = '/ai?trial=active';
        }

        /* ====================================================================
           NAVBAR MINIMIZE & MOBILE DRAWER
           ==================================================================== */
        function toggleNavbarMinimize() {
            var navbar = document.getElementById('navbar');
            var icon = document.getElementById('navbarMinimizeIcon');
            if (!navbar) return;
            var minimized = navbar.classList.toggle('navbar-minimized');
            if (icon) {
                icon.className = minimized ? 'fa-solid fa-caret-down' : 'fa-solid fa-caret-up';
            }
        }

        function toggleMobileDrawer() {
            var drawer = document.getElementById('mobileNavDrawer');
            var btn = document.getElementById('mobileMenuBtn');
            var icon = document.getElementById('mobileMenuIcon');
            if (!drawer) return;
            var open = drawer.classList.toggle('open');
            drawer.setAttribute('aria-hidden', String(!open));
            if (btn) btn.setAttribute('aria-expanded', String(open));
            if (icon) icon.className = open ? 'bx bx-x' : 'bx bx-menu';
        }

        function closeMobileDrawer() {
            var drawer = document.getElementById('mobileNavDrawer');
            var btn = document.getElementById('mobileMenuBtn');
            var icon = document.getElementById('mobileMenuIcon');
            if (!drawer) return;
            drawer.classList.remove('open');
            drawer.setAttribute('aria-hidden', 'true');
            if (btn) btn.setAttribute('aria-expanded', 'false');
            if (icon) icon.className = 'bx bx-menu';
        }

        function scrollToTop() {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }

        /* ====================================================================
           HERO WORKBENCH TABS
           ==================================================================== */
        var workbenchUserInteracted = false;

        function switchWorkbenchTab(btn, mode, isAuto) {
            if (!isAuto) workbenchUserInteracted = true;
            document.querySelectorAll('.wb-tab').forEach(function (t) {
                t.classList.toggle('active', t.getAttribute('data-wb') === mode);
            });
            var map = { chat: 'wbPanelChat', sandbox: 'wbPanelSandbox', firewall: 'wbPanelFirewall' };
            Object.keys(map).forEach(function (key) {
                var panel = document.getElementById(map[key]);
                if (panel) panel.classList.toggle('active', key === mode);
            });
        }

        /* ====================================================================
           WORD FLIPPER
           ==================================================================== */
        function initWordFlipper() {
            var el = document.getElementById('animatedWord');
            if (!el) return;
            var words = ['Neural Workflows', 'Code Sandboxes', '4-Layer Edge WAF', 'FLUX.1 8K Vision'];
            var idx = 0;

            setInterval(function () {
                el.classList.add('is-exiting');
                setTimeout(function () {
                    idx = (idx + 1) % words.length;
                    el.textContent = words[idx];
                    el.classList.remove('is-exiting');
                    el.classList.add('is-entering');
                    requestAnimationFrame(function () {
                        requestAnimationFrame(function () {
                            el.classList.remove('is-entering');
                        });
                    });
                }, 280);
            }, 3400);
        }

        /* ====================================================================
           INTERACTIVE PLAYGROUND (#demo)
           ==================================================================== */
        var demoPresets = {
            architecture: {
                prompt: 'Design an auto-failover API routing pipeline supporting 5 AI providers with sub-20ms health checks.',
                reply: '<strong>Cascade Architecture Ready:</strong> Configure active health probes every 5s across Tier 1 (Nemotron 3.5) through Tier 5 (Gemini Flash). On HTTP 429 or timeout &gt;1800ms, the circuit breaker switches cleanly to the warmest fallback node with zero dropped streams.',
                latency: 'Latency: 16.4ms &bull; Tier 1 Primary &bull; WAF Clean'
            },
            code: {
                prompt: 'Generate an Express rate-limited SSE streaming endpoint with clean abort-signal cleanup.',
                reply: '<strong>Async Stream Endpoint Synthesized:</strong> Attach <code>req.on("close")</code> to abort upstream <code>fetch</code> controllers immediately, flush <code>text/event-stream</code> chunks with keepalive heartbeats every 15s, and wrap responses in schema-verified JSON envelopes.',
                latency: 'Latency: 19.1ms &bull; 38 LOC Verified &bull; Zero Leaks'
            },
            security: {
                prompt: 'Audit incoming POST /api/query payloads for nested SQL injection and DOM XSS vectors.',
                reply: '<strong>WAF Audit Complete:</strong> Layer 2 flagged 2 encoded <code>UNION SELECT</code> attempts and stripped inline <code>&lt;script&gt;</code> attributes. Enforce parameterized Postgres bindings (<code>$1, $2</code>) plus strict CSP <code>default-src \'self\'</code>.',
                latency: 'Latency: 11.2ms &bull; 4/4 Shields Enforced'
            },
            optimize: {
                prompt: 'Diagnose sluggish JOIN latency on our 4M-row telemetry table.',
                reply: '<strong>Query Plan Optimized (-78% I/O):</strong> Replace sequential scan with a partial composite index <code>ON telemetry (workspace_id, created_at DESC) WHERE archived = false</code> and switch pagination from <code>OFFSET</code> to keyset cursors.',
                latency: 'Latency: 14.8ms &bull; Index Impact: 4.3x Faster'
            },
            vision: {
                prompt: 'Generate an 8K architectural isometric datacenter concept using FLUX.1 studio parameters.',
                reply: '<strong>FLUX.1 Studio Pipeline Queued:</strong> Applied obsidian rim lighting, volumetric glass server racks, 16:9 composition, 28 inference steps. Preview asset ready for direct export or canvas overlay.',
                latency: 'Queue Time: 18.0ms &bull; FLUX.1 8K Ready'
            },
            summary: {
                prompt: 'Summarize weekly system telemetry and incident prevention metrics for engineering leadership.',
                reply: '<strong>Weekly Brief Ready:</strong> 99.94% cascade availability across 1.2M inferences; WAF blocked 412 anomalous bursts at the edge with zero false positives; median sandbox execution stabilized at 41ms.',
                latency: 'Latency: 15.6ms &bull; Markdown Export Ready'
            }
        };

        var activeDemoMode = 'chat';
        var currentDemoState = Object.assign({}, demoPresets.architecture);

        function ensureDemoDom(mode) {
            var content = document.getElementById('previewContent');
            if (!content) return;

            if (mode === 'chat') {
                content.innerHTML =
                    '<div class="demo-messages" id="demoMessagesArea">' +
                        '<div class="message-bubble user" id="demoUserBubble"></div>' +
                        '<div class="message-bubble ai" id="demoAiBubble"><span id="demoAiText"></span></div>' +
                    '</div>' +
                    '<div class="demo-meta-bar">' +
                        '<span id="demoLatency"></span>' +
                        '<button type="button" class="btn btn-glass btn-sm" id="copyBtn" onclick="copyDemoResponse()"><i class="bx bx-copy"></i> Copy Output</button>' +
                    '</div>';
                document.getElementById('demoUserBubble').textContent = currentDemoState.prompt;
                document.getElementById('demoAiText').innerHTML = currentDemoState.reply;
                document.getElementById('demoLatency').innerHTML = currentDemoState.latency;
            } else if (mode === 'sandbox') {
                content.innerHTML =
                    '<div class="wb-terminal" style="flex:1;">' +
                        '<div><span class="term-cmd">$ nuvexa sandbox --verify</span></div>' +
                        '<div class="term-dim">Prompt context: ' + escapeHtml(currentDemoState.prompt.slice(0, 72)) + '...</div>' +
                        '<div style="margin-top:8px;"><span class="term-ok">&#10003;</span> Booted isolated Python 3.12 / Node 22 container</div>' +
                        '<div><span class="term-ok">&#10003;</span> Ran schema validation + unit test suite (14/14 passed)</div>' +
                        '<div><span class="term-ok">&#10003;</span> Network egress restricted to allowlisted endpoints</div>' +
                        '<div style="margin-top:8px;"><span class="term-warn">Output Artifact:</span> verified_module.bundle (4.2 KB)</div>' +
                    '</div>' +
                    '<div class="demo-meta-bar">' +
                        '<span>Sandbox Container &bull; Exit 0</span>' +
                        '<a href="/ai" class="btn btn-primary btn-sm" onclick="handleTryAiClick(event)">Open Live Terminal</a>' +
                    '</div>';
            } else if (mode === 'security') {
                content.innerHTML =
                    '<div class="security-matrix-grid">' +
                        '<div class="sec-node"><span class="sec-node-title"><i class="bx bx-check-circle"></i> Layer 1: Flood Guard</span><span class="sec-node-desc">Adaptive sliding-window throttling active</span></div>' +
                        '<div class="sec-node"><span class="sec-node-title"><i class="bx bx-check-circle"></i> Layer 2: SQLi &amp; XSS</span><span class="sec-node-desc">Signature + AST sanitizer enforced</span></div>' +
                        '<div class="sec-node"><span class="sec-node-title"><i class="bx bx-check-circle"></i> Layer 3: Prompt Shield</span><span class="sec-node-desc">Blocks override &amp; exfiltration hooks</span></div>' +
                        '<div class="sec-node"><span class="sec-node-title"><i class="bx bx-check-circle"></i> Layer 4: Zero-Trust Auth</span><span class="sec-node-desc">AES-256 vault &amp; signed JWT claims</span></div>' +
                    '</div>' +
                    '<div class="demo-sec-box" id="secSimBox">' +
                        '<span><i class="bx bxs-shield"></i> Perimeter Status: 4/4 Shields Armed &bull; 0 Threats Active</span>' +
                        '<button type="button" class="btn btn-glass btn-sm" onclick="runSecuritySimulation()">Simulate Attack</button>' +
                    '</div>';
            }
        }

        function escapeHtml(str) {
            return String(str).replace(/[&<>"']/g, function (c) {
                return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
            });
        }

        function switchTab(btn, tabName) {
            activeDemoMode = tabName;
            document.querySelectorAll('.preview-tab').forEach(function (el) {
                el.classList.remove('active');
            });
            if (btn) btn.classList.add('active');
            var tierPill = document.getElementById('demoTierPill');
            if (tierPill) {
                if (tabName === 'chat') tierPill.innerHTML = 'Tier 1 &bull; Ready';
                else if (tabName === 'sandbox') tierPill.innerHTML = 'TTY &bull; Isolated';
                else tierPill.innerHTML = 'WAF &bull; Armed';
            }
            ensureDemoDom(tabName);
        }

        function runDemoPrompt(key) {
            var preset = demoPresets[key];
            if (!preset) return;
            currentDemoState = Object.assign({}, preset);

            document.querySelectorAll('.demo-prompt-btn').forEach(function (b) {
                b.classList.toggle('active', (b.getAttribute('onclick') || '').indexOf("'" + key + "'") !== -1);
            });

            var chatTab = document.getElementById('tabBtnChat');
            switchTab(chatTab, 'chat');
        }

        function handleDemoSubmit(event) {
            if (event) event.preventDefault();
            var input = document.getElementById('demoPromptInput');
            if (!input) return;
            var val = input.value.trim();
            if (!val) return;

            currentDemoState = {
                prompt: val,
                reply: '<strong>NUVEXA Neural Router:</strong> Processed query <em>"' + escapeHtml(val) + '"</em> cleanly through Tier 1 (Nemotron 3.5) and passed Layer 1-4 security checks. Open <strong>Live Studio</strong> for full streaming output and code execution.',
                latency: 'Latency: 17.2ms &bull; Verified Safe'
            };
            input.value = '';
            document.querySelectorAll('.demo-prompt-btn').forEach(function (b) { b.classList.remove('active'); });
            switchTab(document.getElementById('tabBtnChat'), 'chat');
        }

        function copyDemoResponse() {
            var aiEl = document.getElementById('demoAiText');
            var copyBtn = document.getElementById('copyBtn');
            if (!aiEl) return;
            var text = aiEl.innerText || aiEl.textContent || '';
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(text).catch(function () {});
            }
            if (copyBtn) {
                copyBtn.innerHTML = '<i class="bx bx-check"></i> Copied';
                setTimeout(function () {
                    copyBtn.innerHTML = '<i class="bx bx-copy"></i> Copy Output';
                }, 1800);
            }
        }

        function runSecuritySimulation() {
            var box = document.getElementById('secSimBox');
            if (!box) return;
            box.classList.add('simulating');
            box.innerHTML = '<span><i class="bx bx-loader-alt bx-spin"></i> Intercepting synthetic SQLi + Flood Probe...</span>';
            setTimeout(function () {
                box.classList.remove('simulating');
                box.innerHTML =
                    '<span><i class="bx bx-check-shield"></i> Attack Vector Neutralized in 4ms (IP Flagged &amp; Payload Sanitized)</span>' +
                    '<button type="button" class="btn btn-glass btn-sm" onclick="runSecuritySimulation()">Run Again</button>';
            }, 900);
        }

        /* ====================================================================
           LIGHTWEIGHT AMBIENT EFFECTS, REVEALS & COUNTERS
           ==================================================================== */
        function initSpotlightAndTilt() {
            document.querySelectorAll('.spotlight-card').forEach(function (card) {
                card.addEventListener('mousemove', function (e) {
                    var rect = card.getBoundingClientRect();
                    card.style.setProperty('--mx', (e.clientX - rect.left) + 'px');
                    card.style.setProperty('--my', (e.clientY - rect.top) + 'px');
                });
            });

            var heroCard = document.getElementById('heroCard');
            if (heroCard && window.innerWidth > 960) {
                heroCard.addEventListener('mousemove', function (e) {
                    var r = heroCard.getBoundingClientRect();
                    var dx = ((e.clientX - r.left) / r.width - 0.5) * 6;
                    var dy = ((e.clientY - r.top) / r.height - 0.5) * -6;
                    heroCard.style.transform = 'rotateX(' + dy.toFixed(2) + 'deg) rotateY(' + dx.toFixed(2) + 'deg)';
                });
                heroCard.addEventListener('mouseleave', function () {
                    heroCard.style.transform = 'rotateX(0deg) rotateY(0deg)';
                });
            }
        }

        function initStatsCounter() {
            var stats = [document.getElementById('statUptime'), document.getElementById('statUsers'), document.getElementById('statLatency')].filter(Boolean);
            if (!stats.length || !('IntersectionObserver' in window)) return;

            var observer = new IntersectionObserver(function (entries) {
                entries.forEach(function (entry) {
                    if (!entry.isIntersecting) return;
                    var el = entry.target;
                    var target = parseFloat(el.getAttribute('data-target') || '0');
                    var prefix = el.getAttribute('data-prefix') || '';
                    var suffix = el.getAttribute('data-suffix') || '';
                    var isDecimal = String(target).indexOf('.') !== -1;
                    var start = performance.now();
                    var duration = 1100;

                    function tick(now) {
                        var p = Math.min(1, (now - start) / duration);
                        var eased = 1 - Math.pow(1 - p, 3);
                        var val = target * eased;
                        el.textContent = prefix + (isDecimal ? val.toFixed(1) : Math.round(val)) + suffix;
                        if (p < 1) requestAnimationFrame(tick);
                    }
                    requestAnimationFrame(tick);
                    observer.unobserve(el);
                });
            }, { threshold: 0.4 });

            stats.forEach(function (el) { observer.observe(el); });
        }

        function initRevealObserver() {
            var nodes = document.querySelectorAll('.reveal');
            if (!('IntersectionObserver' in window)) {
                nodes.forEach(function (n) { n.classList.add('active'); });
                return;
            }
            var io = new IntersectionObserver(function (entries) {
                entries.forEach(function (entry) {
                    if (entry.isIntersecting) {
                        entry.target.classList.add('active');
                        io.unobserve(entry.target);
                    }
                });
            }, { threshold: 0.12 });
            nodes.forEach(function (n) { io.observe(n); });
        }

        function initScrollProgress() {
            var bar = document.getElementById('scrollProgressBar');
            var nav = document.getElementById('navbar');
            var topBtn = document.getElementById('backToTopBtn');

            function onScroll() {
                var y = window.scrollY || document.documentElement.scrollTop;
                var h = document.documentElement.scrollHeight - window.innerHeight;
                if (bar && h > 0) bar.style.width = ((y / h) * 100) + '%';
                if (nav) nav.classList.toggle('scrolled', y > 24);
                if (topBtn) topBtn.classList.toggle('visible', y > 360);
            }
            window.addEventListener('scroll', onScroll, { passive: true });
            onScroll();
        }

        function initNeuralCanvas() {
            var canvas = document.getElementById('neuralCanvas');
            if (!canvas) return;
            var ctx = canvas.getContext('2d');
            if (!ctx) return;

            var particles = [];
            var count = window.innerWidth < 768 ? 18 : 34;

            function resize() {
                canvas.width = window.innerWidth;
                canvas.height = window.innerHeight;
            }
            resize();
            window.addEventListener('resize', resize);

            for (var i = 0; i < count; i++) {
                particles.push({
                    x: Math.random() * canvas.width,
                    y: Math.random() * canvas.height,
                    vx: (Math.random() - 0.5) * 0.28,
                    vy: (Math.random() - 0.5) * 0.28,
                    r: Math.random() * 1.4 + 0.6
                });
            }

            function draw() {
                ctx.clearRect(0, 0, canvas.width, canvas.height);
                var isLight = document.documentElement.getAttribute('data-theme') === 'light';
                ctx.fillStyle = isLight ? 'rgba(79, 70, 229, 0.24)' : 'rgba(139, 92, 246, 0.35)';

                for (var i = 0; i < particles.length; i++) {
                    var p = particles[i];
                    p.x += p.vx;
                    p.y += p.vy;
                    if (p.x < 0 || p.x > canvas.width) p.vx *= -1;
                    if (p.y < 0 || p.y > canvas.height) p.vy *= -1;

                    ctx.beginPath();
                    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
                    ctx.fill();
                }
                requestAnimationFrame(draw);
            }
            requestAnimationFrame(draw);

            var glow = document.getElementById('cursorGlow');
            if (glow && window.innerWidth > 960) {
                window.addEventListener('mousemove', function (e) {
                    glow.style.left = e.clientX + 'px';
                    glow.style.top = e.clientY + 'px';
                }, { passive: true });
            }
        }

        document.addEventListener('DOMContentLoaded', function () {
            var currentTheme = document.documentElement.getAttribute('data-theme') || 'dark';
            if (currentTheme === 'light') document.body.classList.add('light-theme');
            syncThemeIcon(currentTheme);
            syncAuthButtons();
            initWordFlipper();
            initSpotlightAndTilt();
            initStatsCounter();
            initRevealObserver();
            initScrollProgress();
            initNeuralCanvas();

            // Gentle workbench preview rotation until user clicks a mode
            var modes = ['chat', 'sandbox', 'firewall'];
            var modeIdx = 0;
            setInterval(function () {
                if (workbenchUserInteracted) return;
                modeIdx = (modeIdx + 1) % modes.length;
                var m = modes[modeIdx];
                var btn = document.querySelector('.wb-tab[data-wb="' + m + '"]');
                if (btn) switchWorkbenchTab(btn, m, true);
            }, 5000);

            document.addEventListener('keydown', function (e) {
                if (e.key === 'Escape') {
                    closeMobileDrawer();
                    closeHomeLoginModal();
                }
            });

            var loginModal = document.getElementById('homeLoginModal');
            if (loginModal) {
                loginModal.addEventListener('click', function (e) {
                    if (e.target === loginModal) closeHomeLoginModal();
                });
            }

            document.addEventListener('click', function (e) {
                var drawer = document.getElementById('mobileNavDrawer');
                var menuBtn = document.getElementById('mobileMenuBtn');
                if (drawer && drawer.classList.contains('open') && !drawer.contains(e.target) && (!menuBtn || !menuBtn.contains(e.target))) {
                    closeMobileDrawer();
                }
            });
        });
<script/>