/**
 * MindHelix AI — Cluster Telemetry & Active Services Node Registry
 * Version: 2.5.0 Enterprise
 */
const ClusterNodes = [
    {
        name: 'OpenRouter Multi-Model Gateway',
        nodeId: 'SRV-AI-9021',
        technology: 'Nemotron 3.5 / DeepSeek R1',
        latency: '142ms',
        uptime: '99.98%',
        status: 'Active'
    },
    {
        name: 'FLUX.1 8K Image Synthesis Engine',
        nodeId: 'SRV-IMG-4108',
        technology: 'FLUX.1 Schnell & SDXL',
        latency: '820ms',
        uptime: '99.92%',
        status: 'Active'
    },
    {
        name: '4-Layer Security Firewall & WAF',
        nodeId: 'SEC-FW-0042',
        technology: 'Perimeter / SQLi / Jailbreak',
        latency: '4ms',
        uptime: '100%',
        status: 'Secured'
    },
    {
        name: 'Neon Postgres Serverless Pool',
        nodeId: 'DB-PG-8831',
        technology: 'Prisma ORM & AES-256 Masking',
        latency: '18ms',
        uptime: '99.99%',
        status: 'Active'
    },
    {
        name: 'Live Code Execution Sandbox',
        nodeId: 'CLS-WRK-0004',
        technology: 'Node.js 20 / Python 3 / Bash',
        latency: '38ms',
        uptime: '99.95%',
        status: 'Active'
    },
    {
        name: 'HTML5 noVNC Cloud Linux Desktop',
        nodeId: 'VNC-DESK-1080',
        technology: 'Docker Port 6080 / RFB WebSocket',
        latency: '62ms',
        uptime: '99.90%',
        status: 'Standby'
    }
];

// Backwards compatibility alias
const Orders = ClusterNodes;
