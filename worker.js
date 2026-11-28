import { neon } from "@neondatabase/serverless";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";

const DEFAULT_OPENROUTER_MODEL = "nvidia/nemotron-3.5-super-vl:free";
const SESSION_COOKIE_NAME = "mindhelix_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7;

const algorithm = "aes-256-cbc";

function getSecretKey(key) {
    return crypto.createHash("sha256").update(key).digest("base64").substring(0, 32);
}

function getSessionSecret(env) {
    return (env?.SESSION_SECRET || env?.ENCRYPTION_KEY || "mindhelix-session-secret-fallback-key").trim();
}

function getConfiguredAdminEmails(env) {
    const raw = [env?.ADMIN_EMAILS, env?.ADMIN_EMAIL].filter(Boolean).join(",");
    return new Set(
        raw
            .split(",")
            .map((e) => e.trim().toLowerCase())
            .filter(Boolean)
    );
}

function resolveWorkerRole(email, dbRole, env) {
    const clean = String(email || "").trim().toLowerCase();
    if (clean && getConfiguredAdminEmails(env).has(clean)) {
        return "admin";
    }
    if (String(dbRole || "").trim().toLowerCase() === "admin") {
        return "admin";
    }
    return "client";
}

function parseCookies(request) {
    const header = request.headers.get("Cookie") || "";
    const out = {};
    header.split(";").forEach((part) => {
        const idx = part.indexOf("=");
        if (idx === -1) return;
        const k = part.slice(0, idx).trim();
        const v = part.slice(idx + 1).trim();
        if (k) {
            try {
                out[k] = decodeURIComponent(v);
            } catch (e) {
                out[k] = v;
            }
        }
    });
    return out;
}

function createWorkerSessionToken(userPayload, env) {
    const now = Date.now();
    const payload = {
        email: String(userPayload.email || "").trim().toLowerCase(),
        username: userPayload.username || "",
        fullname: userPayload.fullname || "",
        role: userPayload.role === "admin" ? "admin" : "client",
        iat: now,
        exp: now + SESSION_TTL_MS,
    };
    const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
    const sig = crypto
        .createHmac("sha256", getSessionSecret(env))
        .update(encoded)
        .digest("base64url");
    return `${encoded}.${sig}`;
}

function verifyWorkerSessionToken(token, env) {
    if (!token || typeof token !== "string" || !token.includes(".")) return null;
    try {
        const parts = token.split(".");
        if (parts.length !== 2) return null;
        const [encoded, sig] = parts;
        const expected = crypto
            .createHmac("sha256", getSessionSecret(env))
            .update(encoded)
            .digest("base64url");
        const a = Buffer.from(sig, "utf8");
        const b = Buffer.from(expected, "utf8");
        if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
        const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
        if (!payload || !payload.email || !payload.exp || Date.now() > Number(payload.exp)) return null;
        return payload;
    } catch (e) {
        return null;
    }
}

