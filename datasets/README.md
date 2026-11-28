# MindHelix AI — Dataset Suite & Selection Guide

## 1. Recommendation: Which Dataset Best Fits This Website Project?

Because **MindHelix AI** combines an OpenRouter AI chat studio, multi-runtime execution sandboxes, encrypted Neon PostgreSQL user management (`users2`), and a **4-Layer Security Firewall (WAF + AI Guardrail)**, three tailored dataset families fit directly into the website — led by one clear **#1 primary recommendation**:

| Priority | Dataset File (`datasets/`) | Website Modules Served | Best Use Case |
| :---: | :--- | :--- | :--- |
| **#1 Best Fit** | `mindhelix_waf_ai_security_dataset.jsonl` / `.csv` | `security/firewall.js`, `www/firewall.html`, `bin/firewall.js`, `/chat` | **WAF & AI Prompt Guard Benchmarking, ML Classifier Training & Attack Simulation** — tests SQLi, XSS, Path Traversal, Scanner Bots, Blocked HTTP Methods, Prompt Injections, Egress Secret Leaks, and benign coding questions (false-positive testing). |
| **#2 Strong Fit** | `mindhelix_ai_studio_dataset.jsonl` / `.csv` | `www/ai.html`, `/chat`, `/api/run-code`, FLUX.1 Studio | **Model Routing, Persona Prompts & Sandbox Verification** — trains/evaluates routing across Nemotron 3.5, DeepSeek R1, Llama 3.3, Qwen 2.5 Coder, and Mistral Nemo plus HTML/Node/Python/Bash execution tasks. |
| **#3 Telemetry Fit** | `mindhelix_telemetry_masking_dataset.jsonl` / `.csv` | `www/dashbord.html`, `dashbord.html`, `utils/encryption.js` | **Dashboard Analytics & PII Masking Audits** — powers realistic cluster telemetry charts, latency distributions, and `maskEmail` / `maskPhone` validation without touching real user PII. |

### Why #1 (`mindhelix_waf_ai_security_dataset`) Is the Top Choice for MindHelix AI
1. Your Admin-only **Firewall Control Center** (`www/firewall.html`) currently relies on just 5 hardcoded simulator presets (`sqli`, `xss`, `traversal`, `prompt`, `clean`).
2. Your 4-Layer WAF (`security/firewall.js`) handles **both classic HTTP attacks (Layers 1–3)** and **LLM prompt injections / credential leaks (Layer 4)** — having a unified labeled dataset lets you measure precision, recall, and false-positive rates across developer queries (for example: safely discussing `"UNION SELECT"` vs executing an injection!).
3. You can immediately run `npm run dataset:eval` to verify how well `security/firewall.js` classifies thousands of payloads.

---

## 2. Recommended Open-Source External Datasets (If Importing 100k–1M+ Public Rows)

If you want to merge external public datasets from HuggingFace or Kaggle into MindHelix AI:
- **Layer 1 & 2 (HTTP / SQLi / XSS / Traversal WAF):**
  - *CSIC 2010 HTTP Dataset* (normal & anomalous web requests)
  - *SR-BH 2020 Web Attack Dataset* or *OWASP ModSecurity CRS test corpus*
- **Layer 4 (AI Prompt Injection & Jailbreak Guard):**
  - `deepset/prompt-injections` (HuggingFace)
  - `Lakera/gandalf_ignore_instructions` / `JailbreakBench`
- **AI Studio & Code Sandbox (`www/ai.html`):**
  - `openai/humaneval` / `google-research-datasets/mbpp` (Python/JS coding benchmarks)
  - `lmsys/lmsys-chat-1m` (multi-turn conversational routing)
  - `poloclub/diffusiondb` (FLUX/SDXL prompt presets)

---

## 3. Scaling Up to 10,000 – 100,000+ Rows Locally

Pre-built starter/large samples are committed inside `datasets/`. To expand locally to **15,000+** rows (or **50,000+** rows) in JSONL + CSV formats:

```bash
# Default build: 10,000 security + 3,000 AI studio + 2,000 telemetry = 15,000 rows
npm run dataset:build

# Custom large build (e.g., 50,000 security rows, 10,000 studio, 10,000 telemetry)
node datasets/build_datasets.js --security=50000 --studio=10000 --telemetry=10000

# Benchmark MindHelixFirewall against the security dataset
npm run dataset:eval
```

---

## 4. Schemas

### A. Security Dataset (`mindhelix_waf_ai_security_dataset`)
`id`, `timestamp`, `layer` (`0|1|2|4`), `threat_category`, `attack_vector`, `method`, `endpoint`, `user_agent`, `client_ip`, `payload`, `expected_blocked` (`true|false`), `severity` (`NONE|MEDIUM|HIGH|CRITICAL`), `split` (`train|val|test`).

### B. AI Studio Dataset (`mindhelix_ai_studio_dataset`)
`id`, `studio_mode` (`chat|sandbox|image`), `persona` (`architect|security|datascience|general`), `recommended_model`, `temperature`, `prompt_category`, `language_or_style`, `user_prompt`, `expected_output_type`, `runnable_in_sandbox`, `latency_budget_ms`, `split`.

### C. Telemetry & Masking Dataset (`mindhelix_telemetry_masking_dataset`)
`id`, `workspace_id`, `role`, `fullname`, `username`, `masked_email`, `masked_phone`, `active_tier`, `requests_24h`, `avg_latency_ms`, `tokens_consumed`, `waf_events_triggered`, `auth_provider`, `created_at`.
