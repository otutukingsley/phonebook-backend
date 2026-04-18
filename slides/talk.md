---
marp: true
theme: default
class: lead
paginate: true
backgroundColor: #0f0f1a
color: #e2e8f0
style: |
  section {
    font-family: 'Segoe UI', system-ui, sans-serif;
    background-color: #0f0f1a;
    color: #e2e8f0;
  }
  section.lead {
    text-align: center;
  }
  h1 {
    color: #4ade80;
    font-size: 2.2rem;
    margin-bottom: 0.2em;
  }
  h2 {
    color: #4ade80;
    font-size: 1.6rem;
    border-bottom: 2px solid #4ade80;
    padding-bottom: 0.3em;
  }
  h3 {
    color: #86efac;
  }
  code {
    background: #1e1e2e;
    color: #a6e3a1;
    padding: 0.1em 0.4em;
    border-radius: 4px;
    font-size: 0.9em;
  }
  pre {
    background: #1e1e2e !important;
    border: 1px solid #313244;
    border-radius: 8px;
    padding: 1em;
  }
  pre code {
    background: transparent;
    color: #cdd6f4;
    font-size: 0.78em;
  }
  .columns {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 2em;
  }
  em {
    color: #f9e2af;
    font-style: normal;
    font-weight: bold;
  }
  strong {
    color: #89dceb;
  }
  ul li {
    margin-bottom: 0.5em;
    line-height: 1.6;
  }
  .tag {
    background: #4ade80;
    color: #0f0f1a;
    padding: 0.2em 0.8em;
    border-radius: 999px;
    font-size: 0.8em;
    font-weight: bold;
  }
  section[data-marpit-advanced-background-image] h1 {
    text-shadow: 0 2px 8px rgba(0,0,0,0.8);
  }
---

<!-- _class: lead -->
<!-- _paginate: false -->

# Beyond Prompts
## Building AI Workflows with Gemini

<br>

**Chinedukingsley Otutu**
Google Developer Event · 2026

---

<!-- _class: lead -->

## The question I kept asking myself

<br>
<br>

# *"Why am I writing the same prompt over and over?"*

---

## What most people do with AI

<br>

```
You: Review this PR and tell me what to test.

Gemini: Here are some test cases...

You: [copies, pastes into terminal, runs manually]

You: [opens PR again to check another thing]

You: [copy, paste, repeat]
```

<br>

> This is *prompting*. It's useful. But it's **not a workflow**.

---

## The gap

<br>

<div class="columns">

<div>

### Prompting
- You are in the loop
- One question, one answer
- Manual handoffs
- Doesn't scale

</div>

<div>

### A Workflow
- AI is in the loop
- Steps chain automatically
- Outputs feed next inputs
- *Runs while you sleep*

</div>

</div>

---

<!-- _class: lead -->

## The shift in thinking

<br>

# Prompt → *Input to a step*
# Response → *Output to the next step*
# You → *The orchestrator*

---

## What is an AI Workflow?

<br>

A workflow is a **pipeline** where:

- Each step has a clear **input** and **output**
- AI handles steps that need **reasoning**
- Code handles steps that need **execution**
- An orchestrator **connects** them

<br>

> Gemini doesn't replace your code.
> Gemini **thinks**. Your code **acts**.

---

## The architecture pattern

<br>

```
┌─────────────────────────────────────────────────────┐
│                    workflow.js                       │
│                  (Orchestrator)                      │
└──────┬─────────────────────────────────┬────────────┘
       │                                 │
       ▼                                 ▼
┌─────────────┐                 ┌────────────────┐
│  Gemini API │                 │  Node.js tools │
│             │                 │                │
│  Reasoning  │                 │  Execution     │
│  Review PR  │                 │  Run curl      │
│  Gen tests  │                 │  Parse results │
└─────────────┘                 └────────────────┘
```

---

<!-- _class: lead -->

## Meet the demo app

<br>

# Contact Keeper
### A full-stack phonebook app

---

## The stack

<br>

<div class="columns">

<div>

### Backend
- **Express 5** + Node.js
- **DynamoDB** via Dynamoose
- **JWT** auth (httpOnly cookies)
- Hosted on AWS Lambda

</div>

<div>

### Frontend
- **Nuxt 4** + Vue 3
- **TailwindCSS** + Nuxt UI
- nuxt-auth-utils sessions
- Nitro proxy to backend

</div>

</div>

<br>

> Real app. Real PRs. Real API endpoints.

---

## The demo scenario

<br>

A developer opens a PR that adds **bulk contact operations**:

- `POST /api/contacts/bulk` — create up to 50 contacts
- `PUT /api/contacts/bulk` — update multiple contacts
- `DELETE /api/contacts/bulk` — delete multiple contacts

<br>

**The question:** *Can Gemini review the code AND generate tests for it — automatically?*

---

<!-- _class: lead -->

## The workflow: 3 steps

<br>

# Step 1 → *Review the PR*
# Step 2 → *Generate test cases*
# Step 3 → *Execute the tests*

---

## Step 1: PR Review

