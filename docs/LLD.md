# Resumify — Low-Level Design (LLD)

This document details the internal architecture, core algorithms, data schemas, security middleware, latency budgets, test coverage, and scalability trade-offs of **Resumify**.

---

## 1. System & Component Architecture

```mermaid
flowchart TD
    subgraph Client["Frontend SPA (React 19 + TypeScript + Vite 6)"]
        LP["LandingPage"]
        Builder["App Workspace (ResumeForm + ResumePreview)"]
        Modal["GuidedWorkflowModal (Job-Targeted Studio)"]
        Toolkit["AiToolkitPanel (5 AI Tools)"]
        ATS["AtsReviewPanel"]
        CL["CoverLetterGenerator & AICoachSidebar"]

        subgraph ClientEngines["Deterministic Client Engines (0ms LLM Cost)"]
            TE["tailoringEngine.ts (Fact Extraction & Evidence Mapping)"]
            AS["alignmentScore.ts (5-Factor Weighted Scorer)"]
            KM["keywordMatcher.ts (Punctuation-Aware Regex + Aliases)"]
            HS["hashing.ts (32-bit FNV-1a Staleness Hash)"]
            DU["dateUtils.ts (Safe Date Normalizer)"]
        end
    end

    subgraph Backend["Express API Layer (src/serverApp.ts)"]
        MW0["Request ID Tracer (X-Request-Id)"]
        MW1["Route-Scoped JSON Body Parser (250KB / 10MB)"]
        MW2["authMiddleware (Firebase Bearer JWT)"]
        MW3["Sliding-Window Rate Limiter (15-45 req/min)"]
        San["Pre-LLM JD Quality Gate + Prompt Injection Sanitizer"]
        Timeout["withTimeout Guard (25-35s) + Model & Heuristic Fallback"]
        Val["Zod Schema Validator + validateChangeProposal()"]
    end

    subgraph External["External Services & Persistence"]
        Gemini["Google Gemini API (@google/genai)"]
        FBAuth["Firebase Auth (Google OAuth)"]
        FS["Cloud Firestore (Owner-Scoped Rules)"]
        LS["Account-Scoped localStorage (resume_draft_uid)"]
    end

    Builder --> ClientEngines
    Modal --> TE
    ATS --> AS
    ATS --> HS
    AS --> KM
    TE --> KM

    Client -->|"/api/ai/* (JSON + Bearer Token)"| MW0
    MW0 --> MW1 --> MW2 --> MW3 --> San --> Timeout --> Gemini
    Gemini --> Val --> Client

    Client --> FBAuth
    Client --> FS
    Client --> LS
```

### Runtime Deployment Topologies
- **Local / Self-Hosted Server ([`server.ts`](../server.ts)):** Runs Express on port `3000`. Mounts Vite in `middlewareMode: true` during development, and serves `dist/` with `Cache-Control: public, max-age=31536000, immutable` on `/assets` in production.
- **Vercel Serverless ([`api/index.ts`](../api/index.ts), [`vercel.json`](../vercel.json)):** Exports the Express `app` as a serverless function. `apiRouter` is mounted on both `/api` and `/` so routes resolve cleanly regardless of rewrite path forwarding.

---

## 2. Core Low-Level Modules & Algorithms

### 2.1 Job-Targeted Staged Tailoring Pipeline

