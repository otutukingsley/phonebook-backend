/**
 * generateTests.js — Gemini-powered API Test Generator
 *
 * Reads a PR diff, sends it to Gemini, and returns structured
 * test cases tailored to the Contact Keeper API.
 */

import { GoogleGenerativeAI } from "@google/generative-ai";
import { readFileSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));

// Load prompt template
const PROMPT_PATH = resolve(__dirname, "../prompts/testGeneratorPrompt.txt");
const promptTemplate = readFileSync(PROMPT_PATH, "utf-8");

/**
 * Generate test cases from a PR diff using Gemini
 * @param {string} diff - The PR diff content
 * @returns {Array} Array of structured test cases
 */
export async function generateTests(diff) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set in environment");

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

  const prompt = promptTemplate.replace("{{DIFF}}", diff);

  console.log("\n🧪 Step 2: Test Case Generation");
  console.log("─".repeat(50));
  console.log("Asking Gemini to generate test cases...\n");

  const result = await model.generateContent(prompt);
  const text = result.response.text();

  // Extract JSON array from response
  const jsonMatch = text.match(/```json\n?([\s\S]*?)\n?```/) || text.match(/(\[[\s\S]*\])/);
  if (!jsonMatch) {
    console.log("Raw Gemini response:\n", text);
    throw new Error("Could not parse JSON from Gemini response");
  }

  const testCases = JSON.parse(jsonMatch[1]);

  console.log(`Generated ${testCases.length} test cases:\n`);
  testCases.forEach((tc, i) => {
    const authIcon = tc.requiresAuth ? "🔒" : "🌐";
    console.log(`  ${i + 1}. ${authIcon} ${tc.method} ${tc.endpoint} → expect ${tc.expectedStatus}`);
    console.log(`     ${tc.description}`);
  });
  console.log();

  return testCases;
}

// Run standalone
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const diffFile = process.argv[2] || resolve(__dirname, "../samples/sample.diff");
  const diff = readFileSync(diffFile, "utf-8");
  generateTests(diff).catch(console.error);
}
