# React Expense Manager

A local-first, privacy-focused **Expense Manager** built with **React 19 + TypeScript + Vite** using a strict **zero external UI, form, table, or virtual-scroll library** architecture (`react` and `react-dom` only at runtime).

---

## Features

- **Dynamic Form Builder**
  - Add, edit, reorder (`↑` / `↓`), and safely delete custom fields (`text`, `number`, `date`, `dropdown`).
  - Conditional visibility rules (`equals`, `not_equals`, `contains`, `gt`, `lt`) with cycle detection and cascading hiding.
  - Hidden `required` fields bypass validation on submit; includes a **Live Form Preview**.
- **Expense Entry & Splitter**
  - Split expenses via **Equal**, **% Percent**, or **Exact** modes using **integer minor-unit arithmetic** (zero floating-point drift).
  - Real-time allocation bar with quick-fill helpers (**Split Equally**, **Auto-fill Last**).
  - Automated **Balances & Settle Up** view computing net balances and a greedy transfer plan guaranteed to use at most $N - 1$ payments.
- **Custom Virtualized 10,000-Row Table**
  - Native `requestAnimationFrame`-throttled virtual scrolling (`44px` fixed row height, `8`-row overscan, `translateY` positioning) rendering ~25–35 DOM rows even with 10,000+ records.
  - Pre-indexed debounced (`150ms`) search, type-aware multi-column sorting (`asc` / `desc` / `none`), dynamic columns synced with Form Builder, and **Load 10,000 Sample** / **Clear All** controls.
  - **Single-Row Edit & Delete** via row detail modal without overwriting unsaved drafts in the **Add Expense** panel.
  - **UTF-8 CSV Export** of filtered/sorted rows with RFC-4180 quoting and spreadsheet formula-injection protection.
- **Multi-Currency & Responsive UX**
  - Workspace currency switcher (`USD`, `EUR`, `GBP`, `INR`, `JPY`, `CAD`, `AUD`) supporting zero-decimal currencies like `JPY`.
  - Independent desktop split-pane scrolling (`100vh`) and mobile-responsive layout (`44px` touch targets, collapsible form, sticky `Title` column).
  - Automatic browser persistence via **IndexedDB** (expenses) and **localStorage** (form schema, members, currency).

---

## Tech Stack

- **Runtime:** `react`, `react-dom`
- **Build & Types:** `vite`, `typescript` (strict mode), CSS Modules + CSS Custom Properties
- **Testing & Linting:** `vitest`, `@testing-library/react`, `fake-indexeddb`, `@playwright/test`, `eslint`

---

## Project Structure

```text
src/
├── domain/          # Pure math, currency, splitter, settle-up, conditional engine, CSV exporter
├── storage/         # IndexedDB and localStorage persistence adapters
├── hooks/           # Virtual scroll, sort/filter, debounce, form editor, and storage hooks
├── components/
│   ├── ui/          # Custom accessible primitives (Button, Input, Select, Modal, Toast, etc.)
│   ├── form-builder/
│   ├── expense-form/
│   ├── expense-table/
│   └── balances/
├── styles/          # Design tokens and global accessibility utilities
└── App.tsx
e2e/                 # Playwright end-to-end tests
```

---

## Getting Started

```bash
npm install
npm run dev
```

### Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Vite development server |
| `npm run build` | Type-check (`tsc -b`) and build production bundle |
| `npm run preview` | Preview production build locally |
| `npm run lint` | Run ESLint across the repository |
| `npm test` | Run Vitest unit & integration tests |
| `npm run test:e2e` | Run Playwright E2E tests in Chromium |
