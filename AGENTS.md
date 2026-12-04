# AGENTS.md

# Bayan — Quran Learning App

## Mission

This project helps users understand the Quran by teaching Quranic Arabic vocabulary in a structured, motivating, and scientifically effective way.

Accuracy of Quran content comes first, and the app must keep working offline.

---

# Tech Stack

- HTML
- CSS
- Vanilla JavaScript (ES6)
- Firebase modular SDK (currently v12, loaded from the gstatic CDN in js/services/firebase-core.js)
- Firestore
- Firebase Authentication
- GitHub Pages (the app, deployed from dist/)
- Vercel serverless functions in api/ (Polar payments, customer portal, account deletion)
- Progressive Web App (PWA)

Avoid introducing frameworks unless there is a compelling long-term reason.

---

# Core Features

The application currently contains or will contain:

- Foundation Course
- Vocabulary lessons
- Review system
- Quiz engine
- Progress tracking
- Streaks
- Surah learning
- Learning tracks
- User authentication
- Cloud synchronization
- Offline mode
- User profile
- Settings
- Analytics

Future additions should integrate cleanly into this architecture.

---

# Code Organization

Keep the code readable for a beginner.

- Before writing anything new, search for it; reuse or extend what exists.
- One job per file.
- Code files stay under 300 lines. Data and generated files are exempt
  (js/data/, js/quran/quran-data.js, js/qaida/qaida-readability.js, the
  build outputs).
- Screens and UI components go in js/ui/.
- js/data/ holds only vocabulary word data. Never put code there: the
  build loads every file in it as word data.
- Clean up one folder at a time, in its own commits, without changing what
  the app does. Split an oversized file only when the task needs it or the
  user asks, and do the split in its own commit (behaviour unchanged, tests
  passing) before the feature change. Add each new file to build-files.js.

---

# Data

All Quran vocabulary data should have a single source of truth.

Avoid hardcoded vocabulary.

Avoid duplicated datasets.

Keep lesson data separate from application logic.

---

# Build

`npm run build` concatenates the files listed in build-files.js into the
bundles and writes dist/ (the only thing deployed). Build outputs —
dist/, js/*.bundle.min.js and styles.min.css — are generated, not
committed. Add new source files to build-files.js (word files in
js/data/ are discovered automatically).

---

# Firebase

Always use the Firebase modular SDK (v9+ API style; currently v12).

Never introduce deprecated Firebase APIs.

Authentication must remain secure.

Do not modify Firestore schema without a migration plan.

Never expose secrets.

---

# PWA

Never break:

- offline support
- service worker
- caching
- installability
- update flow

Always preserve PWA functionality.

---

# UI

Keep the current design language. Most users are on phones, so design for
mobile first, keep screens accessible and distraction-free, and add motion
only where it helps the user follow what changed.

---

# Performance

Minimize:

- DOM updates
- unnecessary re-renders
- repeated calculations
- repeated Firebase reads

Prefer caching where appropriate.

Lazy-load large resources.

---

# Foundation Course

The Foundation Course is one of the highest-priority parts of the application.

Changes must preserve:

- lesson order
- completion tracking
- quizzes
- review integration
- user progress
- analytics

Never regress user progress.

---

# Quiz Engine

Questions must remain:

- deterministic
- fair
- educational

Never generate impossible or misleading questions.

---

# Progress System

Progress tracking is critical.

No XP, points or leaderboards; progress is shown as % of the Quran.

Always preserve:

- streaks
- completed lessons
- review history
- mastery calculations

Never reset user progress unless explicitly requested.

---

# Security

Never weaken authentication.

Never expose API keys.

Never remove validation.

Never bypass authorization.

---

# Refactoring

When refactoring:

Preserve behaviour.

Reduce complexity.

Improve readability.

Do not perform unnecessary rewrites.

Large refactors should be split into smaller commits.

---

# Before Writing Code

Read the files you change before editing them, and keep existing data and
saved progress working (backwards compatible). For changes beyond a small
fix, say the plan first.

---

# Testing

After every change:

- run `npm test` and `npm run build`
- verify existing functionality
- identify edge cases
- recommend manual tests

Never assume code works without verification.

---

# Git

One logical change per commit.

Do not modify unrelated files.

Keep commits small and reviewable.

---

# Documentation

If architecture changes:

Update documentation.

Keep comments concise.

Document complex algorithms.
