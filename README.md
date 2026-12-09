# Resumify — AI Resume Builder & Career Suite

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwindcss&logoColor=white)
![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white)
![Gemini AI](https://img.shields.io/badge/Google_Gemini_API-GenAI-4285F4?logo=google&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-Auth_%26_Firestore-FFCA28?logo=firebase&logoColor=black)
![Vercel](https://img.shields.io/badge/Deploy-Vercel-000000?logo=vercel&logoColor=white)

**Resumify** is a full-stack AI-powered resume builder, job-targeted tailoring studio, ATS analyzer, and cover letter suite built with React, TypeScript, Express, Google Gemini AI, and Firebase.

Designed around **factual grounding**, Resumify extracts verifiable facts from your existing resume, maps them against target job descriptions, proposes reviewable diff-style improvements without fabricating qualifications or metrics, and exports crisp, vector-quality PDF resumes.

---

## Features

### 1. Interactive Resume Builder & Real-Time Preview
- **Split-Screen Live Editor:** Edit Personal Info, Summary, Work Experience, Projects, Education, Skills, Languages, Certifications, and Custom Sections with instant live preview and zoom controls (`65%–120%`).
- **4 Professional Templates:**
  - `Modern Accent` — Clean side-accent headers and compact timelines
  - `Split Columns` — Two-column layout with sidebar skills matrix
  - `Minimal Single` — Swiss-style single-column typography with generous whitespace
  - `Executive Serif` — Classic centered serif layout for senior leadership
- **Deep Customization:** 6 brand color presets + custom hex color picker, font family switcher (`Inter`, `Georgia`, `JetBrains Mono`), text sizes (`Small`, `Normal`, `Large`), line spacing (`Compact`, `Comfortable`, `Spacious`), and reorderable sections.
- **Role Presets & Backups:** Quick-start presets for *Software Engineer*, *Product Manager*, and *Brand & UI Designer*, plus JSON draft export/import and account-scoped `localStorage` autosave.
- **Print-Ready Vector PDF Export:** Crisp selectable-text PDF export via browser print rules, complete with an automatic pre-export scan for unresolved bracket placeholders (e.g., `[insert % increase]`) and accent-colorized metric tokens (e.g., `[15%]`).

### 2. Job-Targeted Tailoring Studio (Guided Workflow)
- **Step-by-Step Guided Modal:** Start from an existing resume or build fresh for a target posting.
- **Deterministic Fact Extraction:** Extracts verified candidate facts with deterministic IDs across summary, work roles, bullets, projects, skills, education, and certifications.
- **Requirement-to-Evidence Mapping:** Parses job descriptions into structured requirements (`requiredSkills`, `preferredSkills`, `responsibilities`, `experienceRequirements`, `educationRequirements`) and maps each requirement against your verified evidence, flagging gaps with clarification prompts.
- **Staged Diff Proposals & Hallucination Guard:** Generates targeted rewrite proposals validated on the server (`validateChangeProposal`) to catch unverified fact references or invented numbers/metrics before letting you accept or reject each change individually.

### 3. AI Resume Importer / Recreator
- Upload an existing `.pdf` or `.txt` resume (up to 8 MB) or paste raw text to automatically extract structured resume data into the live editor.

### 4. 5-in-1 AI Career Toolkit
- **Multi-Language CV Translator:** Translates your resume into *Spanish*, *French*, *German*, *Japanese*, *Chinese*, or *Portuguese* while keeping names, URLs, dates, and technical stack keywords intact.
- **1-Click Job Description Tailor:** Tailors your executive summary and surfaces priority skills from a pasted job description (with explicit user confirmation before adding skills).
- **Cliché & Weak Word Auditor:** Scans for passive or overused phrasing (e.g., *"responsible for"*) and provides 1-click active verb replacements.
- **Skill Gap & Certification Analyzer:** Compares your profile against a target role to identify matching skills, missing skills, and recommended certifications.
- **Reactive ATS Formatting Checklist:** Real-time client-side scoring for contact completeness, quantified bullet density, bullet length, section integrity, and summary word count — with fresher/early-career profile detection.

### 5. ATS Match & Deterministic Alignment Score
- **Deterministic Weighted JD Alignment Score (`0–100%`):** Transparent, non-LLM scoring across:
  - Required Skills (`40%`)
  - Experience / Portfolio Projects (`25%`)
  - Preferred Skills (`15%`)
  - Education (`10%`)
  - Document Quality & Completeness (`10%`)
- **Staleness Detection:** Computes a session hash of resume + job description to alert you whenever edits invalidate a previous scan.
- **AI ATS Review:** Authenticated deep ATS review returning a `1–10` recruiter score, match percentage, matching/missing keywords, categorized fixes, and parser tips.

### 6. Cover Letter Studio & AI Career Coach
- **Cover Letter Generator:** Synthesizes tailored cover letters grounded in your resume profile and job posting, styled to match your resume's font and accent theme, with copy, print, and Firestore cloud save.
- **AI Career Coach Sidebar:** Context-aware chat assistant preloaded with your active resume and cover letter for tailored bullet suggestions, keyword advice, and pitch refinement.
- **Inline AI Helpers:** Generate/refine professional summaries, generate 3 action-verb bullet alternatives without fabricated metrics, and suggest role-relevant skills directly inside the form editor.

### 7. Cloud Sync & Version History
- **Firebase Auth (Google Sign-In)** and **Cloud Firestore** storage for saved resumes, cover letters, and named resume version snapshots (`/resumes/{resumeId}/versions/{versionId}`).
- **Strict User Isolation:** Owner-scoped Firestore security rules (`firestore.rules`) and user-scoped local storage keys (`resume_draft_<uid>`).

---

## Architecture & Low-Level Design

```mermaid
flowchart LR
    UI["React 19 SPA (Editor, Preview, Studio, Toolkit)"] --> Engines["Deterministic Client Engines (Fact Extractor, 5-Factor Scorer, Keyword Matcher, FNV-1a Hash)"]
    UI -->|"/api/ai/*"| API["Express / Vercel API (Auth, Rate Limit, XML Sanitizer, 30-35s Timeout, Zod)"]
    API --> Gemini["Google Gemini API"]
    UI --> Firebase["Firebase Auth & Cloud Firestore (Owner-Scoped Rules)"]
```

- **Zero-Hallucination Tailoring:** Extracts deterministic candidate facts and validates LLM change proposals against unverified fact IDs and fabricated numeric metrics before diff approval.
- **Deterministic Sub-15ms Local Engines:** 5-factor weighted JD alignment scoring, punctuation-aware skill/alias matching (`C++`, `.NET`, `CI/CD` without `Java`/`JavaScript` false positives), and 32-bit FNV-1a staleness hashing run locally at zero LLM cost.
- **Automated Verification:** 44 unit & regression tests across 9 Vitest suites covering factual grounding, JD quality gating, offline heuristic resume parsing, schema validation, skill matching, alignment scoring, date normalization, and user isolation.

> See the full **[Low-Level Design (`docs/LLD.md`)](./docs/LLD.md)** for sequence diagrams, algorithm specs, latency/timeout budgets, test matrix, and scalability trade-offs.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, TypeScript 5.8, Vite 6, Tailwind CSS v4, Lucide React, Motion |
| **Backend** | Node.js, Express 4, `tsx`, `esbuild`, Zod 4 |
| **AI Engine** | Google Gemini API (`@google/genai`) |
| **Auth & Database** | Firebase Authentication (Google OAuth), Cloud Firestore |
| **Testing** | Vitest 4 |
| **Deployment** | Vercel Serverless Functions (`api/index.ts`) + SPA Hosting (`vercel.json`) |

---

## Project Structure

```text
.
├── api/
│   └── index.ts                    # Vercel serverless entrypoint exporting Express app
├── docs/
│   └── LLD.md                      # Low-Level Design, latency budgets & test matrix
├── src/
│   ├── components/
│   │   ├── AICoachSidebar.tsx      # Context-aware Career Coach chat sidebar
│   │   ├── AiToolkitPanel.tsx      # 5-in-1 AI Toolkit (Translate, Tailor, Cliché, Gap, ATS Audit)
│   │   ├── AtsReviewPanel.tsx      # Deterministic alignment score & AI ATS review
│   │   ├── AuthHeaderWidget.tsx    # Google Sign-In / user profile header control
│   │   ├── ChangeReviewPanel.tsx   # Accept/reject UI for staged tailoring proposals
│   │   ├── CloudFilesList.tsx      # Saved cloud resumes & cover letters dashboard
│   │   ├── CoverLetterGenerator.tsx# AI Cover Letter studio with theme alignment
│   │   ├── GuidedWorkflowModal.tsx # Step-by-step Job-Targeted Tailoring Studio
│   │   ├── LandingPage.tsx         # Portal home (create, recreate, cover letter, presets)
│   │   ├── ResumeForm.tsx          # Accordion editor with inline AI writing helpers
│   │   ├── ResumePreview.tsx       # Live scaled PDF blueprint renderer (4 templates)
│   │   ├── ResumeRecreator.tsx     # PDF/TXT/text AI resume parser & importer
│   │   ├── ResumeVersionHistory.tsx# Firestore version snapshots manager
│   │   └── TemplateSelector.tsx    # Template & accent palette picker
│   ├── services/
│   │   └── tailoringEngine.ts      # Fact extraction, requirement matching & proposal validator
│   ├── utils/
│   │   ├── alignmentScore.ts       # Deterministic weighted JD alignment scoring engine
│   │   ├── dateUtils.ts            # Date formatting & normalization utilities
│   │   ├── hashing.ts              # Session hashing for ATS scan staleness detection
│   │   ├── keywordMatcher.ts       # Skill & keyword matching helpers
│   │   └── resumeParser.ts         # Offline heuristic resume parser & schema normalizer
│   ├── App.tsx                     # Root app shell, builder workspace & state sync
│   ├── data.ts                     # Curated role presets (SWE, PM, Designer)
│   ├── firebase.ts                 # Firebase Auth & Firestore client initialization
│   ├── schemas.ts                  # Zod validation schemas for resumes, jobs & AI responses
│   ├── serverApp.ts                # Express API router, rate limiter, auth & Gemini endpoints
│   └── types.ts                    # Shared TypeScript interfaces
├── tests/                          # Vitest unit tests (alignment, validation, isolation, etc.)
├── server.ts                       # Local dev (Vite middleware) & standalone prod Express server
├── firebase-applet-config.json     # Firebase client configuration metadata
├── firebase-blueprint.json         # Firestore collections & composite index blueprint
├── firestore.rules                 # Per-user Firestore access control rules
├── vercel.json                     # Vercel `/api` rewrite configuration
├── vite.config.ts                  # Vite + React + Tailwind v4 configuration
└── .env.example                    # Environment variable template
```

---

## API Endpoints

All backend endpoints are mounted under `/api` via `src/serverApp.ts`:

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Health check and AI availability status |
| `POST` | `/api/ai/enhance-bullet` | Generate 3 high-impact bullet point rewrites without fabricated metrics |
| `POST` | `/api/ai/generate-summary` | Generate a tailored executive summary from job title and skills |
| `POST` | `/api/ai/refine-summary` | Polish an existing summary while preserving factual claims |
| `POST` | `/api/ai/suggest-skills` | Suggest 12 relevant hard and soft skills for a target job title |
| `POST` | `/api/ai/parse-resume` | Parse uploaded PDF/TXT or raw resume text into structured JSON |
| `POST` | `/api/ai/parse-jd` | Parse raw job descriptions into structured `TargetJob` requirements |
| `POST` | `/api/ai/tailor-staged` | Generate fact-grounded, validated `ChangeProposal` diffs |
| `POST` | `/api/ai/tailor-resume` | 1-click summary tailoring and priority skill extraction |
| `POST` | `/api/ai/ats-review` | Evaluate resume (optionally against a JD) with Zod-validated ATS output |
| `POST` | `/api/ai/audit-cliche` | Detect weak/cliché phrasing and propose stronger replacements |
| `POST` | `/api/ai/skill-gap` | Identify matching skills, missing skills, and recommended certifications |
| `POST` | `/api/ai/translate-resume` | Translate resume JSON into a target language preserving technical terms |
| `POST` | `/api/ai/generate-cover-letter` | Generate a customized cover letter grounded in candidate data |
| `POST` | `/api/ai/chat` | Context-aware Career Coach conversation endpoint |

---

## Getting Started

### Prerequisites
- **Node.js** `>= 18` (Node 20+ recommended)
- **npm**
- A **Google Gemini API key** from [Google AI Studio](https://aistudio.google.com/)
- *(Optional)* A **Firebase project** with Google Authentication and Cloud Firestore enabled for cloud saves and version history

### 1. Clone & Install

```bash
git clone https://github.com/Kridha24/AI---Resume-builder.git
cd AI---Resume-builder
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and add your credentials:

```bash
cp .env.example .env
```

```env
GEMINI_API_KEY="your_gemini_api_key_here"
APP_URL="http://localhost:3000"
```

> **Note:** Without `GEMINI_API_KEY`, the visual resume builder, presets, JSON backup/restore, deterministic alignment scoring, and PDF export still work, while `/api/ai/*` endpoints return `503 Service Unavailable`.

### 3. Run in Development Mode

Starts the Express backend with Vite dev middleware on `http://localhost:3000`:

```bash
npm run dev
```

### 4. Build & Run for Production

Bundles the Vite frontend into `dist/` and the Express server into `dist/server.cjs`:

```bash
npm run build
NODE_ENV=production npm start
```

### 5. Typecheck & Tests

```bash
# TypeScript typecheck
npm run lint

# Run unit test suite with Vitest
npx vitest run
```

---

## Firebase & Firestore Setup

To use your own Firebase project for Google Sign-In and cloud persistence:

1. Enable **Google Sign-In** in Firebase Authentication.
2. Create a **Cloud Firestore** database and deploy the security rules from [`firestore.rules`](./firestore.rules) (and optional indexes defined in [`firebase-blueprint.json`](./firebase-blueprint.json)).
3. Update the Firebase configuration in [`src/firebase.ts`](./src/firebase.ts) (and [`firebase-applet-config.json`](./firebase-applet-config.json)) with your project's credentials.

Firestore collections used:
- `resumes` — Saved resume documents scoped by `userId`
- `resumes/{resumeId}/versions` — Named resume version snapshots
- `coverLetters` — Saved cover letters scoped by `userId`
- `tailoringSessions` — Saved job-tailoring sessions scoped by `userId`

---

## Deploying to Vercel

This repository is pre-configured for **Vercel** deployment:

1. Import the repository in the Vercel dashboard.
2. Add `GEMINI_API_KEY` (and `APP_URL`) under **Project Settings → Environment Variables**.
3. Deploy — Vite builds the static SPA while [`vercel.json`](./vercel.json) routes `/api/*` requests to the Express serverless function in [`api/index.ts`](./api/index.ts).

---

## Security & Factual Grounding Guardrails

- **Zero-Fabrication Invariants:** AI prompts and server-side validation (`validateChangeProposal`) ensure tailoring proposals reference verified candidate facts and flag invented metrics instead of hallucinating qualifications.
- **Prompt Injection Defense:** Untrusted resume and job description inputs are sanitized and wrapped in XML boundary tags (`<untrusted_document_content>`) before being passed to Gemini.
- **Schema Validation & Timeouts:** Structured AI responses are validated with **Zod** (`src/schemas.ts`) and guarded by 30–35s request timeouts.
- **Rate Limiting & Payload Caps:** Sliding-window per-user/IP rate limiting on AI endpoints and route-specific JSON body size limits (`250kb` default, `10mb` for resume/JD parsing).
- **Strict Ownership Enforcement:** Firestore rules prevent cross-user reads/writes and block `userId` ownership transfers on updates.
