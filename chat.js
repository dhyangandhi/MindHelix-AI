// MindHelix AI Chat Interface
document.addEventListener('DOMContentLoaded', () => {
    const messageInput = document.getElementById('messageInput');
    const sendBtn = document.getElementById('sendBtn');
    const chatMessages = document.getElementById('chatMessages');
    const suggestionCards = document.querySelectorAll('.suggestion-card');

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

    function sendMessage() {
        const message = messageInput.value.trim();
        if (!message) return;

        // Hide welcome screen if visible
        const welcomeScreen = document.querySelector('.welcome-screen');
        if (welcomeScreen) {
            welcomeScreen.style.display = 'none';
        }

        // Add user message
        addMessage(message, 'user');

        // Clear input
        messageInput.value = '';
        messageInput.style.height = 'auto';

        // Show typing indicator
        showTypingIndicator();

        // Simulate AI response after delay
        setTimeout(() => {
            hideTypingIndicator();
            addMessage(getSimulatedResponse(message), 'assistant');
        }, 1500 + Math.random() * 1000);
    }

    function addMessage(content, sender) {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${sender}`;

        const contentDiv = document.createElement('div');
        contentDiv.className = 'message-content';
        contentDiv.textContent = content;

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
                copyBtn.textContent = '✓ Copied';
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
        const typingIndicator = document.getElementById('typing-indicator');
        if (typingIndicator) {
            typingIndicator.remove();
        }
    }

    function formatTime(date) {
        const hours = date.getHours();
        const minutes = date.getMinutes();
        const ampm = hours >= 12 ? 'PM' : 'AM';
        const formattedHours = hours % 12 || 12;
        const formattedMinutes = minutes < 10 ? '0' + minutes : minutes;
        return `${formattedHours}:${formattedMinutes} ${ampm}`;
    }

    function getSimulatedResponse(userMessage) {
        const responses = {
            'build': "I'd be happy to help you build that! Let me create a complete, production-ready implementation. I'll use modern best practices, clean architecture, and ensure everything is well-documented. What specific features would you like me to prioritize?",
            'dashboard': "Great choice! I'll design a modern dashboard with real-time metrics, interactive charts, and a responsive layout. We can use React for the frontend, Tailwind CSS for styling, and integrate with your existing API. Should I include user authentication and role-based access?",
            'api': "Perfect! I'll set up a robust REST API with authentication, rate limiting, and comprehensive error handling. We can use Express.js with JWT tokens, PostgreSQL for data persistence, and implement OpenAPI documentation. What endpoints do you need first?",
            'database': "Excellent! I'll design a normalized database schema with proper relationships, indexes, and constraints. We can use PostgreSQL with Prisma ORM for type-safe queries. What entities and relationships should I model?",
            'optimize': "I'll analyze your code for performance bottlenecks and suggest optimizations. This includes reducing time complexity, implementing caching strategies, optimizing database queries, and minimizing bundle sizes. Can you share the specific code or performance metrics you'd like me to review?",
            'default': "I'm here to help! Could you provide more details about what you'd like to accomplish? Whether it's building a new feature, debugging an issue, or architecting a system, I can provide complete, production-ready solutions tailored to your needs."
        };

        const lowerMessage = userMessage.toLowerCase();
        for (const [key, response] of Object.entries(responses)) {
            if (lowerMessage.includes(key)) {
                return response;
            }
        }
        return responses.default;
    }

    // Model selector tooltip
    const modelSelector = document.querySelector('.model-selector');
    if (modelSelector) {
        modelSelector.addEventListener('click', () => {
            alert('Model selection coming soon! Currently using: Nemotron 3.5 Super VL');
        });
    }
});