```mermaid
sequenceDiagram
    participant U as User (GuidedWorkflowModal)
    participant API as Express (/api/ai/*)
    participant LLM as Google Gemini API
    participant Engine as tailoringEngine.ts

    U->>API: POST /api/ai/parse-jd (rawText)
    API->>API: detectJobDescriptionQuality(rawText)
    alt Multiple roles or title-only input
        API-->>U: 422 MULTIPLE_ROLES_DETECTED / TITLE_ONLY_DETECTED (<16ms, 0 LLM tokens)
    else Valid JD
        API->>API: sanitizeAndWrapContent() XML boundary
        API->>LLM: generateContent (JSON mode, 30s timeout)
        LLM-->>API: Raw JSON TargetJob
        API->>API: TargetJobSchema.safeParse()
        API-->>U: 200 { targetJob, requestId }
    end

    U->>Engine: extractCandidateFacts(masterProfile)
    U->>Engine: mapRequirementsToEvidence(targetJob, masterProfile)
    Engine-->>U: RequirementMatch[] (supported / partially_supported / not_evidenced)

    U->>API: POST /api/ai/tailor-staged (resumeData, targetJob, verifiedFacts)
    API->>LLM: Generate 3-8 ChangeProposals citing supportingFactIds (35s timeout)
    LLM-->>API: Raw proposals JSON
    API->>Engine: validateChangeProposal() per proposal
    Note over API,Engine: Flags unknown factIds or unverified numeric metrics
    API->>API: ChangeProposalSchema.safeParse()
    API-->>U: 200 { proposals }

    U->>Engine: applyAcceptedChanges(masterProfile, proposals)
    Note over U,Engine: Deep-clones masterProfile; mutates ONLY status="accepted"
```

### 2.2 Factual Grounding & Hallucination Guard ([`src/services/tailoringEngine.ts`](../src/services/tailoringEngine.ts))
1. **Deterministic Fact Extraction (`extractCandidateFacts`):** Flattens a candidate's `ResumeData` into `CandidateFact[]` records with deterministic IDs (`fact-summary`, `fact-work-role-${exp.id}`, `fact-work-bullet-${exp.id}-${bIdx}`, `fact-edu-${edu.id}`, `fact-proj-tech-${proj.id}-${tIdx}`, `fact-skill-${cat.id}-${sIdx}`, `fact-cert-${cIdx}`).
2. **Requirement-to-Evidence Mapping (`mapRequirementsToEvidence`):** Maps required skills, preferred skills, and experience criteria against extracted candidate facts using `matchSkill()`, tagging each item as `supported`, `partially_supported`, or `not_evidenced`, and generating clarification questions for unevidenced required skills.
3. **Two-Stage Proposal Validator (`validateChangeProposal`):**
   - **Fact Provenance Check:** Verifies every `supportingFactId` cited by a proposal exists in the verified candidate fact set.
   - **Anti-Metric Fabrication Check:** Extracts numeric tokens (`/\b\d+([.,]\d+)?%?\b|\$\d+/g`) from `proposedText` and verifies each number already appeared in `originalText` or the cited `supportingTexts`. Any newly invented metric causes validation to fail and attaches a `needsConfirmation` warning while explicit placeholders (e.g., `[insert % increase]`) remain allowed.
4. **Non-Destructive Diff Application (`applyAcceptedChanges`):** Deep-clones `masterProfile` and applies only proposals with `status === "accepted"`, keeping the original profile immutable.

### 2.3 Punctuation-Aware Keyword & Alias Matcher ([`src/utils/keywordMatcher.ts`](../src/utils/keywordMatcher.ts))
- Standard `\b` regex word boundaries break on technical terms containing punctuation such as `C++`, `C#`, `.NET`, `Node.js`, and `CI/CD`.
- `createKeywordRegex(term)` escapes regex metacharacters and dynamically selects left/right boundary lookarounds depending on whether the term starts or ends with a word character:
  - Word boundary: `(?:^|[^a-zA-Z0-9_#+])` / `(?:$|[^a-zA-Z0-9_#+])`
  - Punctuation boundary: `(?:^|[\s,;:({\[/'"“‘])` / `(?:$|[\s,;:)}\]/'"”’?.!])`
- **Prevents Substring False Positives:** `"Java"` never matches `"JavaScript"`, and `"C"` never matches `"C++"`.
- **Bidirectional Alias Resolution:** Supports 26 canonical alias groups (`c++ ↔ cpp`, `kubernetes ↔ k8s`, `postgresql ↔ postgres`, `typescript ↔ ts`, `ci/cd ↔ continuous integration`, etc.) with forward, inverse, and sibling alias matching.

### 2.4 Deterministic 5-Factor Alignment Engine ([`src/utils/alignmentScore.ts`](../src/utils/alignmentScore.ts))
Computes a reproducible `0–100%` JD alignment score locally without LLM variance:

```text
Score = round(0.40 * R + 0.15 * P + 0.25 * E + 0.10 * D + 0.10 * Q)
```

