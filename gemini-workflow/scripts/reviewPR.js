/**
 * reviewPR.js — Gemini-powered PR Code Review
 *
 * Sends a PR diff to Gemini and gets back a structured code review
 * with summary, risk assessment, issues, and verdict.
 */

import { GoogleGenerativeAI } from "@google/generative-ai";
import { readFileSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));

// Load prompt template
const PROMPT_PATH = resolve(__dirname, "../prompts/prReviewPrompt.txt");
const promptTemplate = readFileSync(PROMPT_PATH, "utf-8");

/**
 * Review a PR diff using Gemini
 * @param {string} diff - The PR diff content
 * @returns {object} Structured review result
 */
export async function reviewPR(diff) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set in environment");

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

  const prompt = promptTemplate.replace("{{DIFF}}", diff);

  console.log("\n🔍 Step 1: PR Code Review");
  console.log("─".repeat(50));
  console.log("Sending diff to Gemini for review...\n");

  const result = await model.generateContent(prompt);
  const text = result.response.text();

  // Extract JSON from response (Gemini may wrap it in markdown code blocks)
  const jsonMatch = text.match(/```json\n?([\s\S]*?)\n?```/) || text.match(/(\{[\s\S]*\})/);
  if (!jsonMatch) {
    console.log("Raw Gemini response:\n", text);
    throw new Error("Could not parse JSON from Gemini response");
  }

  const review = JSON.parse(jsonMatch[1]);
  printReview(review);
  return review;
}

/**
 * Pretty-print the review to console
 */
function printReview(review) {
  const verdictEmoji = {
    APPROVE: "✅",
    REQUEST_CHANGES: "🔴",
    COMMENT: "💬",
  };

  console.log(`📋 Summary: ${review.summary}`);
  console.log(`⚡ Risk: ${review.riskLevel.toUpperCase()} — ${review.riskReason}`);
  console.log(`${verdictEmoji[review.verdict] || "❓"} Verdict: ${review.verdict}\n`);

  if (review.issues?.length > 0) {
    console.log("🐛 Issues Found:");
    review.issues.forEach((issue, i) => {
      const icon = issue.severity === "critical" ? "🔴" : issue.severity === "warning" ? "🟡" : "🔵";
      console.log(`  ${i + 1}. ${icon} [${issue.severity}] ${issue.file}:${issue.line}`);
      console.log(`     ${issue.description}`);
      if (issue.suggestion) console.log(`     → Fix: ${issue.suggestion}`);
    });
    console.log();
  }

  if (review.suggestions?.length > 0) {
    console.log("💡 Suggestions:");
    review.suggestions.forEach((s, i) => console.log(`  ${i + 1}. ${s}`));
    console.log();
  }
}

// Run standalone
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const diffFile = process.argv[2] || resolve(__dirname, "../samples/sample.diff");
  const diff = readFileSync(diffFile, "utf-8");
  reviewPR(diff).catch(console.error);
}