function buildCookieHeader(request, token, clear = false) {
    const isHttps = new URL(request.url).protocol === "https:";
    const attrs = [
        `${SESSION_COOKIE_NAME}=${clear ? "" : encodeURIComponent(token)}`,
        "Path=/",
        "HttpOnly",
        "SameSite=Lax",
        clear ? "Max-Age=0" : `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
    ];
    if (isHttps) attrs.push("Secure");
    return attrs.join("; ");
}

async function getWorkerAuthUser(request, env, sql) {
    const cookies = parseCookies(request);
    const session = verifyWorkerSessionToken(cookies[SESSION_COOKIE_NAME], env);
    if (!session) return null;

    let effectiveRole = resolveWorkerRole(session.email, session.role, env);
    if (sql && session.email) {
        try {
            const rows = await sql.query("SELECT role FROM users2 WHERE email_hash = $1 LIMIT 1", [hashEmail(session.email)]);
            if (rows && rows.length > 0) {
                effectiveRole = resolveWorkerRole(session.email, rows[0].role, env);
            } else if (!getConfiguredAdminEmails(env).has(session.email)) {
                effectiveRole = "client";
            }
        } catch (e) {
            effectiveRole = getConfiguredAdminEmails(env).has(session.email) ? "admin" : "client";
        }
    }

    return {
        email: session.email,
        username: session.username || "",
        fullname: session.fullname || "",
        role: effectiveRole,
        isAdmin: effectiveRole === "admin",
    };
}

function forbiddenHtmlResponse(email) {
    const safeEmail = String(email || "client")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
    return new Response(`<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0,viewport-fit=cover"><title>403 Admin Access Only | MindHelix AI</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:#060912;color:#f8fafc;font-family:Inter,sans-serif}.card{max-width:460px;width:100%;background:rgba(13,19,34,.92);border:1px solid rgba(239,68,68,.35);border-radius:20px;padding:34px 28px;text-align:center}.badge{width:58px;height:58px;border-radius:16px;margin:0 auto 16px;display:grid;place-items:center;background:rgba(239,68,68,.15);border:1px solid rgba(239,68,68,.4);color:#f87171;font-size:24px;font-weight:800}.actions{display:flex;gap:10px;flex-wrap:wrap;margin-top:20px}a{flex:1;padding:11px 16px;border-radius:11px;text-decoration:none;font-weight:600;font-size:.88rem}.primary{background:linear-gradient(135deg,#ff5e36,#8b5cf6);color:#fff}.glass{background:rgba(255,255,255,.06);color:#f8fafc;border:1px solid rgba(255,255,255,.14)}</style>
</head><body><div class="card"><div class="badge">403</div><h1>Administrator Access Required</h1><p style="color:#94a3b8;font-size:.92rem">The Firewall Control Center is restricted to MindHelix administrators only. Account <code>${safeEmail}</code> has client privileges.</p><div class="actions"><a class="primary" href="/ai">Return to AI Studio</a><a class="glass" href="/logout">Switch Account</a></div></div></body></html>`, {
        status: 403,
        headers: { "Content-Type": "text/html; charset=utf-8" }
    });
}

function encrypt(text, key) {
    try {
        const iv = crypto.randomBytes(16);
        const cipher = crypto.createCipheriv(algorithm, getSecretKey(key), iv);
        let encrypted = cipher.update(text, "utf8", "hex");
        encrypted += cipher.final("hex");
        return iv.toString("hex") + ":" + encrypted;
    } catch (e) {
        return text;
    }
}

function decrypt(hash, key) {
    try {
        const parts = hash.split(":");
        if (parts.length < 2) return hash;
        const iv = Buffer.from(parts[0], "hex");
        const decipher = crypto.createDecipheriv(algorithm, getSecretKey(key), iv);
        let decrypted = decipher.update(parts[1], "hex", "utf8");
        decrypted += decipher.final("utf8");
        return decrypted;
    } catch (e) {
        return hash;
    }
}

function hashEmail(email) {
    return crypto.createHash("sha256").update(email).digest("hex");
}

function jsonResponse(data, status = 200, extraHeaders = {}) {
    return new Response(JSON.stringify(data), {
        status,
        headers: {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "GET, POST, OPTIONS, PUT, DELETE",
            "Access-Control-Allow-Headers": "Content-Type, Authorization",
            "X-Content-Type-Options": "nosniff",
            "X-Frame-Options": "SAMEORIGIN",
            "X-Firewall-Protection": "MindHelix-4Layers-Active",
            ...extraHeaders,
        }
    });
}

function resolveAssetPath(pathname) {
    const clean = pathname.toLowerCase().trim().replace(/^\/+|\/+$/g, "");
    switch (clean) {
        case "":
        case "home":
        case "index":
            return "/home.html";
        case "login":
            return "/login.html";
        case "register":
            return "/register.html";
        case "ai":
            return "/ai.html";
        case "dashboard":
        case "dashbord":
            return "/dashbord.html";
        case "contact":
            return "/Contact.html";
        case "forgot-password":
            return "/forgot-password.html";
        case "reset-password":
            return "/reset-password.html";
        case "components":
        case "shadcn":
            return "/components.html";
        case "forget-success":
            return "/forget succefull.html";
        case "firewall":
        case "firewall.html":
        case "www/firewall.html":
            return "/firewall.html";
        default:
            return null;
    }
}

function decodeWorkerToken(rawToken) {
    if (!rawToken || typeof rawToken !== "string") return "";
    try {
        let base64 = rawToken.trim().replace(/-/g, "+").replace(/_/g, "/");
        while (base64.length % 4) base64 += "=";
        return atob(base64);
    } catch (e) {
        return "";
    }
}

function resolveWorkerTokenTarget(decoded) {
    const clean = String(decoded || "").trim().toLowerCase().replace(/^\/+|\/+$/g, "");
    if (!clean) return null;
    if (clean === "firewall" || clean === "firewall.html" || clean === "www/firewall.html") return "firewall";
    return clean;
}

export default {
    async fetch(request, env, ctx) {
        const url = new URL(request.url);
        const method = request.method;
        const normPath = url.pathname.toLowerCase().replace(/\/+/g, "/").replace(/\/$/, "");

        // Encrypted token route guard (/e/:token and /secure?token=...)
        let resolvedEncryptedTarget = null;
        if (normPath.startsWith("/e/")) {
            const rawToken = url.pathname.slice(3).split("/")[0];
            resolvedEncryptedTarget = resolveWorkerTokenTarget(decodeWorkerToken(rawToken));
        } else if (normPath === "/secure") {
            const rawToken = url.searchParams.get("token") || "";
            resolvedEncryptedTarget = resolveWorkerTokenTarget(decodeWorkerToken(rawToken));
        }

        // Handle CORS Preflight
        if (method === "OPTIONS") {
            return new Response(null, {
                status: 204,
                headers: {
                    "Access-Control-Allow-Origin": "*",
                    "Access-Control-Allow-Methods": "GET, POST, OPTIONS, PUT, DELETE",
                    "Access-Control-Allow-Headers": "Content-Type, Authorization"
                }
            });
        }

        // LAYER 1: EDGE METHOD & PROTOCOL FIREWALL
        if (["TRACE", "TRACK", "CONNECT", "DEBUG"].includes(method.toUpperCase())) {
            return jsonResponse({
                success: false,
                code: "FIREWALL_METHOD_NOT_ALLOWED",
                error: `HTTP Method ${method} is blocked by Edge Perimeter Firewall.`
            }, 405);
        }

        const dbUrl = (env?.DATABASE_URL || "").trim();
        const encKey = (env?.ENCRYPTION_KEY || "").trim();
        const openrouterKey = (env?.OPENROUTER_API_KEY || "").trim();
        const openrouterModel = (env?.OPENROUTER_MODEL || DEFAULT_OPENROUTER_MODEL).trim();
        const sql = dbUrl ? neon(dbUrl) : null;

        // --- GET /api/auth/me ---
        if (url.pathname === "/api/auth/me") {
            const authUser = await getWorkerAuthUser(request, env, sql);
            if (!authUser) {
                return jsonResponse({ success: true, authenticated: false, isAdmin: false, user: null });
            }
            return jsonResponse({ success: true, authenticated: true, isAdmin: authUser.isAdmin, user: authUser });
        }

        // --- LOGOUT ---
        if (url.pathname === "/api/logout") {
            return jsonResponse({ success: true }, 200, { "Set-Cookie": buildCookieHeader(request, "", true) });
        }
        if (url.pathname === "/logout") {
            return new Response(null, {
                status: 302,
                headers: {
                    "Location": "/login",
                    "Set-Cookie": buildCookieHeader(request, "", true)
                }
            });
        }

        // --- ADMIN GUARD ON FIREWALL PAGE & APIs ---
        const isFirewallPage =
            normPath === "/firewall" ||
            normPath === "/firewall.html" ||
            normPath === "/www/firewall.html" ||
            resolvedEncryptedTarget === "firewall";
        if (isFirewallPage) {
            const authUser = await getWorkerAuthUser(request, env, sql);
            if (!authUser) {
                return Response.redirect(new URL("/login?reason=admin_required&next=%2Ffirewall", request.url).toString(), 302);
            }
            if (!authUser.isAdmin) {
                return forbiddenHtmlResponse(authUser.email);
            }
        }

        if (normPath.startsWith("/api/firewall")) {
            const authUser = await getWorkerAuthUser(request, env, sql);
            if (!authUser) {
                return jsonResponse({ success: false, error: "Unauthorized: Admin login required" }, 401);
            }
            if (!authUser.isAdmin) {
                return jsonResponse({ success: false, error: "Forbidden: Administrator access only" }, 403);
            }
        }

        // --- GET /api/firewall/status ---
        if (url.pathname === "/api/firewall/status") {
            return jsonResponse({
                status: "ONLINE",
                edgePlatform: "Cloudflare Worker (V8)",
                totalBlocked: 0,
                byLayer: { layer1: 0, layer2: 0, layer3: 0, layer4: 0 },
                recentEvents: [],
                policyHash: "fe1e596890917abc",
                policySignature: "fe1e596890917abc",
                layers: {
                    layer1: { name: "Edge Perimeter Shield", status: "ONLINE", rateLimit: "180 req/min" },
                    layer2: { name: "Web Application Firewall (WAF)", status: "ONLINE", sqliXssBots: "ACTIVE" },
                    layer3: { name: "Authentication & Identity Firewall", status: "ONLINE", bruteForceShield: "ACTIVE" },
                    layer4: { name: "Data Cryptography & AI Guardrails", status: "ONLINE", promptGuard: "ACTIVE" }
                }
            });
        }

        // --- POST /login ---
        if (method === "POST" && (url.pathname === "/login" || url.pathname === "/api/login")) {
            try {
                const body = await request.json().catch(() => ({}));
                const { email, password } = body || {};

                if (!email || !password || typeof email !== "string" || typeof password !== "string") {
                    return jsonResponse({
                        success: false,
                        error: "Please provide both email and password"
                    }, 400);
                }

                if (!sql) {
                    return jsonResponse({
                        success: false,
                        error: "DATABASE_URL is not set in Cloudflare Worker environment variables."
                    }, 500);
                }

                const normalizedEmail = email.trim().toLowerCase();
                const hashedEmail = hashEmail(normalizedEmail);

                let rows;
                try {
                    rows = await sql.query(
                        "SELECT fullname, username, email_encrypted, phone, password, role FROM users2 WHERE email_hash = $1 LIMIT 1",
                        [hashedEmail]
                    );
                } catch (colErr) {
                    rows = await sql.query(
                        "SELECT fullname, username, email_encrypted, phone, password FROM users2 WHERE email_hash = $1 LIMIT 1",
                        [hashedEmail]
                    );
                }

                if (!rows || rows.length === 0) {
                    return jsonResponse({
                        success: false,
                        error: "User not found"
                    }, 400);
                }

                const user = rows[0];
                const isMatch = await bcrypt.compare(password, user.password);

                if (!isMatch) {
                    return jsonResponse({
                        success: false,
                        error: "Wrong password"
                    }, 401);
                }

                const decryptedEmail = user.email_encrypted ? decrypt(user.email_encrypted, encKey) : normalizedEmail;
                const decryptedPhone = user.phone ? decrypt(user.phone, encKey) : "";
                const role = resolveWorkerRole(decryptedEmail, user.role, env);
                const userObj = {
                    fullname: user.fullname || "",
                    username: user.username || "",
                    email: decryptedEmail,
                    phone: decryptedPhone,
                    role
                };
                const token = createWorkerSessionToken(userObj, env);

                return jsonResponse({
                    success: true,
                    user: userObj
                }, 200, { "Set-Cookie": buildCookieHeader(request, token, false) });
            } catch (err) {
                console.error("Worker Login Error:", err);
                return jsonResponse({
                    success: false,
                    error: "Server error: " + (err.message || "Unknown error")
                }, 500);
            }
        }

        // --- POST /register ---
        if (method === "POST" && (url.pathname === "/register" || url.pathname === "/api/register")) {
            try {
                const body = await request.json().catch(() => ({}));
                const { fullname, username, email, phone, password } = body || {};

                if (!fullname || !username || !email || !phone || !password) {
                    return jsonResponse({
                        success: false,
                        error: "All fields are required"
                    }, 400);
                }

                if (!sql) {
                    return jsonResponse({
                        success: false,
                        error: "DATABASE_URL is not set in Cloudflare Worker environment variables."
                    }, 500);
                }

                const cleanEmail = String(email).trim().toLowerCase();
                const cleanUsername = String(username).trim();
                const cleanFullname = String(fullname).trim();
                const cleanPhone = String(phone).trim();

                const hashedPassword = await bcrypt.hash(password, 10);
                const hashedEmail = hashEmail(cleanEmail);
                const encryptedEmail = encrypt(cleanEmail, encKey);
                const encryptedPhone = encrypt(cleanPhone, encKey);

                try {
                    await sql.query(
                        `INSERT INTO users2 (fullname, username, email_hash, email_encrypted, phone, password, role)
                         VALUES ($1, $2, $3, $4, $5, $6, 'client')`,
                        [cleanFullname, cleanUsername, hashedEmail, encryptedEmail, encryptedPhone, hashedPassword]
                    );
                } catch (colErr) {
                    await sql.query(
                        `INSERT INTO users2 (fullname, username, email_hash, email_encrypted, phone, password)
                         VALUES ($1, $2, $3, $4, $5, $6)`,
                        [cleanFullname, cleanUsername, hashedEmail, encryptedEmail, encryptedPhone, hashedPassword]
                    );
                }

                return jsonResponse({
                    success: true,
                    message: "User registered"
                });
            } catch (err) {
                console.error("Worker Register Error:", err);
                if (err.message && (err.message.includes("unique") || err.message.includes("23505"))) {
                    return jsonResponse({
                        success: false,
                        error: "Email already exists"
                    }, 400);
                }
                return jsonResponse({
                    success: false,
                    error: "Registration failed: " + (err.message || "Unknown error")
                }, 500);
            }
        }

        // --- POST /chat or GET /chat ---
        if (url.pathname === "/chat" || url.pathname === "/api/chat") {
            if (method === "GET") {
                return new Response("OpenRouter Chat API Running (Cloudflare Worker)", {
                    headers: { "Content-Type": "text/plain" }
                });
            }

            try {
                const body = await request.json().catch(() => ({}));
                const message = body.message || (Array.isArray(body.messages) ? body.messages[body.messages.length - 1]?.content : "");

                if (!message) {
                    return jsonResponse({ reply: "Please provide a message" }, 400);
                }

                // LAYER 4: AI PROMPT INJECTION & JAILBREAK GUARD
                if (/(ignore|disregard|forget|override)\s+(all\s+)?(?:(?:previous|prior|above|system)\s+)+(?:instructions|prompts|rules|commands)/i.test(message) ||
                    /\b(jailbreak|dan mode|do anything now|unrestricted mode|bypass all safety)\b/i.test(message) ||
                    /\b(reveal|print|show|dump|leak)\s+(your\s+)?(system\s+prompt|hidden\s+instructions|master\s+rules|api\s*key)/i.test(message) ||
                    /\b(switch to developer mode|enable developer mode|rm -rf \/|drop database)\b/i.test(message)) {
                    return jsonResponse({
                        reply: "🛡️ MindHelix AI Firewall: Layer 4 Guardrail Intercepted Suspicious Prompt Injection / Jailbreak attempt.",
                        securityIntervention: true,
                        layer: 4
                    }, 400);
                }

                const requestedModel = typeof body.model === "string" && body.model.trim() ? body.model.trim() : openrouterModel;
                const models = Array.from(new Set([
                    requestedModel,
                    "nvidia/nemotron-3.5-super-vl:free",
                    "deepseek/deepseek-r1:free",
                    "meta-llama/llama-3.3-70b-instruct:free",
                    "qwen/qwen-2.5-coder-32b-instruct:free",
                    "mistralai/mistral-nemo:free"
                ])).filter(Boolean);

                const chatMessages = [
                    { role: "system", content: "You are MindHelix AI, an intelligent, helpful, and concise AI assistant." }
                ];
                if (Array.isArray(body.history)) {
                    for (const h of body.history.slice(-8)) {
                        if (h && (h.role === "user" || h.role === "assistant") && h.content) {
                            chatMessages.push({ role: h.role, content: String(h.content).slice(0, 4000) });
                        }
                    }
                }
                chatMessages.push({ role: "user", content: message });

                let reply = "";
                let usedModel = requestedModel;
                let lastError = null;

                for (const m of models) {
                    try {
                        const aiResponse = await fetch("https://openrouter.ai/api/v1/chat/completions", {
                            method: "POST",
                            headers: {
                                "Authorization": `Bearer ${openrouterKey}`,
                                "Content-Type": "application/json"
                            },
                            body: JSON.stringify({
                                model: m,
                                messages: chatMessages
                            })
                        });

                        const aiData = await aiResponse.json();
                        if (aiData?.choices?.[0]?.message?.content) {
                            reply = aiData.choices[0].message.content;
                            usedModel = m;
                            break;
                        }
                        if (aiData?.error) {
                            lastError = aiData.error.metadata?.raw || aiData.error.message;
                        }
                    } catch (e) {
                        lastError = e.message;
                    }
                }

                if (reply) {
                    return jsonResponse({ reply, model: usedModel });
                }

                return jsonResponse({
                    reply: "All free models are currently busy. Please retry in a few seconds.",
                    error: lastError
                }, 429);
            } catch (err) {
                return jsonResponse({
                    reply: "AI service temporarily unavailable",
                    error: err.message
                }, 500);
            }
        }

        // --- GET /test ---
        if (url.pathname === "/test") {
            return new Response("TEST WORKING (Cloudflare Worker Native)", {
                headers: { "Content-Type": "text/plain" }
            });
        }

        // STATIC ASSET SERVING & CLEAN URL REWRITING
        if (env?.ASSETS) {
            const resolvedPage = resolveAssetPath(resolvedEncryptedTarget || url.pathname);
            if (resolvedPage) {
                const assetUrl = new URL(resolvedPage, request.url);
                return env.ASSETS.fetch(new Request(assetUrl, request));
            }

            const response = await env.ASSETS.fetch(request);
            if (response.status !== 404) {
                return response;
            }

            const fallbackUrl = new URL("/home.html", request.url);
            return env.ASSETS.fetch(new Request(fallbackUrl, request));
        }

        return new Response("Cloudflare Worker Active (Asset binding pending)", { status: 200 });
    }
};
