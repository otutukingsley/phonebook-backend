/**
 * runTests.js — API Test Executor
 *
 * Takes structured test cases and runs them as HTTP requests
 * against the local Contact Keeper backend. Handles JWT
 * cookie-based auth automatically.
 */

const API_BASE = process.env.API_BASE_URL || "http://localhost:5500";
const TEST_EMAIL = process.env.TEST_USER_EMAIL || "test@example.com";
const TEST_PASSWORD = process.env.TEST_USER_PASSWORD || "password123";

/**
 * Authenticate and get JWT cookie
 * @returns {string} Cookie header value
 */
async function authenticate() {
  console.log(`  Authenticating as ${TEST_EMAIL}...`);

  const res = await fetch(`${API_BASE}/api/auth`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: TEST_EMAIL, password: TEST_PASSWORD }),
    redirect: "manual",
  });

  // Extract set-cookie header
  const setCookie = res.headers.get("set-cookie");
  if (!setCookie) {
    const body = await res.json().catch(() => ({}));
    throw new Error(`Auth failed (${res.status}): ${JSON.stringify(body)}`);
  }

  // Extract just the jwt cookie
  const jwtCookie = setCookie.split(";")[0];
  console.log(`  ✅ Authenticated successfully\n`);
  return jwtCookie;
}

/**
 * Execute a single test case
 * @param {object} testCase - Structured test case
 * @param {string|null} cookie - JWT cookie for auth
 * @returns {object} Test result
 */
async function executeTest(testCase, cookie) {
  const url = `${API_BASE}${testCase.endpoint}`;
  const headers = {
    "Content-Type": "application/json",
    ...testCase.headers,
  };

  if (testCase.requiresAuth && cookie) {
    headers["Cookie"] = cookie;
  }

  const options = {
    method: testCase.method,
    headers,
  };

  if (testCase.body && ["POST", "PUT", "PATCH"].includes(testCase.method)) {
    options.body = JSON.stringify(testCase.body);
  }

  const start = Date.now();
  let response, body, error;

  try {
    response = await fetch(url, options);
    body = await response.json().catch(() => null);
  } catch (err) {
    error = err.message;
  }

  const duration = Date.now() - start;

  return {
    ...testCase,
    actualStatus: response?.status || 0,
    responseBody: body,
    duration,
    error,
    passed: response?.status === testCase.expectedStatus,
  };
}

/**
 * Run all test cases and display results
 * @param {Array} testCases - Array of test case objects
 * @returns {Array} Array of test results
 */
export async function runTests(testCases) {
  console.log("\n🚀 Step 3: Test Execution");
  console.log("─".repeat(50));
  console.log(`Running ${testCases.length} tests against ${API_BASE}\n`);

  // Check if server is running
  try {
    await fetch(`${API_BASE}/`);
  } catch {
    console.error(`❌ Cannot connect to ${API_BASE}`);
    console.error("   Make sure the backend is running: cd phonebook-backend && npm run dev\n");
    process.exit(1);
  }

  // Authenticate if any test needs auth
  let cookie = null;
  const needsAuth = testCases.some((tc) => tc.requiresAuth);
  if (needsAuth) {
    try {
      cookie = await authenticate();
    } catch (err) {
      console.error(`❌ Authentication failed: ${err.message}`);
      console.error("   Check TEST_USER_EMAIL and TEST_USER_PASSWORD in .env\n");
    }
  }

  // Run each test
  const results = [];
  for (let i = 0; i < testCases.length; i++) {
    const tc = testCases[i];
    console.log(`━━━ Test ${i + 1}: ${tc.description} ━━━`);
    console.log(`  Expect: ${tc.expectedStatus}`);
    console.log();

    // Print request
    console.log("  📤 Request:");
    console.log(`     ${tc.method} ${API_BASE}${tc.endpoint}`);
    if (tc.body) {
      console.log(`     Body: ${JSON.stringify(tc.body, null, 2).split("\n").join("\n     ")}`);
    }
    console.log();

    const result = executeTest(tc, cookie);
    const r = await result;
    results.push(r);

    // Print response
    if (r.error) {
      console.log(`  📥 Error: ${r.error}`);
    } else {
      const icon = r.passed ? "✅" : "❌";
      console.log(`  📥 Response: ${r.actualStatus} ${icon} (${r.duration}ms)`);
      if (r.responseBody) {
        const bodyStr = JSON.stringify(r.responseBody, null, 2);
        // Truncate large responses
        const lines = bodyStr.split("\n");
        if (lines.length > 15) {
          console.log(`     ${lines.slice(0, 12).join("\n     ")}`);
          console.log(`     ... (${lines.length - 12} more lines)`);
        } else {
          console.log(`     ${bodyStr.split("\n").join("\n     ")}`);
        }
      }
    }
    console.log();
  }

  // Print summary table
  printSummary(results);
  return results;
}

/**
 * Print a summary table of all test results
 */
function printSummary(results) {
  console.log("\n📊 Test Summary");
  console.log("─".repeat(70));
  console.log(
    `  ${"#".padEnd(4)} ${"Test".padEnd(35)} ${"Expected".padEnd(10)} ${"Actual".padEnd(10)} Result`
  );
  console.log("─".repeat(70));

  results.forEach((r, i) => {
    const desc = r.description.length > 33 ? r.description.slice(0, 33) + "…" : r.description;
    const icon = r.passed ? "✅ Pass" : "❌ Fail";
    console.log(
      `  ${String(i + 1).padEnd(4)} ${desc.padEnd(35)} ${String(r.expectedStatus).padEnd(10)} ${String(r.actualStatus).padEnd(10)} ${icon}`
    );
  });

  console.log("─".repeat(70));
  const passed = results.filter((r) => r.passed).length;
  const failed = results.length - passed;
  console.log(`  Total: ${results.length} | Passed: ${passed} ✅ | Failed: ${failed} ❌`);
  console.log();

  // Print failure details
  const failures = results.filter((r) => !r.passed);
  if (failures.length > 0) {
    console.log("❌ Failure Details:");
    failures.forEach((r, i) => {
      console.log(`  ${i + 1}. ${r.description}`);
      console.log(`     Expected ${r.expectedStatus}, got ${r.actualStatus}`);
      if (r.responseBody?.message) {
        console.log(`     Server said: "${r.responseBody.message}"`);
      }
    });
    console.log();
  }
}

// Run standalone with test cases from JSON file
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const { readFileSync } = await import("fs");
  const file = process.argv[2];
  if (!file) {
    console.error("Usage: node scripts/runTests.js <test-cases.json>");
    process.exit(1);
  }
  const testCases = JSON.parse(readFileSync(file, "utf-8"));
  runTests(testCases);
}
