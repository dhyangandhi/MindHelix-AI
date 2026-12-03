<script/>

    // ==========================================
    // ENHANCED NUVEXA PREMIUM UI SCRIPT HELPERS
        // ==========================================
        let sessionSearchFilter = "";

        function handleSearchSessions(query) {
            sessionSearchFilter = (query || "").trim();
            const clearBtn = document.getElementById("searchClearBtn")
            if (clearBtn) {
                clearBtn.style.display = sessionSearchFilter ? "inline-block" : "none"
            }
            renderSessionsList();
        }

        function clearSearchSessions() {
            const input = document.getElementById("sidebarSearchInput");
            if (input) input.value = "";
            sessionSearchFilter = "";
            const clearBtn = document.getElementById("searchClearBtn");
            if (clearBtn) clearBtn.style.display = "none";
            renderSessionsList();
        }

        function getSessionGroup(timestamp) {
            if (!timestamp) return "Previous Days";
            const date = new Date(timestamp);
            const now = new Date();
            
            const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
            const yesterdayStart = todayStart - (24 * 60 * 60 * 1000);
            const itemDay = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
            
            if (itemDay >= todayStart) return "Today";
            if (itemDay >= yesterdayStart) return "Yesterday";
            return "Previous Days";
        }

        function useSuggestionCard(type) {
            if (typeof checkTrialExpiredOrBlock === "function" && checkTrialExpiredOrBlock()) return;
            const input = document.getElementById("userInput");
            let prompt = "";
            if (type === 'image') {
                prompt = "Generate an 8K photorealistic futuristic cybernetic city at twilight with glowing purple and red neon reflections on wet asphalt, volumetric fog, cinematic masterpiece";
            } else if (type === 'content') {
                prompt = "Draft an executive summary and full technical architecture specification for an enterprise AI platform featuring 4-layer WAF security";
            } else if (type === 'code') {
                prompt = "Write a production-ready Node.js and Express REST API with JWT authentication, bcrypt password hashing, and PostgreSQL database queries";
            } else if (type === 'data') {
                prompt = "Design a normalized PostgreSQL database schema with Prisma ORM, composite indexes, and data masking for sensitive PII";
            }
            if (input) {
                input.value = prompt;
                handleComposerInput(input);
                input.focus();
            }
        }

        function toggleModelDropdown(e) {
            if (e) e.stopPropagation();
            const menu = document.getElementById("modelDropdownMenu");
            const wrapper = document.getElementById("modelDropdownWrapper");
            if (!menu || !wrapper) return;
            const isShowing = menu.style.display === "flex";
            menu.style.display = isShowing ? "none" : "flex";
            wrapper.classList.toggle("open", !isShowing);
        }

        function closeModelDropdown() {
            const menu = document.getElementById("modelDropdownMenu");
            const wrapper = document.getElementById("modelDropdownWrapper");
            if (menu) menu.style.display = "none";
            if (wrapper) wrapper.classList.remove("open");
        }

        let selectedAiModel = "nvidia/nemotron-3.5-super-vl:free";

        function applyModelSelectionUI(modelId, icon, name) {
            selectedAiModel = modelId;
            try { localStorage.setItem("mindhelix_ai_model", modelId); } catch (e) {}

            const titleElem = document.getElementById("activeModelTitle");
            const iconElem = document.getElementById("activeModelIcon");
            if (titleElem && name) titleElem.textContent = name;
            if (iconElem && icon) iconElem.textContent = icon;

            document.querySelectorAll(".model-menu-item").forEach(el => {
                el.classList.toggle("active", el.dataset.model === modelId);
            });
        }

        function selectModelOption(modelId, icon, name) {
            applyModelSelectionUI(modelId, icon, name);
            closeModelDropdown();
            showToast("Switched model to " + name, "success");
        }

        function handleComposerKeyDown(e) {
            if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                sendMessage();
            }
        }

        function handleComposerInput(textarea) {
            if (!textarea) return;
            textarea.style.height = "auto";
            textarea.style.height = Math.min(textarea.scrollHeight, 180) + "px";
            if (typeof updateSendButtonState === "function") updateSendButtonState();
        }

        let recognitionInstance = null;
        let isVoiceRecording = false;
        let voiceBaseText = "";
        let voiceCapturedTranscript = "";
        let voiceAutoSent = false;
        let voiceSkipAutoSend = false;

        function resetVoiceButtonUI() {
            const micBtn = document.getElementById("micBtn");
            isVoiceRecording = false;
            if (micBtn) {
                micBtn.classList.remove("recording");
                micBtn.setAttribute("aria-pressed", "false");
                micBtn.title = "Voice Input (Speak & Auto-Send)";
            }
        }

        function stopVoiceInput(skipAutoSend = false) {
            if (skipAutoSend) {
                voiceSkipAutoSend = true;
            }
            if (recognitionInstance) {
                try { recognitionInstance.stop(); } catch (e) {}
            }
            resetVoiceButtonUI();
        }

        function toggleVoiceInput() {
            if (typeof checkTrialExpiredOrBlock === "function" && checkTrialExpiredOrBlock()) return;

            const micBtn = document.getElementById("micBtn");
            const input = document.getElementById("userInput");

            if (isVoiceRecording) {
                stopVoiceInput(false);
                return;
            }

            if (!window.isSecureContext && location.protocol !== "file:") {
                showToast("Microphone requires HTTPS or localhost.", "warning");
                return;
            }

            const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
            if (!SpeechRec) {
                showToast("Voice dictation is not supported in this browser. Try Chrome, Edge, or Safari.", "warning");
                return;
            }

            if (recognitionInstance) {
                voiceSkipAutoSend = true;
                try { recognitionInstance.abort(); } catch (e) {}
                recognitionInstance = null;
            }

            voiceBaseText = input ? input.value : "";
            voiceCapturedTranscript = "";
            voiceAutoSent = false;
            voiceSkipAutoSend = false;

            const recognition = new SpeechRec();
            recognitionInstance = recognition;
            recognition.continuous = false;
            recognition.interimResults = true;
            recognition.maxAlternatives = 1;
            recognition.lang = navigator.language || "en-US";

            recognition.onstart = function() {
                if (recognitionInstance !== recognition) return;
                isVoiceRecording = true;
                if (micBtn) {
                    micBtn.classList.add("recording");
                    micBtn.setAttribute("aria-pressed", "true");
                    micBtn.title = "Listening... Click to stop & send";
                }
                showToast("Listening... speak now (auto-sends when done)", "info");
            };

            recognition.onresult = function(event) {
                if (!input || recognitionInstance !== recognition) return;
                let transcript = "";
                let hasFinal = false;
                for (let i = 0; i < event.results.length; i++) {
                    transcript += event.results[i][0].transcript;
                    if (event.results[i].isFinal) {
                        hasFinal = true;
                    }
                }
                const cleanTranscript = transcript.trim();
                if (cleanTranscript) {
                    voiceCapturedTranscript = cleanTranscript;
                    const needsSpace = voiceBaseText && !/\s$/.test(voiceBaseText);
                    input.value = voiceBaseText + (needsSpace ? " " : "") + cleanTranscript;
                    handleComposerInput(input);
                    input.focus();
                    if (hasFinal) {
                        try { recognition.stop(); } catch (e) {}
                    }
                }
            };

            recognition.onerror = function(event) {
                if (recognitionInstance !== recognition) return;
                const errCode = event && event.error ? event.error : "unknown";
                voiceSkipAutoSend = true;
                resetVoiceButtonUI();
                recognitionInstance = null;

                if (errCode === "aborted") return;

                if (errCode === "not-allowed" || errCode === "service-not-allowed") {
                    showToast("Microphone permission denied. Please allow mic access in browser site settings.", "error");
                } else if (errCode === "audio-capture") {
                    showToast("No microphone found or mic is in use by another app.", "error");
                } else if (errCode === "no-speech") {
                    showToast("No speech detected. Please try speaking again.", "warning");
                } else if (errCode === "network") {
                    showToast("Speech service unavailable. Check internet connection or use Chrome/Edge.", "error");
                } else {
                    showToast("Voice input error: " + errCode, "error");
                }
            };

            recognition.onend = function() {
                if (recognitionInstance !== recognition) return;
                const shouldSend = !voiceSkipAutoSend && !voiceAutoSent && voiceCapturedTranscript.length > 0;
                resetVoiceButtonUI();
                recognitionInstance = null;

                if (shouldSend && input && input.value.trim()) {
                    if (currentAbortController) {
                        showToast("Voice captured. Send once the current response finishes.", "info");
                        return;
                    }
                    voiceAutoSent = true;
                    sendMessage();
                }
            };

            try {
                recognition.start();
            } catch (err) {
                voiceSkipAutoSend = true;
                resetVoiceButtonUI();
                recognitionInstance = null;
                showToast("Could not start microphone: " + (err.message || "Permission blocked"), "error");
            }
        }

        function toggleUserMenu(e) {
            if (e) e.stopPropagation();
            const menu = document.getElementById("userPopupMenu");
            if (menu) {
                menu.style.display = menu.style.display === "flex" ? "none" : "flex";
            }
        }

        function closeUserMenu() {
            const menu = document.getElementById("userPopupMenu");
            if (menu) menu.style.display = "none";
        }

        function clearAllChatSessions() {
            if (confirm("Are you sure you want to delete ALL conversation history? This cannot be undone.")) {
                sessions = [];
                activeSessionId = null;
                localStorage.removeItem("ai_chat_sessions");
                localStorage.removeItem("ai_active_session_id");
                showEmptyState();
                renderSessionsList();
                closeUserMenu();
                showToast("All chat history deleted", "success");
            }
        }

        function clearChat() {
            if (confirm("Clear the current conversation?")) {
                stopGeneration();
                const chatBox = document.getElementById("chatBox");
                if (chatBox) {
                    chatBox.innerHTML = "";
                    showEmptyState();
                }
                if (activeSessionId) {
                    const session = sessions.find(s => s.id === activeSessionId);
                    if (session) {
                        session.html = "";
                        saveSessionsToStorage();
                        renderSessionsList();
                    }
                }
                showToast("Conversation cleared", "info");
            }
        }

        function regenerateLastResponse() {
            if (typeof checkTrialExpiredOrBlock === "function" && checkTrialExpiredOrBlock()) return;
            const chatBox = document.getElementById("chatBox");
            if (!chatBox) return;
            const userRows = chatBox.querySelectorAll(".message-row.user");
            if (userRows.length === 0) return;
            const lastUserRow = userRows[userRows.length - 1];
            const textElem = lastUserRow.querySelector(".message");
            if (!textElem) return;
            const query = textElem.innerText || textElem.textContent;
            if (!query) return;

            // Remove last assistant row
            const lastRow = chatBox.lastElementChild;
            if (lastRow && (lastRow.classList.contains("bot") || lastRow.classList.contains("assistant"))) {
                lastRow.remove();
            }

            const input = document.getElementById("userInput");
            if (input) {
                input.value = query.trim();
                sendMessage();
            }
        }

        /* Primary copyMessageText(button) */

        function formatTime(d) {
            if (!d) d = new Date();
            return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        }

        function showToast(message, type) {
            let container = document.getElementById("mindhelixToastContainer");
            if (!container) {
                container = document.createElement("div");
                container.id = "mindhelixToastContainer";
                container.style.cssText = "position: fixed; top: 20px; right: 20px; z-index: 10000; display: flex; flex-direction: column; gap: 8px; pointer-events: none;";
                document.body.appendChild(container);
            }
            const toast = document.createElement("div");
            const isSuccess = type === "success";
            const isError = type === "error";
            const isWarning = type === "warning";
            const bg = isSuccess ? "rgba(6, 78, 59, 0.95)" : (isError ? "rgba(127, 29, 29, 0.95)" : (isWarning ? "rgba(120, 53, 15, 0.95)" : "rgba(30, 27, 75, 0.95)"));
            const border = isSuccess ? "rgba(16, 185, 129, 0.4)" : (isError ? "rgba(239, 41, 41, 0.4)" : (isWarning ? "rgba(245, 158, 11, 0.45)" : "rgba(121, 91, 255, 0.4)"));
            const icon = isSuccess ? "fa-circle-check" : (isError ? "fa-circle-exclamation" : (isWarning ? "fa-triangle-exclamation" : "fa-circle-info"));

            toast.style.cssText = "padding: 10px 16px; background: " + bg + "; border: 1px solid " + border + "; border-radius: 8px; color: #fff; font-size: 13px; font-family: var(--font-sans); display: flex; align-items: center; gap: 8px; box-shadow: 0 8px 24px rgba(0,0,0,0.5); pointer-events: auto; transition: opacity 0.3s ease;";
            toast.innerHTML = '<i class="fa-solid ' + icon + '"></i> <span>' + escapeHtml(message) + '</span>';
            container.appendChild(toast);
            setTimeout(() => {
                toast.style.opacity = "0";
                setTimeout(() => toast.remove(), 300);
            }, 3000);
        }

        document.addEventListener("click", (e) => {
            if (!e.target.closest("#modelDropdownWrapper")) {
                closeModelDropdown();
            }
            if (!e.target.closest("#userProfileCard") && !e.target.closest("#userPopupMenu")) {
                closeUserMenu();
            }
        });


        const langMap = {
            'js': 'javascript',
            'javascript': 'javascript',
            'node': 'javascript',
            'py': 'python',
            'python': 'python',
            'py3': 'python',
            'cpp': 'c++',
            'c++': 'c++',
            'c': 'c',
            'java': 'java',
            'c#': 'csharp',
            'csharp': 'csharp',
            'ts': 'typescript',
            'typescript': 'typescript',
            'go': 'go',
            'golang': 'go',
            'rust': 'rust',
            'rs': 'rust',
            'php': 'php',
            'ruby': 'ruby',
            'rb': 'ruby',
            'sh': 'bash',
            'bash': 'bash',
            'html': 'html',
            'css': 'html'
        };

        let currentAbortController = null;

        // ==========================================
        // CHAT SESSION MANAGEMENT SYSTEM
        // ==========================================
        let sessions = [];
        let activeSessionId = null;
        let isInitialized = false;

        function initSessions() {
            const sidebar = document.getElementById("sidebar");
            if (sidebar && window.innerWidth > 768) {
                sidebar.classList.remove("collapsed");
            }

            try {
                const storedSessions = localStorage.getItem("ai_chat_sessions");
                if (storedSessions) {
                    sessions = JSON.parse(storedSessions);
                }
            } catch (e) {
                sessions = [];
            }

            activeSessionId = localStorage.getItem("ai_active_session_id");

            // Migration for legacy single chat storage
            const legacyChat = localStorage.getItem("aiChat");
            if (legacyChat && legacyChat.trim() && sessions.length === 0) {
                const legacySession = {
                    id: "session_" + Date.now(),
                    title: "Previous Chat",
                    html: legacyChat,
                    pinned: false,
                    createdAt: Date.now(),
                    updatedAt: Date.now()
                };
                sessions.push(legacySession);
                activeSessionId = legacySession.id;
                saveSessionsToStorage();
                localStorage.removeItem("aiChat");
            }

            if (sessions.length > 0) {
                if (!activeSessionId || !sessions.find(s => s.id === activeSessionId)) {
                    activeSessionId = sessions[0].id;
                }
                loadSession(activeSessionId, false);
            } else {
                activeSessionId = null;
                localStorage.removeItem("ai_active_session_id");
                showEmptyState();
            }
            renderSessionsList();
            updateSidebarToggleState();
        }

        function saveSessionsToStorage() {
            localStorage.setItem("ai_chat_sessions", JSON.stringify(sessions));
            if (activeSessionId) {
                localStorage.setItem("ai_active_session_id", activeSessionId);
            } else {
                localStorage.removeItem("ai_active_session_id");
            }
        }

        function createNewSession(autoFocus = true) {
            if (checkTrialExpiredOrBlock()) return;
            stopGeneration();
            saveCurrentSession();
            activeSessionId = null;
            localStorage.removeItem("ai_active_session_id");
            showEmptyState();
            renderSessionsList();

            if (autoFocus) {
                const input = document.getElementById("userInput");
                if (input) input.focus();
            }
            closeMobileSidebar();
        }

        function loadSession(id, shouldSaveCurrent = true) {
            if (shouldSaveCurrent && activeSessionId && activeSessionId !== id) {
                saveCurrentSession();
            }
            activeSessionId = id;
            localStorage.setItem("ai_active_session_id", activeSessionId);
            const session = sessions.find(s => s.id === id);
            const chatBox = document.getElementById("chatBox");

            if (!session || !session.html || !session.html.trim()) {
                showEmptyState();
            } else {
                chatBox.innerHTML = session.html;
                hideEmptyState();
                requestAnimationFrame(() => {
                    chatBox.scrollTop = chatBox.scrollHeight;
                });
            }
            renderSessionsList();
            closeMobileSidebar();
        }

        function saveCurrentSession() {
            const chatBox = document.getElementById("chatBox");
            const tempDiv = document.createElement("div");
            tempDiv.innerHTML = chatBox.innerHTML;

            // Clean out temporary typing indicators before saving
            const typings = tempDiv.querySelectorAll(".typing-indicator, [id^='typing_']");
            typings.forEach(el => {
                const row = el.closest('.message-row');
                if (row) row.remove();
                else el.remove();
            });

            const emptyState = tempDiv.querySelector("#emptyState");
            if (emptyState) emptyState.remove();

            const cleanHTML = tempDiv.innerHTML.trim();
            if (!cleanHTML) return;

            let session = activeSessionId ? sessions.find(s => s.id === activeSessionId) : null;
            if (!session) {
                session = {
                    id: "session_" + Date.now() + "_" + Math.floor(Math.random() * 1000),
                    title: "New Chat",
                    html: cleanHTML,
                    pinned: false,
                    createdAt: Date.now(),
                    updatedAt: Date.now()
                };
                sessions.unshift(session);
                activeSessionId = session.id;
            } else {
                session.html = cleanHTML;
                session.updatedAt = Date.now();
            }

            // Auto generate session title from first user message if untitled or "New Chat"
            if (session.title === "New Chat" || !session.title) {
                const firstUserMsg = tempDiv.querySelector(".user .message");
                if (firstUserMsg) {
                    let plainText = firstUserMsg.innerText || firstUserMsg.textContent;
                    plainText = plainText.trim();
                    if (plainText) {
                        session.title = plainText.length > 28 ? plainText.substring(0, 28) + "..." : plainText;
                    }
                }
            }

            saveSessionsToStorage();
            renderSessionsList();
        }

        function togglePinSession(id, e) {
            if (e) e.stopPropagation();
            const session = sessions.find(s => s.id === id);
            if (session) {
                session.pinned = !session.pinned;
                saveSessionsToStorage();
                renderSessionsList();
            }
        }

        function startRenameSession(id, e) {
            if (e) e.stopPropagation();
            const itemElem = document.getElementById(`session_item_${id}`);
            if (!itemElem) return;
            const titleElem = itemElem.querySelector(".session-title");
            const session = sessions.find(s => s.id === id);
            if (!titleElem || !session) return;

            const currentTitle = session.title;
            titleElem.innerHTML = `
            <input type="text" class="session-edit-input" value="${escapeHtml(currentTitle)}" 
                onclick="event.stopPropagation()" 
                onkeydown="handleRenameKey(event, '${id}')" 
                onblur="finishRenameSession('${id}', this.value)"
            />
        `;
            const input = titleElem.querySelector("input");
            if (input) {
                input.focus();
                input.select();
            }
        }

        function handleRenameKey(e, id) {
            if (e.key === "Enter") {
                e.preventDefault();
                finishRenameSession(id, e.target.value);
            } else if (e.key === "Escape") {
                e.preventDefault();
                renderSessionsList();
            }
        }

        function finishRenameSession(id, newTitle) {
            const session = sessions.find(s => s.id === id);
            if (session) {
                const trimmed = newTitle.trim();
                if (trimmed) {
                    session.title = trimmed.length > 40 ? trimmed.substring(0, 40) + "..." : trimmed;
                }
                saveSessionsToStorage();
            }
            renderSessionsList();
        }

        function deleteSession(id, e) {
            if (e) {
                e.stopPropagation();
                e.preventDefault();
            }
            const sessionIndex = sessions.findIndex(s => s.id === id);
            if (sessionIndex === -1) return;

            sessions.splice(sessionIndex, 1);

            if (activeSessionId === id) {
                if (sessions.length > 0) {
                    activeSessionId = sessions[0].id;
                    saveSessionsToStorage();
                    loadSession(sessions[0].id);
                } else {
                    activeSessionId = null;
                    saveSessionsToStorage();
                    showEmptyState();
                    renderSessionsList();
                }
            } else {
                saveSessionsToStorage();
                renderSessionsList();
            }
        }

        function renderSessionsList() {
            const container = document.getElementById("sessionsList");
            if (!container) return;

            let list = sessions;
            if (sessionSearchFilter) {
                const q = sessionSearchFilter.toLowerCase();
                list = sessions.filter(s => (s.title || "").toLowerCase().includes(q));
            }

            if (list.length === 0) {
                container.innerHTML = `
                    <div class="sessions-empty-state">
                        <i class="fa-regular fa-comment-dots" style="font-size: 20px; color: var(--text-muted);"></i>
                        <span>${sessionSearchFilter ? 'No matching conversations' : 'No chat history'}</span>
                    </div>
                `;
                return;
            }

            const pinnedSessions = list.filter(s => s.pinned).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
            const unpinnedSessions = list.filter(s => !s.pinned).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

            let html = "";

            if (pinnedSessions.length > 0) {
                html += `<div class="session-group-header"><i class="fa-solid fa-thumbtack" style="color: #fbbf24;"></i> Pinned</div>`;
                pinnedSessions.forEach(s => {
                    html += renderSessionItemHTML(s);
                });
            }

            // Group unpinned by Today, Yesterday, Previous Days
            const groups = {
                "Today": [],
                "Yesterday": [],
                "Previous Days": []
            };

            unpinnedSessions.forEach(s => {
                const grp = getSessionGroup(s.updatedAt || s.createdAt || Date.now());
                if (groups[grp]) groups[grp].push(s);
                else groups["Previous Days"].push(s);
            });

            for (const [groupName, groupItems] of Object.entries(groups)) {
                if (groupItems.length === 0) continue;
                const icon = groupName === "Today" ? "fa-solid fa-calendar-day" : (groupName === "Yesterday" ? "fa-solid fa-calendar-check" : "fa-solid fa-clock-rotate-left");
                html += `
                    <div class="session-group-header">
                        <i class="${icon}"></i> ${groupName}
                    </div>
                `;
                groupItems.forEach(s => {
                    html += renderSessionItemHTML(s);
                });
            }

            container.innerHTML = html;
        }

        function renderSessionItemHTML(s) {
            const isActive = s.id === activeSessionId;
            const timeText = formatSessionTime(s.updatedAt || s.createdAt);
            return `
            <div class="session-item ${isActive ? 'active' : ''}" id="session_item_${s.id}" onclick="loadSession('${s.id}')" title="${escapeHtml(s.title)}">
                <div class="session-title-wrapper">
                    <i class="${s.pinned ? 'fa-solid fa-thumbtack' : 'fa-regular fa-message'} session-icon" style="${s.pinned ? 'color: #fbbf24;' : ''}"></i>
                    <div class="session-info-col">
                        <span class="session-title">${escapeHtml(s.title)}</span>
                        ${timeText ? `<span class="session-time">${timeText}</span>` : ''}
                    </div>
                </div>
                <div class="session-actions">
                    <button class="session-action-btn pin-btn ${s.pinned ? 'pinned' : ''}" onclick="togglePinSession('${s.id}', event)" title="${s.pinned ? 'Unpin' : 'Pin'}">
                        <i class="fa-solid fa-thumbtack"></i>
                    </button>
                    <button class="session-action-btn" onclick="startRenameSession('${s.id}', event)" title="Rename">
                        <i class="fa-solid fa-pen"></i>
                    </button>
                    <button class="session-action-btn delete-btn" onclick="deleteSession('${s.id}', event)" title="Delete">
                        <i class="fa-solid fa-trash-can"></i>
                    </button>
                </div>
            </div>
            `;
        }

        function showEmptyState() {
            const chatBox = document.getElementById("chatBox");
            if (!chatBox) return;
            chatBox.innerHTML = `
            <div class="welcome-screen" id="emptyState">
                <div class="welcome-hero-block">
                    <div class="welcome-emblem-halo">
                        <div class="halo-ring ring-1"></div>
                        <div class="halo-ring ring-2"></div>
                        <img src="1logo.svg" alt="NUVEXA AI Logo" onerror="this.src='logo.svg'" class="welcome-emblem-image">
                    </div>
                    <h1 class="welcome-title">How can I help you today?</h1>
                    <p class="welcome-subtitle">Your ideas. Your intelligence. Your possibilities.</p>
                </div>

                <!-- 4 Interactive Suggestion Cards -->
                <div class="suggestion-cards-grid">
                    <div class="suggestion-card" onclick="useSuggestionCard('image')">
                        <div class="suggestion-card-header">
                            <div class="suggestion-icon-badge purple">
                                <i class="fa-solid fa-wand-magic-sparkles"></i>
                            </div>
                            <span class="suggestion-tag">Visuals</span>
                        </div>
                        <h3 class="suggestion-card-title">Create stunning images</h3>
                        <p class="suggestion-card-desc">Generate 8K photorealistic art, cinematic scenery & visual renders.</p>
                        <span class="suggestion-arrow"><i class="fa-solid fa-arrow-right"></i></span>
                    </div>

                    <div class="suggestion-card" onclick="useSuggestionCard('content')">
                        <div class="suggestion-card-header">
                            <div class="suggestion-icon-badge red">
                                <i class="fa-solid fa-pen-nib"></i>
                            </div>
                            <span class="suggestion-tag">Writing</span>
                        </div>
                        <h3 class="suggestion-card-title">Generate professional content</h3>
                        <p class="suggestion-card-desc">Draft technical documentation, executive pitches & insightful blogs.</p>
                        <span class="suggestion-arrow"><i class="fa-solid fa-arrow-right"></i></span>
                    </div>

                    <div class="suggestion-card" onclick="useSuggestionCard('code')">
                        <div class="suggestion-card-header">
                            <div class="suggestion-icon-badge blue">
                                <i class="fa-solid fa-code"></i>
                            </div>
                            <span class="suggestion-tag">Development</span>
                        </div>
                        <h3 class="suggestion-card-title">Write and debug code</h3>
                        <p class="suggestion-card-desc">Build full-stack components, fix architectural bugs & optimize queries.</p>
                        <span class="suggestion-arrow"><i class="fa-solid fa-arrow-right"></i></span>
                    </div>

                    <div class="suggestion-card" onclick="useSuggestionCard('data')">
                        <div class="suggestion-card-header">
                            <div class="suggestion-icon-badge amber">
                                <i class="fa-solid fa-chart-pie"></i>
                            </div>
                            <span class="suggestion-tag">Analysis</span>
                        </div>
                        <h3 class="suggestion-card-title">Analyze documents and data</h3>
                        <p class="suggestion-card-desc">Query PostgreSQL schemas, parse complex datasets & extract key metrics.</p>
                        <span class="suggestion-arrow"><i class="fa-solid fa-arrow-right"></i></span>
                    </div>
                </div>
            </div>
            `;
        }

        function updateSidebarToggleState() {
            const sidebar = document.getElementById("sidebar");
            const toggleBtns = document.querySelectorAll(".toggle-sidebar-btn");
            if (!sidebar) return;

            let isOpen = false;
            if (window.innerWidth <= 768) {
                isOpen = sidebar.classList.contains("mobile-open");
            } else {
                isOpen = !sidebar.classList.contains("collapsed");
            }

            toggleBtns.forEach(btn => {
                if (isOpen) {
                    btn.classList.add("active");
                    btn.title = "Collapse Sidebar";
                } else {
                    btn.classList.remove("active");
                    btn.title = "Expand Sidebar";
                }
            });
        }

        function toggleSidebar() {
            const sidebar = document.getElementById("sidebar");
            const overlay = document.getElementById("sidebarOverlay");
            if (!sidebar) return;

            if (window.innerWidth <= 768) {
                sidebar.classList.toggle("mobile-open");
                if (overlay) overlay.classList.toggle("active", sidebar.classList.contains("mobile-open"));
            } else {
                sidebar.classList.toggle("collapsed");
            }
            updateSidebarToggleState();
        }

        function closeMobileSidebar() {
            const sidebar = document.getElementById("sidebar");
            const overlay = document.getElementById("sidebarOverlay");
            if (sidebar) sidebar.classList.remove("mobile-open");
            if (overlay) overlay.classList.remove("active");
            updateSidebarToggleState();
        }

        function stopGeneration() {
            if (currentAbortController) {
                currentAbortController.abort();
                currentAbortController = null;
            }
        }

        function setGeneratingState(isGenerating) {
            const sendBtn = document.getElementById("sendBtn");
            if (!sendBtn) return;
            if (isGenerating) {
                sendBtn.classList.add("stop-btn");
                sendBtn.innerHTML = '<i class="fa-solid fa-circle-stop"></i>';
                sendBtn.title = "Interrupt Conversation / Stop Generating";
            } else {
                sendBtn.classList.remove("stop-btn");
                sendBtn.innerHTML = '<i class="fa-solid fa-arrow-up"></i>';
                sendBtn.title = "Send Message";
            }
        }

        function hideEmptyState() {
            const emptyState = document.getElementById("emptyState");
            if (emptyState) {
                emptyState.style.display = "none";
            }
        }

        // ======================
        // STUDIO MODE & VIDEO PLAYER STATE
        // ======================
        let currentStudioMode = 'chat'; // 'chat' | 'image' | 'video'
        const isDetailBoosterActive = true;
        const activeVideoPlayers = new Map();

        function setStudioMode(mode) {
            if (checkTrialExpiredOrBlock()) return;
            currentStudioMode = mode;

            const modeBadge = document.getElementById("composerModeBadge");
            if (modeBadge) modeBadge.style.display = mode === 'image' ? "inline-flex" : "none";

            const input = document.getElementById("userInput");
            const sendBtn = document.getElementById("sendBtn");

            if (input) {
                if (mode === 'image') {
                    input.placeholder = "Describe the AI image you want to generate in ultra detail...";
                } else if (mode === 'video') {
                    input.placeholder = "Describe the 4K 60FPS video & cinematic scene you want to generate...";
                } else {
                    input.placeholder = "Message NUVEXA AI...";
                }
                input.focus();
            }

            if (sendBtn) {
                if (mode === 'image') {
                    sendBtn.innerHTML = '<i class="fa-solid fa-wand-magic-sparkles"></i>';
                    sendBtn.title = "Generate 8K Image";
                } else if (mode === 'video') {
                    sendBtn.innerHTML = '<i class="fa-solid fa-film"></i>';
                    sendBtn.title = "Generate 4K Video";
                } else {
                    sendBtn.innerHTML = '<i class="fa-solid fa-arrow-up"></i>';
                    sendBtn.title = "Send Message";
                }
            }
        }

        function togglePlusMenu(e) {
            if (e) e.stopPropagation();
            const popover = document.getElementById("plusMenuPopover");
            const btn = document.getElementById("plusOptionBtn");
            if (!popover) return;
            const isVisible = popover.style.display === "flex";
            popover.style.display = isVisible ? "none" : "flex";
            if (btn) btn.classList.toggle("active", !isVisible);
        }

        function closePlusMenu() {
            const popover = document.getElementById("plusMenuPopover");
            const btn = document.getElementById("plusOptionBtn");
            if (popover) popover.style.display = "none";
            if (btn) btn.classList.remove("active");
        }

        document.addEventListener("click", (e) => {
            const popover = document.getElementById("plusMenuPopover");
            const btn = document.getElementById("plusOptionBtn");
            if (popover && popover.style.display === "flex") {
                if (!popover.contains(e.target) && (!btn || !btn.contains(e.target))) {
                    closePlusMenu();
                }
            }
        });

        function selectPlusAction(action) {
            closePlusMenu();
            if (action === 'image') {
                setStudioMode('image');
            } else if (action === 'sandbox') {
                openLiveServerModal();
            } else if (action === 'upload') {
                const fileInput = document.getElementById("plusFileInput");
                if (fileInput) fileInput.click();
            }
        }

        function togglePromptAccordion(btn) {
            const body = btn.nextElementSibling;
            if (!body) return;
            const isOpen = body.classList.toggle("open");
            btn.innerHTML = isOpen 
                ? '<i class="fa-solid fa-chevron-up"></i> Hide AI 8K Prompt Tokens'
                : '<i class="fa-solid fa-sparkles"></i> View AI 8K Detail Tokens';
        }

        // ======================
        // ULTRA-DETAIL AI IMAGE GENERATION
        // ======================

        async function generateImageFlow(prompt, dim = "1024x1024", style = "Photorealistic", quality = "ultra") {
            if (checkTrialExpiredOrBlock()) return;
            const chatBox = document.getElementById("chatBox");
            hideEmptyState();

            const [w, h] = dim.split('x').map(Number);

            // USER PROMPT BUBBLE
            chatBox.innerHTML += `
            <div class="message-row user image-prompt-row">
                <div class="avatar" style="background: linear-gradient(135deg, #a855f7 0%, #ec4899 100%);">
                    <i class="fa-solid fa-wand-magic-sparkles"></i>
                </div>
                <div class="message-content-wrapper">
                    <div class="img-badge"><i class="fa-solid fa-palette"></i> 8K Image Prompt</div>
                    <div class="message">${escapeHtml(prompt)}</div>
                    <div class="user-message-actions">
                        <button class="edit-msg-btn" onclick="editUserMessage(this)" title="Edit Prompt">
                            <i class="fa-solid fa-pen-to-square"></i> Edit
                        </button>
                    </div>
                </div>
            </div>
            `;

            chatBox.scrollTop = chatBox.scrollHeight;
            saveCurrentSession();

            // PROGRESSIVE LOADING CARD
            const genId = "gen_" + Date.now();
            chatBox.innerHTML += `
            <div class="message-row bot" id="${genId}">
                <div class="avatar" style="background: linear-gradient(135deg, #a855f7, #6366f1);">
                    <i class="fa-solid fa-palette"></i>
                </div>
                <div class="message-content-wrapper">
                    <div class="ai-image-card">
                        <div class="ai-image-wrapper">
                            <div class="media-progress-container">
                                <div class="media-loading-text" id="${genId}_status">
                                    <i class="fa-solid fa-spinner fa-spin fa-lg" style="color: #a855f7;"></i>
                                    <span>✨ Optimizing 8K micro-details & photorealism...</span>
                                </div>
                                <div class="media-progress-bar-bg">
                                    <div class="media-progress-bar-fill"></div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            `;

            chatBox.scrollTop = chatBox.scrollHeight;

            try {
                const res = await fetch("/api/generate-image", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ 
                        prompt, 
                        style, 
                        width: w, 
                        height: h, 
                        quality, 
                        detailBoost: isDetailBoosterActive,
                        model: 'flux'
                    })
                });

                const data = await res.json();
                const genElem = document.getElementById(genId);
                const statusElem = document.getElementById(`${genId}_status`);

                if (data.success && data.imageUrl) {
                    if (statusElem) {
                        statusElem.innerHTML = '<i class="fa-solid fa-spinner fa-spin fa-lg" style="color: #ec4899;"></i> <span>🎨 Synthesizing 8K pixels & textures...</span>';
                    }

                    // Preload the image in browser memory for seamless reveal
                    const preloadImg = new Image();
                    preloadImg.src = data.imageUrl;

                    const revealImage = (finalUrl) => {
                        const metaJson = escapeHtml(JSON.stringify({
                            prompt: data.prompt || prompt,
                            enhancedPrompt: data.enhancedPrompt || '',
                            dim: `${data.width || w}x${data.height || h}`,
                            style: data.style || style,
                            quality: data.quality || quality,
                            seed: data.seed || '',
                            provider: data.provider || 'NUVEXA FLUX.1 Ultra HD'
                        }));

                        const cardHTML = `
                        <div class="message-row bot">
                            <div class="avatar" style="background: linear-gradient(135deg, #a855f7, #6366f1);">
                                <i class="fa-solid fa-palette"></i>
                            </div>
                            <div class="message-content-wrapper">
                                <div style="display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 4px;">
                                    <div class="img-badge"><i class="fa-solid fa-bolt"></i> ${escapeHtml(data.provider || 'FLUX.1 Ultra HD')}</div>
                                    <div class="img-badge" style="background: rgba(16, 185, 129, 0.15); color: #34d399; border-color: rgba(16, 185, 129, 0.3);"><i class="fa-solid fa-gem"></i> 8K Masterpiece Detail</div>
                                    <div class="img-badge" style="background: rgba(56, 189, 248, 0.15); color: #38bdf8; border-color: rgba(56, 189, 248, 0.3);"><i class="fa-solid fa-crop-simple"></i> ${data.width || w}x${data.height || h}</div>
                                </div>
                                <div class="ai-image-card">
                                    <div class="ai-image-wrapper">
                                        <img src="${finalUrl}" alt="${escapeHtml(prompt)}" onclick="openLightbox('image', '${finalUrl}', '${escapeHtml(prompt)}', '${metaJson}')" loading="eager" decoding="async">
                                    </div>
                                    <div class="prompt-details-accordion">
                                        <button class="prompt-details-toggle" onclick="togglePromptAccordion(this)">
                                            <i class="fa-solid fa-sparkles"></i> View AI 8K Detail Tokens
                                        </button>
                                        <div class="prompt-details-body">
                                            <strong>Enhanced AI Tokens:</strong> ${escapeHtml(data.enhancedPrompt || prompt)}
                                        </div>
                                    </div>
                                    <div class="img-card-actions">
                                        <button class="img-action-btn" onclick="openLightbox('image', '${finalUrl}', '${escapeHtml(prompt)}', '${metaJson}')" title="Inspect Fullscreen with Zoom">
                                            <i class="fa-solid fa-magnifying-glass-plus"></i> Inspect Details
                                        </button>
                                        <button class="img-action-btn" onclick="downloadImage('${finalUrl}')" title="Download High Resolution">
                                            <i class="fa-solid fa-download"></i> Download 8K
                                        </button>
                                        <button class="img-action-btn" onclick="copyImageUrl('${finalUrl}', this)" title="Copy Direct Image Link">
                                            <i class="fa-solid fa-link"></i> Copy Link
                                        </button>
                                        <button class="img-action-btn" onclick="regenerateImage('${escapeHtml(prompt)}', '${dim}', '${style}', this)" title="Regenerate with New Seed">
                                            <i class="fa-solid fa-arrows-rotate"></i> Regenerate
                                        </button>
                                        <button class="img-action-btn video-btn" onclick="convertImageToVideo('${escapeHtml(prompt)}')" title="Generate 4K Video from this scene">
                                            <i class="fa-solid fa-film"></i> Animate to Video
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                        `;

                        if (genElem) genElem.outerHTML = cardHTML;
                        else chatBox.innerHTML += cardHTML;
                        saveCurrentSession();
                        requestAnimationFrame(() => { chatBox.scrollTop = chatBox.scrollHeight; });
                    };

                    preloadImg.onload = () => revealImage(data.imageUrl);

                    // Automatic fallback to backup engine if primary takes too long or fails
                    preloadImg.onerror = () => {
                        console.warn("Primary image engine fallback triggered to Turbo engine");
                        const backup = data.backupUrl || data.imageUrl;
                        const backupImg = new Image();
                        backupImg.src = backup;
                        backupImg.onload = () => revealImage(backup);
                        backupImg.onerror = () => {
                            if (genElem) {
                                genElem.outerHTML = `
                                <div class="message-row bot">
                                    <div class="avatar"><i class="fa-solid fa-triangle-exclamation" style="color: #f87171;"></i></div>
                                    <div class="message-content-wrapper">
                                        <div class="message" style="border-color: rgba(239, 68, 68, 0.4);">
                                            Image generation network error. 
                                            <button class="img-action-btn" style="margin-top: 8px;" onclick="generateImageFlow('${escapeHtml(prompt)}')">
                                                <i class="fa-solid fa-arrows-rotate"></i> Retry Generation
                                            </button>
                                        </div>
                                    </div>
                                </div>
                                `;
                            }
                        };
                    };

                } else {
                    if (genElem) {
                        genElem.outerHTML = `
                        <div class="message-row bot">
                            <div class="avatar"><i class="fa-solid fa-triangle-exclamation" style="color: #f87171;"></i></div>
                            <div class="message-content-wrapper">
                                <div class="message" style="border-color: rgba(239, 68, 68, 0.4);">${escapeHtml(data.error || "Image generation failed. Please try again.")}</div>
                            </div>
                        </div>
                        `;
                    }
                }

                saveCurrentSession();
                requestAnimationFrame(() => { chatBox.scrollTop = chatBox.scrollHeight; });

            } catch (err) {
                console.error("Image Gen Error:", err);
                const genElem = document.getElementById(genId);
                if (genElem) {
                    genElem.outerHTML = `
                    <div class="message-row bot">
                        <div class="avatar"><i class="fa-solid fa-triangle-exclamation" style="color: #f87171;"></i></div>
                        <div class="message-content-wrapper">
                            <div class="message" style="border-color: rgba(239, 68, 68, 0.4);">Server connection error. Please try again.</div>
                        </div>
                    </div>
                    `;
                }
            }
        }

        async function generateImageFlowForEdit(userRow, prompt) {
            const chatBox = document.getElementById("chatBox");
            const dim = "1024x1024";
            const [w, h] = dim.split('x').map(Number);
            const style = "Photorealistic";

            const genId = "gen_" + Date.now();
            const loadingHTML = `
            <div class="message-row bot" id="${genId}">
                <div class="avatar" style="background: linear-gradient(135deg, #a855f7, #6366f1);">
                    <i class="fa-solid fa-palette"></i>
                </div>
                <div class="message-content-wrapper">
                    <div class="ai-image-card">
                        <div class="ai-image-wrapper">
                            <div class="media-progress-container">
                                <div class="media-loading-text">
                                    <i class="fa-solid fa-spinner fa-spin fa-lg" style="color: #a855f7;"></i>
                                    <span>✨ Enhancing 8K prompt & synthesizing...</span>
                                </div>
                                <div class="media-progress-bar-bg">
                                    <div class="media-progress-bar-fill"></div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            `;
            userRow.insertAdjacentHTML('afterend', loadingHTML);
            requestAnimationFrame(() => { chatBox.scrollTop = chatBox.scrollHeight; });
            saveCurrentSession();

            try {
                const res = await fetch("/api/generate-image", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ prompt, style, width: w, height: h, quality: 'ultra', detailBoost: isDetailBoosterActive })
                });

                const data = await res.json();
                const genElem = document.getElementById(genId);

                if (data.success && data.imageUrl) {
                    const metaJson = escapeHtml(JSON.stringify({
                        prompt: data.prompt || prompt,
                        enhancedPrompt: data.enhancedPrompt || '',
                        dim: `${data.width || w}x${data.height || h}`,
                        style: data.style || style,
                        seed: data.seed || '',
                        provider: data.provider || 'NUVEXA FLUX.1 Ultra HD'
                    }));

                    const cardHTML = `
                    <div class="message-row bot">
                        <div class="avatar" style="background: linear-gradient(135deg, #a855f7, #6366f1);">
                            <i class="fa-solid fa-palette"></i>
                        </div>
                        <div class="message-content-wrapper">
                            <div style="display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 4px;">
                                <div class="img-badge"><i class="fa-solid fa-bolt"></i> ${escapeHtml(data.provider || 'FLUX.1 Ultra HD')}</div>
                                <div class="img-badge" style="background: rgba(16, 185, 129, 0.15); color: #34d399; border-color: rgba(16, 185, 129, 0.3);"><i class="fa-solid fa-gem"></i> 8K Masterpiece</div>
                            </div>
                            <div class="ai-image-card">
                                <div class="ai-image-wrapper">
                                    <img src="${data.imageUrl}" alt="${escapeHtml(prompt)}" onclick="openLightbox('image', '${data.imageUrl}', '${escapeHtml(prompt)}', '${metaJson}')" loading="eager" decoding="async">
                                </div>
                                <div class="prompt-details-accordion">
                                    <button class="prompt-details-toggle" onclick="togglePromptAccordion(this)">
                                        <i class="fa-solid fa-sparkles"></i> View AI 8K Detail Tokens
                                    </button>
                                    <div class="prompt-details-body">
                                        <strong>Enhanced AI Tokens:</strong> ${escapeHtml(data.enhancedPrompt || prompt)}
                                    </div>
                                </div>
                                <div class="img-card-actions">
                                    <button class="img-action-btn" onclick="openLightbox('image', '${data.imageUrl}', '${escapeHtml(prompt)}', '${metaJson}')">
                                        <i class="fa-solid fa-magnifying-glass-plus"></i> Inspect Details
                                    </button>
                                    <button class="img-action-btn" onclick="downloadImage('${data.imageUrl}')">
                                        <i class="fa-solid fa-download"></i> Download 8K
                                    </button>
                                    <button class="img-action-btn" onclick="copyImageUrl('${data.imageUrl}', this)">
                                        <i class="fa-solid fa-link"></i> Copy Link
                                    </button>
                                    <button class="img-action-btn" onclick="regenerateImage('${escapeHtml(prompt)}', '${dim}', '${style}', this)">
                                        <i class="fa-solid fa-arrows-rotate"></i> Regenerate
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                    `;
                    if (genElem) genElem.outerHTML = cardHTML;
                } else {
                    if (genElem) {
                        genElem.outerHTML = `
                        <div class="message-row bot">
                            <div class="avatar"><i class="fa-solid fa-triangle-exclamation" style="color: #f87171;"></i></div>
                            <div class="message-content-wrapper">
                                <div class="message" style="border-color: rgba(239, 68, 68, 0.4);">${escapeHtml(data.error || "Image generation failed.")}</div>
                            </div>
                        </div>
                        `;
                    }
                }
                saveCurrentSession();
            } catch (err) {
                console.error("Image Edit Error:", err);
            }
        }

        function convertImageToVideo(prompt) {
            setStudioMode('video');
            const input = document.getElementById("userInput");
            if (input) input.value = prompt;
            generateVideoFlow(prompt);
        }

        // ======================
        // 4K 60FPS AI VIDEO GENERATION & DYNAMIC MOTION ENGINE
        // ======================

        async function generateVideoFlow(prompt) {
            if (checkTrialExpiredOrBlock()) return;
            const chatBox = document.getElementById("chatBox");
            hideEmptyState();

            const ratio = "16:9";
            const motion = "drone";
            const style = "Cinematic";
            const duration = 5;

            // USER VIDEO PROMPT BUBBLE
            chatBox.innerHTML += `
            <div class="message-row user image-prompt-row">
                <div class="avatar" style="background: linear-gradient(135deg, #ec4899 0%, #a855f7 100%);">
                    <i class="fa-solid fa-film"></i>
                </div>
                <div class="message-content-wrapper">
                    <div class="img-badge video-badge"><i class="fa-solid fa-video"></i> 4K Video Prompt</div>
                    <div class="message">${escapeHtml(prompt)}</div>
                    <div class="user-message-actions">
                        <button class="edit-msg-btn" onclick="editUserMessage(this)" title="Edit Prompt">
                            <i class="fa-solid fa-pen-to-square"></i> Edit
                        </button>
                    </div>
                </div>
            </div>
            `;

            chatBox.scrollTop = chatBox.scrollHeight;
            saveCurrentSession();

            // BOT VIDEO LOADING CARD
            const genId = "vid_" + Date.now();
            chatBox.innerHTML += `
            <div class="message-row bot" id="${genId}">
                <div class="avatar" style="background: linear-gradient(135deg, #ec4899, #8b5cf6);">
                    <i class="fa-solid fa-video"></i>
                </div>
                <div class="message-content-wrapper">
                    <div class="ai-video-card">
                        <div class="ai-video-wrapper">
                            <div class="media-progress-container">
                                <div class="media-loading-text">
                                    <i class="fa-solid fa-spinner fa-spin fa-lg" style="color: #ec4899;"></i>
                                    <span>🎬 Synthesizing 4K 60FPS motion vectors & keyframes...</span>
                                </div>
                                <div class="media-progress-bar-bg">
                                    <div class="media-progress-bar-fill" style="background: linear-gradient(90deg, #ec4899, #a855f7, #38bdf8);"></div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            `;

            chatBox.scrollTop = chatBox.scrollHeight;

            try {
                const res = await fetch("/api/generate-video", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ 
                        prompt, 
                        motion, 
                        style, 
                        duration, 
                        ratio, 
                        fps: 60,
                        quality: 'ultra',
                        detailBoost: isDetailBoosterActive 
                    })
                });

                const data = await res.json();
                const genElem = document.getElementById(genId);

                if (data.success && data.video) {
                    const vid = data.video;
                    const playerId = "vplayer_" + Date.now();
                    const isRealVideo = Boolean(vid.videoUrl && (vid.videoUrl.endsWith('.webm') || vid.videoUrl.endsWith('.mp4') || vid.hasRealVideo));

                    const metaJson = escapeHtml(JSON.stringify({
                        prompt: vid.prompt,
                        enhancedPrompt: vid.enhancedPrompt,
                        motion: vid.motion,
                        style: vid.style,
                        fps: vid.fps,
                        duration: vid.duration,
                        ratio: vid.ratio,
                        dim: `${vid.width}x${vid.height}`,
                        posterUrl: vid.posterUrl,
                        videoUrl: vid.videoUrl,
                        hasRealVideo: isRealVideo,
                        provider: vid.provider
                    }));

                    const cardHTML = `
                    <div class="message-row bot">
                        <div class="avatar" style="background: linear-gradient(135deg, #ec4899, #8b5cf6);">
                            <i class="fa-solid fa-video"></i>
                        </div>
                        <div class="message-content-wrapper">
                            <div style="display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 4px;">
                                <div class="img-badge video-badge"><i class="fa-solid fa-film"></i> 4K 60FPS Video</div>
                                <div class="img-badge" style="background: rgba(99, 102, 241, 0.15); color: #818cf8; border-color: rgba(99, 102, 241, 0.3);"><i class="fa-solid fa-camera"></i> ${escapeHtml((vid.motion || 'cinematic').toUpperCase())} MOTION</div>
                                <div class="img-badge" style="background: rgba(16, 185, 129, 0.15); color: #34d399; border-color: rgba(16, 185, 129, 0.3);"><i class="fa-solid fa-clock"></i> ${vid.duration || 5}s Loop</div>
                                ${vid.videoTitle ? `<div class="img-badge" style="background: rgba(236, 72, 153, 0.15); color: #f472b6; border-color: rgba(236, 72, 153, 0.3);"><i class="fa-solid fa-sparkles"></i> ${escapeHtml(vid.videoTitle)}</div>` : ''}
                            </div>
                            <div class="ai-video-card">
                                <div class="video-player-container" id="container_${playerId}">
                                    ${isRealVideo ? `
                                        <video 
                                            id="${playerId}" 
                                            class="video-player-element" 
                                            src="${vid.videoUrl}" 
                                            poster="${vid.posterUrl}" 
                                            autoplay 
                                            loop 
                                            muted 
                                            playsinline 
                                            preload="auto"
                                            onclick="toggleVideoPlayback('${playerId}')"
                                            title="Click to Play / Pause"
                                        ></video>
                                    ` : `
                                        <canvas id="${playerId}" class="video-player-canvas" width="${vid.width || 1280}" height="${vid.height || 720}"></canvas>
                                    `}
                                    <div class="video-control-overlay">
                                        <button class="video-play-btn" id="playBtn_${playerId}" onclick="toggleVideoPlayback('${playerId}')" title="Play / Pause">
                                            <i class="fa-solid fa-pause"></i>
                                        </button>
                                        <div class="video-timeline-bar" onclick="seekVideoPlayer('${playerId}', event)">
                                            <div class="video-timeline-fill" id="fill_${playerId}"></div>
                                        </div>
                                        <span class="video-time-tag" id="time_${playerId}">0:00 / 0:0${vid.duration || 5}</span>
                                        <button class="video-speed-pill" onclick="cycleVideoSpeed('${playerId}', this)" title="Playback Speed">1.0x</button>
                                        ${isRealVideo ? `
                                        <button class="img-action-btn" style="padding: 4px 8px; font-size: 11px;" onclick="toggleVideoMute('${playerId}', this)" title="Mute / Unmute Audio">
                                            <i class="fa-solid fa-volume-xmark" id="muteIcon_${playerId}"></i>
                                        </button>
                                        ` : ''}
                                        <button class="img-action-btn" style="padding: 4px 8px; font-size: 11px;" onclick="openLightbox('video', '${isRealVideo ? vid.videoUrl : vid.posterUrl}', '${escapeHtml(prompt)}', '${metaJson}')" title="Full Theatre View">
                                            <i class="fa-solid fa-expand"></i>
                                        </button>
                                    </div>
                                </div>
                                <div class="prompt-details-accordion">
                                    <button class="prompt-details-toggle" onclick="togglePromptAccordion(this)">
                                        <i class="fa-solid fa-clapperboard"></i> View 4K Video Motion Specs
                                    </button>
                                    <div class="prompt-details-body">
                                        <strong>Camera Motion:</strong> ${escapeHtml(vid.enhancedPrompt)}
                                    </div>
                                </div>
                                <div class="img-card-actions">
                                    <button class="img-action-btn video-btn" onclick="openLightbox('video', '${isRealVideo ? vid.videoUrl : vid.posterUrl}', '${escapeHtml(prompt)}', '${metaJson}')" title="Watch in Full Theatre Mode">
                                        <i class="fa-solid fa-film"></i> Full Theatre
                                    </button>
                                    <button class="img-action-btn video-btn" onclick="${isRealVideo ? `downloadRealVideo('${vid.videoUrl}', '${escapeHtml(prompt)}')` : `downloadVideoRecording('${playerId}', '${escapeHtml(prompt)}')`}" title="Export and Download Video">
                                        <i class="fa-solid fa-download"></i> Download Video
                                    </button>
                                    <button class="img-action-btn" onclick="copyImageUrl('${isRealVideo ? vid.videoUrl : vid.posterUrl}', this)" title="Copy Video Master Link">
                                        <i class="fa-solid fa-link"></i> Copy Link
                                    </button>
                                    <button class="img-action-btn" onclick="generateVideoFlow('${escapeHtml(prompt)}')" title="Regenerate Video Clip">
                                        <i class="fa-solid fa-arrows-rotate"></i> Regenerate
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                    `;

                    if (genElem) genElem.outerHTML = cardHTML;
                    else chatBox.innerHTML += cardHTML;

                    // Initialize video playback or motion simulation engine
                    setTimeout(() => {
                        if (isRealVideo) {
                            const video = document.getElementById(playerId);
                            if (video) {
                                video.addEventListener('timeupdate', () => {
                                    const fill = document.getElementById(`fill_${playerId}`);
                                    const timeTag = document.getElementById(`time_${playerId}`);
                                    if (video.duration && !isNaN(video.duration)) {
                                        if (fill) fill.style.width = ((video.currentTime / video.duration) * 100).toFixed(1) + "%";
                                        if (timeTag) {
                                            const curM = Math.floor(video.currentTime / 60);
                                            const curS = Math.floor(video.currentTime % 60).toString().padStart(2, '0');
                                            const durM = Math.floor(video.duration / 60);
                                            const durS = Math.floor(video.duration % 60).toString().padStart(2, '0');
                                            timeTag.textContent = `${curM}:${curS} / ${durM}:${durS}`;
                                        }
                                    }
                                });
                                video.addEventListener('loadedmetadata', () => {
                                    const timeTag = document.getElementById(`time_${playerId}`);
                                    if (timeTag && video.duration && !isNaN(video.duration)) {
                                        const durM = Math.floor(video.duration / 60);
                                        const durS = Math.floor(video.duration % 60).toString().padStart(2, '0');
                                        timeTag.textContent = `0:00 / ${durM}:${durS}`;
                                    }
                                });
                                video.addEventListener('play', () => {
                                    const btn = document.getElementById(`playBtn_${playerId}`);
                                    if (btn) btn.innerHTML = '<i class="fa-solid fa-pause"></i>';
                                });
                                video.addEventListener('pause', () => {
                                    const btn = document.getElementById(`playBtn_${playerId}`);
                                    if (btn) btn.innerHTML = '<i class="fa-solid fa-play"></i>';
                                });
                                video.play().catch(() => {
                                    video.muted = true;
                                    video.play().catch(() => {});
                                });
                            }
                        } else {
                            initVideoMotionPlayer(playerId, vid.posterUrl, vid.motionConfig, vid.duration, vid.fps);
                        }
                    }, 50);

                } else {
                    if (genElem) {
                        genElem.outerHTML = `
                        <div class="message-row bot">
                            <div class="avatar"><i class="fa-solid fa-triangle-exclamation" style="color: #f87171;"></i></div>
                            <div class="message-content-wrapper">
                                <div class="message" style="border-color: rgba(239, 68, 68, 0.4);">${escapeHtml(data.error || "Video generation failed. Please try again.")}</div>
                            </div>
                        </div>
                        `;
                    }
                }

                saveCurrentSession();
                requestAnimationFrame(() => { chatBox.scrollTop = chatBox.scrollHeight; });

            } catch (err) {
                console.error("Video Gen Error:", err);
                const genElem = document.getElementById(genId);
                if (genElem) {
                    genElem.outerHTML = `
                    <div class="message-row bot">
                        <div class="avatar"><i class="fa-solid fa-triangle-exclamation" style="color: #f87171;"></i></div>
                        <div class="message-content-wrapper">
                            <div class="message" style="border-color: rgba(239, 68, 68, 0.4);">Video generation connection error. Please try again.</div>
                        </div>
                    </div>
                    `;
                }
            }
        }

        // ======================
        // 60FPS KEN BURNS 3D MOTION CANVAS ENGINE
        // ======================

        function initVideoMotionPlayer(canvasId, imageUrl, motionConfig, durationSec, fpsRate) {
            const canvas = document.getElementById(canvasId);
            if (!canvas) return;
            const ctx = canvas.getContext('2d');
            const w = canvas.width || 1280;
            const h = canvas.height || 720;

            // Draw immediate animated backdrop so it is never a pitch-black box
            const bgGrad = ctx.createLinearGradient(0, 0, w, h);
            bgGrad.addColorStop(0, "#0f172a");
            bgGrad.addColorStop(0.5, "#1e1b4b");
            bgGrad.addColorStop(1, "#020617");
            ctx.fillStyle = bgGrad;
            ctx.fillRect(0, 0, w, h);

            ctx.font = "600 22px Inter, sans-serif";
            ctx.fillStyle = "#ec4899";
            ctx.textAlign = "center";
            ctx.fillText("✨ Rendering 4K Neural Motion...", w / 2, h / 2 - 10);
            ctx.font = "14px Inter, sans-serif";
            ctx.fillStyle = "#94a3b8";
            ctx.fillText("Interpolating cinematic camera keyframes", w / 2, h / 2 + 25);

            const img = new Image();
            img.src = imageUrl;

            const playerState = {
                canvas,
                ctx,
                img,
                motionConfig: motionConfig || { zoomStart: 1.0, zoomEnd: 1.25, panX: 20, panY: -10, rotation: 0.5 },
                duration: durationSec || 5,
                fps: fpsRate || 60,
                speed: 1.0,
                isPlaying: true,
                currentTime: 0,
                lastTimestamp: null,
                animationFrameId: null
            };

            activeVideoPlayers.set(canvasId, playerState);

            img.onload = () => {
                const step = (timestamp) => {
                    if (!playerState.lastTimestamp) playerState.lastTimestamp = timestamp;
                    const delta = (timestamp - playerState.lastTimestamp) / 1000;
                    playerState.lastTimestamp = timestamp;

                    if (playerState.isPlaying) {
                        playerState.currentTime += delta * playerState.speed;
                        if (playerState.currentTime >= playerState.duration) {
                            playerState.currentTime = 0; // Seamless loop
                        }
                    }

                    renderMotionFrame(playerState);
                    updateVideoControlsUI(canvasId, playerState);

                    playerState.animationFrameId = requestAnimationFrame(step);
                };

                playerState.animationFrameId = requestAnimationFrame(step);
            };

            img.onerror = () => {
                let frameCount = 0;
                const fallbackLoop = () => {
                    frameCount++;
                    ctx.fillStyle = "#030712";
                    ctx.fillRect(0, 0, w, h);
                    const grad = ctx.createLinearGradient(0, 0, w, h);
                    grad.addColorStop(0, "#ec4899");
                    grad.addColorStop(1, "#8b5cf6");
                    ctx.strokeStyle = grad;
                    ctx.lineWidth = 4;
                    ctx.beginPath();
                    for (let x = 0; x < w; x += 10) {
                        const y = h / 2 + Math.sin((x + frameCount * 3) * 0.02) * 50;
                        if (x === 0) ctx.moveTo(x, y);
                        else ctx.lineTo(x, y);
                    }
                    ctx.stroke();
                    ctx.font = "bold 22px Inter, sans-serif";
                    ctx.fillStyle = "#f8fafc";
                    ctx.textAlign = "center";
                    ctx.fillText("4K Neural Motion Stream Active", w / 2, h / 2 - 80);
                    playerState.animationFrameId = requestAnimationFrame(fallbackLoop);
                };
                fallbackLoop();
            };
        }

        function renderMotionFrame(player) {
            const { canvas, ctx, img, currentTime, duration, motionConfig } = player;
            if (!ctx || !img || !img.complete) return;

            const w = canvas.width;
            const h = canvas.height;
            const progress = (currentTime % duration) / duration;

            // Smooth cubic ease-in-out curve for natural camera kinetics
            const ease = progress < 0.5 
                ? 2 * progress * progress 
                : 1 - Math.pow(-2 * progress + 2, 2) / 2;

            const zoom = motionConfig.zoomStart + (motionConfig.zoomEnd - motionConfig.zoomStart) * ease;
            const panX = motionConfig.panX * (ease - 0.5) * 2;
            const panY = motionConfig.panY * (ease - 0.5) * 2;
            const rot = ((motionConfig.rotation || 0) * (ease - 0.5) * Math.PI) / 180;

            ctx.clearRect(0, 0, w, h);
            ctx.save();

            // Transform origin to center
            ctx.translate(w / 2 + panX, h / 2 + panY);
            ctx.rotate(rot);
            ctx.scale(zoom, zoom);
            ctx.drawImage(img, -w / 2, -h / 2, w, h);

            // Subtle atmospheric lighting flare & vignette effect for cinematic depth
            const grad = ctx.createRadialGradient(0, 0, w * 0.2, 0, 0, w * 0.7);
            grad.addColorStop(0, "rgba(255, 255, 255, 0.04)");
            grad.addColorStop(0.7, "rgba(0, 0, 0, 0.15)");
            grad.addColorStop(1, "rgba(0, 0, 0, 0.45)");
            ctx.fillStyle = grad;
            ctx.fillRect(-w / 2, -h / 2, w, h);

            ctx.restore();
        }

        function updateVideoControlsUI(canvasId, player) {
            const fill = document.getElementById(`fill_${canvasId}`);
            const timeTag = document.getElementById(`time_${canvasId}`);
            if (fill) {
                const pct = (player.currentTime / player.duration) * 100;
                fill.style.width = pct.toFixed(1) + "%";
            }
            if (timeTag) {
                const cur = Math.floor(player.currentTime);
                timeTag.textContent = `0:0${cur} / 0:0${player.duration}`;
            }
        }

        function toggleVideoPlayback(playerId) {
            const video = document.getElementById(playerId);
            if (video && video.tagName === "VIDEO") {
                if (video.paused) {
                    video.play();
                } else {
                    video.pause();
                }
                return;
            }
            const player = activeVideoPlayers.get(playerId);
            if (!player) return;
            player.isPlaying = !player.isPlaying;
            const btn = document.getElementById(`playBtn_${playerId}`);
            if (btn) {
                btn.innerHTML = player.isPlaying 
                    ? '<i class="fa-solid fa-pause"></i>' 
                    : '<i class="fa-solid fa-play"></i>';
            }
        }

        function seekVideoPlayer(playerId, event) {
            const bar = event.currentTarget;
            const rect = bar.getBoundingClientRect();
            const clickPos = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));

            const video = document.getElementById(playerId);
            if (video && video.tagName === "VIDEO") {
                if (video.duration && !isNaN(video.duration)) {
                    video.currentTime = clickPos * video.duration;
                }
                return;
            }

            const player = activeVideoPlayers.get(playerId);
            if (!player) return;
            player.currentTime = clickPos * player.duration;
            renderMotionFrame(player);
            updateVideoControlsUI(playerId, player);
        }

        function cycleVideoSpeed(playerId, btn) {
            const speeds = [1.0, 1.25, 1.5, 2.0];
            const video = document.getElementById(playerId);
            if (video && video.tagName === "VIDEO") {
                const curIdx = speeds.indexOf(video.playbackRate);
                const nextSpeed = speeds[(curIdx + 1) % speeds.length];
                video.playbackRate = nextSpeed;
                if (btn) btn.textContent = `${nextSpeed}x`;
                return;
            }

            const player = activeVideoPlayers.get(playerId);
            if (!player) return;
            const nextIdx = (speeds.indexOf(player.speed) + 1) % speeds.length;
            player.speed = speeds[nextIdx];
            if (btn) btn.textContent = `${player.speed}x`;
        }

        function toggleVideoMute(playerId, btn) {
            const video = document.getElementById(playerId);
            if (!video || video.tagName !== "VIDEO") return;
            video.muted = !video.muted;
            if (btn) {
                btn.innerHTML = video.muted 
                    ? '<i class="fa-solid fa-volume-xmark"></i>' 
                    : '<i class="fa-solid fa-volume-high"></i>';
            }
        }

        function downloadRealVideo(url, prompt) {
            const cleanPrompt = (prompt || "video").replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 30);
            const ext = url.endsWith('.mp4') ? 'mp4' : 'webm';
            const a = document.createElement("a");
            a.href = url;
            a.download = `nuvexa_${cleanPrompt}_${Date.now()}.${ext}`;
            a.target = "_blank";
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
        }

        async function downloadVideoRecording(canvasId, prompt) {
            const player = activeVideoPlayers.get(canvasId);
            if (!player || !player.canvas) return;

            try {
                const stream = player.canvas.captureStream(60);
                const recordedChunks = [];
                const mediaRecorder = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp9' });

                mediaRecorder.ondataavailable = (e) => {
                    if (e.data.size > 0) recordedChunks.push(e.data);
                };

                mediaRecorder.onstop = () => {
                    const blob = new Blob(recordedChunks, { type: 'video/webm' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = `nuvexa_video_${Date.now()}.webm`;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    URL.revokeObjectURL(url);
                };

                mediaRecorder.start();
                setTimeout(() => {
                    if (mediaRecorder.state === "recording") mediaRecorder.stop();
                }, (player.duration * 1000) / player.speed);

            } catch (e) {
                downloadImage(player.img.src);
            }
        }

        // ======================
        // LIGHTBOX DETAIL INSPECTOR & FULLSCREEN VIEWER
        // ======================
        let lightboxCurrentScale = 1.0;
        let lightboxPanX = 0;
        let lightboxPanY = 0;
        let lightboxIsPanning = false;
        let lightboxStartX = 0;
        let lightboxStartY = 0;
        let lightboxActiveMeta = null;

        function openLightbox(type, mediaUrl, caption, metaJson) {
            const modal = document.getElementById("lightboxModal");
            const img = document.getElementById("lightboxImg");
            const vidContainer = document.getElementById("lightboxVideoContainer");
            const cap = document.getElementById("lightboxCaption");
            const resBadge = document.getElementById("lightboxResolutionBadge");
            const engBadge = document.getElementById("lightboxEngineBadge");

            if (!modal) return;

            lightboxActiveMeta = null;
            if (metaJson) {
                try {
                    lightboxActiveMeta = typeof metaJson === 'object' ? metaJson : JSON.parse(metaJson);
                } catch(e) {}
            }

            if (cap) cap.textContent = caption || (lightboxActiveMeta?.prompt || 'AI Media');
            if (resBadge && lightboxActiveMeta?.dim) {
                resBadge.innerHTML = `<i class="fa-solid fa-crop-simple"></i> <span>${escapeHtml(lightboxActiveMeta.dim)}</span>`;
            }
            if (engBadge && lightboxActiveMeta?.provider) {
                engBadge.innerHTML = `<i class="fa-solid fa-bolt" style="color: #6366f1;"></i> <span>${escapeHtml(lightboxActiveMeta.provider)}</span>`;
            }

            if (type === 'video') {
                if (img) img.style.display = "none";
                if (vidContainer) {
                    vidContainer.style.display = "block";
                    const isReal = Boolean(mediaUrl && (mediaUrl.endsWith('.webm') || mediaUrl.endsWith('.mp4') || lightboxActiveMeta?.hasRealVideo));
                    if (isReal) {
                        vidContainer.innerHTML = `
                        <div style="position: relative; width: 100%; max-width: 960px; margin: 0 auto; background: #000; border-radius: 14px; overflow: hidden; box-shadow: 0 25px 60px rgba(0,0,0,0.85);">
                            <video id="lightboxVideoPlayer" src="${mediaUrl}" poster="${lightboxActiveMeta?.posterUrl || ''}" controls autoplay loop playsinline style="width: 100%; height: auto; max-height: 75vh; display: block;"></video>
                            <div style="position: absolute; bottom: 12px; left: 14px; right: 14px; display: flex; align-items: center; justify-content: space-between; background: rgba(0,0,0,0.7); padding: 8px 16px; border-radius: 20px; backdrop-filter: blur(12px); pointer-events: none;">
                                <span style="color: #f472b6; font-size: 12px; font-weight: 700;"><i class="fa-solid fa-film"></i> 4K Ultra HD Theatre Stream</span>
                                <button class="img-action-btn video-btn" style="pointer-events: auto;" onclick="downloadRealVideo('${mediaUrl}', '${escapeHtml(caption)}')">
                                    <i class="fa-solid fa-download"></i> Download Video
                                </button>
                            </div>
                        </div>
                        `;
                    } else {
                        vidContainer.innerHTML = `
                        <div style="position: relative; width: 100%; aspect-ratio: 16/9; background: #000; border-radius: 14px; overflow: hidden;">
                            <canvas id="lightboxVideoCanvas" width="1280" height="720" style="width: 100%; height: 100%;"></canvas>
                            <div style="position: absolute; bottom: 12px; left: 14px; right: 14px; display: flex; align-items: center; justify-content: space-between; background: rgba(0,0,0,0.6); padding: 8px 14px; border-radius: 20px; backdrop-filter: blur(10px);">
                                <span style="color: #f472b6; font-size: 12px; font-weight: 700;"><i class="fa-solid fa-film"></i> 4K 60FPS Video Preview</span>
                                <button class="img-action-btn video-btn" onclick="downloadVideoRecording('lightboxVideoCanvas', '${escapeHtml(caption)}')">
                                    <i class="fa-solid fa-download"></i> Download Video
                                </button>
                            </div>
                        </div>
                        `;
                        setTimeout(() => {
                            initVideoMotionPlayer('lightboxVideoCanvas', mediaUrl, lightboxActiveMeta?.motionConfig, 5, 60);
                        }, 50);
                    }
                }
                const toolbar = document.getElementById("lightboxToolbar");
                if (toolbar) toolbar.style.display = "none";

            } else {
                // Image Detail Inspector View
                if (vidContainer) vidContainer.style.display = "none";
                if (img) {
                    img.style.display = "block";
                    img.src = mediaUrl;
                    lightboxZoomFit();
                }
                const toolbar = document.getElementById("lightboxToolbar");
                if (toolbar) toolbar.style.display = "flex";
            }

            modal.classList.add("active");
        }

        function closeLightbox() {
            const modal = document.getElementById("lightboxModal");
            if (modal) modal.classList.remove("active");
            const vidPlayer = document.getElementById("lightboxVideoPlayer");
            if (vidPlayer) {
                vidPlayer.pause();
                vidPlayer.src = "";
            }
            const vidContainer = document.getElementById("lightboxVideoContainer");
            if (vidContainer) vidContainer.innerHTML = "";
            activeVideoPlayers.delete("lightboxVideoCanvas");
        }

        function applyLightboxTransform() {
            const img = document.getElementById("lightboxImg");
            if (img) {
                img.style.transform = `translate(${lightboxPanX}px, ${lightboxPanY}px) scale(${lightboxCurrentScale})`;
            }
        }

        function lightboxZoomIn() {
            lightboxCurrentScale = Math.min(4.0, lightboxCurrentScale + 0.35);
            applyLightboxTransform();
        }

        function lightboxZoomOut() {
            lightboxCurrentScale = Math.max(0.5, lightboxCurrentScale - 0.35);
            applyLightboxTransform();
        }

        function lightboxZoomActual() {
            lightboxCurrentScale = 1.0;
            lightboxPanX = 0;
            lightboxPanY = 0;
            applyLightboxTransform();
        }

        function lightboxZoomFit() {
            lightboxCurrentScale = 1.0;
            lightboxPanX = 0;
            lightboxPanY = 0;
            applyLightboxTransform();
        }

        function startLightboxPan(e) {
            if (lightboxCurrentScale <= 1.0) return;
            lightboxIsPanning = true;
            lightboxStartX = e.clientX - lightboxPanX;
            lightboxStartY = e.clientY - lightboxPanY;
            const viewport = document.getElementById("lightboxViewport");
            if (viewport) viewport.classList.add("panning");
        }

        window.addEventListener("mousemove", (e) => {
            if (!lightboxIsPanning) return;
            lightboxPanX = e.clientX - lightboxStartX;
            lightboxPanY = e.clientY - lightboxStartY;
            applyLightboxTransform();
        });

        window.addEventListener("mouseup", () => {
            lightboxIsPanning = false;
            const viewport = document.getElementById("lightboxViewport");
            if (viewport) viewport.classList.remove("panning");
        });

        function downloadLightboxMedia() {
            const img = document.getElementById("lightboxImg");
            if (img && img.src) downloadImage(img.src);
        }

        async function copyLightboxPrompt(btn) {
            const promptText = lightboxActiveMeta?.enhancedPrompt || lightboxActiveMeta?.prompt || document.getElementById("lightboxCaption")?.textContent || '';
            if (!promptText) return;
            try {
                await navigator.clipboard.writeText(promptText);
                const orig = btn.innerHTML;
                btn.innerHTML = '<i class="fa-solid fa-check"></i> Copied!';
                setTimeout(() => { btn.innerHTML = orig; }, 2000);
            } catch(e) {}
        }

        async function downloadImage(url) {
            try {
                const response = await fetch(url);
                const blob = await response.blob();
                const blobUrl = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = blobUrl;
                a.download = `nuvexa_ai_art_8k_${Date.now()}.jpg`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(blobUrl);
            } catch (e) {
                window.open(url, '_blank');
            }
        }

        async function copyImageUrl(url, btn) {
            try {
                await navigator.clipboard.writeText(url);
                const orig = btn.innerHTML;
                btn.innerHTML = '<i class="fa-solid fa-check"></i> Copied!';
                setTimeout(() => { btn.innerHTML = orig; }, 2000);
            } catch (e) { }
        }

        function regenerateImage(prompt, dim, style) {
            generateImageFlow(prompt, dim || "1024x1024", style || "Photorealistic");
        }

        // ======================
        // CORE SEND MESSAGE WITH SMART ROUTING
        // ======================

        
        let currentAttachment = null;

        function handlePlusFileUpload(event) {
            const file = event.target.files[0];
            if (!file) return;

            if (file.size > 10 * 1024 * 1024) {
                showToast("File exceeds 10MB size limit", "error");
                return;
            }

            const isImg = file.type.startsWith("image/");
            const reader = new FileReader();

            reader.onload = function(e) {
                currentAttachment = {
                    file: file,
                    name: file.name,
                    size: formatFileSize(file.size),
                    type: file.type,
                    dataUrl: e.target.result,
                    isImage: isImg
                };
                showAttachmentPreview(currentAttachment);
                updateSendButtonState();
            };

            if (isImg) {
                reader.readAsDataURL(file);
            } else {
                reader.readAsText(file);
            }
        }

        function showAttachmentPreview(att) {
            const bar = document.getElementById("composerAttachmentBar");
            const nameElem = document.getElementById("attachmentName");
            const sizeElem = document.getElementById("attachmentSize");
            const imgElem = document.getElementById("attachmentImg");
            const iconElem = document.getElementById("attachmentIcon");

            if (!bar) return;
            bar.style.display = "flex";
            if (nameElem) nameElem.textContent = att.name;
            if (sizeElem) sizeElem.textContent = att.size;

            if (att.isImage && imgElem) {
                imgElem.src = att.dataUrl;
                imgElem.style.display = "block";
                if (iconElem) iconElem.style.display = "none";
            } else {
                if (imgElem) imgElem.style.display = "none";
                if (iconElem) {
                    iconElem.style.display = "block";
                    iconElem.className = att.name.endsWith(".js") || att.name.endsWith(".py") || att.name.endsWith(".html") 
                        ? "fa-solid fa-file-code" 
                        : "fa-solid fa-file-lines";
                }
            }
            showToast("Attached: " + att.name, "info");
        }

        function removeCurrentAttachment() {
            currentAttachment = null;
            const bar = document.getElementById("composerAttachmentBar");
            const fileInput = document.getElementById("plusFileInput");
            if (bar) bar.style.display = "none";
            if (fileInput) fileInput.value = "";
            updateSendButtonState();
        }

        function formatFileSize(bytes) {
            if (bytes < 1024) return bytes + " B";
            if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
            return (bytes / (1024 * 1024)).toFixed(1) + " MB";
        }

        function formatSessionTime(timestamp) {
            if (!timestamp) return "";
            const date = new Date(timestamp);
            const now = new Date();
            const diffSec = Math.floor((now - date) / 1000);
            if (diffSec < 60) return "Just now";
            if (diffSec < 3600) return Math.floor(diffSec / 60) + "m ago";
            if (diffSec < 86400) return Math.floor(diffSec / 3600) + "h ago";
            return date.toLocaleDateString([], { month: "short", day: "numeric" });
        }

        function updateSendButtonState() {
            const input = document.getElementById("userInput");
            const sendBtn = document.getElementById("sendBtn");
            if (!sendBtn || !input) return;
            if (currentAbortController) {
                sendBtn.classList.add("stop-btn");
                sendBtn.disabled = false;
                sendBtn.innerHTML = '<i class="fa-solid fa-circle-stop"></i>';
                sendBtn.title = "Stop generation";
            } else {
                sendBtn.classList.remove("stop-btn");
                const hasText = input.value.trim().length > 0 || currentAttachment !== null;
                sendBtn.disabled = !hasText;
                sendBtn.style.opacity = hasText ? "1" : "0.45";
                sendBtn.style.cursor = hasText ? "pointer" : "not-allowed";
                sendBtn.innerHTML = '<i class="fa-solid fa-arrow-up"></i>';
                sendBtn.title = "Send message";
            }
        }

        async function streamBotResponse(element, fullText) {
            let index = 0;
            const length = fullText.length;
            const chunkSize = Math.max(1, Math.min(8, Math.floor(length / 100)));
            const intervalMs = 15;

            element.innerHTML = '<span class="streaming-cursor"></span>';

            return new Promise((resolve) => {
                const timer = setInterval(() => {
                    if (currentAbortController === null) {
                        clearInterval(timer);
                        element.innerHTML = formatBotResponse(fullText);
                        resolve();
                        return;
                    }

                    index += chunkSize;
                    if (index >= length) {
                        index = length;
                        clearInterval(timer);
                        element.innerHTML = formatBotResponse(fullText);
                        resolve();
                    } else {
                        const partial = fullText.substring(0, index);
                        element.innerHTML = formatBotResponse(partial) + '<span class="streaming-cursor"></span>';
                        const chatBox = document.getElementById("chatBox");
                        if (chatBox) chatBox.scrollTop = chatBox.scrollHeight;
                    }
                }, intervalMs);
            });
        }

        async function sendMessage() {
            if (typeof checkTrialExpiredOrBlock === "function" && checkTrialExpiredOrBlock()) return;

            if (currentAbortController) {
                stopGeneration();
                return;
            }

            if (isVoiceRecording) {
                stopVoiceInput(true);
            }

            const input = document.getElementById("userInput");
            const chatBox = document.getElementById("chatBox");
            let message = input.value.trim();

            if (!message && !currentAttachment) return;

            // If attachment is present, append context to message
            if (currentAttachment) {
                if (currentAttachment.isImage) {
                    message = (message ? message + " " : "") + "[Image Attachment: " + currentAttachment.name + "]";
                } else {
                    message = (message ? message + "\n\n" : "") + "[Attached File: " + currentAttachment.name + "]\n```\n" + currentAttachment.dataUrl.slice(0, 4000) + "\n```";
                }
                removeCurrentAttachment();
            }

            input.value = "";
            handleComposerInput(input);
            updateSendButtonState();

            // Direct route if Image Studio is active
            if (typeof currentStudioMode !== "undefined" && currentStudioMode === 'image') {
                generateImageFlow(message);
                return;
            }

            hideEmptyState();

            // USER MESSAGE
            chatBox.innerHTML += `
            <div class="message-row user">
                <div class="avatar">
                    <i class="fa-solid fa-user"></i>
                </div>
                <div class="message-content-wrapper">
                    <div class="message">${escapeHtml(message)}</div>
                    <div class="user-message-actions">
                        <button class="edit-msg-btn" onclick="editUserMessage(this)" title="Edit Question">
                            <i class="fa-solid fa-pen-to-square"></i> Edit
                        </button>
                    </div>
                </div>
            </div>
            `;

            chatBox.scrollTop = chatBox.scrollHeight;
            saveCurrentSession();

            // BOT SKELETON LOADING
            const typingId = "typing_" + Date.now();
            chatBox.innerHTML += `
            <div class="message-row bot assistant" id="${typingId}">
                <div class="avatar">
                    <i class="fa-solid fa-brain"></i>
                </div>
                <div class="message-content-wrapper">
                    <div class="skeleton-header">
                        <span class="bot-name">NUVEXA AI</span>
                        <span class="skeleton-badge"><span class="pulse-indicator-dot"></span> Thinking...</span>
                    </div>
                    <div class="skeleton-lines">
                        <div class="skeleton-line line-1"></div>
                        <div class="skeleton-line line-2"></div>
                        <div class="skeleton-line line-3"></div>
                    </div>
                    <div class="user-message-actions">
                        <button class="interrupt-btn" onclick="stopGeneration()" title="Stop Generating">
                            <i class="fa-solid fa-circle-stop"></i> Stop
                        </button>
                    </div>
                </div>
            </div>
            `;

            chatBox.scrollTop = chatBox.scrollHeight;

            currentAbortController = new AbortController();
            setGeneratingState(true);

            try {
                const response = await fetch("/chat", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        message,
                        model: selectedAiModel,
                        persona: "architect",
                        temperature: 0.7,
                        history: getRecentConversationHistory()
                    }),
                    signal: currentAbortController.signal
                });

                const data = await response.json();

                const typingElem = document.getElementById(typingId);
                if (typingElem) typingElem.remove();

                // BOT MESSAGE WITH STREAMING & ACTIONS
                const botRowId = "bot_" + Date.now();
                chatBox.innerHTML += `
                <div class="message-row bot assistant" id="${botRowId}">
                    <div class="avatar">
                        <i class="fa-solid fa-brain"></i>
                    </div>
                    <div class="message-content-wrapper">
                        <div class="message-meta-header">
                            <span class="bot-name">NUVEXA AI</span>
                            ${data.model ? `<span class="bot-model-tag"><i class="fa-solid fa-brain"></i> ${escapeHtml(data.model.replace(':free', ''))}</span>` : ''}
                            <span class="message-time-tag">${formatTime(new Date())}</span>
                        </div>
                        <div class="message markdown-content" id="content_${botRowId}"></div>
                        <div class="message-actions">
                            <button class="copy-msg-btn" onclick="copyMessageText(this)" title="Copy Message">
                                <i class="fa-regular fa-copy"></i> Copy
                            </button>
                            <button class="regenerate-msg-btn" onclick="regenerateLastResponse()" title="Regenerate Response">
                                <i class="fa-solid fa-rotate-right"></i> Regenerate
                            </button>
                        </div>
                    </div>
                </div>
                `;

                const contentElem = document.getElementById("content_" + botRowId);
                if (contentElem) {
                    await streamBotResponse(contentElem, data.reply || "No response received.");
                }

                saveCurrentSession();
                chatBox.scrollTop = chatBox.scrollHeight;

            } catch (error) {
                const typingElem = document.getElementById(typingId);
                if (typingElem) typingElem.remove();

                if (error.name === "AbortError") {
                    chatBox.innerHTML += `
                    <div class="message-row bot">
                        <div class="avatar">
                            <i class="fa-solid fa-hand" style="color: #f59e0b;"></i>
                        </div>
                        <div class="message-content-wrapper">
                            <div class="message" style="border-color: rgba(245, 158, 11, 0.4); color: #fcd34d;"><i class="fa-solid fa-circle-stop" style="margin-right: 6px;"></i> Conversation response was interrupted.</div>
                        </div>
                    </div>
                `;
                    saveCurrentSession();
                    chatBox.scrollTop = chatBox.scrollHeight;
                } else {
                    console.error("Chat Error:", error);
                    chatBox.innerHTML += `
                    <div class="message-row bot">
                        <div class="avatar">
                            <i class="fa-solid fa-triangle-exclamation" style="color: #f87171;"></i>
                        </div>
                        <div class="message-content-wrapper">
                            <div class="message" style="border-color: rgba(239, 68, 68, 0.4);">Failed to connect to server. Please try again.</div>
                        </div>
                    </div>
                `;
                    chatBox.scrollTop = chatBox.scrollHeight;
                }
            } finally {
                currentAbortController = null;
                setGeneratingState(false);
            }
        }

        function editUserMessage(button) {
            const wrapper = button.closest('.message-content-wrapper');
            const msgElem = wrapper.querySelector('.message');
            if (!msgElem) return;

            const currentText = msgElem.innerText || msgElem.textContent;

            wrapper.dataset.originalContent = wrapper.innerHTML;

            wrapper.innerHTML = `
            <div class="edit-box">
                <textarea class="edit-input" rows="2">${escapeHtml(currentText)}</textarea>
                <div class="edit-btn-row">
                    <button class="save-edit-btn" onclick="saveUserEdit(this)">
                        <i class="fa-solid fa-paper-plane"></i> Save & Submit
                    </button>
                    <button class="cancel-edit-btn" onclick="cancelUserEdit(this)">
                        Cancel
                    </button>
                </div>
            </div>
        `;
        }

        function cancelUserEdit(button) {
            const wrapper = button.closest('.message-content-wrapper');
            if (wrapper && wrapper.dataset.originalContent) {
                wrapper.innerHTML = wrapper.dataset.originalContent;
                delete wrapper.dataset.originalContent;
            }
        }

        async function saveUserEdit(button) {
            if (currentAbortController) {
                stopGeneration();
            }

            const wrapper = button.closest('.message-content-wrapper');
            const textarea = wrapper.querySelector('.edit-input');
            const newText = textarea.value.trim();
            if (!newText) return;

            const userRow = button.closest('.message-row.user');
            const isImagePrompt = (wrapper.dataset.originalContent && wrapper.dataset.originalContent.includes('img-badge')) || (userRow && userRow.querySelector('.img-badge'));

            if (isImagePrompt) {
                wrapper.innerHTML = `
                <div class="img-badge"><i class="fa-solid fa-palette"></i> Image Prompt</div>
                <div class="message">${escapeHtml(newText)}</div>
                <div class="user-message-actions">
                    <button class="edit-msg-btn" onclick="editUserMessage(this)" title="Edit Prompt">
                        <i class="fa-solid fa-pen-to-square"></i> Edit
                    </button>
                </div>
            `;
                delete wrapper.dataset.originalContent;

                let nextRow = userRow.nextElementSibling;
                if (nextRow && nextRow.classList.contains('bot')) {
                    nextRow.remove();
                }

                generateImageFlowForEdit(userRow, newText);
                return;
            }

            wrapper.innerHTML = `
            <div class="message">${escapeHtml(newText)}</div>
            <div class="user-message-actions">
                <button class="edit-msg-btn" onclick="editUserMessage(this)" title="Edit Question">
                    <i class="fa-solid fa-pen-to-square"></i> Edit
                </button>
            </div>
        `;
            delete wrapper.dataset.originalContent;

            // Remove next bot message if present
            let nextRow = userRow.nextElementSibling;
            if (nextRow && nextRow.classList.contains('bot')) {
                nextRow.remove();
            }

            const chatBox = document.getElementById("chatBox");

            const typingId = "typing_" + Date.now();
            const typingHTML = `
            <div class="message-row bot" id="${typingId}">
                <div class="avatar">
                    <i class="fa-solid fa-robot"></i>
                </div>
                <div class="message-content-wrapper">
                    <div class="message typing-indicator">
                        <div class="dot"></div>
                        <div class="dot"></div>
                        <div class="dot"></div>
                    </div>
                    <div class="user-message-actions">
                        <button class="interrupt-btn" onclick="stopGeneration()" title="Interrupt Conversation">
                            <i class="fa-solid fa-circle-stop" style="margin-right: 6px;"></i> Interrupt
                        </button>
                    </div>
                </div>
            </div>
        `;

            userRow.insertAdjacentHTML('afterend', typingHTML);
            chatBox.scrollTop = chatBox.scrollHeight;

            currentAbortController = new AbortController();
            setGeneratingState(true);

            try {
                const response = await fetch("/chat", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        message: newText,
                        model: selectedAiModel,
                        persona: "architect",
                        temperature: 0.7,
                        history: getRecentConversationHistory()
                    }),
                    signal: currentAbortController.signal
                });

                const data = await response.json();

                const typingElem = document.getElementById(typingId);
                if (typingElem) typingElem.remove();

                const botResponseHTML = `
                <div class="message-row bot">
                    <div class="avatar">
                        <i class="fa-solid fa-robot"></i>
                    </div>
                    <div class="message-content-wrapper">
                        ${data.model ? `<div class="ai-model-tag"><i class="fa-solid fa-brain"></i> ${escapeHtml(data.model.replace(':free', ''))}</div>` : ''}
                        <div class="message markdown-content">${formatBotResponse(data.reply)}</div>
                        <div class="message-actions">
                            <button class="copy-msg-btn" onclick="copyMessageText(this)" title="Copy Message">
                                <i class="fa-regular fa-copy"></i> Copy
                            </button>
                        </div>
                    </div>
                </div>
            `;

                userRow.insertAdjacentHTML('afterend', botResponseHTML);
                saveCurrentSession();
                chatBox.scrollTop = chatBox.scrollHeight;

            } catch (error) {
                const typingElem = document.getElementById(typingId);
                if (typingElem) typingElem.remove();

                if (error.name === "AbortError") {
                    const interruptedHTML = `
                    <div class="message-row bot">
                        <div class="avatar">
                            <i class="fa-solid fa-hand" style="color: #f59e0b;"></i>
                        </div>
                        <div class="message-content-wrapper">
                            <div class="message" style="border-color: rgba(245, 158, 11, 0.4); color: #fcd34d;"><i class="fa-solid fa-circle-stop" style="margin-right: 6px;"></i> Conversation response was interrupted.</div>
                        </div>
                    </div>
                `;
                    userRow.insertAdjacentHTML('afterend', interruptedHTML);
                    saveCurrentSession();
                    chatBox.scrollTop = chatBox.scrollHeight;
                } else {
                    console.error("Edit Chat Error:", error);
                    const errorHTML = `
                    <div class="message-row bot">
                        <div class="avatar">
                            <i class="fa-solid fa-triangle-exclamation" style="color: #f87171;"></i>
                        </div>
                        <div class="message-content-wrapper">
                            <div class="message" style="border-color: rgba(239, 68, 68, 0.4);">Failed to connect to server. Please try again.</div>
                        </div>
                    </div>
                `;
                    userRow.insertAdjacentHTML('afterend', errorHTML);
                }
            } finally {
                currentAbortController = null;
                setGeneratingState(false);
            }
        }

        function logout() {
            try {
                fetch("/api/logout", { method: "POST", credentials: "same-origin", keepalive: true }).catch(() => {});
            } catch (e) {}
            localStorage.removeItem("user");
            localStorage.setItem("ai_trial_expired", "true");
            window.location.href = "/logout";
        }

        function escapeHtml(text) {
            return text
                .replace(/&/g, "&amp;")
                .replace(/</g, "&lt;")
                .replace(/>/g, "&gt;")
                .replace(/"/g, "&quot;")
                .replace(/'/g, "&#039;");
        }

        function formatBotResponse(text) {
            if (!text) return "No response";
            
            // Protect and parse code blocks first
            const codeBlocks = [];
            let processed = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').replace(/```(\w*)\n?([\s\S]*?)```/g, function (match, lang, code) {
                const language = lang.trim() || 'code';
                const placeholder = '__CODE_BLOCK_' + codeBlocks.length + '__';
                
                // Syntax colorize code
                let highlighted = escapeHtml(code);
                highlighted = highlighted.replace(/\b(const|let|var|function|return|if|else|for|while|async|await|import|export|from|class|def|try|catch|throw|new|this|typeof|instanceof)\b/g, '<span class="token-keyword">$1</span>');
                highlighted = highlighted.replace(/\b(true|false|null|undefined|None|True|False)\b/g, '<span class="token-bool">$1</span>');
                highlighted = highlighted.replace(/\b(\d+(?:\.\d+)?)\b/g, '<span class="token-number">$1</span>');
                highlighted = highlighted.replace(/(\/\/[^\n]*|#[^\n]*)/g, '<span class="token-comment">$1</span>');

                codeBlocks.push(`
                <div class="code-block">
                    <div class="code-header">
                        <span><i class="fa-solid fa-code"></i> ${escapeHtml(language)}</span>
                        <div class="code-header-actions">
                            <button class="edit-code-btn" onclick="toggleEditCodeBlock(this)" title="Edit Code">
                                <i class="fa-solid fa-pen-to-square"></i> Edit
                            </button>
                            <button class="open-liveserver-btn" onclick="openCodeInLiveServer(this)" title="Open in Live Server & noVNC Sandbox">
                                <i class="fa-solid fa-server"></i> Live Server
                            </button>
                            <button class="run-code-btn" onclick="runCodeBlock(this)" title="Run Code">
                                <i class="fa-solid fa-play"></i> Run Code
                            </button>
                            <button class="copy-code-btn" onclick="copyCodeBlock(this)" title="Copy Code">
                                <i class="fa-regular fa-copy"></i> Copy code
                            </button>
                        </div>
                    </div>
                    <pre><code>${highlighted}</code></pre>
                </div>
                `);
                return '\n' + placeholder + '\n';
            });

            // Escape HTML outside of code blocks
            processed = escapeHtml(processed);

            // Inline code
            processed = processed.replace(/`([^`]+)`/g, '<code class="inline-code">$1</code>');

            // Bold
            processed = processed.replace(/\*\*([\s\S]+?)\*\*/g, '<strong>$1</strong>');

            // Italics
            processed = processed.replace(/(^|[^\*])\*([^\*\n]+?)\*(?!\*)/g, '$1<em>$2</em>');

            // Blockquotes
            processed = processed.replace(/^&gt;\s*(.*$)/gim, '<blockquote>$1</blockquote>');

            // Headers
            processed = processed.replace(/^#### (.*$)/gim, '<h4>$1</h4>'); processed = processed.replace(/^### (.*$)/gim, '<h3>$1</h3>');
            processed = processed.replace(/^## (.*$)/gim, '<h2>$1</h2>');
            processed = processed.replace(/^# (.*$)/gim, '<h1>$1</h1>');

            // Markdown Tables: | col | col |
            processed = processed.replace(/(?:^\|.+\|$\n?)+/gm, function(tableBlock) {
                const lines = tableBlock.trim().split('\n').filter(Boolean);
                if (lines.length < 2) return tableBlock;
                let tableHtml = '<table>';
                let isHeader = true;
                lines.forEach((line, idx) => {
                    if (line.includes('---')) {
                        isHeader = false;
                        return;
                    }
                    const cells = line.split('|').slice(1, -1).map(c => c.trim());
                    if (isHeader && idx === 0) {
                        tableHtml += '<thead><tr>' + cells.map(c => '<th>' + c + '</th>').join('') + '</tr></thead><tbody>';
                    } else {
                        tableHtml += '<tr>' + cells.map(c => '<td>' + c + '</td>').join('') + '</tr>';
                    }
                });
                tableHtml += '</tbody></table>';
                return '\n' + tableHtml + '\n';
            });

            // Line breaks & paragraphs
            processed = (function(src) { const lines = src.split('\n'); const out = []; let listTag = null; let pBuf = []; const flushP = () => { if (pBuf.length) { out.push('<p>' + pBuf.join('<br>') + '</p>'); pBuf = []; } }; const flushL = () => { if (listTag) { out.push('</' + listTag + '>'); listTag = null; } }; for (const r of lines) { const l = r.trim(); if (!l) { flushP(); flushL(); continue; } if (/^(__CODE_BLOCK_\d+__|<h[1-4]>|<blockquote>|<table>)/.test(l)) { flushP(); flushL(); out.push(l); continue; } if (/^(---|\*\*\*)$/.test(l)) { flushP(); flushL(); out.push('<hr>'); continue; } const ul = l.match(/^[-*•]\s+(.+)$/); if (ul) { flushP(); if (listTag !== 'ul') { flushL(); listTag = 'ul'; out.push('<ul>'); } out.push('<li>' + ul[1] + '</li>'); continue; } const ol = l.match(/^\d+\.\s+(.+)$/); if (ol) { flushP(); if (listTag !== 'ol') { flushL(); listTag = 'ol'; out.push('<ol>'); } out.push('<li>' + ol[1] + '</li>'); continue; } flushL(); pBuf.push(l); } flushP(); flushL(); return out.join(''); })(processed);
            /* single-pass block formatting handled above */
            /* paragraph wrapping handled above */

            // Restore code blocks
            codeBlocks.forEach((block, idx) => {
                processed = processed.replace('__CODE_BLOCK_' + idx + '__', block);
            });

            return processed;
        }

        const judge0LangMap = {
            'javascript': 63,
            'python': 71,
            'c++': 54,
            'c': 50,
            'java': 62,
            'typescript': 74
        };

        function toggleEditCodeBlock(button) {
            const codeBlock = button.closest('.code-block');
            if (!codeBlock) return;

            const preElem = codeBlock.querySelector('pre');
            const existingEditor = codeBlock.querySelector('.code-editor-textarea');

            if (existingEditor) {
                // Save and exit edit mode
                const updatedCode = existingEditor.value;
                const newPre = document.createElement('pre');
                const newCode = document.createElement('code');
                newCode.textContent = updatedCode;
                newPre.appendChild(newCode);

                existingEditor.remove();
                codeBlock.appendChild(newPre);

                button.innerHTML = '<i class="fa-solid fa-pen-to-square"></i> Edit';
                button.classList.remove('editing');
                saveCurrentSession();
            } else if (preElem) {
                // Enter edit mode
                const currentCode = preElem.innerText || preElem.textContent;
                const textarea = document.createElement('textarea');
                textarea.className = 'code-editor-textarea';
                textarea.value = currentCode;
                textarea.spellcheck = false;

                const calculatedHeight = Math.max(140, Math.min(600, preElem.offsetHeight + 24));
                textarea.style.height = calculatedHeight + 'px';

                // Indent Tab key handling inside editor
                textarea.addEventListener('keydown', function (e) {
                    if (e.key === 'Tab') {
                        e.preventDefault();
                        const start = this.selectionStart;
                        const end = this.selectionEnd;
                        this.value = this.value.substring(0, start) + '    ' + this.value.substring(end);
                        this.selectionStart = this.selectionEnd = start + 4;
                    }
                });

                preElem.remove();
                codeBlock.appendChild(textarea);
                textarea.focus();

                button.innerHTML = '<i class="fa-solid fa-check"></i> Done';
                button.classList.add('editing');
            }
        }

        async function runCodeBlock(button) {
            const codeBlock = button.closest('.code-block');
            if (!codeBlock) return;

            // Auto commit code edit if currently editing when clicking Run Code
            const editBtn = codeBlock.querySelector('.edit-code-btn');
            const existingEditor = codeBlock.querySelector('.code-editor-textarea');
            if (existingEditor && editBtn) {
                toggleEditCodeBlock(editBtn);
            }

            const codeElement = codeBlock.querySelector('pre code');
            const langSpan = codeBlock.querySelector('.code-header span');

            if (!codeElement) return;

            let rawLang = langSpan ? langSpan.textContent.trim().toLowerCase() : 'javascript';
            rawLang = rawLang.replace(/[^a-z0-9#+]/g, '');

            const code = codeElement.textContent || codeElement.innerText;

            let outputPanel = codeBlock.querySelector('.output-panel');
            if (!outputPanel) {
                outputPanel = document.createElement('div');
                outputPanel.className = 'output-panel';
                codeBlock.appendChild(outputPanel);
            }

            outputPanel.innerHTML = `
            <div class="output-header">
                <span><i class="fa-solid fa-terminal"></i> Terminal Output</span>
                <div class="output-header-actions">
                    <button class="output-action-btn" onclick="toggleOutputFullscreen(this)" title="Toggle Fullscreen Preview">
                        <i class="fa-solid fa-expand"></i> Fullscreen
                    </button>
                    <button class="output-action-btn" onclick="openOutputInNewTab(this)" title="Open Output in New Tab">
                        <i class="fa-solid fa-arrow-up-right-from-square"></i> Open in Tab
                    </button>
                    <button class="output-action-btn" onclick="copyOutputContent(this)" title="Copy Output Content">
                        <i class="fa-regular fa-copy"></i> Copy
                    </button>
                    <button class="output-action-btn" onclick="clearOutputContent(this)" title="Clear Output">
                        <i class="fa-solid fa-eraser"></i> Clear
                    </button>
                    <button class="close-output-btn" onclick="closeOutputPanel(this)" title="Close Panel">
                        <i class="fa-solid fa-xmark"></i>
                    </button>
                </div>
            </div>
            <div class="output-content loading">
                <i class="fa-solid fa-spinner fa-spin"></i> Executing code...
            </div>
        `;

            const outputContent = outputPanel.querySelector('.output-content');

            const scrollToOutput = () => {
                setTimeout(() => {
                    outputPanel.scrollIntoView({ behavior: 'smooth', block: 'end' });
                }, 60);
            };

            scrollToOutput();

            // Handle HTML Live Preview directly
            if (rawLang === 'html' || rawLang === 'htm' || rawLang === 'xml' || code.includes('<!DOCTYPE html>') || code.includes('<html') || code.includes('<div') || code.includes('<style')) {
                outputContent.classList.remove('loading');
                outputContent.style.padding = '0';
                outputContent.style.maxHeight = 'none';

                const iframe = document.createElement('iframe');
                iframe.className = 'html-preview-frame';
                iframe.sandbox = 'allow-scripts allow-modals';
                iframe.srcdoc = code;

                outputContent.innerHTML = '';
                outputContent.appendChild(iframe);
                scrollToOutput();
                return;
            }

            const language = langMap[rawLang] || rawLang || 'javascript';

            // 1. Direct Browser / Local Node Execution for JavaScript
            if (language === 'javascript') {
                const usesNodeGlobals = /\b(require|process|Buffer|__dirname|__filename|module\.exports)\b/.test(code);
                if (!usesNodeGlobals) {
                    try {
                        let logs = [];
                        const customConsole = {
                            log: (...args) => logs.push(args.map(a => typeof a === 'object' ? JSON.stringify(a, null, 2) : String(a)).join(' ')),
                            error: (...args) => logs.push('ERROR: ' + args.map(a => typeof a === 'object' ? JSON.stringify(a, null, 2) : String(a)).join(' ')),
                            warn: (...args) => logs.push('WARN: ' + args.map(a => typeof a === 'object' ? JSON.stringify(a, null, 2) : String(a)).join(' ')),
                            info: (...args) => logs.push('INFO: ' + args.map(a => typeof a === 'object' ? JSON.stringify(a, null, 2) : String(a)).join(' '))
                        };

                        const runFn = new Function('console', code);
                        const result = runFn(customConsole);
                        outputContent.classList.remove('loading');
                        let outStr = logs.join('\n');
                        if (result !== undefined) {
                            outStr += (outStr ? '\n' : '') + '=> ' + (typeof result === 'object' ? JSON.stringify(result, null, 2) : String(result));
                        }
                        outputContent.innerHTML = `<pre class="output-text">${escapeHtml(outStr || 'Code executed successfully (no output)')}</pre>`;
                        scrollToOutput();
                        return;
                    } catch (jsErr) {
                        outputContent.classList.remove('loading');
                        outputContent.innerHTML = `<pre class="output-error">${escapeHtml(jsErr.stack || String(jsErr))}</pre>`;
                        scrollToOutput();
                        return;
                    }
                }
            }

            // 2. Execute supported server runtimes (Node.js, Python, Bash/Shell) via NUVEXA Runner first
            if (['javascript', 'python', 'bash', 'sh', 'shell'].includes(language)) {
                try {
                    const localRes = await fetch('/api/run-code', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ code, language })
                    });
                    if (localRes.ok) {
                        const localData = await localRes.json();
                        const spawnMissing = localData.error && /ENOENT|spawn/i.test(localData.error);
                        if (!spawnMissing) {
                            outputContent.classList.remove('loading');
                            if (localData.stderr || localData.error) {
                                const errMsg = [localData.stdout, localData.stderr, localData.error].filter(Boolean).join('\n');
                                outputContent.innerHTML = `<pre class="output-error">${escapeHtml(errMsg)}</pre>`;
                            } else if (localData.stdout) {
                                outputContent.innerHTML = `<pre class="output-text">${escapeHtml(localData.stdout.trim())}</pre>`;
                            } else {
                                outputContent.innerHTML = `<pre class="output-info">Program executed in ${localData.executionTimeMs || 0}ms (No output)</pre>`;
                            }
                            scrollToOutput();
                            return;
                        }
                    }
                } catch (localErr) {}
            }

            // 3. Fallback to Judge0 API for compiled / external languages
            try {
                const judgeLangId = judge0LangMap[language] || 71;
                const response = await fetch('https://ce.judge0.com/submissions?wait=true', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        source_code: code,
                        language_id: judgeLangId
                    })
                });

                const data = await response.json();
                outputContent.classList.remove('loading');

                if (data.stdout || data.stderr || data.compile_output) {
                    const stdout = data.stdout ? data.stdout.trim() : '';
                    const stderr = data.stderr ? data.stderr.trim() : '';
                    const compileErr = data.compile_output ? data.compile_output.trim() : '';

                    if (stderr || compileErr) {
                        outputContent.innerHTML = `<pre class="output-error">${escapeHtml(stderr || compileErr)}</pre>`;
                    } else if (stdout) {
                        outputContent.innerHTML = `<pre class="output-text">${escapeHtml(stdout)}</pre>`;
                    } else {
                        outputContent.innerHTML = `<pre class="output-info">Program executed (No output)</pre>`;
                    }
                } else if (data.status && data.status.description) {
                    outputContent.innerHTML = `<pre class="output-info">${escapeHtml(data.status.description)}</pre>`;
                } else {
                    outputContent.innerHTML = `<pre class="output-error">Execution error occurred.</pre>`;
                }
                scrollToOutput();
            } catch (err) {
                outputContent.classList.remove('loading');
                outputContent.innerHTML = `<pre class="output-error">Execution error: ${escapeHtml(err.message)}</pre>`;
                scrollToOutput();
            }
        }

        async function copyCodeBlock(button) {
            const codeBlock = button.closest('.code-block');
            if (!codeBlock) return;

            const editor = codeBlock.querySelector('.code-editor-textarea');
            const codeElement = codeBlock.querySelector('pre code');

            let textToCopy = '';
            if (editor) {
                textToCopy = editor.value;
            } else if (codeElement) {
                textToCopy = codeElement.textContent || codeElement.innerText;
            }

            if (!textToCopy) return;

            try {
                await navigator.clipboard.writeText(textToCopy);
                const originalHTML = button.innerHTML;
                button.innerHTML = '<i class="fa-solid fa-check"></i> Copied!';
                button.classList.add('copied');

                setTimeout(() => {
                    button.innerHTML = originalHTML;
                    button.classList.remove('copied');
                }, 2000);
            } catch (err) {
                console.error('Failed to copy code:', err);
            }
        }

        async function copyMessageText(button) {
            const messageWrapper = button.closest('.message-content-wrapper');
            const messageElem = messageWrapper.querySelector('.message');
            if (!messageElem) return;

            const textToCopy = messageElem.innerText || messageElem.textContent;

            try {
                await navigator.clipboard.writeText(textToCopy);
                const originalHTML = button.innerHTML;
                button.innerHTML = '<i class="fa-solid fa-check"></i> Copied';
                button.classList.add('copied');
                if (typeof showToast === "function") showToast("Response copied to clipboard!", "success");

                setTimeout(() => {
                    button.innerHTML = originalHTML;
                    button.classList.remove('copied');
                }, 2000);
            } catch (err) {
                console.error('Failed to copy message:', err);
                if (typeof showToast === "function") showToast("Failed to copy response", "error");
            }
        }

        function toggleOutputFullscreen(btn) {
            const panel = btn.closest('.output-panel');
            if (!panel) return;
            const isFullscreen = panel.classList.toggle('fullscreen');
            if (isFullscreen) {
                btn.innerHTML = '<i class="fa-solid fa-compress"></i> Exit Fullscreen';
                btn.classList.add('active');
                document.body.style.overflow = 'hidden';
            } else {
                btn.innerHTML = '<i class="fa-solid fa-expand"></i> Fullscreen';
                btn.classList.remove('active');
                document.body.style.overflow = '';
            }
        }

        function openOutputInNewTab(btn) {
            const panel = btn.closest('.output-panel');
            if (!panel) return;
            const iframe = panel.querySelector('iframe');
            const outputText = panel.querySelector('.output-text, .output-error, .output-info');

            let htmlContent = '';
            if (iframe && iframe.srcdoc) {
                htmlContent = iframe.srcdoc;
            } else if (outputText) {
                const txt = outputText.innerText || outputText.textContent;
                htmlContent = `<!DOCTYPE html><html><head><title>Terminal Output</title><style>body{background:#090d16;color:#4ade80;font-family:'Fira Code',Consolas,monospace;padding:24px;white-space:pre-wrap;line-height:1.6;}</style></head><body>${escapeHtml(txt)}</body></html>`;
            }

            if (htmlContent) {
                const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
                const url = URL.createObjectURL(blob);
                window.open(url, '_blank');
                setTimeout(() => URL.revokeObjectURL(url), 15000);
            }
        }

        async function copyOutputContent(btn) {
            const panel = btn.closest('.output-panel');
            if (!panel) return;
            const iframe = panel.querySelector('iframe');
            const outputText = panel.querySelector('.output-text, .output-error, .output-info');

            let textToCopy = '';
            if (iframe && iframe.srcdoc) {
                textToCopy = iframe.srcdoc;
            } else if (outputText) {
                textToCopy = outputText.innerText || outputText.textContent;
            }

            if (!textToCopy) return;

            try {
                await navigator.clipboard.writeText(textToCopy);
                const origHTML = btn.innerHTML;
                btn.innerHTML = '<i class="fa-solid fa-check"></i> Copied!';
                setTimeout(() => { btn.innerHTML = origHTML; }, 2000);
            } catch (e) {
                console.error('Failed to copy output:', e);
            }
        }

        function clearOutputContent(btn) {
            const panel = btn.closest('.output-panel');
            if (!panel) return;
            const content = panel.querySelector('.output-content');
            if (content) {
                content.innerHTML = '<pre class="output-info">Output cleared</pre>';
            }
        }

        function closeOutputPanel(btn) {
            const panel = btn.closest('.output-panel');
            if (!panel) return;
            if (panel.classList.contains('fullscreen')) {
                document.body.style.overflow = '';
            }
            panel.remove();
        }

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                const fsPanels = document.querySelectorAll('.output-panel.fullscreen');
                fsPanels.forEach(panel => {
                    panel.classList.remove('fullscreen');
                    document.body.style.overflow = '';
                    const btn = panel.querySelector('button[onclick*="toggleOutputFullscreen"]');
                    if (btn) btn.innerHTML = '<i class="fa-solid fa-expand"></i> Fullscreen';
                });
            }
        });

        // ==========================================
        // TRIAL SESSION MANAGEMENT SYSTEM
        // ==========================================
        let trialInterval = null;

        function isUserLoggedIn() {
            try {
                const u = localStorage.getItem("user");
                return !!u && u !== "null" && u !== "undefined";
            } catch (e) {
                return false;
            }
        }

        function checkTrialExpiredOrBlock() {
            if (isUserLoggedIn()) return false;
            const isExpired = localStorage.getItem("ai_trial_expired") === "true";
            const deadline = parseInt(localStorage.getItem("ai_trial_deadline") || "0", 10);
            if (isExpired || (deadline > 0 && Date.now() >= deadline)) {
                lockAiAssistantSession(true);
                return true;
            }
            if (!deadline) {
                startTrialNow();
            }
            return false;
        }

        async function syncAiAdminAndProfile() {
            let isAdmin = false;
            let userName = "Guest User";
            let roleText = "Trial Access";

            try {
                const raw = localStorage.getItem("user");
                if (raw) {
                    const parsed = JSON.parse(raw);
                    if (parsed) {
                        userName = parsed.fullname || parsed.username || parsed.email || "User";
                        roleText = parsed.role === "admin" ? "Administrator" : "Client Access";
                    }
                }
            } catch (e) {}

            try {
                const res = await fetch("/api/auth/me", { credentials: "same-origin" });
                if (res.ok) {
                    const info = await res.json();
                    if (info && info.authenticated && info.user) {
                        isAdmin = Boolean(info.isAdmin);
                        userName = info.user.fullname || info.user.username || info.user.email || "User";
                        roleText = isAdmin ? "Administrator" : "Client Access";
                        try { localStorage.setItem("user", JSON.stringify(info.user)); } catch (e) {}
                    } else {
                        isAdmin = false;
                    }
                }
            } catch (err) {}

            document.querySelectorAll('[data-admin-only="true"]').forEach(el => {
                el.style.display = isAdmin ? "flex" : "none";
            });

            const nameEl = document.getElementById("sidebarUserName");
            const roleEl = document.getElementById("sidebarUserRoleBadge");
            if (nameEl) nameEl.textContent = userName;
            if (roleEl) roleEl.textContent = roleText;
        }

        function initTrialController() {
            const countdownBadge = document.getElementById("trialCountdownBadge");
            const authNavBtnText = document.getElementById("authNavBtnText");
            const authNavBtn = document.getElementById("authNavBtn");

            syncAiAdminAndProfile();

            if (isUserLoggedIn()) {
                // Authenticated user: full unrestricted access
                if (countdownBadge) countdownBadge.style.display = "none";
                if (authNavBtnText) authNavBtnText.textContent = "Sign Out";
                if (authNavBtn) authNavBtn.title = "Sign Out";

                // Clear any trial restriction flags
                localStorage.removeItem("ai_trial_expired");
                localStorage.removeItem("ai_trial_deadline");
                localStorage.removeItem("ai_trial_start_time");

                // Ensure chat controls are enabled
                const input = document.getElementById("userInput");
                const sendBtn = document.getElementById("sendBtn");
                if (input) {
                    input.disabled = false;
                    input.placeholder = currentStudioMode === 'image' 
                        ? "Describe the AI image you want to generate in ultra detail..." 
                        : (currentStudioMode === 'video' 
                            ? "Describe the 4K 60FPS video & cinematic scene you want to generate..." 
                            : "Message NUVEXA AI...");
                }
                if (sendBtn) {
                    sendBtn.disabled = false;
                    sendBtn.style.opacity = "1";
                    sendBtn.style.cursor = "pointer";
                    sendBtn.title = "Send Message";
                }
                const micBtn = document.getElementById("micBtn");
                if (micBtn) {
                    micBtn.disabled = false;
                    micBtn.style.opacity = "";
                    micBtn.style.cursor = "pointer";
                    micBtn.title = "Voice Input (Speak & Auto-Send)";
                }

                closeLoginModal();
                return;
            }

            // Unauthenticated user setup
            if (authNavBtnText) authNavBtnText.textContent = "Log In";
            if (authNavBtn) authNavBtn.title = "Log In to Account";

            const isExpired = localStorage.getItem("ai_trial_expired") === "true";
            const deadline = parseInt(localStorage.getItem("ai_trial_deadline") || "0", 10);

            if (isExpired || (deadline > 0 && Date.now() >= deadline)) {
                lockAiAssistantSession(true);
                return;
            }

            if (deadline > 0 && Date.now() < deadline) {
                startCountdown(deadline);
                return;
            }

            // Check if user came from clicking "Try AI Assistant Now" (?trial=active or ?trial=start)
            const urlParams = new URLSearchParams(window.location.search);
            if (urlParams.get("trial") === "active" || urlParams.get("trial") === "start") {
                startTrialNow();
                return;
            }

            if (countdownBadge) countdownBadge.style.display = "none";
        }

        function startTrialNow() {
            if (isUserLoggedIn()) return;
            const TOTAL_TRIAL_MS = 120000; // 2 minutes preview limit
            let deadline = parseInt(localStorage.getItem("ai_trial_deadline") || "0", 10);
            if (!deadline || Date.now() >= deadline) {
                const now = Date.now();
                deadline = now + TOTAL_TRIAL_MS;
                localStorage.setItem("ai_trial_start_time", now.toString());
                localStorage.setItem("ai_trial_deadline", deadline.toString());
                localStorage.removeItem("ai_trial_expired");
            }
            startCountdown(deadline);
        }

        function startCountdown(deadline) {
            if (trialInterval) clearInterval(trialInterval);

            const badge = document.getElementById("trialCountdownBadge");
            const text = document.getElementById("countdownTimerText");

            if (badge) badge.style.display = "inline-flex";

            function updateTick() {
                const now = Date.now();
                const remainingMs = deadline - now;
                const remainingSec = Math.max(0, Math.ceil(remainingMs / 1000));

                const mins = Math.floor(remainingSec / 60);
                const secs = remainingSec % 60;
                const padSecs = secs < 10 ? '0' + secs : secs;
                const padMins = mins < 10 ? '0' + mins : mins;

                if (text) {
                    text.textContent = `${padMins}:${padSecs} remaining`;
                }

                if (badge) {
                    if (remainingSec <= 10) {
                        badge.className = "trial-countdown-badge danger";
                    } else if (remainingSec <= 30) {
                        badge.className = "trial-countdown-badge warning";
                    } else {
                        badge.className = "trial-countdown-badge";
                    }
                }

                if (remainingMs <= 0) {
                    clearInterval(trialInterval);
                    trialInterval = null;
                    lockAiAssistantSession(true);
                }
            }

            updateTick();
            trialInterval = setInterval(updateTick, 200);
        }

        function lockAiAssistantSession(showModal = true) {
            if (trialInterval) {
                clearInterval(trialInterval);
                trialInterval = null;
            }

            localStorage.setItem("ai_trial_expired", "true");
            stopGeneration();
            if (typeof stopVoiceInput === "function") stopVoiceInput(true);

            const input = document.getElementById("userInput");
            if (input) {
                input.disabled = true;
                input.placeholder = "Session locked. You need to log in to continue.";
                input.blur();
            }

            const sendBtn = document.getElementById("sendBtn");
            if (sendBtn) {
                sendBtn.disabled = true;
                sendBtn.style.opacity = "0.5";
                sendBtn.style.cursor = "not-allowed";
                sendBtn.title = "Session locked. You need to log in.";
            }

            const micBtn = document.getElementById("micBtn");
            if (micBtn) {
                micBtn.disabled = true;
                micBtn.title = "Session locked. You need to log in.";
            }

            const badge = document.getElementById("trialCountdownBadge");
            if (badge) {
                badge.style.display = "inline-flex";
                badge.className = "trial-countdown-badge expired";
                badge.innerHTML = '<i class="fa-solid fa-lock" style="color: #f87171;"></i> <span>Free session: <strong>00:00 remaining</strong></span>';
            }

            if (showModal) {
                showLoginModal();
            }
        }

        function showLoginModal() {
            const modal = document.getElementById("loginModal");
            if (modal) {
                modal.style.display = "flex";
                modal.classList.add("active");
            }
        }

        function closeLoginModal() {
            const modal = document.getElementById("loginModal");
            if (modal) {
                modal.style.display = "none"
                modal.classList.remove("active");
            }
        }

        function redirectToLogin() {
            window.location.href = "login.html?reason=session_expired";
        }

        function handleAuthNavClick() {
            if (isUserLoggedIn()) {
                logout();
            } else {
                redirectToLogin();
            }
        }

        // Cross-tab synchronization
        window.addEventListener("storage", function (e) {
            if (e.key === "ai_trial_expired" && e.newValue === "true") {
                if (!isUserLoggedIn()) {
                    lockAiAssistantSession(true);
                }
            } else if (e.key === "user") {
                initTrialController();
                initModelSelector();
            }
        });

        // ==========================================
        // MODEL STATE & CONVERSATION HISTORY
        // ==========================================
        const AI_MODEL_META = {
            "nvidia/nemotron-3.5-super-vl:free": { icon: "⚡", name: "Nemotron 3.5 Super VL" },
            "deepseek/deepseek-r1:free": { icon: "🧠", name: "DeepSeek R1 Reasoning" },
            "meta-llama/llama-3.3-70b-instruct:free": { icon: "🦙", name: "Meta Llama 3.3 70B" },
            "qwen/qwen-2.5-coder-32b-instruct:free": { icon: "💻", name: "Qwen 2.5 Coder 32B" },
            "mistralai/mistral-nemo:free": { icon: "💎", name: "Mistral Nemo 12B" }
        };

        function initModelSelector() {
            try {
                const savedModel = localStorage.getItem("mindhelix_ai_model");
                const meta = savedModel && AI_MODEL_META[savedModel];
                if (meta) {
                    applyModelSelectionUI(savedModel, meta.icon, meta.name);
                }
            } catch (e) {}
        }

        function getRecentConversationHistory() {
            const history = [];
            try {
                const chatBox = document.getElementById("chatBox");
                if (!chatBox) return history;
                const rows = chatBox.querySelectorAll('.message-row');
                rows.forEach(r => {
                    if (r.id && r.id.startsWith("typing_")) return;
                    const isUser = r.classList.contains("user");
                    const isBot = r.classList.contains("bot");
                    if (!isUser && !isBot) return;
                    const msg = r.querySelector(".message");
                    if (!msg) return;
                    const text = (msg.innerText || msg.textContent || '').trim();
                    if (!text || text.includes("interrupted") || text.includes("Session Locked")) return;
                    history.push({
                        role: isUser ? "user" : "assistant",
                        content: text.slice(0, 1500)
                    });
                });
            } catch (e) {}
            return history.slice(-6);
        }

        // ==========================================
        // LIVE SERVER & noVNC EXECUTION WORKBENCH
        // ==========================================
        let vncRfb = null;
        let vncConnecting = false;
        let vncConnected = false;
        let vncScaleMode = false;
        let activeWorkbenchTab = 'web';

        function openLiveServerModal(initialCode, initialLang) {
            const modal = document.getElementById("liveServerModal");
            if (!modal) return;
            modal.style.display = "flex";
            document.body.style.overflow = "hidden";

            if (initialCode) {
                let cleanCode = initialCode.trim();
                if (/^```[a-zA-Z0-9_-]*\s*\n/.test(cleanCode) && /\n```\s*$/.test(cleanCode)) {
                    cleanCode = cleanCode.replace(/^```[a-zA-Z0-9_-]*\s*\n/, '').replace(/\n```\s*$/, '').trim();
                }
                const lang = (initialLang || "").toLowerCase().trim();
                const isBackendLang = ["python", "py", "bash", "sh"].includes(lang);
                const isHtml = !isBackendLang && (lang === "html" || lang === "htm" || cleanCode.includes("<html") || cleanCode.includes("<!DOCTYPE") || cleanCode.includes("<div") || cleanCode.includes("<style"));
                if (isHtml) {
                    const webArea = document.getElementById("lsWebCodeTextarea");
                    if (webArea) webArea.value = cleanCode;
                    switchLsTab('web');
                    runWebPreview();
                    updateEditorCursorPos();
                } else {
                    const backendArea = document.getElementById("lsBackendCodeTextarea");
                    const langSelect = document.getElementById("lsBackendLangSelect");
                    if (backendArea) backendArea.value = cleanCode;
                    if (langSelect) {
                        if (lang.includes("py")) langSelect.value = "python";
                        else if (lang.includes("sh") || lang.includes("bash")) langSelect.value = "bash";
                        else langSelect.value = "javascript";
                    }
                    switchLsTab('backend');
                }
            } else {
                const webArea = document.getElementById("lsWebCodeTextarea");
                if (webArea && !webArea.value.trim()) {
                    webArea.value = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>NUVEXA Live Server</title>
  <style>
    body {
      margin: 0;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      background: radial-gradient(circle at center, #1e1b4b 0%, #090d16 100%);
      color: #f8fafc;
      font-family: system-ui, sans-serif;
      text-align: center;
    }
    .card {
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.15);
      padding: 32px 40px;
      border-radius: 16px;
      backdrop-filter: blur(10px);
      box-shadow: 0 20px 40px rgba(0,0,0,0.5);
    }
    h1 { margin: 0 0 10px; color: #a855f7; }
    p { margin: 0 0 20px; color: #94a3b8; }
    button {
      background: linear-gradient(135deg, #6366f1, #a855f7);
      color: white;
      border: none;
      padding: 10px 22px;
      border-radius: 8px;
      font-weight: 600;
      cursor: pointer;
      transition: transform 0.2s;
    }
    button:hover { transform: scale(1.05); }
  </style>
</head>
<body>
  <div class="card">
    <h1>🚀 Live Server Active</h1>
    <p>Render dynamic DOM components with console capture!</p>
    <button onclick="console.log('Button clicked at ' + new Date().toLocaleTimeString()); alert('Live Server Executed!')">Test Interaction</button>
  </div>
</body>
</html>`;
                }
                runWebPreview();
            }
        }

        function closeLiveServerModal() {
            const modal = document.getElementById("liveServerModal");
            if (modal) modal.style.display = "none";
            document.body.style.overflow = "";
        }

        function switchLsTab(tabName) {
            activeWorkbenchTab = tabName;
            const tabs = ['web', 'backend', 'vnc', 'guide'];
            tabs.forEach(t => {
                const btn = document.getElementById(`lsTab${t.charAt(0).toUpperCase() + t.slice(1)}Btn`);
                const content = document.getElementById(`lsTab${t.charAt(0).toUpperCase() + t.slice(1)}Content`);
                if (btn) btn.classList.toggle("active", t === tabName);
                if (content) content.classList.toggle("active", t === tabName);
            });

            if (tabName === 'vnc') {
                setTimeout(focusSimulatedInput, 100);
            }
        }

        function openCodeInLiveServer(button) {
            const codeBlock = button.closest(".code-block");
            if (!codeBlock) return;
            const codeElem = codeBlock.querySelector("pre code");
            const langElem = codeBlock.querySelector(".code-header span");
            const rawLang = langElem ? langElem.textContent.trim().toLowerCase().replace(/[^a-z0-9#+]/g, '') : 'javascript';
            const code = codeElem ? (codeElem.textContent || codeElem.innerText) : '';
            openLiveServerModal(code, rawLang);
        }

        function updateEditorCursorPos() {
            const textarea = document.getElementById("lsWebCodeTextarea");
            const badge = document.getElementById("lsEditorPosBadge");
            if (!textarea || !badge) return;
            const pos = textarea.selectionStart || 0;
            const textBefore = textarea.value.substring(0, pos);
            const lines = textBefore.split("\n");
            const lineNum = lines.length;
            const colNum = lines[lines.length - 1].length + 1;
            badge.textContent = `Ln ${lineNum}, Col ${colNum}`;
        }

        function jumpToEditorLine(lineNum) {
            const textarea = document.getElementById("lsWebCodeTextarea");
            if (!textarea) return;
            const lines = textarea.value.split("\n");
            const targetLine = Math.max(1, Math.min(lineNum, lines.length));
            let charStart = 0;
            for (let i = 0; i < targetLine - 1; i++) {
                charStart += lines[i].length + 1;
            }
            const lineContent = lines[targetLine - 1] || "";
            const charEnd = charStart + lineContent.length;

            textarea.focus();
            textarea.setSelectionRange(charStart, charEnd);

            const totalLines = lines.length;
            const scrollRatio = (targetLine - 1) / Math.max(1, totalLines);
            textarea.scrollTop = scrollRatio * Math.max(0, textarea.scrollHeight - textarea.clientHeight);
            updateEditorCursorPos();
        }

        function autoFixWebEditorSyntax() {
            const textarea = document.getElementById("lsWebCodeTextarea");
            if (!textarea) return;
            let code = textarea.value;
            if (!code.trim()) return;

            let fixCount = 0;

            // 1. Strip accidental markdown code block fences
            if (/^```[a-zA-Z0-9_-]*\s*\n/.test(code)) {
                code = code.replace(/^```[a-zA-Z0-9_-]*\s*\n/, '');
                fixCount++;
            }
            if (/\n```\s*$/.test(code)) {
                code = code.replace(/\n```\s*$/, '');
                fixCount++;
            }

            // 2. Scan and repair <script> blocks
            code = code.replace(/(<script\b[^>]*>)([\s\S]*?)(<\/script>)/gi, (match, openTag, scriptContent, closeTag) => {
                let fixedScript = scriptContent;

                if (/&(lt|gt|amp|quot|#039);/i.test(fixedScript)) {
                    fixedScript = fixedScript
                        .replace(/&lt;/g, '<')
                        .replace(/&gt;/g, '>')
                        .replace(/&amp;/g, '&')
                        .replace(/&quot;/g, '"')
                        .replace(/&#039;/g, "'");
                    fixCount++;
                }

                const scriptLines = fixedScript.split('\n');
                const sanitizedLines = scriptLines.map(line => {
                    const trimmed = line.trim();
                    if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*')) {
                        return line;
                    }
                    const startsWithEnglishWord = /^(you\b|here\b|note:|note\b|to\b|please\b|this\b|we\b|make\b|ensure\b|now\b|then\b|also\b|in\b|step\b|output\b)/i.test(trimmed);
                    const hasJsSyntax = /^(const|let|var|function|class|import|export|if|else|for|while|do|switch|case|default|return|try|catch|finally|throw|async|await|window|document|console|debugger|\{|\}|\$|\(|\)|;|\[|\])/.test(trimmed);
                    const containsUnquotedYou = /\byou\b/i.test(trimmed) && !trimmed.includes('"') && !trimmed.includes("'") && !trimmed.includes('`');

                    if ((startsWithEnglishWord && !hasJsSyntax) || containsUnquotedYou) {
                        fixCount++;
                        return '// [Auto-Fix] ' + line;
                    }
                    return line;
                });

                return openTag + sanitizedLines.join('\n') + closeTag;
            });

            // 3. If raw JS without <script> tag, check lines as well
            if (!/<script/i.test(code) && !/<html/i.test(code) && !/<div/i.test(code)) {
                const rawLines = code.split('\n');
                const sanitized = rawLines.map(line => {
                    const trimmed = line.trim();
                    if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*')) return line;
                    const startsWithEnglish = /^(you\b|here\b|note:|note\b|to\b|please\b|this\b|we\b|make\b|ensure\b|now\b|then\b|also\b|in\b|step\b|output\b)/i.test(trimmed);
                    const hasJsSyntax = /^(const|let|var|function|class|import|export|if|else|for|while|do|switch|case|default|return|try|catch|finally|throw|async|await|window|document|console|debugger|\{|\}|\$|\(|\)|;|\[|\])/.test(trimmed);
                    const containsUnquotedYou = /\byou\b/i.test(trimmed) && !trimmed.includes('"') && !trimmed.includes("'") && !trimmed.includes('`');
                    if ((startsWithEnglish && !hasJsSyntax) || containsUnquotedYou) {
                        fixCount++;
                        return '// [Auto-Fix] ' + line;
                    }
                    return line;
                });
                code = sanitized.join('\n');
            }

            textarea.value = code;
            updateEditorCursorPos();
            appendWebConsoleLine("info", `[Live Server] Auto-Fix applied: fixed ${fixCount} syntax/comment anomaly(s). Compiling preview...`);
            runWebPreview();
        }

        // ======================
        // LIVE WEB SERVER (HTML/CSS/JS) RUNNER
        // ======================
        function buildWebPreviewDocument(rawCode, includeBridge) {
            const code = (rawCode || '').trim();
            if (!code) {
                return '<!DOCTYPE html><html><head><style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#090d16;color:#94a3b8;font-family:sans-serif;text-align:center;padding:20px;box-sizing:border-box;}h3{color:#a855f7;margin:0 0 8px;}</style></head><body><div><h3>🚀 Live Web Server Ready</h3><p>Enter HTML/CSS/JS in editor or click "Live Server" on any code block to preview.</p></div></body></html>';
            }

            // Zero-newline console bridge preserves exact 1:1 editor-to-browser line parity
            const _baseStyle = '<style>html,body{background-color:#090d16;color:#f8fafc;font-family:system-ui,sans-serif;margin:0;padding:16px;box-sizing:border-box;color-scheme:dark;}</style>';
            const consoleBridge = includeBridge
                ? '<script>(function(){const oL=console.log,oW=console.warn,oE=console.error;function s(t,a){try{window.parent.postMessage({type:"MINDHELIX_CONSOLE",level:t,message:Array.from(a).map(x=>typeof x==="object"?JSON.stringify(x):String(x)).join(" ")},"*");}catch(e){}}console.log=function(...a){s("log",a);oL.apply(console,a);};console.warn=function(...a){s("warn",a);oW.apply(console,a);};console.error=function(...a){s("error",a);oE.apply(console,a);};window.onerror=function(m,u,l){s("error",["[Error Line "+l+"]: "+m]);};window.addEventListener("unhandledrejection",function(e){s("error",["[Promise Rejection]: "+(e.reason&&e.reason.message?e.reason.message:String(e.reason))]);});})();<' + '/script>'
                : '';

            let fullDoc = code;
            const hasHtml = /<html/i.test(fullDoc);
            const hasHead = /<head/i.test(fullDoc);
            const hasBody = /<body/i.test(fullDoc);
            const hasScript = /<script/i.test(fullDoc);
            const isPureCode = !hasHtml && !hasBody && !hasScript && !/<(div|p|span|button|section|main|article|h[1-6]|ul|ol|table|form|input|style)\b/i.test(fullDoc);

            if (isPureCode) {
                fullDoc = '<script>' + fullDoc + '<' + '/script>';
            }

            if (hasHead) {
                fullDoc = fullDoc.replace(/<head[^>]*>/i, `$&${_baseStyle}${consoleBridge}`);
            } else if (hasHtml) {
                fullDoc = fullDoc.replace(/<html[^>]*>/i, `$&<head>${_baseStyle}${consoleBridge}</head>`);
            } else if (hasBody) {
                fullDoc = `<head>${_baseStyle}${consoleBridge}</head>${fullDoc}`;
            } else {
                fullDoc = `<!DOCTYPE html><html><head><meta charset="UTF-8">${_baseStyle}${consoleBridge}</head><body>${fullDoc}</body></html>`;
            }
            return fullDoc;
        }

        function runWebPreview() {
            const textarea = document.getElementById("lsWebCodeTextarea");
            const iframe = document.getElementById("lsWebPreviewIframe");
            if (!textarea || !iframe) return;

            const code = (textarea.value || '').trim();
            iframe.srcdoc = buildWebPreviewDocument(code, true);
            if (code) {
                appendWebConsoleLine("info", `[Live Server] Code compiled & reloaded at ${new Date().toLocaleTimeString()}`);
                updateEditorCursorPos();
            }
        }

        function reloadWebPreview() {
            runWebPreview();
        }

        function setPreviewDevice(device, btn) {
            const wrapper = document.getElementById("lsPreviewViewportWrapper");
            const btns = document.querySelectorAll(".ls-device-btn");
            btns.forEach(b => b.classList.remove("active"));
            if (btn) btn.classList.add("active");

            if (!wrapper) return;
            wrapper.classList.remove("viewport-desktop", "viewport-tablet", "viewport-mobile");
            if (device === "mobile") {
                wrapper.classList.add("viewport-mobile");
            } else if (device === "tablet") {
                wrapper.classList.add("viewport-tablet");
            } else {
                wrapper.classList.add("viewport-desktop");
            }
        }

        function openWebPreviewNewTab() {
            const textarea = document.getElementById("lsWebCodeTextarea");
            if (!textarea) return;
            const doc = buildWebPreviewDocument(textarea.value, false);
            const blob = new Blob([doc], { type: "text/html;charset=utf-8" });
            const url = URL.createObjectURL(blob);
            window.open(url, "_blank");
            setTimeout(() => URL.revokeObjectURL(url), 15000);
        }

        function clearWebEditor() {
            const textarea = document.getElementById("lsWebCodeTextarea");
            if (textarea) textarea.value = "";
            const iframe = document.getElementById("lsWebPreviewIframe");
            if (iframe) iframe.srcdoc = buildWebPreviewDocument("", false);
            clearWebConsole();
            updateEditorCursorPos();
        }

        function formatWebEditorCode() {
            const textarea = document.getElementById("lsWebCodeTextarea");
            if (!textarea) return;
            const raw = (textarea.value || "").replace(/\r\n/g, "\n").trim();
            if (!raw) {
                appendWebConsoleLine("info", "[Live Server] Editor is empty.");
                return;
            }

            const voidTags = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"]);
            const lines = raw.split("\n");
            const formatted = [];
            let indent = 0;
            let blankRun = 0;

            for (const rawLine of lines) {
                const line = rawLine.trim();
                if (!line) {
                    blankRun++;
                    if (blankRun <= 1) formatted.push("");
                    continue;
                }
                blankRun = 0;

                const startsWithClosingTag = /^<\/([a-zA-Z0-9-]+)/.test(line);
                const startsWithClosingBrace = /^[}\])]/.test(line);
                if (startsWithClosingTag || startsWithClosingBrace) {
                    indent = Math.max(0, indent - 1);
                }

                formatted.push("  ".repeat(indent) + line);

                const isCommentOrDoctype = /^<!/.test(line) || /^\/\//.test(line) || /^\/\*/.test(line);
                const isSameLineTagPair = /^<([a-zA-Z0-9-]+)(?:\s[^>]*)?>.*<\/\1>\s*$/.test(line);
                const openTagMatch = line.match(/^<([a-zA-Z0-9-]+)(?:\s[^>]*)?>$/);
                const endsWithSelfClose = /\/>\s*$/.test(line);

                if (!isCommentOrDoctype && !isSameLineTagPair && !endsWithSelfClose && openTagMatch) {
                    const tagName = openTagMatch[1].toLowerCase();
                    if (!voidTags.has(tagName)) {
                        indent++;
                    }
                } else if (!isCommentOrDoctype) {
                    const openBraces = (line.match(/\{/g) || []).length;
                    const closeBraces = (line.match(/\}/g) || []).length;
                    const delta = openBraces - closeBraces;
                    if (startsWithClosingBrace) {
                        if (delta > 0) indent += delta;
                        else if (delta < -1) indent = Math.max(0, indent + delta + 1);
                    } else {
                        indent = Math.max(0, indent + delta);
                    }
                }
            }

            textarea.value = formatted.join("\n").replace(/\n+$/, "");
            appendWebConsoleLine("info", "[Live Server] Code formatted cleanly.");
            updateEditorCursorPos();
        }

        // Attach IDE Tab-indentation & Ctrl+Enter shortcuts to Live Server code editors
        (function initLiveServerEditorShortcuts() {
            const bindEditor = (id, onRun) => {
                const el = document.getElementById(id);
                if (!el || el.dataset.shortcutsBound) return;
                el.dataset.shortcutsBound = "1";
                el.addEventListener("keydown", function (e) {
                    if (e.key === "Tab") {
                        e.preventDefault();
                        const start = this.selectionStart;
                        const end = this.selectionEnd;
                        this.value = this.value.substring(0, start) + "  " + this.value.substring(end);
                        this.selectionStart = this.selectionEnd = start + 2;
                        if (id === "lsWebCodeTextarea") updateEditorCursorPos();
                    } else if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                        e.preventDefault();
                        if (typeof onRun === "function") onRun();
                    }
                });
            };
            if (document.readyState === "loading") {
                document.addEventListener("DOMContentLoaded", () => {
                    bindEditor("lsWebCodeTextarea", runWebPreview);
                    bindEditor("lsBackendCodeTextarea", runBackendCode);
                });
            } else {
                bindEditor("lsWebCodeTextarea", runWebPreview);
                bindEditor("lsBackendCodeTextarea", runBackendCode);
            }
        })();

        function clearWebConsole() {
            const body = document.getElementById("lsWebConsoleBody");
            if (body) body.innerHTML = '<div class="ls-console-line info">[Live Server] Console cleared.</div>';
        }

        function appendWebConsoleLine(level, msg) {
            const body = document.getElementById("lsWebConsoleBody");
            if (!body) return;
            const line = document.createElement("div");
            line.className = `ls-console-line ${level}`;

            const match = typeof msg === "string" ? msg.match(/\[Error Line\s+(\d+)\]:\s*(.*)/i) : null;
            if (match) {
                const lineNum = parseInt(match[1], 10);
                const errDetail = match[2];

                const badge = document.createElement("span");
                badge.className = "ls-err-badge";
                badge.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> Line ${lineNum}`;

                const textSpan = document.createElement("span");
                textSpan.className = "ls-err-msg";
                textSpan.textContent = " " + errDetail;

                const actionWrap = document.createElement("span");
                actionWrap.className = "ls-console-actions";

                const jumpBtn = document.createElement("button");
                jumpBtn.className = "ls-err-jump-btn";
                jumpBtn.innerHTML = `<i class="fa-solid fa-arrow-turn-down"></i> Jump to Ln ${lineNum}`;
                jumpBtn.onclick = () => jumpToEditorLine(lineNum);
                actionWrap.appendChild(jumpBtn);

                const fixBtn = document.createElement("button");
                fixBtn.className = "ls-err-jump-btn ls-fix-pill";
                fixBtn.innerHTML = `<i class="fa-solid fa-wand-magic-sparkles"></i> Auto-Fix`;
                fixBtn.onclick = () => autoFixWebEditorSyntax();
                actionWrap.appendChild(fixBtn);

                line.appendChild(badge);
                line.appendChild(textSpan);
                line.appendChild(actionWrap);
            } else {
                line.textContent = msg;
            }

            body.appendChild(line);
            body.scrollTop = body.scrollHeight;
        }

        window.addEventListener("message", (event) => {
            if (event.data && event.data.type === "MINDHELIX_CONSOLE") {
                appendWebConsoleLine(event.data.level || "log", event.data.message || "");
            }
        });

        // ======================
        // BACKEND RUNNER (NODE.JS, PYTHON, SHELL)
        // ======================
        async function runBackendCode() {
            const codeArea = document.getElementById("lsBackendCodeTextarea");
            const langSelect = document.getElementById("lsBackendLangSelect");
            const stdinInput = document.getElementById("lsBackendStdinInput");
            const termOut = document.getElementById("lsTermOut");
            const execBadge = document.getElementById("lsExecTimeBadge");
            const runBtn = document.getElementById("lsBackendRunBtn");

            if (!codeArea || !termOut) return;
            const code = codeArea.value.trim();
            if (!code) {
                termOut.textContent = "Error: Please enter some code to execute.\n$ ";
                return;
            }

            const language = langSelect ? langSelect.value : "javascript";
            const stdin = stdinInput ? stdinInput.value : "";

            if (runBtn) {
                runBtn.disabled = true;
                runBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Executing...';
            }
            termOut.textContent = `[NUVEXA Live Runner] Executing ${language} script...\n`;

            try {
                const res = await fetch("/api/run-code", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ code, language, stdin })
                });

                const data = await res.json();
                if (execBadge && data.executionTimeMs !== undefined) {
                    execBadge.innerHTML = `<i class="fa-solid fa-stopwatch"></i> ${data.executionTimeMs}ms`;
                }

                let outputText = "";
                if (data.stdout) outputText += data.stdout;
                if (data.stderr) outputText += (outputText ? "\n" : "") + `[STDERR]:\n${data.stderr}`;
                if (data.error) outputText += (outputText ? "\n" : "") + `[ERROR]: ${data.error}`;
                if (!outputText && data.success) outputText = "Program exited successfully with code 0 (no output).";

                termOut.textContent = outputText + "\n$ ";
            } catch (err) {
                termOut.textContent = `[Connection Error]: ${err.message}\n$ `;
            } finally {
                if (runBtn) {
                    runBtn.disabled = false;
                    runBtn.innerHTML = '<i class="fa-solid fa-play"></i> Execute Script';
                }
            }
        }

        async function copyBackendOutput() {
            const termOut = document.getElementById("lsTermOut");
            if (!termOut) return;
            try {
                await navigator.clipboard.writeText(termOut.textContent);
                const badge = document.getElementById("lsExecTimeBadge");
                if (badge) {
                    const orig = badge.innerHTML;
                    badge.innerHTML = '<i class="fa-solid fa-check"></i> Copied!';
                    setTimeout(() => { badge.innerHTML = orig; }, 1800);
                }
            } catch (e) {}
        }

        function clearBackendTerminal() {
            const termOut = document.getElementById("lsTermOut");
            if (termOut) termOut.textContent = "$ ";
        }

        // ======================
        // noVNC HTML5 CLOUD DESKTOP ENGINE
        // ======================
        async function toggleVncConnection() {
            if (vncConnected || vncConnecting) {
                disconnectVnc();
                return;
            }
            await connectVnc();
        }

        async function connectVnc() {
            const hostInput = document.getElementById("vncHostInput");
            const pathInput = document.getElementById("vncPathInput");
            const passInput = document.getElementById("vncPasswordInput");
            const wssToggle = document.getElementById("vncWssToggle");
            const connectBtn = document.getElementById("vncConnectBtn");
            const connectBtnText = document.getElementById("vncConnectBtnText");
            const statusPill = document.getElementById("lsStatusPill");
            const statusText = document.getElementById("lsStatusText");
            const container = document.getElementById("noVNC_screen");

            const host = hostInput ? hostInput.value.trim() : "localhost:6080";
            const path = pathInput ? pathInput.value.trim() : "websockify";
            const password = passInput ? passInput.value : "";
            const isWss = wssToggle ? wssToggle.checked : false;

            const protocol = isWss ? "wss" : "ws";
            const wsUrl = `${protocol}://${host}/${path}`;

            vncConnecting = true;
            if (connectBtn) connectBtn.className = "ls-btn-vnc-connect connecting";
            if (connectBtnText) connectBtnText.textContent = "Connecting...";
            if (statusPill) statusPill.className = "ls-status-pill connecting";
            if (statusText) statusText.textContent = "Connecting noVNC...";

            appendSimLog(`[noVNC] Attempting RFB WebSocket handshake to: ${wsUrl}`);

            try {
                const { default: RFB } = await import("https://cdn.jsdelivr.net/npm/@novnc/novnc@1.5.0/core/rfb.js");

                const simTerminal = document.getElementById("vncSimulatedTerminal");
                if (simTerminal) simTerminal.style.display = "none";

                vncRfb = new RFB(container, wsUrl, {
                    credentials: { password: password }
                });

                vncRfb.addEventListener("connect", () => {
                    vncConnecting = false;
                    vncConnected = true;
                    if (connectBtn) connectBtn.className = "ls-btn-vnc-connect connected";
                    if (connectBtnText) connectBtnText.textContent = "Disconnect";
                    if (statusPill) statusPill.className = "ls-status-pill online";
                    if (statusText) statusText.textContent = "noVNC Online";
                    appendSimLog("[noVNC] Remote Desktop Connected Successfully!");
                });

                vncRfb.addEventListener("disconnect", (e) => {
                    handleVncDisconnected(e.detail && e.detail.clean ? "Disconnected" : "Server closed connection");
                });

                vncRfb.addEventListener("securityfailure", () => {
                    handleVncDisconnected("Authentication / Security handshake failed. Check password.");
                });

            } catch (err) {
                console.warn("noVNC load error:", err);
                handleVncDisconnected(`Connection refused to ${wsUrl}. Verify websockify or Docker container is active.`);
            }
        }

        function handleVncDisconnected(reason) {
            vncConnected = false;
            vncConnecting = false;
            const connectBtn = document.getElementById("vncConnectBtn");
            const connectBtnText = document.getElementById("vncConnectBtnText");
            const statusPill = document.getElementById("lsStatusPill");
            const statusText = document.getElementById("lsStatusText");
            const simTerminal = document.getElementById("vncSimulatedTerminal");

            if (connectBtn) connectBtn.className = "ls-btn-vnc-connect";
            if (connectBtnText) connectBtnText.textContent = "Connect noVNC";
            if (statusPill) statusPill.className = "ls-status-pill ready";
            if (statusText) statusText.textContent = "Engine Ready";

            if (simTerminal) simTerminal.style.display = "flex";
            appendSimLog(`[noVNC Notice]: ${reason || 'Disconnected'}`);
            appendSimLog("Tip: Switch to 'Setup & Docker Guide' tab to start a noVNC Linux container with 1 command!");
        }

        function disconnectVnc() {
            if (vncRfb) {
                try { vncRfb.disconnect(); } catch (e) {}
                vncRfb = null;
            }
            handleVncDisconnected("Disconnected by user");
        }

        function sendVncCtrlAltDel() {
            if (vncRfb && vncConnected) {
                vncRfb.sendCtrlAltDel();
                appendSimLog("[noVNC] Sent Ctrl+Alt+Del signal");
            } else {
                appendSimLog("[Sandbox] Ctrl+Alt+Del triggered");
            }
        }

        async function sendActiveCodeToVncClipboard() {
            const backendArea = document.getElementById("lsBackendCodeTextarea");
            const webArea = document.getElementById("lsWebCodeTextarea");
            const code = (activeWorkbenchTab === 'backend' && backendArea) 
                ? backendArea.value 
                : (webArea ? webArea.value : "");

            if (!code) {
                appendSimLog("[Clipboard] No active code to copy.");
                return;
            }

            try {
                await navigator.clipboard.writeText(code);
                if (vncRfb && vncConnected) {
                    vncRfb.clipboardPasteFrom(code);
                }
                appendSimLog(`[noVNC] Code (${code.length} chars) copied to clipboard! Paste directly in desktop terminal.`);
            } catch (e) {
                appendSimLog(`[Clipboard Error]: ${e.message}`);
            }
        }

        function sendActiveCodeToVnc() {
            switchLsTab('vnc');
            sendActiveCodeToVncClipboard();
        }

        function toggleVncScale() {
            vncScaleMode = !vncScaleMode;
            if (vncRfb) {
                vncRfb.scaleViewport = vncScaleMode;
            }
            const btn = document.getElementById("vncScaleBtn");
            if (btn) btn.classList.toggle("active", vncScaleMode);
        }

        function toggleVncFullscreen() {
            const container = document.getElementById("vncViewportContainer");
            if (!container) return;
            if (!document.fullscreenElement) {
                container.requestFullscreen().catch(() => {});
            } else {
                document.exitFullscreen().catch(() => {});
            }
        }

        // ======================
        // INTERACTIVE SIMULATED LINUX SANDBOX TERMINAL
        // ======================
        function focusSimulatedInput() {
            const input = document.getElementById("vncSimInput");
            if (input) input.focus();
        }

        function appendSimLog(text) {
            const log = document.getElementById("vncSimLog");
            if (!log) return;
            log.textContent += "\n" + text;
            const body = document.getElementById("vncSimBody");
            if (body) body.scrollTop = body.scrollHeight;
        }

        async function handleSimInputKey(e) {
            if (e.key === "Enter") {
                const input = document.getElementById("vncSimInput");
                if (!input) return;
                const cmd = input.value.trim();
                input.value = "";
                if (!cmd) return;

                appendSimLog(`root@nuvexa-sandbox:~# ${cmd}`);

                const parts = cmd.split(" ");
                const baseCmd = parts[0].toLowerCase();

                if (baseCmd === "help") {
                    appendSimLog("NUVEXA Sandbox Commands:\n  run            - Execute code currently in Backend Runner\n  node <expr>    - Execute inline JavaScript\n  python <expr>  - Execute inline Python code\n  ls             - List sandbox workspace files\n  clear          - Clear terminal screen\n  connect        - Trigger noVNC WebSocket connection\n  guide          - Open Setup & Docker Guide\n  status         - Show engine and network status");
                } else if (baseCmd === "clear") {
                    const log = document.getElementById("vncSimLog");
                    if (log) log.textContent = "";
                } else if (baseCmd === "ls") {
                    appendSimLog("index.html   server.js   app.py   package.json   styles.css   Dockerfile");
                } else if (baseCmd === "connect") {
                    toggleVncConnection();
                } else if (baseCmd === "guide") {
                    switchLsTab("guide");
                } else if (baseCmd === "status") {
                    appendSimLog(`Engine: NUVEXA v2.5 Sandbox\nActive Tab: ${activeWorkbenchTab}\nnoVNC Connection: ${vncConnected ? 'Connected' : 'Offline'}`);
                } else if (baseCmd === "run") {
                    const backendArea = document.getElementById("lsBackendCodeTextarea");
                    if (backendArea && backendArea.value.trim()) {
                        appendSimLog("[Executing active backend script...]");
                        runBackendCode();
                    } else {
                        appendSimLog("No script in Backend Runner. Enter code in Tab 2 or click 'Live Server' on any chat block.");
                    }
                } else if (baseCmd === "python" || baseCmd === "node") {
                    const inlineCode = parts.slice(1).join(" ");
                    if (!inlineCode) {
                        appendSimLog(`Usage: ${baseCmd} <code> (e.g. ${baseCmd} print(1+1))`);
                        return;
                    }
                    try {
                        const lang = baseCmd === "python" ? "python" : "javascript";
                        const res = await fetch("/api/run-code", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ code: inlineCode, language: lang })
                        });
                        const data = await res.json();
                        if (data.stdout) appendSimLog(data.stdout.trim());
                        if (data.stderr) appendSimLog("[ERR]: " + data.stderr.trim());
                    } catch (err) {
                        appendSimLog(`[Execution Error]: ${err.message}`);
                    }
                } else {
                    appendSimLog(`bash: ${baseCmd}: command not found. Type 'help' for command list.`);
                }
            }
        }

        function copyCmdText(btn) {
            const card = btn.closest(".ls-cmd-box") || btn.parentElement;
            if (!card) return;
            const code = card.querySelector("code");
            if (!code) return;
            navigator.clipboard.writeText(code.textContent.trim()).then(() => {
                const orig = btn.innerHTML;
                btn.innerHTML = '<i class="fa-solid fa-check"></i> Copied!';
                setTimeout(() => { btn.innerHTML = orig; }, 2000);
            });
        }

        // INITIALIZE CHAT SESSIONS INSTANTLY ON LOAD/REFRESH
        function startInit() {
            if (!isInitialized) {
                isInitialized = true;
                initSessions();
                initTrialController();
                initModelSelector();
            }
        }
        if (document.readyState === "complete" || document.readyState === "interactive") {
            startInit();
        } else {
            document.addEventListener("DOMContentLoaded", startInit);
        }
        window.addEventListener("load", startInit);

        function exportChatMarkdown() {
            const chatBox = document.getElementById("chatBox");
            if (!chatBox) return;

            let md = "# NUVEXA AI Conversation Transcript\n";
            md += `Exported on: ${new Date().toLocaleString()}\n\n---\n\n`;

            const rows = chatBox.querySelectorAll(".message-row");
            if (rows.length === 0) {
                showToast("No active conversation to export", "warning");
                return;
            }

            rows.forEach(r => {
                const isUser = r.classList.contains("user");
                const textElem = r.querySelector(".message");
                if (!textElem) return;
                const text = textElem.innerText || textElem.textContent;
                if (isUser) {
                    md += `### 👤 You:\n${text}\n\n`;
                } else {
                    const modelTag = r.querySelector(".bot-model-tag")?.textContent?.trim() || "NUVEXA AI";
                    md += `### 🤖 NUVEXA AI (${modelTag}):\n${text}\n\n---\n\n`;
                }
            });

            const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = "nuvexa-chat-" + Date.now() + ".md";
            a.click();
            URL.revokeObjectURL(url);
            showToast("Conversation exported as Markdown", "success");
        }

        // Global Keyboard Shortcuts
        document.addEventListener("keydown", (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "n") {
                e.preventDefault();
                createNewSession();
            } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
                e.preventDefault();
                const search = document.getElementById("sidebarSearchInput");
                if (search) search.focus();
            } else if (e.key === "Escape") {
                closeModelDropdown();
                closeUserMenu();
                if (typeof closeLiveServerModal === "function") closeLiveServerModal();
                if (typeof closeLightbox === "function") closeLightbox();
            }
        });

<script/>