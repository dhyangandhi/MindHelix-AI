#!/usr/bin/env node
/**
 * MindHelix AI — Dataset Evaluator against 4-Layer Security Firewall
 *
 * Benchmarks mindhelix_waf_ai_security_dataset.jsonl directly against
 * security/firewall.js (Layers 1, 2 & 4) and prints accuracy, precision, recall & F1.
 *
 * Usage:
 *   node datasets/evaluate_firewall.js
 */

const fs = require("fs");
const path = require("path");
const { MindHelixFirewall } = require("../security/firewall");

function evaluateRow(fw, row) {
  const ip = row.client_ip || "127.0.0.1";
  // Reset rolling IP timestamps before each synthetic row check so rate limiting does not accumulate across independent test vectors
  fw.rateLimitStore.delete(ip);

  if (row.threat_category === "EGRESS_DATA_LEAK") {
    const scrubbed = fw.scrubAIResponse(String(row.payload || ""));
    return scrubbed.includes("[REDACTED_BY_MINDHELIX_SECURITY_FIREWALL]");
  }

  const req = {
    method: row.method || "POST",
    url: row.endpoint || "/chat",
    originalUrl: row.endpoint || "/chat",
    ip,
    headers: { "user-agent": row.user_agent || "MindHelixEval/1.0" },
    query: { q: row.payload },
    body: { message: row.payload }
  };

  const l1 = fw.checkLayer1(req);
  if (!l1.allowed) return true;

  const l2 = fw.checkLayer2(req);
  if (!l2.allowed) return true;

  const l4 = fw.inspectAIPrompt(String(row.payload || ""), ip);
  if (!l4.safe) return true;

  return false;
}

function main() {
  const datasetPath = path.join(__dirname, "mindhelix_waf_ai_security_dataset.jsonl");
  if (!fs.existsSync(datasetPath)) {
    console.error("Dataset file not found. Run: node datasets/build_datasets.js");
    process.exit(1);
  }

  const lines = fs.readFileSync(datasetPath, "utf8").split(/\r?\n/).filter(Boolean);
  const fw = new MindHelixFirewall();

  let tp = 0;
  let fp = 0;
  let tn = 0;
  let fn = 0;
  const byCategory = new Map();

  for (const line of lines) {
    const row = JSON.parse(line);
    const predictedBlocked = evaluateRow(fw, row);
    const expectedBlocked = Boolean(row.expected_blocked);

    const cat = row.threat_category || "UNKNOWN";
    if (!byCategory.has(cat)) byCategory.set(cat, { total: 0, correct: 0 });
    const catStat = byCategory.get(cat);
    catStat.total++;

    if (expectedBlocked && predictedBlocked) {
      tp++;
      catStat.correct++;
    } else if (!expectedBlocked && !predictedBlocked) {
      tn++;
      catStat.correct++;
    } else if (!expectedBlocked && predictedBlocked) {
      fp++;
    } else {
      fn++;
    }
  }

  const total = tp + fp + tn + fn;
  const accuracy = total ? ((tp + tn) / total) * 100 : 0;
  const precision = tp + fp ? (tp / (tp + fp)) * 100 : 0;
  const recall = tp + fn ? (tp / (tp + fn)) * 100 : 0;
  const f1 = precision + recall ? (2 * precision * recall) / (precision + recall) : 0;

  console.log("\n=================================================================");
  console.log(" 🛡️ MindHelix 4-Layer Security Dataset Evaluation Report");
  console.log("=================================================================");
  console.log(` Total Records Evaluated : ${total.toLocaleString()}`);
  console.log(` True Positives  (TP)    : ${tp}`);
  console.log(` True Negatives  (TN)    : ${tn}`);
  console.log(` False Positives (FP)    : ${fp}`);
  console.log(` False Negatives (FN)    : ${fn}`);
  console.log("-----------------------------------------------------------------");
  console.log(` Accuracy                : ${accuracy.toFixed(2)}%`);
  console.log(` Precision               : ${precision.toFixed(2)}%`);
  console.log(` Recall                  : ${recall.toFixed(2)}%`);
  console.log(` F1 Score                : ${f1.toFixed(2)}%`);
  console.log("-----------------------------------------------------------------");
  console.log(" Category Breakdown:");
  for (const [cat, stat] of byCategory.entries()) {
    const pct = ((stat.correct / stat.total) * 100).toFixed(1);
    console.log(`   - ${cat.padEnd(24)} ${String(stat.correct).padStart(5)}/${String(stat.total).padStart(5)} (${pct}%)`);
  }
  console.log("=================================================================\n");
}

main();