| Factor | Weight | Deterministic Rule |
| --- | :---: | --- |
| **Required Skills (`R`)** | `40%` | Fraction of JD required skills matched via `matchSkill()` across `skills[]` and `projects[].technologies` |
| **Experience (`E`)** | `25%` | **Experienced:** base `70` + `15` (`>= 4` bullets) + `15` (`>= 25%` quantified bullets). **Fresher (`isFresher`):** scores portfolio/academic projects (`>= 2` valid projects -> `95`, `1` -> `75`, `0` -> `40`) |
| **Preferred Skills (`P`)** | `15%` | Fraction of JD preferred skills matched against candidate profile |
| **Education (`D`)** | `10%` | `100` with institution + degree, `70` if partial, `20` (fresher) / `60` (experienced) if absent |
| **Quality (`Q`)** | `10%` | Contact completeness (`40`) + Summary > 30 chars (`30`) + Skills section (`30`), penalized `-15` per unresolved placeholder bracket (`[X%]`, `[insert ...]`) |

### 2.5 Session Staleness Hashing & Date Normalization
- **32-bit FNV-1a Hashing ([`src/utils/hashing.ts`](../src/utils/hashing.ts)):** `computeSessionHash(resumeData, jobDescription)` produces a deterministic `${resumeHash}_${jdHash}` signature in $O(n)$ time across browser and Node with zero crypto dependencies. Used by [`AtsReviewPanel.tsx`](../src/components/AtsReviewPanel.tsx) to alert users when edits invalidate a previous ATS scan.
- **Safe Date Formatting ([`src/utils/dateUtils.ts`](../src/utils/dateUtils.ts)):** Normalizes `YYYY-MM`, `YYYY-MM-DD`, `MM/YYYY`, `Month YYYY`, year-only, ranges, `Present/Current`, and freeform text without invoking ambiguous `new Date()` parsing or emitting `"Invalid Date"`.