Gemini reads the diff and returns structured JSON:

```json
{
  "summary": "Adds bulk CRUD endpoints for contacts...",
  "riskLevel": "medium",
  "riskReason": "No rate limiting on bulk operations",
  "issues": [
    {
      "file": "src/controllers/contacts.js",
      "severity": "warning",
      "description": "No deduplication check before batchPut",
      "suggestion": "Check for existing emails before inserting"
    }
  ],
  "verdict": "REQUEST_CHANGES"
}
```

> Gemini is the *reasoning engine*. The prompt is the *spec*.

---

## Step 2: Test Generation

Same diff. Different prompt. Gemini becomes a QA engineer:

```json
[
  {
    "method": "POST",
    "endpoint": "/api/contacts/bulk",
    "body": { "contacts": [{"name": "Ada", "email": "ada@test.com"}] },
    "expectedStatus": 201,
    "description": "Bulk create with valid contacts",
    "requiresAuth": true
  },
  {
    "method": "POST",
    "endpoint": "/api/contacts/bulk",
    "body": { "contacts": [{"name": "No Email"}] },
    "expectedStatus": 400,
    "description": "Bulk create with missing email",
    "requiresAuth": true
  }
]
```

---

## Step 3: Test Execution

Node.js takes over — no AI needed here:

```javascript
// Authenticate once, reuse cookie across tests
const cookie = await authenticate();

// Run each test case
for (const tc of testCases) {
  const res = await fetch(`${API_BASE}${tc.endpoint}`, {
    method: tc.method,
    headers: { Cookie: cookie, "Content-Type": "application/json" },
    body: JSON.stringify(tc.body),
  });

  const passed = res.status === tc.expectedStatus;
  console.log(`${passed ? "✅" : "❌"} ${tc.description}`);
}
```

> Gemini *planned* the tests. Node *ran* them.

---

## The orchestrator

```javascript
// workflow.js — the full pipeline in ~30 lines

const diff = await getDiff(process.argv[2]); // PR number or file

// Step 1: Gemini reviews the code
const review = await reviewPR(diff);

// Step 2: Gemini generates test cases
const testCases = await generateTests(diff);

// Step 3: Node runs the tests
const results = await runTests(testCases);
```

<br>

> One command. Three AI-augmented steps.
> `node gemini-workflow/scripts/workflow.js 1`

---

## The prompt is the interface

<br>

```
You are a QA engineer for a contact management API.

Given the following PR diff, generate test cases that verify
the changed endpoints work correctly.

Return ONLY valid JSON array:
[{
  "method": "POST",
  "endpoint": "/api/contacts/bulk",
  "body": {...},
  "expectedStatus": 201,
  "requiresAuth": true
}]
```

<br>

> Structured output turns Gemini into a **function**.
> Input: diff. Output: test cases. Every time.

---

<!-- _class: lead -->

# Live Demo

<br>

```bash
node gemini-workflow/scripts/workflow.js 1
```

---

## What just happened

<br>

```
╔══════════════════════════════════════════════════╗
║  Beyond Prompts: AI Workflow with Gemini        ║
╚══════════════════════════════════════════════════╝

Step 1: PR Review ──────────────────────────
  Gemini reads diff → returns verdict + issues

Step 2: Test Generation ────────────────────
  Gemini generates 4 structured test cases

Step 3: Test Execution ─────────────────────
  Node authenticates → runs curls → prints results

  Total: 4 | Passed: 3 ✅ | Failed: 1 ❌
```

---

## Key insight: separation of concerns

<br>

| Layer | Who does it | Why |
|-------|------------|-----|
| **Reasoning** | Gemini | Understands code, context, intent |
| **Execution** | Node.js | Deterministic, fast, auditable |
| **Orchestration** | workflow.js | Connects and sequences everything |

<br>

> Don't ask Gemini to *run* curl commands.
> Ask Gemini to *decide* what commands to run.

---

## Why this matters

<br>

- **Repeatable** — same workflow every PR, no manual steps
- **Auditable** — code review and test results are logged
- **Composable** — add a Slack notification step, a GitHub comment step, a deploy step
- **Cheap** — Gemini Flash is fast and inexpensive
- **Yours** — you own the pipeline, not a third-party CI plugin

---

## What you can build next

<br>

- **Auto-comment** on GitHub PRs with the review output
- **Block merges** if Gemini finds critical issues
- **Generate changelogs** from PR diffs
- **Seed staging DB** with test data from test cases
- **Run on every push** via GitHub Actions

<br>

> The workflow is just Node.js. It runs anywhere.

---

## The one-slide summary

<br>

<div style="text-align: center; font-size: 1.4em; line-height: 2.2">

*Prompts* are questions.

**Workflows** are systems.

Gemini is your *reasoning engine*.

Node is your *execution layer*.

You are the *architect*.

</div>

---

<!-- _class: lead -->
<!-- _paginate: false -->

# Thank you

<br>

**Code:** `github.com/otutukingsley/phonebook-backend`

**Run it:** `node gemini-workflow/scripts/workflow.js 1`

<br>

*Questions?*
