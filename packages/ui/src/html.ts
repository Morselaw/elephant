export function renderUiHtml(vaultDir: string): string {
  const safeVault = vaultDir.replace(/\\/g, "\\\\").replace(/</g, "&lt;");
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Elephant — Shared Memory Your AI Assistants Can't Corrupt</title>
  <style>
    :root {
      --bg: #f6f7fb;
      --surface: #ffffff;
      --surface-soft: #f0f3fa;
      --border: #e2e8f0;
      --border-strong: #cbd5e1;
      --text: #0f172a;
      --text-soft: #475569;
      --muted: #64748b;
      --brand: #4f46e5;
      --brand-soft: #eef2ff;
      --emerald: #059669;
      --emerald-soft: #ecfdf5;
      --amber: #d97706;
      --amber-soft: #fffbeb;
      --rose: #e11d48;
      --rose-soft: #fff1f2;
      --shadow-sm: 0 1px 2px rgba(15, 23, 42, 0.05);
      --shadow-md: 0 10px 30px -10px rgba(15, 23, 42, 0.12);
      --radius: 16px;
      --sans: "Inter", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      --mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    }

    * { box-sizing: border-box; }
    html { scroll-behavior: smooth; }
    body {
      margin: 0;
      font-family: var(--sans);
      background:
        radial-gradient(1200px 500px at 10% -10%, rgba(79, 70, 229, 0.09), transparent 60%),
        radial-gradient(900px 420px at 95% 0%, rgba(5, 150, 105, 0.08), transparent 55%),
        var(--bg);
      color: var(--text);
      line-height: 1.55;
    }

    /* Top Navigation */
    .topbar {
      position: sticky;
      top: 0;
      z-index: 20;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      flex-wrap: wrap;
      padding: 14px 28px;
      background: rgba(255, 255, 255, 0.88);
      backdrop-filter: blur(12px);
      border-bottom: 1px solid var(--border);
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .brand-mark {
      width: 38px;
      height: 38px;
      border-radius: 12px;
      background: linear-gradient(135deg, #4f46e5, #059669);
      display: grid;
      place-items: center;
      color: #fff;
      font-weight: 800;
      font-size: 1.15rem;
      box-shadow: 0 4px 12px rgba(79, 70, 229, 0.25);
    }
    .brand-title {
      font-weight: 800;
      font-size: 1.08rem;
      letter-spacing: -0.02em;
    }
    .brand-sub {
      font-size: 0.78rem;
      color: var(--muted);
    }
    .top-actions {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }

    /* Buttons */
    button, .btn {
      font: inherit;
      font-size: 0.9rem;
      font-weight: 600;
      border-radius: 10px;
      padding: 9px 16px;
      border: 1px solid var(--border-strong);
      background: var(--surface);
      color: var(--text);
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      transition: background-color 0.16s ease, border-color 0.16s ease, transform 0.16s ease, box-shadow 0.16s ease;
      text-decoration: none;
    }
    button:hover, .btn:hover {
      border-color: var(--brand);
      box-shadow: var(--shadow-sm);
    }
    button:active, .btn:active { transform: translateY(1px); }
    .btn-primary {
      background: var(--brand);
      color: #fff;
      border-color: var(--brand);
      box-shadow: 0 4px 14px rgba(79, 70, 229, 0.28);
    }
    .btn-primary:hover {
      background: #4338ca;
      border-color: #4338ca;
    }
    .btn-approve {
      background: var(--emerald);
      color: #fff;
      border-color: var(--emerald);
      box-shadow: 0 4px 12px rgba(5, 150, 105, 0.22);
    }
    .btn-approve:hover {
      background: #047857;
      border-color: #047857;
    }
    .btn-reject {
      background: var(--surface);
      color: var(--rose);
      border-color: #fecdd3;
    }
    .btn-reject:hover {
      background: var(--rose-soft);
      border-color: var(--rose);
    }
    .btn-ghost {
      background: transparent;
      border-color: transparent;
      color: var(--text-soft);
    }
    .btn-ghost:hover {
      background: var(--surface-soft);
      border-color: transparent;
    }

    /* Layout Container */
    .container {
      max-width: 1220px;
      margin: 0 auto;
      padding: 28px 24px 64px;
      display: flex;
      flex-direction: column;
      gap: 28px;
    }

    /* Hero + Motion Graphic Section */
    .hero {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 22px;
      padding: 32px;
      box-shadow: var(--shadow-md);
      display: grid;
      grid-template-columns: 1.05fr 1.15fr;
      gap: 28px;
      align-items: center;
    }
    @media (max-width: 960px) {
      .hero { grid-template-columns: 1fr; padding: 24px; }
    }
    .eyebrow {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-size: 0.8rem;
      font-weight: 700;
      color: var(--brand);
      background: var(--brand-soft);
      padding: 5px 12px;
      border-radius: 999px;
      margin-bottom: 14px;
    }
    .eyebrow-dot {
      width: 8px;
      height: 8px;
      border-radius: 999px;
      background: var(--emerald);
    }
    @media (prefers-reduced-motion: no-preference) {
      .eyebrow-dot { animation: softPulse 2.4s ease-in-out infinite; }
    }
    .hero h1 {
      margin: 0 0 12px;
      font-size: clamp(1.75rem, 3vw, 2.35rem);
      line-height: 1.15;
      letter-spacing: -0.03em;
    }
    .hero p {
      margin: 0 0 20px;
      color: var(--text-soft);
      font-size: 1.02rem;
    }
    .hero-cta {
      display: flex;
      gap: 12px;
      flex-wrap: wrap;
    }

    /* Motion Graphic Stage */
    .motion-stage {
      background: linear-gradient(180deg, #f8faff 0%, #f1f5fe 100%);
      border: 1px solid #dbe4ff;
      border-radius: 18px;
      padding: 16px;
      position: relative;
      overflow: hidden;
    }
    .motion-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 10px;
    }
    .motion-title {
      font-size: 0.82rem;
      font-weight: 700;
      color: var(--text-soft);
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }
    .motion-toggle {
      padding: 4px 10px;
      font-size: 0.78rem;
      border-radius: 999px;
    }
    .flow-svg {
      width: 100%;
      height: auto;
      display: block;
    }
    .flow-caption {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 8px;
      margin-top: 10px;
    }
    .stage-pill {
      background: rgba(255, 255, 255, 0.85);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 8px 10px;
      font-size: 0.78rem;
      text-align: center;
      color: var(--text-soft);
    }
    .stage-pill strong {
      display: block;
      color: var(--text);
      font-size: 0.82rem;
    }

    /* Compositor-only SVG motion (respects reduced motion + pause button) */
    .pulse-dot, .shield-ring, .blocked-dot, .float-node {
      transform-box: fill-box;
      transform-origin: center;
    }
    @media (prefers-reduced-motion: no-preference) {
      .motion-stage:not(.paused) .pulse-1 { animation: travelRight1 3.6s ease-in-out infinite; }
      .motion-stage:not(.paused) .pulse-2 { animation: travelRight2 3.6s ease-in-out 1.2s infinite; }
      .motion-stage:not(.paused) .pulse-3 { animation: travelRight3 3.6s ease-in-out 2.4s infinite; }
      .motion-stage:not(.paused) .pulse-out { animation: travelOut 3.2s ease-in-out 0.6s infinite; }
      .motion-stage:not(.paused) .shield-ring { animation: ringBreath 3s ease-in-out infinite; }
      .motion-stage:not(.paused) .blocked-dot { animation: bounceBlock 4s ease-in-out infinite; }
      .motion-stage:not(.paused) .float-node { animation: gentleFloat 4.5s ease-in-out infinite; }
    }

    @keyframes softPulse {
      0%, 100% { transform: scale(1); opacity: 1; }
      50% { transform: scale(1.35); opacity: 0.65; }
    }
    @keyframes travelRight1 {
      0% { transform: translate(0px, 0px); opacity: 0; }
      15% { opacity: 1; }
      85% { opacity: 1; }
      100% { transform: translate(118px, 34px); opacity: 0; }
    }
    @keyframes travelRight2 {
      0% { transform: translate(0px, 0px); opacity: 0; }
      15% { opacity: 1; }
      85% { opacity: 1; }
      100% { transform: translate(118px, 0px); opacity: 0; }
    }
    @keyframes travelRight3 {
      0% { transform: translate(0px, 0px); opacity: 0; }
      15% { opacity: 1; }
      85% { opacity: 1; }
      100% { transform: translate(118px, -34px); opacity: 0; }
    }
    @keyframes travelOut {
      0% { transform: translate(0px, 0px); opacity: 0; }
      15% { opacity: 1; }
      85% { opacity: 1; }
      100% { transform: translate(116px, 0px); opacity: 0; }
    }
    @keyframes ringBreath {
      0%, 100% { transform: scale(1); opacity: 0.35; }
      50% { transform: scale(1.1); opacity: 0.7; }
    }
    @keyframes bounceBlock {
      0% { transform: translate(0px, 0px); opacity: 0; }
      20% { opacity: 1; }
      55% { transform: translate(0px, -22px); opacity: 1; }
      80% { transform: translate(-14px, -6px); opacity: 0.5; }
      100% { transform: translate(-22px, 6px); opacity: 0; }
    }
    @keyframes gentleFloat {
      0%, 100% { transform: translateY(0px); }
      50% { transform: translateY(-3px); }
    }

    /* Prominent Manifesto Spotlight */
    .manifesto {
      background: linear-gradient(135deg, #1e1b4b 0%, #312e81 55%, #065f46 100%);
      color: #ffffff;
      border-radius: 18px;
      padding: 22px 28px;
      box-shadow: 0 12px 30px -12px rgba(49, 46, 129, 0.42);
      display: flex;
      align-items: center;
      justify-content: center;
      text-align: center;
    }
    .manifesto p {
      margin: 0;
      max-width: 880px;
      font-size: clamp(1.04rem, 1.8vw, 1.24rem);
      font-weight: 600;
      line-height: 1.45;
      letter-spacing: -0.01em;
      color: #f8fafc;
    }
    .manifesto em {
      font-style: normal;
      color: #6ee7b7;
      font-weight: 800;
    }

    /* 4-Card Benefits Strip */
    .benefits {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 16px;
    }
    @media (max-width: 1020px) {
      .benefits { grid-template-columns: repeat(2, 1fr); }
    }
    @media (max-width: 600px) {
      .benefits { grid-template-columns: 1fr; }
    }
    .benefit-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: var(--radius);
      padding: 20px;
      box-shadow: var(--shadow-sm);
    }
    .benefit-icon {
      width: 40px;
      height: 40px;
      border-radius: 12px;
      display: grid;
      place-items: center;
      font-size: 1.2rem;
      margin-bottom: 12px;
    }
    .benefit-card h3 {
      margin: 0 0 6px;
      font-size: 1rem;
    }
    .benefit-card p {
      margin: 0;
      font-size: 0.9rem;
      color: var(--text-soft);
    }

    /* Space Switcher Bar */
    .space-bar {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: var(--radius);
      padding: 16px 20px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      flex-wrap: wrap;
      box-shadow: var(--shadow-sm);
    }
    .space-pills {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .space-pill {
      padding: 8px 14px;
      border-radius: 999px;
      font-size: 0.88rem;
      background: var(--surface-soft);
      border: 1px solid transparent;
      color: var(--text-soft);
    }
    .space-pill.active {
      background: var(--brand);
      color: #fff;
      border-color: var(--brand);
      box-shadow: 0 4px 10px rgba(79, 70, 229, 0.24);
    }
    .wall-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 0.82rem;
      font-weight: 600;
      color: var(--emerald);
      background: var(--emerald-soft);
      padding: 6px 12px;
      border-radius: 999px;
    }

    /* Main Workspace Grid */
    .workspace-grid {
      display: grid;
      grid-template-columns: 1.05fr 1fr;
      gap: 22px;
      align-items: start;
    }
    @media (max-width: 960px) {
      .workspace-grid { grid-template-columns: 1fr; }
    }
    .panel {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: var(--radius);
      padding: 22px;
      box-shadow: var(--shadow-sm);
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .panel-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 12px;
    }
    .panel-header h2 {
      margin: 0;
      font-size: 1.15rem;
      letter-spacing: -0.01em;
    }
    .panel-sub {
      margin: 4px 0 0;
      font-size: 0.88rem;
      color: var(--muted);
    }
    .badge {
      font-size: 0.78rem;
      font-weight: 700;
      padding: 4px 10px;
      border-radius: 999px;
      white-space: nowrap;
    }
    .badge-amber { background: var(--amber-soft); color: var(--amber); }
    .badge-emerald { background: var(--emerald-soft); color: var(--emerald); }
    .badge-brand { background: var(--brand-soft); color: var(--brand); }

    /* Proposal Cards */
    .proposal-card {
      background: #fcfdff;
      border: 1px solid #dbe4ff;
      border-left: 4px solid var(--amber);
      border-radius: 14px;
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      transition: transform 0.2s ease, opacity 0.2s ease;
    }
    .proposal-card.approving {
      opacity: 0;
      transform: translateX(18px);
    }
    .proposal-who {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-size: 0.84rem;
      color: var(--text-soft);
    }
    .agent-chip {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-weight: 700;
      color: var(--text);
      background: var(--surface-soft);
      padding: 3px 10px;
      border-radius: 999px;
    }
    .proposal-text {
      font-size: 1.02rem;
      font-weight: 600;
      color: var(--text);
      line-height: 1.45;
    }
    .proposal-source {
      font-size: 0.84rem;
      color: var(--text-soft);
      background: var(--surface-soft);
      padding: 8px 12px;
      border-radius: 10px;
    }
    .proposal-actions {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
      margin-top: 4px;
    }

    /* Handoff Card */
    .handoff-card {
      background: linear-gradient(135deg, #eef2ff 0%, #ecfdf5 100%);
      border: 1px solid #c7d2fe;
      border-radius: 14px;
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .handoff-title {
      font-weight: 700;
      font-size: 0.98rem;
      color: var(--text);
    }
    .task-list {
      margin: 0;
      padding-left: 18px;
      color: var(--text-soft);
      font-size: 0.9rem;
    }
    .file-chips {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }
    .file-chip {
      font-family: var(--mono);
      font-size: 0.78rem;
      background: rgba(255, 255, 255, 0.9);
      border: 1px solid #cbd5e1;
      padding: 3px 8px;
      border-radius: 8px;
      color: var(--text);
    }

    /* Memory Notebook */
    .notebook-tabs {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
      border-bottom: 1px solid var(--border);
      padding-bottom: 10px;
    }
    .nb-tab {
      padding: 7px 12px;
      font-size: 0.85rem;
      border-radius: 10px;
      background: var(--surface-soft);
      border: 1px solid transparent;
      color: var(--text-soft);
    }
    .nb-tab.active {
      background: var(--brand-soft);
      color: var(--brand);
      border-color: #c7d2fe;
    }
    .notebook-body {
      background: #fbfcfe;
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 16px;
      min-height: 180px;
    }
    .notebook-body h3 {
      margin: 0 0 10px;
      font-size: 0.98rem;
      color: var(--text);
    }
    .notebook-list {
      margin: 0;
      padding: 0;
      list-style: none;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .notebook-list li {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 10px 12px;
      font-size: 0.92rem;
      display: flex;
      align-items: flex-start;
      gap: 10px;
    }
    .notebook-list li::before {
      content: "✓";
      color: var(--emerald);
      font-weight: 800;
      flex-shrink: 0;
    }
    .notebook-raw {
      margin: 0;
      font-family: var(--mono);
      font-size: 0.82rem;
      white-space: pre-wrap;
      color: var(--text-soft);
    }
    .notebook-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
      font-size: 0.8rem;
      color: var(--muted);
    }

    /* Collapsible Technical Setup */
    details.tech-drawer {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: var(--radius);
      padding: 18px 22px;
      box-shadow: var(--shadow-sm);
    }
    details.tech-drawer summary {
      cursor: pointer;
      font-weight: 700;
      font-size: 0.98rem;
      list-style: none;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    details.tech-drawer summary::-webkit-details-marker { display: none; }
    .drawer-content {
      margin-top: 16px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    pre.code-box {
      margin: 0;
      padding: 14px;
      background: #0f172a;
      color: #e2e8f0;
      border-radius: 12px;
      overflow-x: auto;
      font-family: var(--mono);
      font-size: 0.82rem;
      line-height: 1.5;
    }

    /* Empty State */
    .empty-state {
      text-align: center;
      padding: 24px 16px;
      background: var(--emerald-soft);
      border: 1px dashed #6ee7b7;
      border-radius: 14px;
      color: #065f46;
    }
    .empty-state strong { display: block; margin-bottom: 4px; }

    /* Native Modal Dialog (Guided Tour) */
    dialog {
      border: none;
      border-radius: 20px;
      padding: 0;
      max-width: 560px;
      width: calc(100% - 32px);
      background: var(--surface);
      color: var(--text);
      box-shadow: 0 24px 60px rgba(15, 23, 42, 0.28);
    }
    dialog[open] {
      display: flex;
      flex-direction: column;
    }
    dialog:modal {
      overscroll-behavior: contain;
    }
    dialog::backdrop {
      background: rgba(15, 23, 42, 0.55);
      backdrop-filter: blur(4px);
      overflow: hidden;
      overscroll-behavior: contain;
    }
    .dialog-head {
      padding: 20px 24px 12px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 1px solid var(--border);
    }
    .dialog-head h1 {
      margin: 0;
      font-size: 1.2rem;
    }
    .dialog-body {
      padding: 20px 24px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .tour-step-indicator {
      display: flex;
      gap: 8px;
    }
    .step-dot {
      height: 6px;
      flex: 1;
      border-radius: 999px;
      background: var(--border);
    }
    .step-dot.active { background: var(--brand); }
    .dialog-foot {
      padding: 14px 24px 20px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-top: 1px solid var(--border);
    }

    /* Toast */
    .toast {
      position: fixed;
      bottom: 24px;
      right: 24px;
      z-index: 50;
      background: #0f172a;
      color: #fff;
      padding: 12px 18px;
      border-radius: 12px;
      font-size: 0.9rem;
      font-weight: 600;
      box-shadow: 0 12px 30px rgba(15, 23, 42, 0.3);
      opacity: 0;
      transform: translateY(10px);
      pointer-events: none;
      transition: opacity 0.2s ease, transform 0.2s ease;
    }
    .toast.show {
      opacity: 1;
      transform: translateY(0);
    }
  </style>
</head>
<body>
  <header class="topbar">
    <div class="brand">
      <div class="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 36 36" width="26" height="26" fill="none" xmlns="http://www.w3.org/2000/svg">
          <!-- Left & Right Ears -->
          <path d="M9.5 11C5.2 11 3 14.5 3.4 19.2C3.8 23.4 6.5 25.6 9.6 24.4C10.4 24.1 11 23.3 11.2 22.3L11.5 13C11.4 11.8 10.6 11 9.5 11Z" fill="rgba(255,255,255,0.88)"/>
          <path d="M26.5 11C30.8 11 33 14.5 32.6 19.2C32.2 23.4 29.5 25.6 26.4 24.4C25.6 24.1 25 23.3 24.8 22.3L24.5 13C24.6 11.8 25.4 11 26.5 11Z" fill="rgba(255,255,255,0.88)"/>
          <!-- Head Dome & Curved Trunk -->
          <path d="M18 7.5C12.9 7.5 9.8 11.1 9.8 16.2C9.8 20.6 12.1 23.6 15.1 24.5V27.6C15.1 29.9 16.8 31.5 19.1 31.5C21.1 31.5 22.6 30.3 22.8 28.5C22.9 27.6 22.2 27 21.4 27C20.6 27 20.1 27.5 19.9 28.1C19.7 28.6 19.4 28.9 18.9 28.9C18.2 28.9 17.8 28.4 17.8 27.6V24.8C17.9 24.8 18 24.8 18 24.8C22.8 24.8 26.2 21.4 26.2 16.2C26.2 11.1 23.1 7.5 18 7.5Z" fill="#ffffff"/>
          <!-- Tusks -->
          <path d="M13.3 22.3C12.3 23.6 11.9 25.2 12.6 26.4C13.6 25.7 14.3 24.5 14.6 23.2" fill="#e0e7ff"/>
          <path d="M22.7 22.3C23.7 23.6 24.1 25.2 23.4 26.4C22.4 25.7 21.7 24.5 21.4 23.2" fill="#e0e7ff"/>
          <!-- Friendly Eyes -->
          <circle cx="14.6" cy="16.4" r="1.45" fill="#312e81"/>
          <circle cx="21.4" cy="16.4" r="1.45" fill="#312e81"/>
          <circle cx="15.05" cy="15.95" r="0.45" fill="#ffffff"/>
          <circle cx="21.85" cy="15.95" r="0.45" fill="#ffffff"/>
        </svg>
      </div>
      <div>
        <div class="brand-title">Elephant</div>
        <div class="brand-sub">Shared AI Memory · Local &amp; Private</div>
      </div>
    </div>
    <div class="top-actions">
      <button type="button" id="btn-tour" class="btn-ghost">How does this work?</button>
      <button type="button" id="btn-sync" class="btn-primary">Sync My Agents</button>
    </div>
  </header>

  <main class="container">
    <!-- Hero + Motion Graphic -->
    <section class="hero" aria-label="Introduction">
      <div>
        <div class="eyebrow">
          <span class="eyebrow-dot" aria-hidden="true"></span>
          <span>Elephant Never Forgets</span>
        </div>
        <h1>Stop repeating yourself to every AI you use.</h1>
        <p>
          Claude, Cursor, ChatGPT, and Hermes all forget what the others know — and can accidentally save wrong assumptions.
          Whether you're on your <strong>phone or desktop</strong>, Elephant keeps <strong>one shared notebook</strong> that every AI reads, while putting <strong>you</strong> in charge of approving every new fact.
        </p>
        <div class="hero-cta">
          <button type="button" id="btn-hero-tour" class="btn-primary">Take the 30-Second Tour</button>
          <a href="#inbox-section" class="btn">Try Approving a Fact ↓</a>
        </div>
      </div>

      <!-- Motion Graphic: How Elephant Works -->
      <div class="motion-stage" id="motion-stage">
        <div class="motion-header">
          <span class="motion-title">Live Flow: How Elephant Protects Your Memory</span>
          <button type="button" id="btn-motion-toggle" class="motion-toggle">Pause motion</button>
        </div>
        <svg class="flow-svg" viewBox="0 0 520 220" role="img" aria-label="Diagram showing AI assistants proposing facts to the Elephant Approval Shield, untrusted web spam being blocked, and approved facts syncing to your shared memory notebook.">
          <defs>
            <linearGradient id="shieldGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#4f46e5" />
              <stop offset="100%" stop-color="#059669" />
            </linearGradient>
          </defs>

          <!-- Connection Paths -->
          <path d="M126 52 C175 52, 185 86, 232 92" fill="none" stroke="#c7d2fe" stroke-width="2.5" stroke-dasharray="5 5" />
          <path d="M126 96 L232 96" fill="none" stroke="#c7d2fe" stroke-width="2.5" stroke-dasharray="5 5" />
          <path d="M126 140 C175 140, 185 106, 232 100" fill="none" stroke="#c7d2fe" stroke-width="2.5" stroke-dasharray="5 5" />
          <path d="M300 96 L402 96" fill="none" stroke="#6ee7b7" stroke-width="3" />
          <!-- Blocked untrusted path -->
          <path d="M266 190 L266 144" fill="none" stroke="#fda4af" stroke-width="2" stroke-dasharray="4 4" />

          <!-- Animated Data Pulses -->
          <circle class="pulse-dot pulse-1" cx="126" cy="52" r="5" fill="#4f46e5" />
          <circle class="pulse-dot pulse-2" cx="126" cy="96" r="5" fill="#0ea5e9" />
          <circle class="pulse-dot pulse-3" cx="126" cy="140" r="5" fill="#8b5cf6" />
          <circle class="pulse-dot pulse-out" cx="300" cy="96" r="5.5" fill="#059669" />
          <circle class="blocked-dot" cx="266" cy="184" r="4.5" fill="#e11d48" />

          <!-- Left Nodes: Everyday AI Tools -->
          <g class="float-node">
            <rect x="14" y="34" width="112" height="34" rx="10" fill="#ffffff" stroke="#cbd5e1" />
            <circle cx="30" cy="51" r="6" fill="#f97316" />
            <text x="44" y="55" font-size="12" font-weight="700" fill="#0f172a">Claude</text>
          </g>
          <g class="float-node">
            <rect x="14" y="79" width="112" height="34" rx="10" fill="#ffffff" stroke="#cbd5e1" />
            <circle cx="30" cy="96" r="6" fill="#0ea5e9" />
            <text x="44" y="100" font-size="12" font-weight="700" fill="#0f172a">Cursor / Codex</text>
          </g>
          <g class="float-node">
            <rect x="14" y="124" width="112" height="34" rx="10" fill="#ffffff" stroke="#cbd5e1" />
            <circle cx="30" cy="141" r="6" fill="#8b5cf6" />
            <text x="44" y="145" font-size="12" font-weight="700" fill="#0f172a">Hermes</text>
          </g>

          <!-- Center Node: Elephant Approval Shield -->
          <circle class="shield-ring" cx="266" cy="96" r="42" fill="none" stroke="#4f46e5" stroke-width="2" />
          <rect x="228" y="60" width="76" height="72" rx="18" fill="url(#shieldGrad)" />
          <text x="266" y="92" text-anchor="middle" font-size="12" font-weight="800" fill="#ffffff">YOU</text>
          <text x="266" y="109" text-anchor="middle" font-size="10" font-weight="600" fill="#e0e7ff">1-Click OK</text>

          <!-- Bottom Blocked Tag -->
          <rect x="192" y="184" width="148" height="26" rx="13" fill="#fff1f2" stroke="#fecdd3" />
          <text x="266" y="201" text-anchor="middle" font-size="10.5" font-weight="700" fill="#be123c">Untrusted web spam blocked</text>

          <!-- Right Node: Shared Memory Notebook -->
          <rect x="398" y="44" width="110" height="104" rx="14" fill="#ffffff" stroke="#6ee7b7" stroke-width="2" />
          <text x="453" y="68" text-anchor="middle" font-size="11.5" font-weight="800" fill="#065f46">Shared Vault</text>
          <rect x="412" y="80" width="82" height="10" rx="5" fill="#d1fae5" />
          <rect x="412" y="98" width="68" height="10" rx="5" fill="#e0e7ff" />
          <rect x="412" y="116" width="76" height="10" rx="5" fill="#fef3c7" />
          <text x="453" y="140" text-anchor="middle" font-size="9.5" font-weight="600" fill="#64748b">Phone &amp; Desktop Sync</text>
        </svg>
        <div class="flow-caption">
          <div class="stage-pill"><strong>1. AI Suggests</strong>Notes wait in your inbox</div>
          <div class="stage-pill"><strong>2. You Approve</strong>1 click to verify truth</div>
          <div class="stage-pill"><strong>3. Every AI Knows</strong>Zero copy-pasting</div>
        </div>
      </div>
    </section>

    <!-- Prominent Manifesto Spotlight -->
    <section class="manifesto" aria-label="Mission statement">
      <p>
        It's time you made all of your AI systems <em>"super intelligent"</em> with a combined agent memory and harness layer that serves you, and not the other way around.
      </p>
    </section>

    <!-- 3 Plain-English Benefits -->
    <section class="benefits" aria-label="What problems Elephant solves">
      <article class="benefit-card">
        <div class="benefit-icon" style="background:var(--brand-soft);color:var(--brand);" aria-hidden="true">🔁</div>
        <h3>Never repeat yourself</h3>
        <p>Start a project in Claude, switch to Cursor or Hermes 5 minutes later, and your AI already knows your facts and where you paused.</p>
      </article>
      <article class="benefit-card">
        <div class="benefit-icon" style="background:var(--emerald-soft);color:var(--emerald);" aria-hidden="true">🛡️</div>
        <h3>AI can't silently make things up</h3>
        <p>Instead of letting chatbots quietly overwrite your profile, every new fact waits in your 1-click Approval Inbox with its exact source quote.</p>
      </article>
      <article class="benefit-card">
        <div class="benefit-icon" style="background:var(--amber-soft);color:var(--amber);" aria-hidden="true">🧱</div>
        <h3>Separate rooms for private work</h3>
        <p>Keep Personal, Business, and Client memories behind strict walls so details from one client can never leak into another conversation.</p>
      </article>
      <article class="benefit-card">
        <div class="benefit-icon" style="background:#f3e8ff;color:#7c3aed;" aria-hidden="true">📱</div>
        <h3>Cross-platform: Phone &amp; Desktop</h3>
        <p>Keep your AI memory in sync across mobile and desktop environments — run 100% locally today, or connect every device with Elephant Cloud.</p>
      </article>
    </section>

    <!-- Friendly Space Switcher -->
    <section class="space-bar" aria-label="Memory spaces">
      <div>
        <div style="font-size:0.78rem;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:0.04em;margin-bottom:6px;">
          Choose a Memory Room (Strictly Separated)
        </div>
        <div class="space-pills" id="space-pills"></div>
      </div>
      <div class="wall-badge" id="wall-badge">🔒 Private Wall Active — Isolated from other rooms</div>
    </section>

    <!-- Main Interactive Workspace -->
    <div class="workspace-grid" id="inbox-section">
      <!-- Left: Approval Inbox + Handoff -->
      <section class="panel" aria-labelledby="inbox-heading">
        <div class="panel-header">
          <div>
            <h2 id="inbox-heading">Approval Inbox</h2>
            <p class="panel-sub">Your AIs proposed these facts. Nothing is saved until you click Approve.</p>
          </div>
          <span id="pending-badge" class="badge badge-amber">0 waiting</span>
        </div>

        <div id="review-list"></div>

        <div style="border-top:1px solid var(--border);padding-top:16px;">
          <div class="panel-header" style="margin-bottom:10px;">
            <div>
              <h2>Where You Left Off</h2>
              <p class="panel-sub">Automatically shared with whichever AI you open next.</p>
            </div>
            <span class="badge badge-brand">Live Handoff</span>
          </div>
          <div id="handoff-box"></div>
        </div>
      </section>

      <!-- Right: Human-Readable Shared Notebook -->
      <section class="panel" aria-labelledby="notebook-heading">
        <div class="panel-header">
          <div>
            <h2 id="notebook-heading">Your Shared Memory Notebook</h2>
            <p class="panel-sub">Plain-English notes stored locally on your machine. You own every word.</p>
          </div>
          <button type="button" id="btn-raw-toggle" class="btn-ghost" style="font-size:0.8rem;padding:6px 10px;">Show raw file</button>
        </div>

        <div class="notebook-tabs" id="file-tabs" role="tablist"></div>
        <div class="notebook-body" id="notebook-body">Loading your memory notebook…</div>
        <div class="notebook-footer">
          <span id="notebook-explainer">Only facts you explicitly approve appear here.</span>
          <span id="version-label">Sync stamp: —</span>
        </div>
      </section>
    </div>

    <!-- Collapsible Technical Setup Drawer -->
    <details class="tech-drawer">
      <summary>
        <span>🔌 Connect Claude, Cursor &amp; Hermes (Optional Technical Setup)</span>
        <span style="font-size:0.82rem;color:var(--muted);font-weight:500;">Click to expand copy-paste setup</span>
      </summary>
      <div class="drawer-content">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
          <div class="notebook-tabs" id="snippet-tabs" style="border:none;padding:0;">
            <button type="button" class="nb-tab active" data-snippet="claude">Claude Code</button>
            <button type="button" class="nb-tab" data-snippet="cursor">Cursor / Codex</button>
            <button type="button" class="nb-tab" data-snippet="hermes">Hermes</button>
          </div>
          <button type="button" id="btn-copy-snippet">Copy snippet</button>
        </div>
        <pre class="code-box" id="snippet-code"></pre>
      </div>
    </details>
  </main>

  <!-- Native Modal Dialog for 30-Second Guided Tour -->
  <dialog id="tour-dialog" closedby="any" aria-labelledby="tour-title">
    <div class="dialog-head">
      <h1 id="tour-title">Welcome to Elephant (30-Second Tour)</h1>
      <button type="button" id="btn-tour-close" class="btn-ghost" aria-label="Close tour">✕</button>
    </div>
    <div class="dialog-body">
      <div class="tour-step-indicator" aria-hidden="true">
        <div class="step-dot" data-dot="0"></div>
        <div class="step-dot" data-dot="1"></div>
        <div class="step-dot" data-dot="2"></div>
      </div>
      <div id="tour-content"></div>
    </div>
    <div class="dialog-foot">
      <button type="button" id="btn-tour-prev" class="btn-ghost">Back</button>
      <div style="display:flex;gap:8px;">
        <button type="button" id="btn-tour-next" class="btn-primary" autofocus>Next →</button>
      </div>
    </div>
  </dialog>

  <div id="toast" class="toast" role="status" aria-live="polite"></div>

  <script>
    const VAULT_DIR = "${safeVault}";
    let currentSpace = "personal";
    let currentFiles = [];
    let selectedFile = "FACTS.md";
    let showRaw = false;
    let selectedSnippet = "claude";
    let tourStep = 0;

    const FILE_META = {
      "FACTS.md": {
        label: "Verified Facts",
        icon: "✅",
        help: "Only facts you explicitly approved appear here. AI tools cannot edit this directly."
      },
      "IDENTITY.md": {
        label: "About You",
        icon: "👤",
        help: "Who you are, your role, and your main projects so every AI starts with context."
      },
      "VOICE.md": {
        label: "How You Write",
        icon: "✍️",
        help: "Your preferred tone and communication style across all assistants."
      },
      "DECISIONS.md": {
        label: "Past Decisions",
        icon: "📌",
        help: "A dated history of decisions. New items are only added — past decisions are never erased."
      }
    };

    const SPACE_ICONS = {
      personal: "🏠",
      business: "💼",
      client: "🔒",
      firm: "🏛️",
      matter: "⚖️"
    };

    const TOUR_STEPS = [
      {
        title: "1. Why do you even need Elephant?",
        body: "When you use AI across multiple tools (Claude, Cursor, ChatGPT, Hermes) and across both your phone and desktop, each one lives in its own silo. You end up re-explaining your preferences, clients, and projects over and over — and if an AI guesses something wrong, it silently sticks in its memory."
      },
      {
        title: "2. You stay in control with 1-Click Approval",
        body: "Elephant sits between your AI assistants and your personal notebook on your computer. When an AI learns a new fact, it drops a card into your Approval Inbox with the exact quote it came from. You click Approve (or Dismiss) in one second."
      },
      {
        title: "3. Try it right now!",
        body: "Close this tour and click 'Approve & Write to L1' on one of the waiting facts in your Approval Inbox. Watch it appear immediately in your Verified Facts notebook and sync automatically to Claude, Cursor, and Hermes."
      }
    ];

    const SNIPPETS = {
      claude: () => JSON.stringify({
        mcpServers: {
          elephant: {
            command: "npx",
            args: ["@supremebrain/elephant", "mcp", "--dir", VAULT_DIR]
          }
        },
        hooks: {
          SessionStart: [{
            matcher: "",
            hooks: [{
              type: "command",
              command: "npx @supremebrain/elephant compile --space " + currentSpace + " --stdout claude-code"
            }]
          }]
        }
      }, null, 2),
      cursor: () => "# Sync your approved memory into Cursor / Codex (AGENTS.md)\\nnpx @supremebrain/elephant sync --space " + currentSpace,
      hermes: () => "# Sync your approved memory into Hermes (USER.md & MEMORY.md)\\nnpx @supremebrain/elephant sync --space " + currentSpace
    };

    function escapeHtml(str) {
      return String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    }

    function friendlyAgentName(ref) {
      const map = {
        "claude-code": "Claude Code",
        "cursor": "Cursor",
        "codex": "Codex",
        "hermes": "Hermes"
      };
      return map[ref] || ref || "AI Assistant";
    }

    function friendlySpaceName(space) {
      const icon = SPACE_ICONS[space.kind] || "📁";
      const label = space.slug
        .replace(/^client\\//, "Client: ")
        .replace(/(^|\\s|-)([a-z])/g, (m) => m.toUpperCase());
      return icon + " " + label;
    }

    let toastTimer = null;
    function showToast(msg) {
      const el = document.getElementById("toast");
      el.textContent = msg;
      el.classList.add("show");
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => el.classList.remove("show"), 3200);
    }

    function renderFormattedMarkdown(raw) {
      const cleaned = raw.replace(/<!--[\\s\\S]*?-->/g, "").trim();
      const lines = cleaned.split("\\n").map((l) => l.trim()).filter(Boolean);
      let heading = "";
      const items = [];
      for (const line of lines) {
        if (line.startsWith("#")) {
          if (!heading) heading = line.replace(/^#+\\s*/, "");
        } else if (line.startsWith("- ") || line.startsWith("* ")) {
          items.push(line.slice(2).replace(/\\*\\*(.+?)\\*\\*/g, "<strong>$1</strong>"));
        } else {
          items.push(escapeHtml(line));
        }
      }
      if (items.length === 0) {
        return (heading ? "<h3>" + escapeHtml(heading) + "</h3>" : "") +
          '<p style="color:var(--muted);margin:0;">Nothing saved here yet. Approve a fact from your inbox to see it appear here.</p>';
      }
      return (heading ? "<h3>" + escapeHtml(heading) + "</h3>" : "") +
        '<ul class="notebook-list">' +
        items.map((it) => "<li><span>" + it + "</span></li>").join("") +
        "</ul>";
    }

    function renderSnippet() {
      document.getElementById("snippet-code").textContent = SNIPPETS[selectedSnippet]();
    }

    async function loadSpaces() {
      const res = await fetch("/api/spaces");
      const data = await res.json();
      const container = document.getElementById("space-pills");
      container.innerHTML = "";
      if (data.spaces.length > 0 && !data.spaces.some((s) => s.slug === currentSpace)) {
        currentSpace = data.spaces[0].slug;
      }
      for (const s of data.spaces) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "space-pill" + (s.slug === currentSpace ? " active" : "");
        btn.textContent = friendlySpaceName(s);
        btn.onclick = () => {
          currentSpace = s.slug;
          loadSpaces().then(loadSpaceData);
        };
        container.appendChild(btn);
      }
    }

    async function loadSpaceData() {
      const enc = encodeURIComponent(currentSpace);
      const [statusRes, filesRes, reviewsRes] = await Promise.all([
        fetch("/api/spaces/" + enc + "/status"),
        fetch("/api/spaces/" + enc + "/files"),
        fetch("/api/reviews?space=" + enc)
      ]);
      const status = await statusRes.json();
      const filesData = await filesRes.json();
      const reviewsData = await reviewsRes.json();

      document.getElementById("version-label").textContent = "Sync stamp: " + status.vault_version;
      const count = reviewsData.reviews.length;
      const badge = document.getElementById("pending-badge");
      badge.textContent = count === 0 ? "All caught up" : count + " waiting for you";
      badge.className = "badge " + (count === 0 ? "badge-emerald" : "badge-amber");

      // Approval Inbox
      const list = document.getElementById("review-list");
      list.innerHTML = "";
      if (count === 0) {
        list.innerHTML =
          '<div class="empty-state"><strong>You\\'re all caught up!</strong>Every approved fact in this room is synced to your AI tools.</div>';
      } else {
        for (const r of reviewsData.reviews) {
          const card = document.createElement("article");
          card.className = "proposal-card";
          card.innerHTML =
            '<div class="proposal-who">' +
              '<span class="agent-chip">✨ ' + escapeHtml(friendlyAgentName(r.actor_ref)) + ' wants to remember</span>' +
              '<span class="badge badge-amber">Needs your OK</span>' +
            '</div>' +
            '<div class="proposal-text">“' + escapeHtml(r.content) + '”</div>' +
            (r.source_quote
              ? '<div class="proposal-source"><strong>Source:</strong> ' + escapeHtml(r.source_quote) + '</div>'
              : '') +
            '<div class="proposal-actions">' +
              '<button type="button" class="btn-approve" data-approve="' + escapeHtml(r.id) + '">✓ Approve &amp; Teach All My AIs</button>' +
              '<button type="button" class="btn-reject" data-reject="' + escapeHtml(r.id) + '">✕ Dismiss</button>' +
            '</div>';
          list.appendChild(card);
        }
      }

      // Handoff Card
      const handoffBox = document.getElementById("handoff-box");
      if (status.latest_handoff) {
        const h = status.latest_handoff;
        handoffBox.innerHTML =
          '<div class="handoff-card">' +
            '<div style="font-size:0.8rem;font-weight:700;color:var(--brand);">Paused in ' + escapeHtml(friendlyAgentName(h.actor_ref)) + ' → Ready for your next AI</div>' +
            '<div class="handoff-title">' + escapeHtml(h.summary) + '</div>' +
            (h.open_tasks.length
              ? '<ul class="task-list">' + h.open_tasks.map((t) => '<li>' + escapeHtml(t) + '</li>').join('') + '</ul>'
              : '') +
            (h.next_files.length
              ? '<div class="file-chips">' + h.next_files.map((f) => '<span class="file-chip">📄 ' + escapeHtml(f) + '</span>').join('') + '</div>'
              : '') +
          '</div>';
      } else {
        handoffBox.innerHTML =
          '<p style="margin:0;font-size:0.9rem;color:var(--muted);">No paused task in this room yet. When you pause in one AI, your summary appears here automatically.</p>';
      }

      // Notebook Tabs
      currentFiles = filesData.files || [];
      if (!currentFiles.some((f) => f.path === selectedFile) && currentFiles.length > 0) {
        selectedFile = currentFiles[0].path;
      }
      const tabs = document.getElementById("file-tabs");
      tabs.innerHTML = "";
      for (const f of currentFiles) {
        const meta = FILE_META[f.path] || { label: f.path, icon: "📄", help: "" };
        const btn = document.createElement("button");
        btn.type = "button";
        btn.role = "tab";
        btn.className = "nb-tab" + (f.path === selectedFile ? " active" : "");
        btn.textContent = meta.icon + " " + meta.label;
        btn.onclick = () => {
          selectedFile = f.path;
          renderNotebook();
        };
        tabs.appendChild(btn);
      }
      renderNotebook();
      renderSnippet();
    }

    function renderNotebook() {
      const file = currentFiles.find((x) => x.path === selectedFile);
      const body = document.getElementById("notebook-body");
      const meta = FILE_META[selectedFile] || { help: "Stored as plain Markdown on your machine." };
      document.getElementById("notebook-explainer").textContent = meta.help;

      if (!file) {
        body.textContent = "Select a tab to view your notes.";
      } else if (showRaw) {
        body.innerHTML = '<pre class="notebook-raw">' + escapeHtml(file.content) + '</pre>';
      } else {
        body.innerHTML = renderFormattedMarkdown(file.content);
      }

      const tabs = document.querySelectorAll("#file-tabs .nb-tab");
      tabs.forEach((el, idx) => {
        el.classList.toggle("active", currentFiles[idx]?.path === selectedFile);
      });
    }

    // Approval & Dismiss handlers
    document.getElementById("review-list").addEventListener("click", async (e) => {
      const btn = e.target.closest("button");
      if (!btn) return;
      const approveId = btn.getAttribute("data-approve");
      const rejectId = btn.getAttribute("data-reject");
      const card = btn.closest(".proposal-card");

      if (approveId) {
        if (card) card.classList.add("approving");
        await fetch("/api/reviews/" + encodeURIComponent(approveId) + "/approve", { method: "POST" });
        selectedFile = "FACTS.md";
        showToast("✓ Approved! Added to Verified Facts & synced to Claude, Cursor, and Hermes.");
        await loadSpaceData();
      } else if (rejectId) {
        if (card) card.classList.add("approving");
        await fetch("/api/reviews/" + encodeURIComponent(rejectId) + "/reject", { method: "POST" });
        showToast("Dismissed — your Verified Facts were not changed.");
        await loadSpaceData();
      }
    });

    // Sync All Button
    document.getElementById("btn-sync").addEventListener("click", async () => {
      const res = await fetch("/api/spaces/" + encodeURIComponent(currentSpace) + "/compile", { method: "POST" });
      const data = await res.json();
      showToast("Synced to Claude Code, Cursor/Codex & Hermes (stamp " + data.vault_version + ")");
    });

    // Raw Markdown Toggle
    document.getElementById("btn-raw-toggle").addEventListener("click", (e) => {
      showRaw = !showRaw;
      e.target.textContent = showRaw ? "Show friendly view" : "Show raw file";
      renderNotebook();
    });

    // Pause / Play Motion Graphic (WCAG 2.2.2)
    document.getElementById("btn-motion-toggle").addEventListener("click", (e) => {
      const stage = document.getElementById("motion-stage");
      const paused = stage.classList.toggle("paused");
      e.target.textContent = paused ? "Play motion" : "Pause motion";
    });

    // Snippet Tabs & Copy
    document.getElementById("snippet-tabs").addEventListener("click", (e) => {
      const key = e.target.getAttribute("data-snippet");
      if (!key) return;
      selectedSnippet = key;
      for (const el of document.querySelectorAll("#snippet-tabs .nb-tab")) {
        el.classList.toggle("active", el.getAttribute("data-snippet") === key);
      }
      renderSnippet();
    });
    document.getElementById("btn-copy-snippet").addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(SNIPPETS[selectedSnippet]());
        showToast("Copied setup snippet to clipboard!");
      } catch {
        showToast("Select and copy the snippet box.");
      }
    });

    // Native <dialog> Guided Tour
    const tourDialog = document.getElementById("tour-dialog");
    function renderTour() {
      const step = TOUR_STEPS[tourStep];
      document.getElementById("tour-content").innerHTML =
        '<h2 style="margin:0;font-size:1.08rem;">' + escapeHtml(step.title) + '</h2>' +
        '<p style="margin:0;color:var(--text-soft);font-size:0.96rem;">' + escapeHtml(step.body) + '</p>';
      for (const dot of document.querySelectorAll(".step-dot")) {
        dot.classList.toggle("active", Number(dot.getAttribute("data-dot")) <= tourStep);
      }
      document.getElementById("btn-tour-prev").style.visibility = tourStep === 0 ? "hidden" : "visible";
      document.getElementById("btn-tour-next").textContent =
        tourStep === TOUR_STEPS.length - 1 ? "Try It Now ✓" : "Next →";
    }
    function openTour() {
      tourStep = 0;
      renderTour();
      tourDialog.showModal();
    }
    document.getElementById("btn-tour").addEventListener("click", openTour);
    document.getElementById("btn-hero-tour").addEventListener("click", openTour);
    document.getElementById("btn-tour-close").addEventListener("click", () => tourDialog.close("close"));
    document.getElementById("btn-tour-prev").addEventListener("click", () => {
      if (tourStep > 0) { tourStep--; renderTour(); }
    });
    document.getElementById("btn-tour-next").addEventListener("click", () => {
      if (tourStep < TOUR_STEPS.length - 1) {
        tourStep++;
        renderTour();
      } else {
        tourDialog.close("done");
        document.getElementById("inbox-section").scrollIntoView({ behavior: "smooth" });
      }
    });
    tourDialog.addEventListener("close", () => {
      tourDialog.returnValue = "";
    });

    // Progressive light-dismiss fallback when closedby is unsupported
    if (!("closedBy" in HTMLDialogElement.prototype)) {
      const outside = (e, d) => {
        const r = d.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      let pressedOutside = false;
      tourDialog.addEventListener("pointerdown", (e) => { pressedOutside = outside(e, tourDialog); });
      tourDialog.addEventListener("pointerup", (e) => { if (pressedOutside && outside(e, tourDialog)) tourDialog.close(); });
    }

    loadSpaces().then(loadSpaceData);
  </script>
</body>
</html>`;
}