### 2.6 API Middleware, Resilience & Security Pipeline ([`src/serverApp.ts`](../src/serverApp.ts))
1. **Request Tracing:** Assigns `X-Request-Id` on every request and propagates it into JSON responses and structured error codes (`INVALID_INPUT`, `MULTIPLE_ROLES_DETECTED`, `TITLE_ONLY_DETECTED`, `AI_TIMEOUT`, `AI_QUOTA_EXCEEDED`, `NOT_FOUND`).
2. **Route-Scoped Body Limits:** `10mb` JSON limit on `/parse-resume` and `/parse-jd` (with client-side PDF size check for Vercel's 4.5 MB serverless cap); `250kb` default limit on all other routes.
3. **Auth Context (`authMiddleware`):** Parses `Authorization: Bearer <token>`, checks JWT `exp` (returning `401` on expiration), and binds `req.userId` / `req.userEmail` for rate-limit scoping.
4. **Sliding-Window Rate Limiter (`rateLimiter`):** Per-`userId` (or client IP) sliding window (`60s`) returning HTTP `429` with `Retry-After` header.
5. **Pre-LLM JD Quality Gate (`detectJobDescriptionQuality`):** Rejects multi-role title lists (`422 MULTIPLE_ROLES_DETECTED`) and title-only inputs (`422 TITLE_ONLY_DETECTED`) before invoking Gemini.
6. **Prompt Injection Defense (`sanitizeAndWrapContent`):** Neutralizes closing tags and wraps untrusted resume/JD text in `<untrusted_document_content>...</untrusted_document_content>` tags.
7. **Timeout, Model Fallback & Offline Heuristic Parser:** Races Gemini API promises against `25–35s` timers (`withTimeout`) with `maxDuration: 60` in `vercel.json`. On `/api/ai/parse-resume`, falls back across candidate Gemini models (`GEMINI_MODEL` -> `gemini-2.5-flash` -> `gemini-2.0-flash`) and degrades gracefully to a zero-dependency PDF stream extractor (`zlib.inflateSync`) + offline heuristic parser ([`src/utils/resumeParser.ts`](../src/utils/resumeParser.ts)).
8. **Strict Schema Enforcement & JSON 404 Guard:** Validates JSON outputs with Zod v4 schemas and guarantees unmatched `/api/*` paths return JSON `404` instead of SPA HTML.

---

## 3. Data Schemas & Persistence Model

All domain objects are declared in [`src/schemas.ts`](../src/schemas.ts) with TypeScript types derived via `z.infer<>`:
- `ResumeDataSchema` (v2.0), `LayoutSettingsSchema`, `TargetJobSchema`, `RequirementMatchSchema`, `ChangeProposalSchema`, `TailoringSessionSchema`, `AlignmentScoreSchema`, `AtsReviewResultSchema`.

### Cloud Firestore Layout & Security Rules
Defined in [`firebase-blueprint.json`](../firebase-blueprint.json) and enforced in [`firestore.rules`](../firestore.rules):
- `resumes/{resumeId}` — Owner-scoped CRUD (`resource.data.userId == request.auth.uid`), composite index `(userId ASC, updatedAt DESC)`, immutable `userId` on updates.
- `resumes/{resumeId}/versions/{versionId}` — Subcollection authorized via parent document ownership `get()`.
- `coverLetters/{letterId}` & `tailoringSessions/{sessionId}` — Owner-scoped CRUD with immutable `userId`.
- **Client Draft Isolation ([`src/App.tsx`](../src/App.tsx)):** `localStorage` keys are scoped per account (`resume_draft_${uid || "anon"}`, `resume_layout_${uid || "anon"}`).

---

## 4. Latency Profile & Endpoint Budgets

### 4.1 Deterministic Local Compute (Measured via Vitest)

| Operation | Measured Duration | Time Complexity |
| --- | :---: | :---: |
| FNV-1a Session Hash (`computeSessionHash`) | `< 1 ms` | $O(N)$ |
| Date Normalization (`formatResumeDateRange`) | `< 1–2 ms` | $O(1)$ |
| Punctuation-Aware Skill Matching (`matchSkill`) | `1–2 ms` | $O(K \cdot A \cdot N)$ |
| Fact Extraction & Evidence Mapping | `2 ms` | $O(R \cdot F)$ |
| Proposal Validation (`validateChangeProposal`) | `< 1 ms` | $O(F + M)$ |
| Deterministic 5-Factor Alignment Score | `1–15 ms` | $O(S \cdot T)$ |
| Pre-LLM JD Quality Gate (`POST /api/ai/parse-jd` invalid input) | `1–16 ms` | $O(L)$ |
| Offline Heuristic Resume Parser (`parseResumeText`) | `1–18 ms` | $O(N)$ |
| Full Unit & Regression Test Suite (44 tests, 9 files) | `~600 ms` total (`231 ms` pure tests) | — |

### 4.2 External AI Endpoints (Configured Timeouts & Rate Limits)

| Endpoint | Rate Limit (`60s` window) | Timeout Budget | Body Limit |
| --- | :---: | :---: | :---: |
| `POST /api/ai/enhance-bullet` | `45 req/min` | `30 s` | `250 KB` |
| `POST /api/ai/chat` | `45 req/min` | `30 s` | `250 KB` |
| `POST /api/ai/generate-summary` | `30 req/min` | `30 s` | `250 KB` |
| `POST /api/ai/refine-summary` | `30 req/min` | `30 s` | `250 KB` |
| `POST /api/ai/suggest-skills` | `30 req/min` | `30 s` | `250 KB` |
| `POST /api/ai/parse-jd` | `30 req/min` | `30 s` | `10 MB` |
| `POST /api/ai/ats-review` | `30 req/min` | `30 s` | `250 KB` |
| `POST /api/ai/tailor-resume` | `30 req/min` | `30 s` | `250 KB` |
| `POST /api/ai/audit-cliche` | `30 req/min` | `30 s` | `250 KB` |
| `POST /api/ai/skill-gap` | `30 req/min` | `30 s` | `250 KB` |
| `POST /api/ai/generate-cover-letter` | `20 req/min` | `30 s` | `250 KB` |
| `POST /api/ai/parse-resume` | `20 req/min` | `25 s` / model | `10 MB` |
| `POST /api/ai/tailor-staged` | `20 req/min` | `35 s` | `250 KB` |
| `POST /api/ai/translate-resume` | `15 req/min` | `35 s` | `250 KB` |

---

## 5. Automated Test Suite

Run locally via `npx vitest run` (**9 test files, 44 passing tests**):

| Test File | Tests | Verified Behaviors |
| --- | :---: | --- |
| [`tests/alignmentScore.test.ts`](../tests/alignmentScore.test.ts) | 3 | High vs. low JD alignment scoring, missing required skills detection, fresher profile weight adjustment toward projects and education |
| [`tests/dateUtils.test.ts`](../tests/dateUtils.test.ts) | 7 | `YYYY-MM`, year-only, textual month normalization, `null`/empty resilience (no `"Invalid Date"`), en-dash ranges, `Present` detection, date part parsing |
| [`tests/evidenceValidator.test.ts`](../tests/evidenceValidator.test.ts) | 6 | Deterministic fact ID extraction, supported vs. unevidenced requirement mapping, unverified fact ID rejection, hallucinated metric rejection, verified metric & `[placeholder]` acceptance, non-destructive `applyAcceptedChanges` |
| [`tests/keywordMatcher.test.ts`](../tests/keywordMatcher.test.ts) | 5 | Punctuation skills (`C++`, `C#`, `.NET`, `Node.js`, `CI/CD`), preventing `Java` / `JavaScript` substring false positives, case-insensitivity & alias matching, matched/missing categorization, canonical display names |
| [`tests/schemasAndValidation.test.ts`](../tests/schemasAndValidation.test.ts) | 6 | Empty-object defaults on `ResumeDataSchema`, full resume normalization, `TargetJobSchema` defaults, `ChangeProposalSchema` validation, rejecting malformed `AtsReviewResultSchema`, validating compliant ATS responses |
| [`tests/userIsolation.test.ts`](../tests/userIsolation.test.ts) | 4 | Distinct per-`uid` & anonymous `localStorage` keys, deterministic FNV-1a session hashes, hash invalidation on resume/JD changes, unresolved `[placeholder]` bracket detection |
| [`tests/parseJdRegression.test.ts`](../tests/parseJdRegression.test.ts) | 8 | `400 INVALID_INPUT`, `422 MULTIPLE_ROLES_DETECTED`, `422 TITLE_ONLY_DETECTED`, concise valid JD preservation, `503 MISSING_AI_CONFIG`, JSON `404` on unknown `/api/*` routes, schema validation, matching handoff |
| [`tests/parseJdTrace.test.ts`](../tests/parseJdTrace.test.ts) | 1 | Multi-role JD regression trace returning `422` JSON payload with `detectedRoles` and `requestId` |
| [`tests/parseResume.test.ts`](../tests/parseResume.test.ts) | 4 | Offline heuristic extraction of personal info/experience/education/skills, `normalizeResumeData` resilience on malformed LLM output, HTTP `200` heuristic fallback without AI key, HTTP `400` on empty body |

---

## 6. Known Trade-Offs & Scalability Roadmap

1. **Distributed Rate Limiting:** `rateLimitMap` in `src/serverApp.ts` uses an in-memory `Map` per runtime instance. Scaling across multiple Vercel serverless instances or horizontal replicas should migrate sliding-window counters to Redis (e.g., Upstash).
2. **Cryptographic JWT Verification:** `authMiddleware` decodes Firebase Bearer JWTs and checks `exp`, while Cloud Firestore security rules enforce strict token verification on data access. Enforcing server-side quotas or paid tiers should verify signatures via `firebase-admin` `verifyIdToken()`.
3. **Streaming Responses & JD Caching:** Streaming chat and cover-letter responses via Server-Sent Events (SSE) reduces Time-to-First-Token, and caching parsed `TargetJob` objects keyed by `hashString(rawText)` eliminates redundant Gemini calls for repeated job postings.
4. **Server-Side PDF Rendering (Optional):** Browser print produces lightweight, vector-sharp PDFs with zero server compute; an optional Playwright/Chromium rendering worker can be added if pixel-identical cross-browser pagination is required.
