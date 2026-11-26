// MindHelix AI Studio - Integrated Chat Interface
document.addEventListener('DOMContentLoaded', () => {
    const messageInput = document.getElementById('messageInput');
    const sendBtn = document.getElementById('sendBtn');
    const chatMessages = document.getElementById('chatMessages');
    const suggestionCards = document.querySelectorAll('.suggestion-card');
    const modelPills = document.querySelectorAll('.model-pill-compact');
    const conversationsList = document.getElementById('conversationsList');

    let activeModel = 'NVIDIA/NEMOTRON-3.5-SUPER-VL';
    let messageCount = 0;
    let tokenCount = 0;
    let totalLatency = 0;
    let conversations = JSON.parse(localStorage.getItem('mindhelix_conversations') || '[]');

    // Initialize
    loadConversations();

    // Auto-resize textarea
    messageInput.addEventListener('input', function() {
        this.style.height = 'auto';
        this.style.height = Math.min(this.scrollHeight, 200) + 'px';
    });

    // Handle Enter key
    messageInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    });

    // Send button click
    sendBtn.addEventListener('click', sendMessage);

    // Suggestion cards
    suggestionCards.forEach(card => {
        card.addEventListener('click', () => {
            const prompt = card.dataset.prompt;
            messageInput.value = prompt;
            messageInput.focus();
            sendMessage();
        });
    });

    // Model selector
    modelPills.forEach(pill => {
        pill.addEventListener('click', () => {
            modelPills.forEach(p => p.classList.remove('active'));
            pill.classList.add('active');
            activeModel = pill.dataset.model;
            document.getElementById('active-model-name').textContent = activeModel.toUpperCase();

            // Show model change notification
            showNotification(`Switched to ${activeModel}`, 'success');
        });
    });

    function sendMessage() {
        const message = messageInput.value.trim();
        if (!message) return;

        // Hide welcome screen
        const welcomeScreen = document.querySelector('.welcome-screen');
        if (welcomeScreen) {
            welcomeScreen.style.display = 'none';
        }

        // Add user message
        addMessage(message, 'user');

        // Clear input
        messageInput.value = '';
        messageInput.style.height = 'auto';

        // Update stats
        messageCount++;
        tokenCount += estimateTokens(message);
        updateStats();

        // Show typing indicator
        showTypingIndicator();

        // Simulate API call
        const startTime = Date.now();
        setTimeout(() => {
            const latency = Date.now() - startTime;
            totalLatency += latency;

            hideTypingIndicator();

            const response = getAIResponse(message);
            addMessage(response, 'assistant');

            tokenCount += estimateTokens(response);
            updateStats();

            // Save conversation
            saveConversation(message, response);
        }, 1200 + Math.random() * 1000);
    }

    function addMessage(content, sender) {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${sender}`;

        const contentDiv = document.createElement('div');
        contentDiv.className = 'message-content';

        // Format message with code blocks if present
        contentDiv.innerHTML = formatMessage(content);

        const timeDiv = document.createElement('div');
        timeDiv.className = 'message-time';
        timeDiv.textContent = formatTime(new Date());

        messageDiv.appendChild(contentDiv);
        messageDiv.appendChild(timeDiv);

        // Add copy button for assistant messages
        if (sender === 'assistant') {
            const copyBtn = document.createElement('button');
            copyBtn.className = 'copy-btn';
            copyBtn.innerHTML = `
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                </svg>
                Copy
            `;
            copyBtn.addEventListener('click', () => {
                navigator.clipboard.writeText(content);
                copyBtn.innerHTML = '✓ Copied';
                setTimeout(() => {
                    copyBtn.innerHTML = `
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                        </svg>
                        Copy
                    `;
                }, 2000);
            });
            contentDiv.style.position = 'relative';
            contentDiv.appendChild(copyBtn);
        }

        chatMessages.appendChild(messageDiv);
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }

    function formatMessage(text) {
        // Basic markdown-style formatting
        text = text.replace(/```(\w+)?\n([\s\S]*?)```/g, '<pre><code>$2</code></pre>');
        text = text.replace(/`([^`]+)`/g, '<code>$1</code>');
        text = text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
        text = text.replace(/\n/g, '<br>');
        return text;
    }

    function showTypingIndicator() {
        const typingDiv = document.createElement('div');
        typingDiv.className = 'message assistant';
        typingDiv.id = 'typing-indicator';

        const indicatorDiv = document.createElement('div');
        indicatorDiv.className = 'typing-indicator';
        indicatorDiv.innerHTML = `
            <div class="typing-dot"></div>
            <div class="typing-dot"></div>
            <div class="typing-dot"></div>
        `;

        typingDiv.appendChild(indicatorDiv);
        chatMessages.appendChild(typingDiv);
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }

    function hideTypingIndicator() {
        const indicator = document.getElementById('typing-indicator');
        if (indicator) indicator.remove();
    }

    function getAIResponse(userMessage) {
        const responses = {
            'build': `I'll help you build that with production-ready code! Using the MindHelix architecture, I can create:\n\n**Frontend:** React + TypeScript with Tailwind CSS\n**Backend:** Node.js + Express with Prisma ORM\n**Database:** PostgreSQL with proper indexes\n**Security:** 4-layer WAF + JWT authentication\n\nWhat specific features should I prioritize first?`,

            'dashboard': `Perfect! I'll design a comprehensive dashboard with:\n\n• Real-time metrics with WebSocket updates\n• Interactive charts using Recharts/D3\n• Responsive grid layout (Bento-style)\n• Dark/Light theme support\n• Role-based access control\n\nShould I include the multi-model AI integration like our current MindHelix dashboard?`,

            'api': `Excellent choice! I'll architect a robust REST API:\n\n**Stack:**\n- Express.js with TypeScript\n- JWT + Refresh tokens\n- Rate limiting (100 req/min)\n- PostgreSQL + Prisma ORM\n- OpenAPI 3.0 documentation\n\n**Security:**\n- bcrypt password hashing\n- SQL injection prevention\n- CORS configuration\n- Input validation with Zod\n\nWhat endpoints do you need first?`,

            'database': `Great! I'll design a normalized schema:\n\n**Best Practices:**\n• Proper foreign key relationships\n• Composite indexes for queries\n• ENUM types for fixed values\n• Timestamps (createdAt, updatedAt)\n• Soft deletes where needed\n\nUsing Prisma ORM for type-safe queries. What are your main entities?`,

            'optimize': `I'll analyze your code for performance:\n\n**Analysis Areas:**\n1. **Time Complexity** - Algorithm optimization\n2. **Database** - Query analysis & indexing\n3. **Caching** - Redis/memory strategies\n4. **Bundle Size** - Code splitting & tree-shaking\n5. **Memory** - Leak detection & optimization\n\nShare the code or metrics you'd like me to review!`,

            'default': `I'm MindHelix AI, powered by ${activeModel}. I can help you with:\n\n🎨 **Full-Stack Development** - React, Node.js, databases\n🔐 **Security** - Authentication, WAF, encryption\n⚡ **Performance** - Optimization & scaling\n💾 **Database Design** - Schema & queries\n🤖 **AI Integration** - Multi-model APIs\n\nWhat would you like to build today?`
        };

        const lowerMessage = userMessage.toLowerCase();
        for (const [key, response] of Object.entries(responses)) {
            if (lowerMessage.includes(key)) {
                return response;
            }
        }
        return responses.default;
    }

    function estimateTokens(text) {
        // Rough estimate: ~4 chars per token
        return Math.ceil(text.length / 4);
    }

    function updateStats() {
        document.getElementById('messages-count').textContent = messageCount;
        document.getElementById('tokens-today').textContent = tokenCount.toLocaleString();
        document.getElementById('token-usage').textContent = tokenCount.toLocaleString();

        if (messageCount > 0) {
            const avgLatency = Math.round(totalLatency / messageCount);
            document.getElementById('avg-latency').textContent = avgLatency + 'ms';
        }
    }

    function saveConversation(userMsg, aiMsg) {
        const conv = {
            id: Date.now(),
            title: userMsg.substring(0, 50) + (userMsg.length > 50 ? '...' : ''),
            preview: aiMsg.substring(0, 60) + (aiMsg.length > 60 ? '...' : ''),
            timestamp: new Date().toISOString(),
            model: activeModel
        };

        conversations.unshift(conv);
        if (conversations.length > 20) conversations = conversations.slice(0, 20);

        localStorage.setItem('mindhelix_conversations', JSON.stringify(conversations));
        loadConversations();
    }

    function loadConversations() {
        if (conversations.length === 0) return;

        conversationsList.innerHTML = conversations.map(conv => `
            <div class="conversation-item-right" data-id="${conv.id}">
                <div class="conv-icon">💬</div>
                <div class="conv-content">
                    <div class="conv-title">${conv.title}</div>
                    <div class="conv-preview">${conv.preview}</div>
                    <div class="conv-time">${formatRelativeTime(new Date(conv.timestamp))}</div>
                </div>
            </div>
        `).join('');
    }

    function formatTime(date) {
        return date.toLocaleTimeString('en-US', {
            hour: 'numeric',
            minute: '2-digit',
            hour12: true
        });
    }

    function formatRelativeTime(date) {
        const seconds = Math.floor((new Date() - date) / 1000);
        if (seconds < 60) return 'Just now';
        if (seconds < 3600) return Math.floor(seconds / 60) + ' mins ago';
        if (seconds < 86400) return Math.floor(seconds / 3600) + ' hours ago';
        return Math.floor(seconds / 86400) + ' days ago';
    }

    function showNotification(message, type = 'info') {
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            padding: 12px 20px;
            background: var(--color-${type === 'success' ? 'success' : 'primary'});
            color: white;
            border-radius: 8px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.3);
            z-index: 10000;
            animation: slideInRight 0.3s ease;
        `;
        notification.textContent = message;
        document.body.appendChild(notification);

        setTimeout(() => {
            notification.style.animation = 'slideOutRight 0.3s ease';
            setTimeout(() => notification.remove(), 300);
        }, 3000);
    }

    // Global function for clear history
    window.clearHistory = function() {
        if (confirm('Clear all conversation history?')) {
            conversations = [];
            localStorage.removeItem('mindhelix_conversations');
            conversationsList.innerHTML = `
                <div class="conversation-item-right">
                    <div class="conv-icon">💬</div>
                    <div class="conv-content">
                        <div class="conv-title">No conversations yet</div>
                        <div class="conv-preview">Start chatting to see history</div>
                        <div class="conv-time">—</div>
                    </div>
                </div>
            `;
            showNotification('History cleared', 'success');
        }
    };
});
