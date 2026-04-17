#!/usr/bin/env node

/**
 * workflow.js — Beyond Prompts: AI Workflow Orchestrator
 *
 * This is the main entry point for the Gemini-powered workflow.
 * It chains three AI-driven steps:
 *
 *   1. PR Review     — Gemini analyzes code changes for quality & risks
 *   2. Test Generation — Gemini creates API test cases from the diff
 *   3. Test Execution  — Runs generated tests against the local server
 *
 * Usage (run from the repo root):
 *   node gemini-workflow/scripts/workflow.js                  # uses sample diff
 *   node gemini-workflow/scripts/workflow.js 3                # PR #3 from this repo
 *   node gemini-workflow/scripts/workflow.js path/to/file.diff # from diff file
 */

import { readFileSync, existsSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";
import { execSync } from "child_process";
import { reviewPR } from "./reviewPR.js";
import { generateTests } from "./generateTests.js";
import { runTests } from "./runTests.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

// ─── Load env ───────────────────────────────────────────────
const envPath = resolve(__dirname, "../.env");
if (existsSync(envPath)) {
  const envContent = readFileSync(envPath, "utf-8");
  for (const line of envContent.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const value = trimmed.slice(eqIndex + 1).trim();
    if (!process.env[key]) process.env[key] = value;
  }
}

// ─── Detect repo from git remote ────────────────────────────
function getRepoFromGit() {
  try {
    const remote = execSync("git remote get-url origin", { encoding: "utf-8" }).trim();
    const match = remote.match(/github\.com[:/](.+?)(?:\.git)?$/);
    if (match) return match[1];
  } catch {}
  return null;
}

// ─── Fetch PR diff from GitHub ───────────────────────────────
function fetchPRDiff(repo, prNumber) {
  console.log(`📂 Fetching PR #${prNumber} from ${repo}...\n`);
  try {
    const diff = execSync(`gh pr diff ${prNumber} --repo ${repo}`, {
      encoding: "utf-8",
      maxBuffer: 10 * 1024 * 1024,
    });
    return diff;
  } catch (err) {
    console.error(`Failed to fetch PR #${prNumber} from ${repo}: ${err.message}`);
    console.error("Make sure 'gh' CLI is installed and authenticated.");
    process.exit(1);
  }
}

// ─── Resolve the PR diff ────────────────────────────────────
async function getDiff(input) {
  // No input → use sample diff
  if (!input) {
    const samplePath = resolve(__dirname, "../samples/sample.diff");
    if (!existsSync(samplePath)) {
      console.error("No input provided and no samples/sample.diff found.");
      console.error("Usage: node gemini-workflow/scripts/workflow.js [PR# | diff-file]");
      process.exit(1);
    }
    console.log("📂 Using sample diff file\n");
    return readFileSync(samplePath, "utf-8");
  }

  // PR number → fetch from this repo's remote
  if (/^\d+$/.test(input)) {
    const repo = getRepoFromGit();
    if (!repo) {
      console.error("Could not detect GitHub repo from git remote.");
      process.exit(1);
    }
    return fetchPRDiff(repo, input);
  }

  // GitHub PR URL → e.g. https://github.com/owner/repo/pull/123
  const prUrlMatch = input.match(/github\.com\/(.+?)\/(.+?)\/pull\/(\d+)/);
  if (prUrlMatch) {
    const repo = `${prUrlMatch[1]}/${prUrlMatch[2]}`;
    const prNumber = prUrlMatch[3];
    return fetchPRDiff(repo, prNumber);
  }

  // File path
  const filePath = resolve(input);
  if (!existsSync(filePath)) {
    console.error(`File not found: ${filePath}`);
    process.exit(1);
  }
  console.log(`📂 Reading diff from ${filePath}\n`);
  return readFileSync(filePath, "utf-8");
}

// ─── Main workflow ──────────────────────────────────────────
async function main() {
  const input = process.argv[2];

  console.log("╔══════════════════════════════════════════════════╗");
  console.log("║  Beyond Prompts: AI Workflow with Gemini        ║");
  console.log("║  Contact Keeper — PR Review & API Testing       ║");
  console.log("╚══════════════════════════════════════════════════╝\n");

  const startTime = Date.now();

  // Load the diff
  const diff = await getDiff(input);
  console.log(`📏 Diff size: ${diff.split("\n").length} lines\n`);

  // ━━━ Step 1: PR Review (Gemini as reasoning engine) ━━━
  let review;
  try {
    review = await reviewPR(diff);
  } catch (err) {
    console.error(`PR Review failed: ${err.message}\n`);
    review = null;
  }

  // If Gemini says REQUEST_CHANGES with critical issues, warn but continue
  if (review?.verdict === "REQUEST_CHANGES") {
    const criticals = review.issues?.filter((i) => i.severity === "critical") || [];
    if (criticals.length > 0) {
      console.log(`⚠️  Gemini found ${criticals.length} critical issue(s).`);
      console.log("   Proceeding with testing anyway for demo purposes.\n");
    }
  }

  // ━━━ Step 2: Generate Test Cases (Gemini as QA engine) ━━━
  let testCases;
  try {
    testCases = await generateTests(diff);
  } catch (err) {
    console.error(`Test generation failed: ${err.message}`);
    process.exit(1);
  }

  if (!testCases || testCases.length === 0) {
    console.log("No test cases generated. Nothing to run.");
    process.exit(0);
  }

  // ━━━ Step 3: Execute Tests (Node as execution engine) ━━━
  const results = await runTests(testCases);

  // ━━━ Final Report ━━━
  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  const passed = results.filter((r) => r.passed).length;

  console.log("╔══════════════════════════════════════════════════╗");
  console.log("║  Workflow Complete                               ║");
  console.log("╠══════════════════════════════════════════════════╣");
  console.log(`║  PR Review:    ${review ? review.verdict : "SKIPPED"}`.padEnd(51) + "║");
  console.log(`║  Tests Run:    ${results.length}`.padEnd(51) + "║");
  console.log(`║  Tests Passed: ${passed}/${results.length}`.padEnd(51) + "║");
  console.log(`║  Duration:     ${elapsed}s`.padEnd(51) + "║");
  console.log("╚══════════════════════════════════════════════════╝\n");

  // Exit with error code if any test failed
  if (passed < results.length) process.exit(1);
}

main().catch((err) => {
  console.error("Workflow error:", err);
  process.exit(1);
});
