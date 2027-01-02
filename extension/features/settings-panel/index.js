(() => {
    'use strict';

    // extension/features/settings-panel/index.js
    //
    // Monolith peel for the in-page settings panel. The module owns the
    // active panel open/close controller, renderer, search/filter state,
    // delegated UI listeners, and toggle state refresh path; ytkit.js keeps
    // the inline functions as a compatibility fallback.

    // The panel's two stylesheets. Until 2026-12-18 they sat in ytkit.js's
    // injectPanelStyles(), parsed on every page though only an open panel
    // uses them; here they load with the panel. ytkit.js calls this with its
    // z-index table (Z) and appends the sheets in this order, once.
    function buildSettingsPanelSheets(Z) {
        return [`
/* ─── Drag-reorder sidebar ─── */
.ytkit-nav-btn{cursor:grab;user-select:none;}
.ytkit-nav-btn:active{cursor:grabbing;}
.ytkit-nav-btn.ytkit-dragging{opacity:0.3;transform:scale(0.95);}
.ytkit-drag-above{box-shadow:0 -2px 0 0 var(--ytkit-accent) inset;}
.ytkit-drag-below{box-shadow:0 2px 0 0 var(--ytkit-accent) inset;}


/* ─── Feature Preview Tooltip ─── */
.ytkit-feature-card.ytkit-has-preview{position:relative;}
.ytkit-feature-card.ytkit-has-preview::after{content:attr(data-preview);position:absolute;bottom:calc(100% + 8px);left:16px;right:16px;padding:8px 12px;background:#1a1a2e;color:var(--ytkit-text-secondary);font-size:11px;line-height:1.45;border-radius:8px;border:1px solid var(--ytkit-border);box-shadow:var(--ytkit-shadow-md);opacity:0;pointer-events:none;transition:opacity 0.2s ease 0.5s,transform 0.2s ease 0.5s;transform:translateY(4px);z-index:10;white-space:normal;}
.ytkit-feature-card.ytkit-has-preview:hover::after,
.ytkit-feature-card.ytkit-has-preview:focus-within::after{opacity:1;transform:translateY(0);}

/* ─── Responsive Breakpoints ─── */
@media (max-width:900px){
    #ytkit-settings-panel{width:98%;height:92vh;max-height:none;border-radius: 12px;}
    .ytkit-sidebar{width:190px;padding:6px 4px;}
    .ytkit-nav-label{font-size:12px;}
    .ytkit-nav-icon{width:26px;height:26px;}
    .ytkit-nav-icon svg{width:13px;height:13px;}
    .ytkit-content{padding:14px 16px;}
    .ytkit-pane-title h2{font-size:16px;}
}
@media (max-width:700px){
    .ytkit-body{flex-direction:column;}
    .ytkit-sidebar{width:100%;flex-direction:row;overflow-x:auto;overflow-y:hidden;border-right:none;border-bottom:1px solid var(--ytkit-border);padding:8px;gap:4px;flex-shrink:0;max-height:none;height:auto;}
    .ytkit-search-container{display:none;}
    .ytkit-sidebar-divider{display:none;}
    .ytkit-nav-group-label{display:none;}
    .ytkit-nav-btn{flex-direction:column;gap:3px;padding:4px 8px;min-width:fit-content;white-space:nowrap;margin:0;border-radius:8px;}
    .ytkit-nav-icon{width:24px;height:24px;}
    .ytkit-nav-label{font-size:10px;}
    .ytkit-nav-count{font-size:9px;padding:1px 4px;}
    .ytkit-nav-arrow{display:none !important;}
    .ytkit-content{padding:10px;flex:1;overflow-y:auto;}
    .ytkit-pane-header{flex-wrap:wrap;gap:6px;}
    .ytkit-toggle-all span{font-size:10px;}
    .ytkit-feature-card{padding:4px 10px;}
    .ytkit-feature-name{font-size:12px;}
    .ytkit-feature-desc{font-size:10px;}
    .ytkit-header{padding:4px 12px;}
    .ytkit-title{font-size:18px;}
    .ytkit-footer{padding:4px 12px;flex-wrap:wrap;gap:6px;}
    .ytkit-footer-left{gap:6px;}
    .ytkit-btn{padding:5px 10px;font-size:11px;}
    /* Tooltip below on mobile */
    .ytkit-feature-card.ytkit-has-preview::after{bottom:auto;top:calc(100% + 4px);left:8px;right:8px;}
}
@media (max-width:480px){
    #ytkit-settings-panel{width:100%;height:100vh;border-radius:0;max-height:100vh;}
    .ytkit-sidebar{padding:4px 0;gap:2px;}
    .ytkit-nav-btn{padding:3px 6px;}
    .ytkit-content{padding:10px;}
    .ytkit-pane-title h2{font-size:14px;}
    .ytkit-sub-card{margin-left:10px;}
    .ytkit-feature-card.ytkit-has-preview::after{display:none;}
}`, `

body.ytkit-panel-open {
    overflow: hidden !important;
}

#ytkit-settings-panel,
#ytkit-settings-panel * {
    box-sizing: border-box;
}

/* A toast lives in here while the panel is open, or the modal would make its
   Undo inert. It should look the way it does on the page. */
#ytkit-settings-panel .ytkit-global-toast,
#ytkit-settings-panel .ytkit-global-toast :not(button) {
    box-sizing: content-box;
}

#ytkit-settings-panel .ytkit-global-toast {
    font-size: 10px;
    line-height: normal;
    color-scheme: normal;
}

#ytkit-settings-panel ::-webkit-scrollbar { width: 6px; height: 6px; }
#ytkit-settings-panel ::-webkit-scrollbar-track { background: transparent; }
#ytkit-settings-panel ::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.12); border-radius: 4px; }
#ytkit-settings-panel ::-webkit-scrollbar-thumb:hover { background: rgba(255,255,255,0.24); }

#ytkit-settings-panel {
    position: fixed;
    inset: auto;
    margin: 0;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%) scale(0.96);
    z-index: ${Z.SETTINGS_PANEL};
    display: flex;
    flex-direction: column;
    width: min(96vw, 1260px);
    height: min(90vh, 920px);
    max-height: 920px;
    background:
        radial-gradient(ellipse at top left, rgba(255,107,74,0.05), transparent 40%),
        var(--ytkit-bg-base);
    border: 1px solid var(--ytkit-border);
    border-radius: 12px;
    box-shadow: 0 24px 80px rgba(0,0,0,0.5);
    color-scheme: dark;
    font-family: var(--ytkit-font);
    color: var(--ytkit-text-primary);
    max-width: none;
    padding: 0;
    opacity: 0;
    pointer-events: none;
    transition: opacity 260ms var(--ytkit-ease-out), transform 260ms var(--ytkit-ease-out);
    overflow: hidden;
}

#ytkit-settings-panel:modal {
    inset: auto !important;
    top: 50% !important;
    right: auto !important;
    bottom: auto !important;
    left: 50% !important;
    margin: 0 !important;
}

/* #ytkit-overlay is the backdrop people see, painted under the top layer. */
#ytkit-settings-panel::backdrop {
    background: transparent;
}

#ytkit-overlay {
    position: fixed;
    inset: 0;
    z-index: ${Z.SETTINGS_OVERLAY};
    background:
        radial-gradient(circle at 14% 10%, rgba(255,107,74,0.16), transparent 24%),
        radial-gradient(circle at 82% 12%, rgba(87,146,255,0.12), transparent 22%),
        linear-gradient(180deg, rgba(6,9,14,0.78), rgba(3,6,10,0.92));
    opacity: 0;
    pointer-events: none;
    transition: opacity 220ms var(--ytkit-ease-out);
    overflow: hidden;
    isolation: isolate;
}

#ytkit-overlay::before,
#ytkit-overlay::after {
    content: '';
    position: absolute;
    inset: 0;
    pointer-events: none;
}

#ytkit-overlay::before {
    background:
        linear-gradient(180deg, rgba(255,255,255,0.03), transparent 18%, transparent 74%, rgba(255,255,255,0.018)),
        repeating-linear-gradient(135deg, rgba(255,255,255,0.02) 0 1px, transparent 1px 18px);
    opacity: 0.42;
}

#ytkit-overlay::after {
    background:
        radial-gradient(circle at center, transparent 42%, rgba(2,4,8,0.22) 100%),
        linear-gradient(180deg, rgba(255,255,255,0.012), rgba(255,255,255,0));
    opacity: 0.9;
}

body.ytkit-panel-open #ytkit-overlay {
    opacity: 1;
    pointer-events: auto;
}

body.ytkit-panel-open #ytkit-settings-panel {
    opacity: 1;
    pointer-events: auto;
    transform: translate(-50%, -50%) scale(1);
}

.ytkit-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 12px 16px;
    border-bottom: 1px solid var(--ytkit-border);
    flex-shrink: 0;
}

.ytkit-brand {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
}

.ytkit-brand-mark {
    width: 42px;
    height: 42px;
    display: grid;
    place-items: center;
    border-radius: 12px;
    background: linear-gradient(145deg, rgba(255,107,74,0.2), rgba(255,107,74,0.04));
    border: 1px solid rgba(255,107,74,0.24);
    color: #fff;
    flex-shrink: 0;
}

.ytkit-brand-mark img,
.ytkit-brand-mark svg {
    width: 22px;
    height: 22px;
}

.ytkit-brand-image {
    display: block;
    width: 24px;
    height: 24px;
}

.ytkit-brand-copy {
    min-width: 0;
}

.ytkit-eyebrow {
    display: inline-flex;
    margin-bottom: 6px;
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.16em;
    text-transform: uppercase;
    color: #ffb19a;
}

.ytkit-title {
    margin: 0;
    font-size: clamp(22px, 2.05vw, 30px);
    font-weight: 800;
    letter-spacing: 0;
}

.ytkit-title-kit {
    color: #ff8f70;
}

.ytkit-brand-intro {
    margin: 6px 0 0;
    max-width: 560px;
    font-size: 12px;
    line-height: 1.45;
    color: var(--ytkit-text-muted);
}

.ytkit-badge {
    padding: 5px 10px;
    border-radius: 10px;
    background: rgba(255,255,255,0.05);
    border: 1px solid rgba(255,255,255,0.08);
    color: var(--ytkit-text-secondary);
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.08em;
    box-shadow: none;
}

.ytkit-close {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 38px;
    height: 38px;
    padding: 0;
    border-radius: 12px;
    background: rgba(255,255,255,0.04);
    border: 1px solid rgba(255,255,255,0.08);
    cursor: pointer;
    transition:
        background-color 200ms var(--ytkit-ease-out),
        border-color 200ms var(--ytkit-ease-out),
        transform 200ms var(--ytkit-ease-out),
        color 200ms var(--ytkit-ease-out);
    flex-shrink: 0;
}

.ytkit-close:focus-visible {
    outline: none;
    box-shadow: var(--ytkit-focus-ring);
    border-color: rgba(255,107,74,0.42);
}

.ytkit-close svg {
    width: 18px;
    height: 18px;
    color: var(--ytkit-text-secondary);
}

.ytkit-close:hover {
    background: rgba(239,68,68,0.15);
    border-color: rgba(239,68,68,0.3);
    transform: translateY(-1px);
}

.ytkit-body {
    display: flex;
    flex: 1;
    overflow: hidden;
    min-height: 0;
}

.ytkit-sidebar {
    display: flex;
    flex-direction: column;
    width: 286px;
    padding: 16px 14px;
    gap: 10px;
    background: linear-gradient(180deg, rgba(255,255,255,0.04), transparent 20%), rgba(9,13,18,0.88);
    border-right: 1px solid rgba(255,255,255,0.08);
    overflow-y: auto;
    scrollbar-width: thin;
    scrollbar-color: rgba(255,255,255,0.12) transparent;
    scrollbar-gutter: stable;
    flex-shrink: 0;
}


.ytkit-sidebar-footnote strong {
    color: var(--ytkit-text-secondary);
}

.ytkit-search-container {
    position: relative;
    margin: 0;
}

.ytkit-search-input {
    padding: 12px 84px 12px 40px;
    border-radius: 12px;
    background: rgba(255,255,255,0.04);
    border-color: rgba(255,255,255,0.08);
}

.ytkit-search-input::placeholder {
    color: var(--ytkit-text-muted);
}

.ytkit-search-icon {
    left: 14px;
    width: 15px;
    height: 15px;
}

.ytkit-search-meta {
    position: absolute;
    right: 12px;
    top: 50%;
    transform: translateY(-50%);
    padding: 4px 8px;
    border-radius: 6px;
    background: rgba(255,255,255,0.05);
    border: 1px solid rgba(255,255,255,0.06);
    color: var(--ytkit-text-secondary);
    font-size: 9px;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
}

.ytkit-nav-btn {
    display: grid;
    grid-template-columns: auto minmax(0,1fr) auto auto;
    gap: 8px;
    width: 100%;
    padding: 6px 8px;
    background: transparent;
    text-align: left;
    border: 1px solid transparent;
    border-radius: 8px;
    cursor: pointer;
    transition:
        background-color 180ms var(--ytkit-ease-out),
        border-color 180ms var(--ytkit-ease-out),
        color 180ms var(--ytkit-ease-out);
}

.ytkit-nav-btn:focus-visible {
    outline: none;
    box-shadow: var(--ytkit-focus-ring);
    border-color: rgba(255,107,74,0.38);
}

.ytkit-nav-arrow {
    transition: opacity 180ms var(--ytkit-ease-out), transform 180ms var(--ytkit-ease-out);
}

.ytkit-nav-btn:hover .ytkit-nav-arrow {
    transform: translateX(2px);
}

.ytkit-nav-btn:hover {
    border-color: rgba(255,255,255,0.08);
}

.ytkit-nav-btn.active {
    background: linear-gradient(180deg, rgba(255,255,255,0.06), rgba(255,255,255,0.03));
    border-color: rgba(255,255,255,0.1);
}

.ytkit-nav-icon {
    width: 26px;
    height: 26px;
    display: grid;
    place-items: center;
    border-radius: 8px;
    background: color-mix(in srgb, var(--cat-color, var(--ytkit-accent)) 10%, transparent);
    flex-shrink: 0;
}

.ytkit-nav-icon svg {
    width: 16px;
    height: 16px;
}

.ytkit-nav-copy {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
}

.ytkit-nav-label {
    font-size: 12px;
    font-weight: 700;
    color: var(--ytkit-text-primary);
}

.ytkit-nav-meta {
    display: block;
    font-size: 10px;
    line-height: 1.35;
    color: var(--ytkit-text-muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.ytkit-nav-count {
    padding: 5px 8px;
    border-radius: 10px;
    background: rgba(255,255,255,0.04);
    border: 1px solid rgba(255,255,255,0.06);
    font-size: 10px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
}

.ytkit-nav-arrow {
    opacity: 0.45;
}

.ytkit-nav-btn.active .ytkit-nav-arrow,
.ytkit-nav-btn:hover .ytkit-nav-arrow {
    opacity: 1;
}

.ytkit-content {
    flex: 1;
    min-width: 0;
    padding: 14px 16px 16px;
    overflow-y: auto;
    scrollbar-width: thin;
    scrollbar-color: rgba(255,255,255,0.12) transparent;
}

.ytkit-pane {
    display: none;
    animation: ytkit-fade-in 220ms ease;
}

.ytkit-pane.active,
.ytkit-pane.ytkit-search-active {
    display: block;
}

.ytkit-pane.ytkit-search-active .ytkit-pane-header {
    display: none;
}

@keyframes ytkit-fade-in {
    from {
        opacity: 0;
        transform: translateY(6px);
    }
    to {
        opacity: 1;
        transform: translateY(0);
    }
}

.ytkit-pane-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding-bottom: 8px;
    margin-bottom: 8px;
    border-bottom: 1px solid rgba(255,255,255,0.08);
}

.ytkit-pane-title {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 6px;
    min-width: 0;
}

.ytkit-pane-eyebrow {
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: #ffb19a;
}

.ytkit-pane-title h2 {
    font-size: clamp(16px, 1.5vw, 20px);
    font-weight: 700;
    letter-spacing: 0;
}

.ytkit-pane-description {
    max-width: 780px;
    margin: 0;
    font-size: 12px;
    line-height: 1.5;
    color: var(--ytkit-text-muted);
}

.ytkit-pane-meta {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
}

.ytkit-pane-chip {
    display: inline-flex;
    align-items: center;
    padding: 6px 10px;
    border-radius: 10px;
    background: rgba(255,255,255,0.04);
    border: 1px solid rgba(255,255,255,0.07);
    color: var(--ytkit-text-secondary);
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
}

.ytkit-pane-actions {
    display: flex;
    align-items: center;
    gap: 8px;
    justify-content: flex-end;
    flex-wrap: wrap;
}

.ytkit-sidebar-divider {
    height: 1px;
    background: rgba(255,255,255,0.08);
    margin: 2px 0;
}

.ytkit-toggle-all span {
    font-weight: 700;
}

.ytkit-reset-group-btn {
    padding: 8px 12px;
    margin-right: 0;
    border-radius: 12px;
    background: rgba(255,255,255,0.04);
    border-color: rgba(255,255,255,0.08);
    font-size: 11px;
    font-weight: 700;
}

.ytkit-mediadl-banner {
    margin: 0 0 12px;
    padding: 14px 16px;
    border-radius: 12px;
    border: 1px solid rgba(255,255,255,0.08);
    background:
        linear-gradient(180deg, rgba(255,255,255,0.032), rgba(255,255,255,0.014)),
        rgba(10,13,18,0.92);
    box-shadow: inset 0 1px 0 rgba(255,255,255,0.03);
}

.ytkit-mediadl-banner[data-state="ready"] {
    border-color: rgba(34,197,94,0.18);
    background:
        radial-gradient(circle at top right, rgba(34,197,94,0.08), transparent 36%),
        linear-gradient(180deg, rgba(255,255,255,0.034), rgba(255,255,255,0.012)),
        rgba(9,15,12,0.94);
}

.ytkit-mediadl-banner[data-state="checking"] {
    border-color: rgba(59,130,246,0.18);
    background:
        radial-gradient(circle at top right, rgba(59,130,246,0.08), transparent 36%),
        linear-gradient(180deg, rgba(255,255,255,0.034), rgba(255,255,255,0.012)),
        rgba(9,13,19,0.94);
}

.ytkit-mediadl-banner[data-state="missing"] {
    border-color: rgba(245,158,11,0.18);
    background:
        radial-gradient(circle at top right, rgba(245,158,11,0.08), transparent 36%),
        linear-gradient(180deg, rgba(255,255,255,0.034), rgba(255,255,255,0.012)),
        rgba(16,13,9,0.94);
}

.ytkit-mediadl-banner__top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
}

.ytkit-mediadl-banner__main {
    display: flex;
    align-items: center;
    gap: 11px;
    flex: 1;
    min-width: 0;
}

.ytkit-mediadl-banner__dot {
    width: 10px;
    height: 10px;
    border-radius: 10px;
    flex-shrink: 0;
    background: #6b7280;
    box-shadow: 0 0 0 4px rgba(107,114,128,0.14);
    transition: background-color 180ms var(--ytkit-ease-out), box-shadow 180ms var(--ytkit-ease-out);
}

.ytkit-mediadl-banner[data-state="ready"] .ytkit-mediadl-banner__dot {
    background: #22c55e;
    box-shadow: 0 0 0 4px rgba(34,197,94,0.14);
}

.ytkit-mediadl-banner[data-state="checking"] .ytkit-mediadl-banner__dot {
    background: #60a5fa;
    box-shadow: 0 0 0 4px rgba(96,165,250,0.14);
}

.ytkit-mediadl-banner[data-state="missing"] .ytkit-mediadl-banner__dot {
    background: #f59e0b;
    box-shadow: 0 0 0 4px rgba(245,158,11,0.14);
}

.ytkit-mediadl-banner__copy {
    display: grid;
    gap: 3px;
    min-width: 0;
}

.ytkit-mediadl-banner__title {
    color: var(--ytkit-text-primary);
    font-size: 13px;
    font-weight: 700;
    letter-spacing: 0;
}

.ytkit-mediadl-banner__status {
    color: rgba(255,255,255,0.62);
    font-size: 11px;
    line-height: 1.45;
}

.ytkit-mediadl-banner__actions {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 6px;
    flex-wrap: wrap;
    flex-shrink: 0;
}

.ytkit-mediadl-banner__btn {
    appearance: none;
    -webkit-appearance: none;
    min-height: 32px;
    padding: 0 11px;
    border-radius: 10px;
    border: 1px solid rgba(255,255,255,0.08);
    background: rgba(255,255,255,0.04);
    color: var(--ytkit-text-secondary);
    font-family: var(--ytkit-font);
    font-size: 11px;
    font-weight: 700;
    cursor: pointer;
    touch-action: manipulation;
    transition:
        border-color 180ms var(--ytkit-ease-out),
        background-color 180ms var(--ytkit-ease-out),
        color 180ms var(--ytkit-ease-out),
        transform 180ms var(--ytkit-ease-out);
}

.ytkit-mediadl-banner__btn:hover {
    background: rgba(255,255,255,0.08);
    border-color: rgba(255,255,255,0.14);
    color: var(--ytkit-text-primary);
}

.ytkit-mediadl-banner__btn--accent {
    border-color: rgba(34,197,94,0.24);
    background: rgba(34,197,94,0.16);
    color: rgba(241,255,245,0.96);
}

.ytkit-mediadl-banner__btn--accent:hover {
    background: rgba(34,197,94,0.22);
    border-color: rgba(34,197,94,0.34);
}

.ytkit-mediadl-banner__btn.is-success {
    border-color: rgba(34,197,94,0.28);
    background: rgba(34,197,94,0.2);
    color: #f4fff7;
}

.ytkit-mediadl-banner__btn:disabled {
    opacity: 0.62;
    cursor: wait;
}

@media (max-width: 720px) {
    .ytkit-mediadl-banner__top {
        align-items: flex-start;
        flex-direction: column;
    }

    .ytkit-mediadl-banner__actions {
        width: 100%;
        justify-content: flex-start;
    }
}

.ytkit-features-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
    gap: 3px;
}

.ytkit-feature-card {
    display: flex;
    align-items: center;
    gap: 7px;
    padding: 5px 8px;
    border-radius: 6px;
    background: transparent;
    border: 1px solid transparent;
    transition:
        background-color 160ms var(--ytkit-ease-out),
        border-color 160ms var(--ytkit-ease-out);
    position: relative;
}

.ytkit-feature-card:hover {
    background: var(--ytkit-bg-hover);
    border-color: var(--ytkit-border);
}

.ytkit-feature-card.ytkit-card-enabled {
    background: color-mix(in srgb, var(--cat-color, var(--ytkit-accent)) 6%, transparent);
}

/* Full-width cards for textareas, selects, info, color, range */
.ytkit-feature-card--textarea,
.ytkit-feature-card--select,
.ytkit-feature-card--info,
.ytkit-feature-card--color,
.ytkit-feature-card--range {
    grid-column: 1 / -1;
    flex-wrap: wrap;
    padding: 8px 10px;
    background: var(--ytkit-bg-surface);
    border: 1px solid var(--ytkit-border-subtle);
    border-radius: 8px;
}

.ytkit-feature-main {
    display: flex;
    align-items: center;
    gap: 7px;
    min-width: 0;
    flex: 1;
}

.ytkit-feature-glyph {
    width: 22px;
    height: 22px;
    display: grid;
    place-items: center;
    border-radius: 6px;
    background: color-mix(in srgb, var(--feature-color, var(--ytkit-accent)) 12%, transparent);
    color: color-mix(in srgb, var(--feature-color, var(--ytkit-accent)) 80%, #fff);
    flex-shrink: 0;
}

.ytkit-feature-glyph svg {
    width: 12px;
    height: 12px;
}

.ytkit-feature-info {
    min-width: 0;
    flex: 1;
}

.ytkit-feature-meta {
    display: none;
}

.ytkit-feature-badge {
    display: none;
}

.ytkit-feature-badge-muted {
    color: var(--ytkit-text-muted);
}

.ytkit-feature-card--degraded .ytkit-feature-meta {
    display: flex;
    align-items: center;
    gap: 5px;
    margin-bottom: 4px;
}

.ytkit-feature-card--degraded .ytkit-feature-badge[data-tone="warning"] {
    display: inline-flex;
    align-items: center;
    padding: 2px 6px;
    border: 1px solid rgba(245, 158, 11, 0.38);
    border-radius: 6px;
    background: rgba(245, 158, 11, 0.12);
    color: #fbbf24;
    font-size: 9px;
    font-weight: 700;
    line-height: 1.2;
}

html:not([dark]) .ytkit-feature-card--degraded .ytkit-feature-badge[data-tone="warning"] {
    color: #78350f;
}

@media (forced-colors: active) {
    .ytkit-feature-card--degraded .ytkit-feature-badge[data-tone="warning"] {
        border-color: Highlight;
        color: CanvasText;
        forced-color-adjust: auto;
    }
}

.ytkit-feature-name {
    margin: 0;
    font-size: 12px;
    font-weight: 550;
    letter-spacing: 0;
    line-height: 1.3;
    color: var(--ytkit-text-primary);
}

.ytkit-feature-desc {
    display: none;
}

.ytkit-sub-features {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
    gap: 2px;
    margin-left: 14px;
    padding: 4px 0 4px 10px;
    border-left: 2px solid color-mix(in srgb, var(--cat-color, var(--ytkit-accent)) 20%, transparent);
    grid-column: 1 / -1;
}

.ytkit-sub-card {
    background: transparent;
    border: none;
    padding: 3px 6px;
    border-radius: 4px;
}

.ytkit-sub-card:hover {
    background: rgba(255,255,255,0.03);
}

.ytkit-sub-card .ytkit-feature-glyph {
    width: 18px;
    height: 18px;
    border-radius: 4px;
}

.ytkit-sub-card .ytkit-feature-glyph svg {
    width: 10px;
    height: 10px;
}

.ytkit-sub-card .ytkit-feature-name {
    font-size: 11px;
    font-weight: 500;
    color: var(--ytkit-text-secondary);
}

.ytkit-textarea-card,
.ytkit-info-card {
    grid-column: 1 / -1;
}

.ytkit-feature-custom {
    width: 100%;
    min-width: 0;
}

.ytkit-selector-health {
    display: grid;
    gap: 9px;
    width: 100%;
    margin-top: 2px;
}

.ytkit-selector-health__metrics {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(82px, 1fr));
    gap: 6px;
}

.ytkit-selector-health__metric {
    display: grid;
    gap: 2px;
    padding: 8px 9px;
    border-radius: 6px;
    background: rgba(255,255,255,0.035);
    border: 1px solid rgba(255,255,255,0.07);
}

.ytkit-selector-health__metric strong {
    font-size: 15px;
    line-height: 1.1;
    color: var(--ytkit-text-primary);
}

.ytkit-selector-health__metric span {
    font-size: 10px;
    line-height: 1.25;
    color: var(--ytkit-text-muted);
}

.ytkit-selector-health__metric[data-state="good"] strong { color: #86efac; }
.ytkit-selector-health__metric[data-state="warn"] strong { color: #facc15; }
.ytkit-selector-health__metric[data-state="bad"] strong { color: #fca5a5; }

.ytkit-selector-health__rows {
    display: grid;
    gap: 5px;
}

.ytkit-selector-health__row {
    display: grid;
    grid-template-columns: minmax(0, 120px) minmax(0, 1fr);
    gap: 8px;
    align-items: center;
    padding: 7px 9px;
    border-radius: 6px;
    background: rgba(255,255,255,0.026);
    border: 1px solid rgba(255,255,255,0.06);
}

.ytkit-selector-health__row strong {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    color: var(--ytkit-text-primary);
    font-size: 11px;
}

.ytkit-selector-health__row span,
.ytkit-selector-health__empty {
    margin: 0;
    color: var(--ytkit-text-secondary);
    font-size: 11px;
    line-height: 1.35;
}

.ytkit-selector-health__row[data-state="warn"] {
    border-color: rgba(250,204,21,0.18);
}

.ytkit-selector-health__row[data-state="bad"] {
    border-color: rgba(248,113,113,0.22);
}

.ytkit-selector-health__actions {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
}

.ytkit-selector-health__btn {
    min-height: 32px;
    padding: 0 10px;
    border-radius: 6px;
    border: 1px solid rgba(255,255,255,0.10);
    background: rgba(255,255,255,0.045);
    color: var(--ytkit-text-primary);
    font-size: 11px;
    font-weight: 650;
    cursor: pointer;
}

.ytkit-selector-health__btn:hover {
    border-color: rgba(255,255,255,0.18);
    background: rgba(255,255,255,0.075);
}

.ytkit-selector-health__btn--primary {
    border-color: rgba(34,197,94,0.24);
    background: rgba(34,197,94,0.14);
}

.ytkit-selector-health__btn:focus-visible {
    outline: none;
    box-shadow: var(--ytkit-focus-ring);
}

.ytkit-profiles {
    display: grid;
    gap: 8px;
}

.ytkit-profiles__row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
}

.ytkit-profiles__field {
    flex: 1 1 150px;
    min-width: 0;
    height: 32px;
    padding: 0 10px;
    border: 1px solid rgba(255,255,255,0.14);
    border-radius: 6px;
    background: var(--ytkit-v3-surface);
    color: var(--ytkit-v3-text);
    font: inherit;
    font-size: 13px;
}

.ytkit-profiles__field[aria-invalid] {
    border-color: #f87171;
}

.ytkit-input-hint {
    margin: 6px 0 0;
    color: var(--ytkit-text-primary);
    font-size: 12px;
    line-height: 1.45;
    overflow-wrap: anywhere;
}

.ytkit-profiles__status,
.ytkit-profiles__hint {
    margin: 0;
    color: var(--ytkit-text-secondary);
    font-size: 12px;
    line-height: 1.45;
    overflow-wrap: anywhere;
}

.ytkit-preset-changes {
    color: var(--ytkit-text-secondary);
    font-size: 12px;
    line-height: 1.45;
    overflow-wrap: anywhere;
}

.ytkit-preset-changes summary {
    width: fit-content;
    border-radius: 4px;
    cursor: pointer;
}

.ytkit-preset-changes summary:focus-visible {
    outline: none;
    box-shadow: var(--ytkit-focus-ring);
}

.ytkit-preset-changes p {
    margin: 6px 0 0;
}

.ytkit-textarea-card {
    grid-template-columns: 1fr;
}

.ytkit-input,
.ytkit-select {
    width: 100%;
    background: rgba(7,10,15,0.76);
    border: 1px solid rgba(255,255,255,0.08);
    border-radius: 6px;
    color: var(--ytkit-text-primary);
    font-family: var(--ytkit-font);
}

.ytkit-input {
    min-height: 64px;
    padding: 6px 10px;
    font-size: 11px;
    line-height: 1.4;
    resize: vertical;
}

.ytkit-select {
    min-width: 140px;
    padding: 5px 8px;
    font-size: 11px;
}

.ytkit-switch {
    position: relative;
    width: 36px;
    height: 20px;
    flex-shrink: 0;
}

.ytkit-switch input {
    position: absolute;
    inset: 0;
    opacity: 0;
    margin: 0;
    cursor: pointer;
    z-index: 1;
}

/* House style: rectangular toggle (6 px). The previous 10 px radius on
   a 20 px tall track read as a stadium pill at base size and even more
   pronounced at the 22-24 px tablet/desktop breakpoints below. Thumb
   stays a true circle — explicitly allowed by the no-pill rule. */
.ytkit-switch-track {
    position: absolute;
    inset: 0;
    background: rgba(255,255,255,0.08);
    border-color: rgba(255,255,255,0.08);
    border: 1px solid rgba(255,255,255,0.08);
    border-radius: 6px;
    transition: background-color 180ms ease, border-color 180ms ease, box-shadow 180ms ease;
}

.ytkit-switch.active .ytkit-switch-track {
    background: var(--switch-color, var(--ytkit-accent));
    border-color: transparent;
    box-shadow: 0 0 14px color-mix(in srgb, var(--switch-color, var(--ytkit-accent)) 45%, transparent);
}

.ytkit-switch-thumb {
    position: absolute;
    top: 2px;
    left: 2px;
    width: 16px;
    height: 16px;
    background: #fff;
    border-radius: 50%;
    box-shadow: 0 2px 6px rgba(0,0,0,0.24);
    transition: transform 180ms ease, opacity 180ms ease, box-shadow 180ms ease;
    display: flex;
    align-items: center;
    justify-content: center;
}

.ytkit-switch.active .ytkit-switch-thumb {
    transform: translateX(16px);
}

.ytkit-switch-icon {
    display: flex;
    opacity: 0;
    transform: scale(0.5);
    transition: opacity 180ms ease, transform 180ms ease;
}

.ytkit-switch-icon svg {
    width: 8px;
    height: 8px;
    color: var(--switch-color, var(--ytkit-accent));
}

.ytkit-switch.active .ytkit-switch-icon {
    opacity: 1;
    transform: scale(1);
}

.ytkit-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 14px 22px 16px;
    background: rgba(255,255,255,0.02);
    border-top: 1px solid rgba(255,255,255,0.08);
    flex-shrink: 0;
}

.ytkit-footer-left,
.ytkit-footer-right {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
}

html:not([dark]) #ytkit-settings-panel :is(.ytkit-feature-desc, .ytkit-search-clear, .ytkit-toggle-all) {
    color: var(--ytkit-v3-muted, #5f6b79) !important;
}

.ytkit-panel-status {
    flex: 1 1 220px;
    min-width: 160px;
    text-align: center;
    color: var(--ytkit-text-muted);
    font-size: 11px;
    line-height: 1.35;
}

.ytkit-panel-status[data-tone="success"] {
    color: #86efac;
}

.ytkit-panel-status[data-tone="warn"] {
    color: #facc15;
}

.ytkit-panel-status[data-tone="error"] {
    color: #fca5a5;
}

.ytkit-github {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 34px;
    height: 34px;
    border-radius: 12px;
    border: 1px solid rgba(255,255,255,0.08);
    color: var(--ytkit-text-secondary);
    text-decoration: none;
    background: rgba(255,255,255,0.04);
    transition: background-color 180ms ease, color 180ms ease, border-color 180ms ease;
}

.ytkit-github:hover {
    color: var(--ytkit-text-primary);
    background: rgba(255,255,255,0.08);
}

.ytkit-github svg {
    width: 18px;
    height: 18px;
}

.ytkit-version,
.ytkit-shortcut {
    display: inline-flex;
    align-items: center;
    padding: 6px 10px;
    border: 1px solid rgba(255,255,255,0.06);
    border-radius: 10px;
    background: rgba(255,255,255,0.04);
    color: var(--ytkit-text-secondary);
    font-size: 10px;
}

.ytkit-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 36px;
    padding: 0 14px;
    border-radius: 12px;
    border: 1px solid rgba(255,255,255,0.08);
    background: rgba(255,255,255,0.05);
    color: var(--ytkit-text-primary);
    cursor: pointer;
    font-family: var(--ytkit-font);
    font-weight: 800;
    transition: background-color 180ms ease, border-color 180ms ease, color 180ms ease, transform 180ms ease, box-shadow 180ms ease;
}

.ytkit-btn svg {
    width: 14px;
    height: 14px;
}

.ytkit-btn-primary {
    background: linear-gradient(135deg, #ff8668, #ff5f4a);
    box-shadow: 0 16px 30px rgba(255,95,74,0.24);
}

.ytkit-btn-primary:hover {
    box-shadow: 0 22px 34px rgba(255,95,74,0.3);
}

#ytkit-settings-panel button:focus-visible,
#ytkit-settings-panel input:focus-visible,
#ytkit-settings-panel select:focus-visible,
#ytkit-settings-panel textarea:focus-visible,
#ytkit-settings-panel a:focus-visible {
    outline: none;
    box-shadow: var(--ytkit-focus-ring);
    border-color: rgba(255,107,74,0.7) !important;
}

@media (max-width: 1120px) {
    .ytkit-sidebar {
        width: 228px;
    }
}

@media (max-width: 860px) {
    #ytkit-settings-panel {
        width: 100vw;
        height: 100vh;
        border-radius: 12px;
        max-height: 100vh;
    }

    .ytkit-body {
        flex-direction: column;
    }

    .ytkit-sidebar {
        width: 100%;
        display: flex;
        flex-direction: column;
        overflow-x: hidden;
        overflow-y: auto;
        padding: 14px;
        gap: 10px;
        border-right: none;
        border-bottom: 1px solid rgba(255,255,255,0.08);
    }

    .ytkit-search-container,
    .ytkit-sidebar-divider {
        display: block;
    }

    .ytkit-features-grid {
        grid-template-columns: 1fr;
    }

    .ytkit-nav-btn {
        width: 100%;
        min-width: 0;
        padding: 10px;
        gap: 10px;
        border-radius: 12px;
        white-space: normal;
    }

    .ytkit-nav-arrow {
        display: block !important;
    }

    .ytkit-pane-header {
        flex-direction: column;
        flex-wrap: nowrap;
    }

    .ytkit-pane-actions {
        width: 100%;
        justify-content: flex-start;
    }
}

@media (max-width: 620px) {
    .ytkit-header,
    .ytkit-content,
    .ytkit-footer {
        padding-left: 16px;
        padding-right: 16px;
    }

    .ytkit-header {
        flex-direction: column;
    }

    .ytkit-sidebar {
        padding: 12px 10px;
    }

    .ytkit-sidebar-card,
    .ytkit-nav-btn {
        width: 100%;
    }

    .ytkit-sidebar-stats {
        grid-template-columns: 1fr;
    }

    .ytkit-nav-meta {
        display: none;
    }

    .ytkit-toggle-all span,
    .ytkit-btn {
        font-size: 12px;
    }

    .ytkit-btn {
        padding: 0 12px;
    }

    .ytkit-feature-card {
        grid-template-columns: 1fr;
    }

    .ytkit-sub-features {
        margin-left: 12px;
        padding-left: 14px;
    }
}

@media (prefers-reduced-motion: reduce) {
    #ytkit-overlay,
    #ytkit-settings-panel,
    .ytkit-nav-btn,
    .ytkit-feature-card,
    .ytkit-trigger-btn,
    .ytkit-btn,
    .ytkit-close,
    .ytkit-feature-card::after {
        transition: none !important;
        animation: none !important;
    }
}`];
    }

    // Groups a feature can declare that the panel has no category for. The
    // grouping below keeps only the panel's ten, so the 22 features in these
    // (Return YouTube Dislike among them) never had a card or a search hit.
    // Interface is cssFeature's fourth argument for the notification bell,
    // which a scan for group literals in object form didn't see.
    const PANEL_CATEGORY_FOR_GROUP = Object.freeze({
        Interface: 'Home / Subscriptions',
        Research: 'Watch Page',
        Ratings: 'Watch Page',
        Integrations: 'Watch Page',
        Subscriptions: 'Home / Subscriptions',
        Accessibility: 'Theme',
        Playlists: 'Content',
        Navigation: 'Playback'
    });

    function resolveSettingsPresentationCategory(feature, shortsSettingKeys = globalThis.YTKitCore?.SHORTS_PANEL_SETTING_KEYS || []) {
        if (shortsSettingKeys.includes(feature?.id)) return 'Content';
        const group = feature?.group || '';
        return PANEL_CATEGORY_FOR_GROUP[group] || group;
    }

    function groupFeaturesBySettingsPresentation(featureList, categoryOrder, shortsSettingKeys = globalThis.YTKitCore?.SHORTS_PANEL_SETTING_KEYS || []) {
        const grouped = categoryOrder.reduce((acc, category) => ({ ...acc, [category]: [] }), {});
        const byId = new Map((featureList || []).map((feature) => [feature?.id, feature]));
        for (const feature of featureList || []) {
            // A sub-card is drawn under its parent, so it goes where the parent
            // goes. By its own group, Hide End Screen Cards (Watch Page) landed
            // on a page its parent (Video Player) isn't on, and neither page
            // drew it. The Shorts rule still moves its own keys on purpose.
            const parent = feature?.isSubFeature && !shortsSettingKeys.includes(feature.id)
                ? byId.get(feature.parentId)
                : null;
            const category = resolveSettingsPresentationCategory(parent || feature, shortsSettingKeys);
            if (grouped[category]) grouped[category].push(feature);
        }
        return grouped;
    }

    function appendSettingsSearchStatus(documentRef, searchActions, translate = (_key, fallback) => fallback) {
        const searchMeta = documentRef.createElement('span');
        searchMeta.className = 'ytkit-search-meta';
        searchMeta.id = 'ytkit-search-count';
        searchMeta.setAttribute('aria-live', 'polite');
        searchMeta.setAttribute('aria-atomic', 'true');
        searchMeta.textContent = translate('commonAll', 'All');
        searchActions.appendChild(searchMeta);
        return searchMeta;
    }


    function createSettingsPanelRuntime(deps = {}) {
        const {
            BRAND,
            CATEGORY_CONFIG,
            CATEGORY_META,
            CONFLICT_MAP,
            DebugManager,
            FEATURE_PREVIEWS,
            ICONS,
            LEGACY_STORAGE_KEYS,
            MediaDLManager,
            PANEL_OPEN_CLASS,
            STORAGE_KEYS,
            StorageManager,
            YTKIT_VERSION,
            _i18n,
            appState,
            applyExternalSettingsUpdate = null,
            createBrandImage,
            createToast,
            copyBugReportBundle = null,
            destroyFeatureLifecycle,
            formatPageLabel,
            getFeatureById,
            getFeatureDescription,
            getFeatureHealthSnapshot = () => [],
            getFeatureName,
            getFeatureDisableNotice = () => null,
            getFeatureDisableFeedStatus = () => null,
            getFocusableUiElements,
            handleExternalStorageChanges,
            handleFileExport,
            handleFileImport,
            initFeatureLifecycle,
            injectStyle,
            ensurePanelStyles,
            isBooleanFeature,
            liveFeatureList,
            normalizeSelectOptions,
            openExternalUrl,
            safeDestroyFeature,
            safeInitFeature,
            settingsManager,
            shouldBuildPrimaryUI,
            showToast,
            storageRead,
            storageReadJSON,
            storageWrite,
            t
        } = deps;
        const getFeatureCrashCounts = typeof deps.getFeatureCrashCounts === 'function'
            ? deps.getFeatureCrashCounts
            : () => ({});
        const persistCrashCounts = typeof deps.persistCrashCounts === 'function'
            ? deps.persistCrashCounts
            : () => {};
        const requestFeatureOptionalHosts = typeof deps.requestFeatureOptionalHosts === 'function'
            ? deps.requestFeatureOptionalHosts
            : async () => true;
        // Chrome's i18n has no plurals, so a count picks between a key pair
        // (key + 'One' / key + 'Other'), the same way ytkit.js's tCount does,
        // and fills {count}. Appending "s" to a translated word was English
        // grammar in every locale.
        const tCount = (count, key, one, other) => (
            Math.abs(Number(count)) === 1 ? t(key + 'One', one) : t(key + 'Other', other)
        ).replace('{count}', () => String(count));

        // A thrown value becomes one of the closed, localized cause sentences
        // in core/failure-copy.js. Raw exception text never reaches a panel
        // surface, and the badge's accessible name keeps its visible label.
        function describeHealthBadgeCopy(badgeLabel, subject, error) {
            const compose = globalThis.YTKitCore?.describeFailureBadge;
            if (typeof compose === 'function') return compose(badgeLabel, subject, error, t);
            // Degraded path only: core/failure-copy.js ships with every
            // surface. It still has to compose both strings the same way, or
            // the badge loses its subject and its visible label.
            const cause = t('failureCauseUnknown', 'Something unexpected went wrong. The diagnostic log has the details.');
            const subjectText = String(subject || '').trim();
            const detail = subjectText ? `${subjectText.replace(/[.:]\s*$/, '')}: ${cause}` : cause;
            const labelText = String(badgeLabel || '').trim();
            return { detail, announcement: labelText ? `${labelText.replace(/[.:]\s*$/, '')}. ${detail}` : detail };
        }

        let _settingsPanelLastFocus = null;
        let _globalUIListenersAttached = false;
        let _panelUIListenersAttached = false;
        let _panelSearchUpdater = null;
        // "Changed from defaults" filtering. The popup has had a diff view for a
        // while; the overlay owns every setting and had no way to answer "what
        // did I actually change", which is the question people ask before they
        // export a profile or report a bug.
        let _changedOnly = false;
        // "New since you last looked". Updates add settings nobody hears about,
        // so the ones newer than the version this person last looked at get a
        // count and the same kind of filter. Opening it records the version;
        // the list itself stays for as long as the page is open.
        let _newOnly = false;
        let _newSettingKeys = null;
        let _newSettingsSeen = false;

        function newSettingKeys() {
            if (_newSettingKeys) return _newSettingKeys;
            const domains = globalThis.YTKitCore?.persistedDomains;
            const addedAfter = globalThis.__YTKIT_SETTINGS_SCHEMA__?.getSettingsAddedAfter;
            if (!domains?.SETTINGS_SEEN_VERSION_KEY || !addedAfter) return new Set();
            let seen = storageRead(domains.SETTINGS_SEEN_VERSION_KEY, null);
            if (typeof seen !== 'string') {
                // Nothing recorded the version before this one. The release note's
                // key says how far back an older install goes; without that
                // either, this is a new install and nothing is news to it.
                const lastSeen = storageRead(domains.LAST_SEEN_VERSION_KEY, null);
                seen = typeof lastSeen === 'string' ? lastSeen : YTKIT_VERSION;
                storageWrite(domains.SETTINGS_SEEN_VERSION_KEY, seen);
            }
            _newSettingKeys = new Set(addedAfter(seen, YTKIT_VERSION));
            return _newSettingKeys;
        }

        function cardIsNew(card) {
            const listKey = getFeatureById(card?.dataset?.featureId)?._arrayKey;
            return newSettingKeys().has(listKey || card?.dataset?.settingKey);
        }

        // The button is only there while the panel holds something new to show.
        function paintNewFilter(panel) {
            const button = panel?.querySelector('#ytkit-search-new');
            if (!button) return;
            const count = Array.from(panel.querySelectorAll('.ytkit-feature-card')).filter(cardIsNew).length;
            if (count === 0) _newOnly = false;
            button.hidden = count === 0;
            button.setAttribute('aria-pressed', _newOnly ? 'true' : 'false');
            button.classList.toggle('is-active', _newOnly);
            const label = t('settingsNewFilter', 'New');
            button.textContent = _newSettingsSeen ? label : `${label} ${count.toLocaleString(globalThis.YTKitCore?.formatLocale?.())}`;
        }

        function setChangedOnly(on, panel) {
            _changedOnly = on;
            const button = panel?.querySelector('#ytkit-search-changed');
            button?.setAttribute('aria-pressed', on ? 'true' : 'false');
            button?.classList.toggle('is-active', on);
        }

        // The two filters take turns: each click handler turns the other off.
        function setNewOnly(on, panel) {
            _newOnly = on;
            if (on && !_newSettingsSeen) {
                _newSettingsSeen = true;
                storageWrite(globalThis.YTKitCore.persistedDomains.SETTINGS_SEEN_VERSION_KEY, YTKIT_VERSION);
            }
            paintNewFilter(panel);
        }

        // A setting differs from what it shipped with. Compared by value first
        // because most settings are primitives, then structurally, because a
        // list or an object is a fresh instance on every read and would
        // otherwise always look changed.
        function settingDiffersFromDefault(key) {
            if (!key) return false;
            const current = appState?.settings?.[key];
            const shipped = settingsManager?.defaults?.[key];
            if (current === shipped) return false;
            try {
                return JSON.stringify(current) !== JSON.stringify(shipped);
            } catch (_) {
                // reason: a value that will not serialise cannot be compared
                // structurally; treat it as changed rather than hiding it.
                return true;
            }
        }

        function cardDiffersFromDefault(card) {
            // A guide, watch, chat or player "hide" card stores no key of its
            // own: it is one value in its parent's list, and it differs when
            // its membership does. Keyed on its own id, all ~45 read as unchanged.
            const feature = card?.dataset?.featureId && typeof getFeatureById === 'function'
                ? getFeatureById(card.dataset.featureId)
                : null;
            if (feature?._arrayKey) {
                const holds = (list) => Array.isArray(list) && list.includes(feature._arrayValue);
                return holds(appState?.settings?.[feature._arrayKey])
                    !== holds(settingsManager?.defaults?.[feature._arrayKey]);
            }
            if (feature?.offValue !== undefined) {
                return String(choiceOf(feature)) !== String(choiceOf(feature, settingsManager?.defaults));
            }
            return settingDiffersFromDefault(card?.dataset?.settingKey);
        }

        // What a row's control shows. A dropdown whose feature is off by its own
        // on/off setting shows the choice that stands for off.
        function choiceOf(feature, settings = appState.settings) {
            if (feature.offValue !== undefined && !settings?.[feature.id]) return feature.offValue;
            return settings?.[feature.settingKey || feature.id];
        }

        // What the toast should call this setting. The popup already learned
        // this one: interpolating the storage key means voice-control users hear
        // "customProgressBarColor" for a row that reads "Custom progress bar
        // colour". The reset button's own tooltip already uses the visible name,
        // so the toast disagreeing with it would be worse than either alone.
        function settingDisplayName(featureId, key) {
            const card = Array.from(document.querySelectorAll('.ytkit-feature-card'))
                .find((entry) => entry.dataset.featureId === featureId
                    || entry.dataset.settingKey === key);
            const nameEl = card?.querySelector('.ytkit-feature-name');
            const visible = (nameEl?._originalText || nameEl?.textContent || '').trim();
            return visible || key;
        }

        // A dropdown goes blank on a value it has no entry for, such as a speed
        // of 1.35 set in the popup. That value gets an entry of its own.
        function showSelectValue(select, value) {
            const wanted = String(value ?? '');
            select.value = wanted;
            if (select.value === wanted || wanted === '') return;
            const option = document.createElement('option');
            option.value = wanted;
            option.textContent = wanted;
            select.appendChild(option);
            select.value = wanted;
        }

        // Put `value` on a card's own control and fire the event a person's edit
        // fires, so the control's handler below does what an edit does:
        // conflicts, parent re-init, save, repaint. Returns the control, or null
        // when the card has none.
        function driveCardControl(featureId, value) {
            const byId = (prefix) => document.getElementById(`${prefix}${featureId}`);
            // The change and input handlers ignore a closed panel, so an Undo
            // pressed after closing it flipped the switch and saved nothing.
            // The mark lets this edit through while it is handled.
            const fire = (control, type) => {
                control.dataset.ytkitDriven = 'true';
                try {
                    control.dispatchEvent(new Event(type, { bubbles: true }));
                } finally {
                    delete control.dataset.ytkitDriven;
                }
                return control;
            };
            const toggle = byId('ytkit-toggle-');
            if (toggle) {
                toggle.checked = Boolean(value);
                return fire(toggle, 'change');
            }
            const select = byId('ytkit-select-');
            if (select) {
                showSelectValue(select, value);
                return fire(select, 'input');
            }
            // A slider stops at its ends and a color input can't hold "" (no
            // override), so the handler takes the exact value from here.
            const fireExact = (control, shown) => {
                control.dataset.ytkitPendingValue = String(value ?? '');
                control.value = shown;
                fire(control, 'input');
                // The handler takes it during the dispatch. One it skipped must
                // not be saved in place of the next edit made by hand.
                delete control.dataset.ytkitPendingValue;
                return control;
            };
            const range = byId('ytkit-range-');
            if (range) return fireExact(range, String(value));
            const color = byId('ytkit-color-');
            if (color) return fireExact(color, value || '#3b82f6');
            const text = byId('ytkit-input-');
            if (text) {
                text.value = String(value ?? '');
                fire(text, 'input');
                return fire(text, 'blur');
            }
            return null;
        }

        // One setting back to its default, with the same undo the category
        // reset offers. Category-wide was the only granularity there was, so
        // undoing one accidental toggle meant reverting everything beside it.
        //
        // It goes through the card's control. Writing the value into settings
        // directly left the switch or text showing the old value (a textarea
        // blur then saved it back), skipped conflicts and the parent re-init of
        // a list card, and left Custom CSS injected.
        function resetSingleSetting(featureId, settingKey) {
            const feature = typeof getFeatureById === 'function' ? getFeatureById(featureId) : null;
            const listKey = feature?._arrayKey;
            const key = listKey || settingKey || featureId;
            const shipped = settingsManager?.defaults?.[key];
            if (shipped === undefined) return false;
            // A list card's control is a switch for one member of the list.
            const shownIn = (settings) => (listKey
                ? Array.isArray(settings[key]) && settings[key].includes(feature._arrayValue)
                : feature?.offValue !== undefined ? choiceOf(feature, settings) : settings[key]);
            const previous = shownIn(appState.settings);

            // `then` hears whether the value landed once the control's handler
            // is done. A switch turned on waits on a host-permission prompt
            // first, and a refused one leaves the setting where it was.
            const apply = (value, then) => {
                const control = driveCardControl(featureId, value);
                if (!control) return false;
                const edit = control.ytkitDrivenEdit;
                delete control.ytkitDrivenEdit;
                const settle = () => {
                    refreshChangedFilterView();
                    // The Reset button hides itself once the card matches its
                    // default, so focus goes to the control it just set, or to
                    // the Changed filter when the card has left that list.
                    const card = control.closest?.('.ytkit-feature-card');
                    const shown = card?.isConnected && card.getClientRects?.().length > 0;
                    (shown ? control : document.getElementById('ytkit-search-changed'))?.focus?.({ preventScroll: true });
                };
                Promise.resolve(edit).then(() => {
                    settle();
                    then?.(String(shownIn(appState.settings)) === String(value));
                });
                return true;
            };

            // Going back to off keeps the choice for later. A reset drops it too.
            if (feature?.offValue !== undefined) appState.settings[key] = shipped;
            // No toast for a reset that didn't happen: the switch's handler has
            // already said why host access was needed.
            return apply(shownIn(settingsManager.defaults), (landed) => {
                if (!landed) return;
                showToast(
                    t('settingsSingleResetToastTpl', '“{name}” reset to default')
                        .replace('{name}', () => settingDisplayName(featureId, key)),
                    '#f97316',
                    {
                        duration: 5,
                        action: {
                            text: t('toastActionUndo', 'Undo'),
                            onClick: () => { apply(previous); }
                        }
                    }
                );
            });
        }

        // #ytkit-setting=<key> opens the panel on that setting.
        //
        // The overlay owns every setting and had no address for any of them, so
        // the popup and the failure copy could say "turn on X" and not link to
        // it. The key is matched against the card's own data attribute rather
        // than being interpolated into a selector, because it arrives from the
        // URL bar.
        const DEEP_LINK_PREFIX = '#ytkit-setting=';
        const SETTING_KEY_SHAPE = /^[A-Za-z_][A-Za-z0-9_]{0,63}$/;
        // A key another surface asked for, rather than one on the URL. The
        // popup's "in-page panel" chip already opened the overlay and threw the
        // key away, so it landed users on whatever category was last open.
        let _requestedSettingKey = '';
        // Stores a feature edits on its own card. The popup's "in-page panel"
        // chip sends these keys, and no card carries them. A list such as
        // hiddenGuideElements needs no entry: its switches name it.
        const SETTING_KEY_HOMES = Object.freeze({
            videoNotesData: 'videoNotes',
            sbPerChannelProfilesData: 'sbPerChannelProfiles',
            dwWatchTimeToday: 'digitalWellbeing',
            perChannelIntroOutroData: 'perChannelIntroOutro',
            deArrowChannelOverrides: 'deArrowChannelOverridesPanel',
            subscriptionGroupData: 'subscriptionGroups',
            subscriptionLastVisitData: 'subscriptionGroups',
            subscriptionUnsubscribeStagingData: 'subscriptionGroups',
            subscriptionAiTagData: 'subscriptionGroups'
        });
        // The control a deep link landed on, for the open routine to focus. A
        // link that lands while the panel builds finds it still hidden, and the
        // open routine moved focus to the search box after either way.
        let _deepLinkFocus = null;

        function deepLinkedSettingKey(hash) {
            const raw = String(hash || '');
            if (!raw.startsWith(DEEP_LINK_PREFIX)) return '';
            let key = raw.slice(DEEP_LINK_PREFIX.length);
            try { key = decodeURIComponent(key); } catch (_) {
                // reason: a malformed escape is not a setting key; fall through
                // to the shape check below, which rejects it.
            }
            return SETTING_KEY_SHAPE.test(key) ? key : '';
        }

        // Ask the panel to reveal one setting. With the panel built, true means
        // the card was found. Without it, true means the request was taken, and
        // buildSettingsPanel drains it.
        function requestSettingFocus(key) {
            const clean = String(key || '');
            if (!SETTING_KEY_SHAPE.test(clean)) return false;
            _requestedSettingKey = clean;
            const panel = document.getElementById('ytkit-settings-panel');
            return panel ? openPanelToDeepLinkedSetting(panel) : true;
        }

        function openPanelToDeepLinkedSetting(panel) {
            const key = _requestedSettingKey || deepLinkedSettingKey(globalThis.location?.hash);
            // Drained either way. A request that found no card must not fire
            // again on the next category switch, and a stale hash must not
            // outrank a fresh request from the popup.
            _requestedSettingKey = '';
            if (!key) return false;
            const cards = Array.from(panel.querySelectorAll('.ytkit-feature-card'));
            const cardFor = (featureId) => (featureId ? cards.find((entry) => entry.dataset.featureId === featureId) : null);
            const listSwitch = () => cards.find((entry) => getFeatureById(entry.dataset.featureId)?._arrayKey === key);
            const card = cards.find((entry) => entry.dataset.settingKey === key || entry.dataset.featureId === key)
                || cardFor(SETTING_KEY_HOMES[key])
                || cardFor(getFeatureById(listSwitch()?.dataset.featureId)?.parentId);
            if (!card) return false;

            // A search or a filter can be hiding the card.
            const search = document.getElementById('ytkit-search');
            if (_changedOnly || _newOnly) {
                if (search) search.value = '';
                document.getElementById(_changedOnly ? 'ytkit-search-changed' : 'ytkit-search-new')?.click();
            } else if (search?.value) {
                search.value = '';
                if (typeof _panelSearchUpdater === 'function') _panelSearchUpdater('');
            }
            // Selected directly, not by clicking the tab: on a link that lands
            // while the panel builds, the click listener isn't attached yet,
            // and it ignores a closed panel anyway.
            const pane = card.closest('.ytkit-pane');
            const navBtn = pane && panel.querySelector(`.ytkit-nav-btn[data-tab="${CSS.escape(pane.id.replace('ytkit-pane-', ''))}"]`);
            if (navBtn) selectPanelCategory(navBtn);

            landOnCard(panel, card);
            return true;
        }

        function landOnCard(panel, card) {
            panel.querySelectorAll('.ytkit-deep-linked')
                .forEach((stale) => stale.classList.remove('ytkit-deep-linked'));
            card.classList.add('ytkit-deep-linked');
            card.scrollIntoView?.({ block: 'center' });
            // Sub-cards are inert while their parent is off, and nothing in an
            // inert block takes focus. What unlocks them does: the parent's
            // switch drawn just above, or the Digital Wellbeing shortcut.
            const unlock = card.closest('.ytkit-sub-features[inert]')?.previousElementSibling;
            _deepLinkFocus = unlock?.querySelector('input, select, textarea, button')
                || card.querySelector('input, select, textarea, button') || card;
            focusDeepLinkTarget();
        }

        // Focus the linked control, or the card itself when the control can't
        // take focus: an info card has none, and a control can be disabled.
        // Focus used to fall through to the search box while the popup was
        // told the link landed.
        function focusDeepLinkTarget() {
            if (!_deepLinkFocus) return false;
            _deepLinkFocus.focus?.({ preventScroll: true });
            if (document.activeElement === _deepLinkFocus) return true;
            const card = _deepLinkFocus.closest?.('.ytkit-feature-card');
            if (!card) return false;
            if (!card.hasAttribute('tabindex')) card.setAttribute('tabindex', '-1');
            card.focus({ preventScroll: true });
            return document.activeElement === card;
        }

        // Re-runs whichever filter is active so a reset immediately leaves the
        // "changed" list, and the controls repaint from the new value.
        function refreshChangedFilterView() {
            const activeSearch = document.getElementById('ytkit-search');
            if (typeof _panelSearchUpdater === 'function') {
                _panelSearchUpdater(activeSearch?.value || '', { preserveScroll: true });
            }
        }

function panelLanguage() {
        const extApi = globalThis.browser || (typeof chrome !== 'undefined' ? chrome : null);
        return (_i18n?.overrideLocale || extApi?.i18n?.getUILanguage?.() || 'en').split(/[-_]/)[0].toLowerCase();
    }

// Digital Wellbeing keeps a private window's Shorts time in memory, so the
// stored total would show a count behind the one the limit uses.
function ledgerSettings() {
        const view = typeof getFeatureById === 'function' ? getFeatureById('digitalWellbeing')?.ledgerSettings?.() : null;
        return view && typeof view === 'object' ? view : appState.settings;
    }

function isSettingsPanelOpen() {
        return !!document.body?.classList.contains(PANEL_OPEN_CLASS);
    }

function setSettingsPanelOpen(open) {
        if (!document.body || !shouldBuildPrimaryUI()) return false;
        const wasOpen = isSettingsPanelOpen();
        if (open && !document.getElementById('ytkit-settings-panel')) buildSettingsPanel();
        if (open) {
            globalThis.YTKitCore?.refreshShortsLedgerPresentation?.(document, ledgerSettings(), t);
        }
        const panel = document.getElementById('ytkit-settings-panel');
        if (open && !wasOpen && document.activeElement instanceof HTMLElement && !panel?.contains(document.activeElement)) {
            _settingsPanelLastFocus = document.activeElement;
        }
        document.body.classList.toggle(PANEL_OPEN_CLASS, !!open);
        document.getElementById('ytkit-overlay')?.setAttribute('aria-hidden', open ? 'false' : 'true');
        panel?.setAttribute('aria-hidden', open ? 'false' : 'true');
        // It stays rendered while closed so it can fade, which would leave
        // every control in it in the page's tab order.
        if (panel) panel.inert = !open;
        if (open) {
            if (!wasOpen && panel && !panel.open) {
                try {
                    panel.showModal();
                    // A toast shown before the panel is now inert outside it,
                    // Undo included.
                    globalThis.YTKitCore?.toast?.raiseActiveToasts?.();
                } catch (_) {
                    // reason: the panel still paints by its z-index if the browser refuses.
                }
            }
            const focusInitialControl = () => {
                if (!isSettingsPanelOpen()) return;
                if (_deepLinkFocus?.isConnected) {
                    _deepLinkFocus.closest?.('.ytkit-feature-card')?.scrollIntoView?.({ block: 'center' });
                    if (focusDeepLinkTarget()) {
                        _deepLinkFocus = null;
                        return;
                    }
                }
                const searchInput = document.getElementById('ytkit-search');
                const fallbackTarget = getFocusableUiElements(panel)[0];
                const visibleSearch = searchInput?.getClientRects().length ? searchInput : null;
                (visibleSearch || fallbackTarget)?.focus({ preventScroll: true });
            };
            requestAnimationFrame(() => {
                focusInitialControl();
                // On the first open, the lazily-injected stylesheet and dialog
                // layout can settle after this frame in slower engines. Retry
                // once so focus never falls back to <body> during the entrance.
                if (!panel?.contains(document.activeElement)) {
                    setTimeout(focusInitialControl, 50);
                }
            });
        } else if (wasOpen) {
            _deepLinkFocus = null;
            if (panel?.open) panel.close();
            globalThis.YTKitCore?.toast?.raiseActiveToasts?.();
            const restoreTarget = _settingsPanelLastFocus && document.contains(_settingsPanelLastFocus)
                ? _settingsPanelLastFocus
                : document.getElementById('ytkit-watch-btn') || document.getElementById('ytkit-masthead-btn');
            _settingsPanelLastFocus = null;
            requestAnimationFrame(() => restoreTarget?.focus({ preventScroll: true }));
        }
        return true;
    }

async function toggleSettingsPanel(force) {
        const wantOpen = force ?? !isSettingsPanelOpen();
        return setSettingsPanelOpen(wantOpen);
    }

function countEnabledToggleFeatures(features) {
        return (features || []).filter((feature) => isBooleanFeature(feature) && appState.settings[feature.id]).length;
    }

// Whether a setting's own format takes this text.
function settingTakesText(text, feature) {
        const schemaEntry = globalThis.__YTKIT_SETTINGS_SCHEMA__?.findSettingEntry?.(feature.settingKey || feature.id);
        const policy = globalThis.YTKitCore?.createPolicyProfile?.();
        return !schemaEntry || !policy || policy.isSettingValueValid(text, schemaEntry);
    }

// What a text box saves: its text, without the stray space, line break or
// comma at either end when that's all its setting objects to.
function textToSave(box, feature) {
        if (settingTakesText(box.value, feature)) return box.value;
        const trimmed = box.value.replace(/^[\s,]+|[\s,]+$/g, '');
        return settingTakesText(trimmed, feature) ? trimmed : box.value;
    }

// The part of a text box its setting can't use, or '' when all of it counts.
// Such text used to be saved and then quietly ignored. Anything already in the
// saved text is let through, so an old bad line can't block a new good one.
function refusedText(box, feature) {
        if (box.dataset.ytkitDriven === 'true') return '';
        const key = feature.settingKey || feature.id;
        const unusable = (text) => feature.unusableEntries?.(text) || [];
        const known = unusable(String(appState.settings[key] ?? ''));
        const entry = unusable(box.value).find((part) => !known.includes(part));
        if (entry) return entry.trim();
        return settingTakesText(textToSave(box, feature), feature) ? '' : box.value.trim();
    }

// What the box held before its refused part was begun. The last good text can
// end in half of that part ("spa" on the way to "spanish"), so this goes back
// past every text that differs only there.
function textBeforeRefused(box, entry) {
        const texts = box._ytkitGoodTexts;
        const start = box.value.lastIndexOf(entry);
        if (start < 0) return texts.at(-1);
        const before = box.value.slice(0, start);
        const after = box.value.slice(start + entry.length);
        const sameSpot = (text) => text.length >= before.length + after.length
            && text.startsWith(before) && text.endsWith(after)
            && !/[\n,]/.test(text.slice(before.length, text.length - after.length));
        let index = texts.length - 1;
        while (index > 0 && sameSpot(texts[index]) && sameSpot(texts[index - 1])) index -= 1;
        return texts[index];
    }

// Typing gets a moment to finish before it's called wrong; leaving the box
// puts the last good text back and says what wasn't kept.
function showRefusedText(box, feature, entry, leaving = false) {
        const hint = document.getElementById(`ytkit-input-hint-${feature.id}`);
        if (!hint) return;
        clearTimeout(box._ytkitRefusedTimer);
        const show = () => {
            if (entry && !leaving) box.setAttribute('aria-invalid', 'true');
            else box.removeAttribute('aria-invalid');
            hint.hidden = !entry;
            const shown = entry.length > 60 ? `${entry.slice(0, 60)}…` : entry;
            hint.textContent = !entry ? '' : (leaving
                ? t('settingsTextNotSavedTpl', '“{entry}” wasn\'t saved. {format}')
                : t('settingsTextRefusedTpl', '“{entry}” won\'t work here. {format}'))
                .replace('{entry}', () => shown)
                .replace('{format}', () => feature.textFormat || '');
        };
        if (!entry || leaving) show();
        else box._ytkitRefusedTimer = setTimeout(show, 700);
    }

// Whether typed text can be saved. The box keeps every good text since it was
// entered, the saved one first, for textBeforeRefused.
function acceptTypedText(box, feature) {
        const key = feature.settingKey || feature.id;
        const texts = box._ytkitGoodTexts ||= [String(appState.settings[key] ?? '')];
        const refused = refusedText(box, feature);
        showRefusedText(box, feature, refused);
        if (refused) return false;
        texts.push(box.value);
        if (texts.length > 500) texts.splice(1, 1);
        return true;
    }

function setPanelStatus(message, tone = 'idle') {
        const status = document.getElementById('ytkit-panel-status');
        if (!status) return;
        status.setAttribute?.('role', tone === 'error' ? 'alert' : 'status');
        status.setAttribute?.('aria-live', tone === 'error' ? 'assertive' : 'polite');
        status.textContent = message;
        status.dataset.tone = tone;
    }

function getActiveSettingsProfileLabel() {
        const presets = ['presetFocus', 'presetPowerUser', 'presetResearcher', 'presetPrivacy', 'presetAstraLook', 'presetClassicLook'];
        const active = presets.find((key) => !!appState.settings?.[key]);
        return active
            ? globalThis.__YTKIT_SETTINGS_SCHEMA__.settingDisplayLabel(active, t)
            : t('settingsInsightsProfileCustom', 'Custom');
    }

function setSubFeatureAvailability(container, enabled) {
        if (!container) return;
        const disabled = !enabled;
        container.style.opacity = enabled ? '' : '0.35';
        container.style.pointerEvents = enabled ? '' : 'none';
        container.toggleAttribute('inert', disabled);
        container.setAttribute('aria-disabled', String(disabled));
        container.querySelectorAll('input, select, textarea, button').forEach((control) => {
            if (disabled) {
                if (!control.hasAttribute('data-ytkit-parent-disabled')) {
                    control.dataset.ytkitParentDisabled = control.disabled ? '1' : '0';
                }
                control.disabled = true;
            } else if (control.hasAttribute('data-ytkit-parent-disabled')) {
                control.disabled = control.dataset.ytkitParentDisabled === '1';
                delete control.dataset.ytkitParentDisabled;
            }
        });
    }

function syncPanelCategorySelection(activeButton) {
        const activeId = activeButton?.dataset?.tab || '';
        document.querySelectorAll('.ytkit-nav-btn').forEach((button) => {
            const selected = button === activeButton;
            button.classList.toggle('active', selected);
            button.setAttribute('role', 'tab');
            button.setAttribute('aria-selected', String(selected));
            button.setAttribute('aria-current', selected ? 'page' : 'false');
            button.setAttribute('aria-controls', `ytkit-pane-${button.dataset.tab}`);
            button.tabIndex = selected ? 0 : -1;
        });
        document.querySelectorAll('.ytkit-pane').forEach((pane) => {
            const selected = pane.id === `ytkit-pane-${activeId}`;
            pane.classList.toggle('active', selected);
            pane.setAttribute('role', 'tabpanel');
            pane.setAttribute('aria-hidden', String(!selected));
            pane.setAttribute('aria-labelledby', `ytkit-tab-${pane.id.replace('ytkit-pane-', '')}`);
        });
        syncCategoryReorderButtons();
    }

// What picking a category does, for the tab, a deep link and the Digital
// Wellbeing shortcut. The last two used to select it alone, which left the
// active-section readout on the old category and a stored list unrefreshed.
function selectPanelCategory(navBtn) {
        syncPanelCategorySelection(navBtn);
        const pane = document.getElementById(`ytkit-pane-${navBtn.dataset.tab}`);
        if (pane) {
            // Stored-list panes re-read storage on selection so they
            // never show a snapshot from when the panel was built.
            if (typeof pane._ytkitRefresh === 'function') pane._ytkitRefresh();
            pane.scrollTop = 0;
        }
        if (typeof navBtn._ytkitRefreshCount === 'function') navBtn._ytkitRefreshCount();
        const contentArea = document.querySelector('.ytkit-content');
        if (contentArea) contentArea.scrollTop = 0;
        updatePanelInsightState();
    }

// The move up / move down pair acts on the selected category. It used to
// resync only on a click or focus inside the rail, so a freshly opened panel
// (first category selected) offered an enabled "move up" that did nothing.
function syncCategoryReorderButtons() {
        const buttons = document.querySelectorAll('#ytkit-settings-panel .ytkit-nav-reorder-btn');
        if (!buttons.length) return;
        const tabs = Array.from(document.querySelectorAll('#ytkit-settings-panel .ytkit-nav-btn'));
        const index = tabs.findIndex((tab) => tab.classList.contains('active'));
        buttons.forEach((button) => {
            const up = Number(button.dataset.direction) < 0;
            button.disabled = index < 0 || (up ? index <= 0 : index >= tabs.length - 1);
        });
    }

function updatePanelInsightState() {
        const topLevelFeatures = liveFeatureList.filter((feature) => !feature.isSubFeature);
        const activeNav = document.querySelector('.ytkit-nav-btn.active .ytkit-nav-label');
        const enabledCount = countEnabledToggleFeatures(topLevelFeatures);
        const enabledValue = document.getElementById('ytkit-insight-enabled-count');
        const sectionValue = document.getElementById('ytkit-insight-section-count');
        const activeSectionValue = document.getElementById('ytkit-insight-active-section');
        const profileValue = document.getElementById('ytkit-insight-profile-name');
        const savedValue = document.getElementById('ytkit-insight-saved-state');

        // i18n-static: numeric enabled/total summary, not user-facing copy.
        if (enabledValue) enabledValue.textContent = t(
            'settingsCategoryFractionTpl',
            '{enabled}/{total}'
        ).replace('{enabled}', enabledCount).replace('{total}', topLevelFeatures.length);
        if (sectionValue) sectionValue.textContent = String(document.querySelectorAll('.ytkit-pane').length);
        if (activeSectionValue) activeSectionValue.textContent = activeNav?.textContent || t('settingsActiveSectionFallback', 'Video Player');
        if (profileValue) profileValue.textContent = getActiveSettingsProfileLabel();
        if (savedValue) savedValue.textContent = t('settingsInsightsSavedLocally', 'Saved locally');
    }

    // The userscript has no popup, so its "Updated to vX" note sits under the
    // panel header. The extension leaves it to the popup's banner, and both
    // decide through core/persisted-domains.js. A first sight of the key stamps
    // it silently, the same as the popup's upgrade guard.
    function buildReleaseNote() {
        if (!globalThis.__astraDeckUserscript) return null;
        const domains = globalThis.YTKitCore?.persistedDomains;
        if (typeof domains?.resolveReleaseNoteState !== 'function') return null;
        const key = domains.LAST_SEEN_VERSION_KEY;
        const stored = storageRead(key, null);
        if (typeof stored !== 'string') {
            storageWrite(key, YTKIT_VERSION);
            return null;
        }
        const state = domains.resolveReleaseNoteState({ version: YTKIT_VERSION, lastSeen: stored, firstRunSeen: true });
        if (!state.show) return null;

        const note = document.createElement('aside');
        note.className = 'ytkit-release-note';
        note.setAttribute('role', 'status');
        const copy = document.createElement('span');
        copy.className = 'ytkit-release-note-copy';
        const detail = document.createElement('span');
        detail.textContent = domains.formatReleaseNoteDetail(state, t);
        copy.append(detail);
        const markSeen = () => storageWrite(key, state.version);
        // A plain link: no extension message to route, nothing fetched
        // until the user clicks.
        const open = document.createElement('a');
        open.className = 'ytkit-release-note-open';
        open.href = domains.RELEASE_NOTES_URL;
        open.target = '_blank';
        open.rel = 'noopener noreferrer';
        open.textContent = t('whatsNewOpen', 'Read changelog');
        // Hidden at once but removed after the click, so the link is still
        // in the page while the browser follows it. A middle-click counts.
        const openedChangelog = (event) => {
            if (event?.type === 'auxclick' && event.button !== 1) return;
            note.hidden = true;
            setTimeout(() => note.remove(), 0);
            markSeen();
        };
        open.addEventListener('click', openedChangelog);
        open.addEventListener('auxclick', openedChangelog);
        const dismiss = document.createElement('button');
        dismiss.type = 'button';
        dismiss.className = 'ytkit-release-note-dismiss';
        dismiss.textContent = t('whatsNewDismiss', 'Dismiss');
        dismiss.setAttribute('aria-label', t('whatsNewDismissAria', 'Dismiss'));
        dismiss.addEventListener('click', () => {
            note.remove();
            markSeen();
            // The button that had focus is gone; stay inside the panel.
            document.getElementById('ytkit-search')?.focus({ preventScroll: true });
        });
        note.append(copy, open, dismiss);
        return note;
    }

function buildSettingsPanel() {
        // The module runtime can open the panel directly (without going
        // through ytkit.js's inline wrapper), so it must trigger the lazy
        // stylesheet itself. Otherwise the dialog renders at document origin
        // with no positioning shell in the normal module path.
        ensurePanelStyles?.(buildSettingsPanelSheets);
        globalThis.YTKitCore?.ensureSettingsVisualSystem?.();
        if (!shouldBuildPrimaryUI()) return;
        if (document.getElementById('ytkit-settings-panel')) return;

        // No per-open cleanup registry here on purpose. This panel's document
        // listeners are attached once for the page lifetime and guarded by
        // isSettingsPanelOpen(), which is why _panelUIListenersAttached must not
        // be reset on close: resetting it stacks duplicates on every open. There
        // is therefore nothing to drain when the panel closes, and the registry
        // that used to sit here had zero registrations against three drain
        // sites — a MutationObserver waking on every document.body class change
        // to iterate an empty array, and a promise of centralized teardown that
        // the next widget author would have trusted.

        const categoryOrder = ['Video Player', 'Playback', 'Comments', 'Watch Page', 'Content', 'Home / Subscriptions', 'Theme', 'Live Chat', 'Downloads', 'Advanced'];

        // Group labels: maps first category of each group → label text.
        // These make the dense category list scan like a deliberate control
        // center while preserving the existing tab order and drag contract.
        const categoryGroupLabels = {
            'Video Player': t('panelNavGroupPlayer', 'Player'),
            'Comments': t('panelNavGroupInteraction', 'Interaction'),
            'Home / Subscriptions': t('panelNavGroupPersonalization', 'Personalization'),
            'Live Chat': t('panelNavGroupCommunity', 'Community'),
            'Advanced': t('panelNavGroupSystem', 'System'),
        };
        const categoryName = (cat) => CATEGORY_META[cat]?.name || cat;
        const categorySections = globalThis.YTKitCore?.SETTINGS_CATEGORY_SECTIONS || {};
        const shortsPanelSettingKeys = globalThis.YTKitCore?.SHORTS_PANEL_SETTING_KEYS || [];
        const panelFeatureList = [...liveFeatureList];
        const createShortsLedgerPresentation = globalThis.YTKitCore?.createShortsLedgerPresentation;
        if (typeof createShortsLedgerPresentation === 'function'
            && !panelFeatureList.some((feature) => feature.id === 'shortsWatchTimeToday')) {
            panelFeatureList.push(createShortsLedgerPresentation(ledgerSettings(), t));
        }
        const featuresByCategory = groupFeaturesBySettingsPresentation(
            panelFeatureList,
            categoryOrder,
            shortsPanelSettingKeys
        );
        // v3.17.0: the sidebar "Workspace / Home controls" summary card was
        // removed to reclaim vertical space for feature toggles. The four
        // stats (enabled count, total features, populated sections,
        // current-page label) that it displayed were only consumed by that
        // card — computing them here is now dead weight.

        // Create overlay
        const overlay = document.createElement('div');
        overlay.id = 'ytkit-overlay';
        overlay.setAttribute('aria-hidden', 'true');

        // Create panel
        const panel = document.createElement('dialog');
        panel.id = 'ytkit-settings-panel';
        panel.setAttribute('aria-labelledby', 'ytkit-panel-title');
        panel.setAttribute('aria-hidden', 'true');
        panel.inert = true;
        // Escape and any other close the browser makes land here. `close` is
        // queued, so a panel reopened in the meantime has to stay open.
        panel.addEventListener('close', () => {
            if (!panel.open && isSettingsPanelOpen()) setSettingsPanelOpen(false);
        });
        // A click on the backdrop reaches the dialog itself, as does one on its
        // own edge, so only the position can tell them apart. A drag that began
        // inside and ended out there reaches it too, so the press has to count.
        const isOnBackdrop = (event) => {
            if (event.target !== panel) return false;
            const box = panel.getBoundingClientRect();
            return event.clientX < box.left || event.clientX > box.right
                || event.clientY < box.top || event.clientY > box.bottom;
        };
        let pressedBackdrop = false;
        panel.addEventListener('keydown', (event) => {
            if (event.key !== 'Escape' || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
            const target = event.target;
            const tag = target?.tagName;
            if (tag === 'INPUT' && !['checkbox', 'radio', 'button', 'submit', 'reset', 'range', 'color'].includes(target.type)) {
                event.preventDefault();
                event.stopPropagation();
                if (target.id === 'ytkit-search' && target.value) {
                    target.value = '';
                    if (typeof _panelSearchUpdater === 'function') _panelSearchUpdater('');
                } else {
                    target.blur?.();
                }
            } else if (tag === 'TEXTAREA') {
                event.preventDefault();
                event.stopPropagation();
                target.blur?.();
            }
        });
        panel.addEventListener('pointerdown', (event) => { pressedBackdrop = isOnBackdrop(event); });
        panel.addEventListener('click', (event) => {
            if (pressedBackdrop && isOnBackdrop(event)) setSettingsPanelOpen(false);
        });
        const _rtlLocales = new Set(['ar', 'he', 'fa', 'ur']);
        panel.dir = _rtlLocales.has(panelLanguage()) ? 'rtl' : 'ltr';

        // Header
        const header = document.createElement('header');
        header.className = 'ytkit-header';

        const brand = document.createElement('div');
        brand.className = 'ytkit-brand';

        const brandMark = document.createElement('div');
        brandMark.className = 'ytkit-brand-mark';
        brandMark.setAttribute('aria-hidden', 'true');
        brandMark.appendChild(createBrandImage('ytkit-brand-image'));

        const title = document.createElement('h1');
        title.className = 'ytkit-title';
        title.id = 'ytkit-panel-title';
        title.textContent = t('panelTitle', 'Settings');

        const eyebrow = document.createElement('div');
        eyebrow.className = 'ytkit-eyebrow';
        eyebrow.textContent = BRAND.name;

        const brandIntro = document.createElement('p');
        brandIntro.className = 'ytkit-brand-intro';
        brandIntro.textContent = t('panelIntro', 'Control YouTube from a focused professional command surface.');

        const brandBadges = document.createElement('div');
        brandBadges.className = 'ytkit-brand-badges';
        [
            `v${YTKIT_VERSION}`,
            t('panelLiveApplyBadge', 'Live apply')
        ].forEach((label) => {
            const badge = document.createElement('span');
            badge.className = 'ytkit-badge';
            badge.textContent = label;
            brandBadges.appendChild(badge);
        });

        const brandCopy = document.createElement('div');
        brandCopy.className = 'ytkit-brand-copy';
        const brandLockup = document.createElement('div');
        brandLockup.className = 'ytkit-brand-lockup';
        brandLockup.appendChild(eyebrow);
        brandLockup.appendChild(title);
        brandCopy.appendChild(brandLockup);
        brandCopy.appendChild(brandIntro);
        brandCopy.appendChild(brandBadges);

        brand.appendChild(brandMark);
        brand.appendChild(brandCopy);

        const closeBtn = document.createElement('button');
        closeBtn.className = 'ytkit-close';
        closeBtn.type = 'button';
        closeBtn.title = t('panelCloseTitle', 'Close settings');
        closeBtn.setAttribute('aria-label', t('panelCloseAria', 'Close settings'));
        closeBtn.appendChild(ICONS.close());
        closeBtn.onclick = () => setSettingsPanelOpen(false);

        const headerActions = document.createElement('div');
        headerActions.className = 'ytkit-header-actions';
        const liveBadge = document.createElement('span');
        liveBadge.className = 'ytkit-header-live';
        liveBadge.setAttribute('aria-label', t('panelLiveApplyBadge', 'Live apply'));
        const liveDot = document.createElement('span');
        liveDot.className = 'ytkit-header-live-dot';
        liveDot.setAttribute('aria-hidden', 'true');
        const liveCopy = document.createElement('span');
        liveCopy.textContent = t('panelLiveApplyBadge', 'Live apply');
        // A status, not a control. It used to end in a switch that was always
        // on and did nothing when clicked.
        liveBadge.appendChild(liveDot);
        liveBadge.appendChild(liveCopy);
        headerActions.appendChild(liveBadge);
        headerActions.appendChild(closeBtn);

        header.appendChild(brand);
        header.appendChild(headerActions);

        // Body
        const body = document.createElement('div');
        body.className = 'ytkit-body';

        // Sidebar
        const sidebar = document.createElement('nav');
        sidebar.className = 'ytkit-sidebar';
        sidebar.setAttribute('aria-label', t('panelSidebarAria', 'Settings categories'));

        const sidebarTop = document.createElement('div');
        sidebarTop.className = 'ytkit-sidebar-top';

        // v3.17.0: removed the "Workspace / Home controls" summary card
        // from the sidebar — the kicker, title, copy, 3 stat counters,
        // and "Live apply" footnote were wasting vertical space that's
        // better spent on the feature toggle list.

        // Search box
        const searchContainer = document.createElement('div');
        searchContainer.className = 'ytkit-search-container';
        const searchInput = document.createElement('input');
        searchInput.type = 'search';
        searchInput.className = 'ytkit-search-input';
        searchInput.placeholder = t('panelSearchPlaceholder', 'Search settings, pages, controls…');
        searchInput.id = 'ytkit-search';
        searchInput.name = 'settingsSearch';
        searchInput.autocomplete = 'off';
        searchInput.spellcheck = false;
        searchInput.setAttribute('enterkeyhint', 'search');
        searchInput.setAttribute('aria-label', t('panelSearchAria', 'Search settings by name, page, category, or control type'));
        const searchIcon = ICONS.search();
        searchIcon.setAttribute('class', 'ytkit-search-icon');
        searchIcon.setAttribute('aria-hidden', 'true');
        const searchActions = document.createElement('div');
        searchActions.className = 'ytkit-search-actions';
        const searchClearBtn = document.createElement('button');
        searchClearBtn.type = 'button';
        searchClearBtn.className = 'ytkit-search-clear';
        searchClearBtn.id = 'ytkit-search-clear';
        searchClearBtn.hidden = true;
        searchClearBtn.title = t('panelSearchClearTitle', 'Clear search');
        searchClearBtn.setAttribute('aria-label', t('panelSearchClearAria', 'Clear settings search'));
        searchClearBtn.appendChild(ICONS.close());
        // The count is the only feedback that filtering happened. Without a
        // live region a screen-reader user types and hears nothing while the
        // list visibly shrinks. The comment search already does this; the
        // settings search was the outlier.
        searchContainer.appendChild(searchIcon);
        searchContainer.appendChild(searchInput);
        // "Changed" toggle. A real button with aria-pressed rather than a
        // checkbox, because it behaves like the filter chips beside it and the
        // panel ships no keyboard shortcuts to reach a hidden control.
        const changedBtn = document.createElement('button');
        changedBtn.type = 'button';
        changedBtn.className = 'ytkit-search-changed';
        changedBtn.id = 'ytkit-search-changed';
        changedBtn.textContent = t('settingsChangedFilter', 'Changed');
        changedBtn.title = t('settingsChangedFilterTitle', 'Show only settings you have changed from their defaults');
        // Paint from the live state, not from 'off'. _changedOnly outlives the
        // panel, so a rebuild after an SPA navigation would otherwise show an
        // unpressed button over a filtered list.
        changedBtn.setAttribute('aria-pressed', _changedOnly ? 'true' : 'false');
        changedBtn.classList.toggle('is-active', _changedOnly);
        changedBtn.addEventListener('click', () => {
            setChangedOnly(!_changedOnly, panel);
            if (_changedOnly && _newOnly) setNewOnly(false, panel);
            refreshChangedFilterView();
        });
        const newBtn = document.createElement('button');
        newBtn.type = 'button';
        newBtn.className = 'ytkit-search-changed';
        newBtn.id = 'ytkit-search-new';
        newBtn.title = t('settingsNewFilterTitle', 'Show only settings added since you last looked');
        newBtn.hidden = true;
        newBtn.addEventListener('click', () => {
            setNewOnly(!_newOnly, panel);
            if (_newOnly && _changedOnly) setChangedOnly(false, panel);
            refreshChangedFilterView();
        });
        searchActions.appendChild(newBtn);
        searchActions.appendChild(changedBtn);
        searchActions.appendChild(searchClearBtn);
        appendSettingsSearchStatus(document, searchActions, t);
        searchContainer.appendChild(searchActions);
        // The filters sit on top of the box, and how much of it they take
        // depends on the language and on which of them are showing. Typed text
        // stops short of them instead of running underneath.
        if (typeof ResizeObserver === 'function') {
            new ResizeObserver(([entry]) => {
                const width = Math.ceil(entry.contentRect.width);
                if (width) searchContainer.style.setProperty('--ytkit-search-room', `${width + 16}px`);
            }).observe(searchActions);
        }
        searchContainer.classList.add('ytkit-command-search');
        header.insertBefore(searchContainer, headerActions);

        const searchHint = document.createElement('p');
        searchHint.className = 'ytkit-search-hint';
        searchHint.textContent = t('panelSearchHint', 'Search by name, page, category, control type, or description.');
        searchHint.hidden = true;
        sidebarTop.appendChild(searchHint);
        sidebar.appendChild(sidebarTop);

        const navList = document.createElement('div');
        navList.className = 'ytkit-nav-list';
        navList.setAttribute('role', 'tablist');
        navList.setAttribute('aria-orientation', 'vertical');
        navList.setAttribute('aria-label', t('panelSidebarAria', 'Settings categories'));
        navList.addEventListener('keydown', (event) => {
            const current = event.target.closest('.ytkit-nav-btn');
            if (!current || !['ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return;
            const tabs = Array.from(navList.querySelectorAll('.ytkit-nav-btn'));
            const currentIndex = tabs.indexOf(current);
            if (currentIndex < 0 || tabs.length === 0) return;
            event.preventDefault();
            const forward = event.key === 'ArrowDown' || event.key === 'ArrowRight';
            const nextIndex = event.key === 'Home'
                ? 0
                : event.key === 'End'
                    ? tabs.length - 1
                    : (currentIndex + (forward ? 1 : -1) + tabs.length) % tabs.length;
            tabs[nextIndex].focus();
            tabs[nextIndex].click();
        });
        // Reordering, for everyone. Sits above the list and moves whichever
        // category is currently selected.
        // Injected here rather than in the shared surface system: this control
        // belongs to the settings panel and nothing else renders it. It carries
        // its own light lane, because the sidebar is one of the surfaces the
        // surface system repaints white.
        injectStyle(`
            #ytkit-settings-panel .ytkit-nav-reorder {
                display: flex;
                gap: 2px;
                padding: 0 0 6px;
                justify-content: flex-end;
            }
            /* Quiet until pointed at. As bordered, filled buttons they were the
               heaviest thing at the top of the sidebar, above the categories
               they move. */
            #ytkit-settings-panel .ytkit-nav-reorder-btn {
                min-width: 28px;
                min-height: 28px;
                padding: 0 6px;
                border-radius: 6px;
                border: 1px solid transparent;
                background: transparent;
                color: var(--ytkit-v3-muted, var(--ytkit-premium-text, #e8ecf4));
                font: 600 13px/1 Inter, system-ui, sans-serif;
                cursor: pointer;
            }
            #ytkit-settings-panel .ytkit-nav-reorder-btn:hover:not(:disabled) {
                border-color: var(--ytkit-v3-border, var(--ytkit-premium-border, rgba(255,255,255,0.14)));
                background: var(--ytkit-v3-hover, var(--ytkit-premium-hover, rgba(255,255,255,0.12)));
                color: var(--ytkit-v3-text, var(--ytkit-premium-text, #e8ecf4));
            }
            #ytkit-settings-panel .ytkit-nav-reorder-btn:disabled {
                opacity: 0.4;
                cursor: default;
            }
            html:not([dark]) #ytkit-settings-panel .ytkit-nav-reorder-btn {
                color: #334155;
            }
            html:not([dark]) #ytkit-settings-panel .ytkit-nav-reorder-btn:hover:not(:disabled) {
                border-color: rgba(15,23,42,0.18);
                background: rgba(15,23,42,0.06);
                color: #0f172a;
            }
            @media (forced-colors: active) {
                #ytkit-settings-panel .ytkit-nav-reorder-btn:focus-visible {
                    outline: 2px solid Highlight !important;
                    outline-offset: 2px !important;
                }
            }
            /* The changed filter and the per-card reset. Both carry an explicit
               light lane: the surface system repaints these surfaces white, and
               check-light-theme-lane fails a surface that paints text with no
               light rule. */
            #ytkit-settings-panel .ytkit-search-changed {
                min-height: 26px;
                padding: 0 10px;
                border-radius: 8px;
                border: 1px solid var(--ytkit-premium-border, rgba(255,255,255,0.16));
                background: var(--ytkit-premium-raised, rgba(255,255,255,0.06));
                color: var(--ytkit-premium-text, #e8ecf4);
                font: 600 11px/1 Inter, system-ui, sans-serif;
                letter-spacing: .02em;
                cursor: pointer;
            }
            #ytkit-settings-panel .ytkit-search-changed.is-active {
                background: color-mix(in srgb, var(--ytkit-v3-accent, #ff5a4f) 22%, transparent);
                border-color: var(--ytkit-v3-accent, #ff5a4f);
                color: var(--ytkit-premium-text, #fff);
            }
            html:not([dark]) #ytkit-settings-panel .ytkit-search-changed {
                border-color: rgba(15,23,42,0.18);
                background: rgba(15,23,42,0.04);
                color: #0f172a;
            }
            html:not([dark]) #ytkit-settings-panel .ytkit-search-changed.is-active {
                color: #0f172a;
            }
            #ytkit-settings-panel .ytkit-card-reset {
                display: none;
                position: absolute;
                /* Anchored to the first grid cell (the text column), not the card, so
                   the chip can never land on the control column's switch or select. */
                grid-column: 1 / 2;
                grid-row: 1 / 2;
                justify-self: end;
                align-self: start;
                top: 8px;
                inset-inline-end: 0;
                min-height: 22px;
                padding: 0 8px;
                border-radius: 6px;
                border: 1px solid var(--ytkit-premium-border, rgba(255,255,255,0.16));
                background: var(--ytkit-premium-raised, rgba(255,255,255,0.06));
                color: var(--ytkit-premium-text, #e8ecf4);
                font: 600 10px/1 Inter, system-ui, sans-serif;
                cursor: pointer;
            }
            #ytkit-settings-panel .ytkit-feature-card[data-changed="1"] { position: relative; }
            #ytkit-settings-panel .ytkit-feature-card[data-changed="1"] .ytkit-card-reset { display: inline-flex; align-items: center; }
            /* Room for the longest translated word, "Zurücksetzen" at 84px. */
            #ytkit-settings-panel .ytkit-feature-card[data-changed="1"] > .ytkit-feature-main { padding-inline-end: 94px; }
            html:not([dark]) #ytkit-settings-panel .ytkit-card-reset {
                border-color: rgba(15,23,42,0.18);
                background: rgba(15,23,42,0.04);
                color: #0f172a;
            }
            #ytkit-settings-panel .ytkit-feature-card.ytkit-deep-linked {
                outline: 2px solid var(--ytkit-v3-accent, #ff5a4f);
                outline-offset: 2px;
            }
            #ytkit-settings-panel .ytkit-nav-reorder-btn:focus-visible {
                box-shadow: var(--ytkit-premium-focus, 0 0 0 2px #0b1421, 0 0 0 4px rgba(255,90,79,0.75));
                outline: none;
            }
            html:not([dark]) #ytkit-settings-panel .ytkit-nav-reorder-btn {
                color: var(--ytkit-premium-text, #172335);
                background: var(--ytkit-premium-raised, #f3f6f9);
                border-color: var(--ytkit-premium-border, rgba(30,53,78,0.18));
            }
            @media (forced-colors: active) {
                #ytkit-settings-panel .ytkit-nav-reorder-btn {
                    background: Canvas;
                    color: CanvasText;
                    border: 1px solid CanvasText;
                }
            }
        `, 'ytkit-nav-reorder-styles', true);

        const reorderBar = document.createElement('div');
        reorderBar.className = 'ytkit-nav-reorder';
        reorderBar.setAttribute('role', 'group');
        reorderBar.setAttribute('aria-label', t('panelReorderAria', 'Reorder categories'));

        const makeReorderBtn = (direction, labelKey, fallback) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'ytkit-nav-reorder-btn';
            button.dataset.direction = String(direction);
            button.textContent = direction < 0 ? '↑' : '↓';
            button.setAttribute('aria-label', t(labelKey, fallback));
            button.title = t(labelKey, fallback);
            button.addEventListener('click', () => moveSelectedCategory(direction));
            reorderBar.appendChild(button);
            return button;
        };
        const moveUpBtn = makeReorderBtn(-1, 'panelReorderUp', 'Move the selected category up');
        const moveDownBtn = makeReorderBtn(1, 'panelReorderDown', 'Move the selected category down');

        function selectedNavBtn() {
            return navList.querySelector('.ytkit-nav-btn.active') || navList.querySelector('.ytkit-nav-btn');
        }

        function syncReorderButtons() {
            const tabs = Array.from(navList.querySelectorAll('.ytkit-nav-btn'));
            const index = tabs.indexOf(selectedNavBtn());
            moveUpBtn.disabled = index <= 0;
            moveDownBtn.disabled = index < 0 || index >= tabs.length - 1;
        }

        function moveSelectedCategory(direction) {
            const tabs = Array.from(navList.querySelectorAll('.ytkit-nav-btn'));
            const current = selectedNavBtn();
            const index = tabs.indexOf(current);
            const target = index + direction;
            if (index < 0 || target < 0 || target >= tabs.length) return false;
            if (direction < 0) tabs[target].before(current);
            else tabs[target].after(current);
            // The same write the drop handler makes, so the two paths cannot
            // disagree about what the order is.
            appState.settings.sidebarOrder = Array.from(navList.querySelectorAll('.ytkit-nav-btn'))
                .map((tab) => tab.dataset.tab);
            settingsManager.save(appState.settings);
            syncReorderButtons();
            // Keep the moved category under the cursor AND under focus, or the
            // next press moves whatever happens to be there now.
            current.focus();
            showToast?.(t('panelReorderMoved', 'Category moved.'), '#22c55e', { duration: 2 });
            return true;
        }

        navList.addEventListener('click', () => syncReorderButtons());
        navList.addEventListener('focusin', () => syncReorderButtons());

        sidebar.appendChild(reorderBar);
        sidebar.appendChild(navList);

        // Helper: create a sidebar nav button
        function makeNavBtn(cat, config, iconNode, countText, countTitle, extraClass) {
            const catId = cat.replace(/[^a-zA-Z0-9]+/g, '-').replace(/-+$/, '');
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'ytkit-nav-btn' + (extraClass || '');
            btn.dataset.tab = catId;
            btn.id = `ytkit-tab-${catId}`;
            btn.setAttribute('role', 'tab');
            btn.setAttribute('aria-controls', `ytkit-pane-${catId}`);
            btn.setAttribute('aria-selected', String((extraClass || '').includes('active')));
            btn.tabIndex = (extraClass || '').includes('active') ? 0 : -1;
            const categorySummary = CATEGORY_META[cat]?.summary || t('settingsCategorySummaryFallback', 'Category settings');
            btn.setAttribute('aria-label', t(
                'settingsCategoryAriaTpl',
                '{category}. {summary}'
            ).replace('{category}', () => categoryName(cat)).replace('{summary}', categorySummary));
            const iconWrap = document.createElement('span');
            iconWrap.className = 'ytkit-nav-icon';
            iconWrap.style.setProperty('--cat-color', config.color);
            iconWrap.appendChild(iconNode);
            btn.title = categorySummary || categoryName(cat);
            const copyWrap = document.createElement('span');
            copyWrap.className = 'ytkit-nav-copy';
            const labelSpan = document.createElement('span');
            labelSpan.className = 'ytkit-nav-label';
            labelSpan.textContent = categoryName(cat);
            const metaSpan = document.createElement('span');
            metaSpan.className = 'ytkit-nav-meta';
            metaSpan.textContent = categorySummary;
            const countSpan = document.createElement('span');
            countSpan.className = 'ytkit-nav-count';
            countSpan.textContent = countText;
            if (countTitle) countSpan.title = countTitle;
            const stateSpan = document.createElement('span');
            stateSpan.className = 'ytkit-nav-state';
            stateSpan.setAttribute('aria-hidden', 'true');
            const [enabledRaw, totalRaw] = String(countText).split('/').map((value) => Number(value));
            const navTone = Number.isFinite(enabledRaw) && Number.isFinite(totalRaw)
                ? (enabledRaw === 0 ? 'empty' : enabledRaw >= totalRaw ? 'complete' : 'partial')
                : 'partial';
            stateSpan.dataset.tone = navTone;
            const arrowSpan = document.createElement('span');
            arrowSpan.className = 'ytkit-nav-arrow';
            arrowSpan.appendChild(ICONS.chevronRight());
            copyWrap.appendChild(labelSpan);
            copyWrap.appendChild(metaSpan);
            btn.appendChild(iconWrap);
            btn.appendChild(copyWrap);
            btn.appendChild(countSpan);
            btn.appendChild(stateSpan);
            btn.appendChild(arrowSpan);
            return { btn, countSpan, catId };
        }

        // Helper: add drag-reorder support to a nav button
        function addDragReorder(btn, catId) {
            btn.draggable = true;
            btn.addEventListener('dragstart', (e) => {
                e.dataTransfer.setData('text/plain', catId);
                btn.classList.add('ytkit-dragging');
                e.dataTransfer.effectAllowed = 'move';
            });
            btn.addEventListener('dragend', () => btn.classList.remove('ytkit-dragging'));
            btn.addEventListener('dragover', (e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                const rect = btn.getBoundingClientRect();
                const midY = rect.top + rect.height / 2;
                btn.classList.toggle('ytkit-drag-above', e.clientY < midY);
                btn.classList.toggle('ytkit-drag-below', e.clientY >= midY);
            });
            btn.addEventListener('dragleave', () => {
                btn.classList.remove('ytkit-drag-above', 'ytkit-drag-below');
            });
            btn.addEventListener('drop', (e) => {
                e.preventDefault();
                btn.classList.remove('ytkit-drag-above', 'ytkit-drag-below');
                const draggedCatId = e.dataTransfer.getData('text/plain');
                const draggedBtn = navList.querySelector('.ytkit-nav-btn[data-tab="' + draggedCatId + '"]');
                if (!draggedBtn || draggedBtn === btn) return;
                const rect = btn.getBoundingClientRect();
                const midY = rect.top + rect.height / 2;
                if (e.clientY < midY) btn.before(draggedBtn);
                else btn.after(draggedBtn);
                const newOrder = Array.from(navList.querySelectorAll('.ytkit-nav-btn')).map(b => b.dataset.tab);
                appState.settings.sidebarOrder = newOrder;
                settingsManager.save(appState.settings);
                syncReorderButtons();
            });
        }

        // Video Hider owns three stores that live outside the settings bag —
        // hidden videos, allowed videos, blocked channels. No feature card in
        // the Content grid can remove an entry that was hidden earlier, so the
        // dedicated pane below is the only surface that can. It has existed
        // since v3.0.0 but was never mounted, which is why the Manage action on
        // the hide/block toasts landed on a tab that did not exist.
        const VIDEO_HIDER_PANE_CATEGORY = 'Video Hider';

        function getVideoHiderListCounts() {
            const feature = getFeatureById('hideVideosFromHome');
            return {
                hidden: feature?._getHiddenVideos?.()?.length || 0,
                allowed: feature?._getAllowedVideos?.()?.length || 0,
                channels: appState.settings.hideVideosChannelAllowlist === true
                    ? (feature?._getAllowedChannels?.()?.length || 0)
                    : (feature?._getBlockedChannels?.()?.length || 0)
            };
        }

        // Every other nav count is derived from the feature cards inside its
        // pane. This one has no cards, so it carries its own refresher and the
        // generic count pass skips it.
        function applyVideoHiderNavCopy(btn, countSpan) {
            const feature = getFeatureById('hideVideosFromHome');
            const label = getFeatureName(feature) || VIDEO_HIDER_PANE_CATEGORY;
            const summary = getFeatureDescription(feature) || t('videoHiderPaneDescription', '');
            const labelSpan = btn.querySelector('.ytkit-nav-label');
            if (labelSpan) labelSpan.textContent = label;
            const metaSpan = btn.querySelector('.ytkit-nav-meta');
            if (metaSpan) metaSpan.textContent = summary;
            btn.title = summary;
            // Joined rather than interpolated at the sink: the UI-copy gate
            // reads any template literal assigned to an `ariaLabel` binding as
            // new hardcoded copy, and both halves here are already localized.
            const navAria = [label, summary].filter(Boolean).join('. ');
            btn.setAttribute('aria-label', navAria);
            const stateSpan = btn.querySelector('.ytkit-nav-state');
            btn._ytkitRefreshCount = () => {
                const counts = getVideoHiderListCounts();
                const total = counts.hidden + counts.allowed + counts.channels;
                if (countSpan) {
                    countSpan.textContent = String(total);
                    countSpan.classList.remove('is-match');
                }
                if (stateSpan) stateSpan.dataset.tone = total === 0 ? 'empty' : 'partial';
            };
            btn._ytkitRefreshCount();
        }

        categoryOrder.forEach((cat, index) => {
            // Insert group label before first category of each group
            if (categoryGroupLabels[cat]) {
                const groupLabel = document.createElement('div');
                groupLabel.className = 'ytkit-nav-group-label';
                groupLabel.textContent = categoryGroupLabels[cat];
                if (index > 0) groupLabel.style.marginTop = '6px';
                navList.appendChild(groupLabel);
            }



            const categoryFeatures = featuresByCategory[cat];
            if (!categoryFeatures || categoryFeatures.length === 0) return;

            const config = CATEGORY_CONFIG[cat] || { icon: 'settings', color: '#60a5fa' };
            const topLevelCategoryFeatures = categoryFeatures.filter((feature) => !feature.isSubFeature);
            const enabledCount = countEnabledToggleFeatures(topLevelCategoryFeatures);
            const totalCount = topLevelCategoryFeatures.length;
            const { btn, catId } = makeNavBtn(
                cat,
                config,
                (ICONS[config.icon] || ICONS.settings)(),
                t('settingsCategoryFractionTpl', '{enabled}/{total}')
                    .replace('{enabled}', enabledCount)
                    .replace('{total}', totalCount),
                '',
                index === 0 ? ' active' : ''
            );
            btn.dataset.totalCount = String(totalCount);
            addDragReorder(btn, catId);
            navList.appendChild(btn);

            if (cat === 'Content') {
                // Passing the English category name keeps the tab id stable at
                // "Video-Hider" in every locale — the hide/block toasts and
                // _showManager() target that id directly. The visible label is
                // localized by applyVideoHiderNavCopy.
                const videoHiderNav = makeNavBtn(
                    VIDEO_HIDER_PANE_CATEGORY,
                    config,
                    (ICONS['eye-off'] || ICONS.settings)(),
                    '0',
                    '',
                    ''
                );
                applyVideoHiderNavCopy(videoHiderNav.btn, videoHiderNav.countSpan);
                addDragReorder(videoHiderNav.btn, videoHiderNav.catId);
                navList.appendChild(videoHiderNav.btn);
            }
        });

        // Apply saved sidebar order
        const savedOrder = Array.isArray(appState.settings.sidebarOrder) && appState.settings.sidebarOrder.length > 0
            ? appState.settings.sidebarOrder
            : storageReadJSON(LEGACY_STORAGE_KEYS.sidebarOrder, null);
        if (savedOrder && Array.isArray(savedOrder)) {
            const navBtns = Array.from(navList.querySelectorAll('.ytkit-nav-btn'));
            const groupLabels = Array.from(navList.querySelectorAll('.ytkit-nav-group-label'));
            // Remove group labels (order is now user-controlled)
            groupLabels.forEach(gl => gl.remove());
            // Reorder buttons
            const btnMap = {};
            navBtns.forEach(b => { btnMap[b.dataset.tab] = b; });
            savedOrder.forEach(catId => {
                if (btnMap[catId]) navList.appendChild(btnMap[catId]);
            });
            // Append any new categories not in saved order
            navBtns.forEach(b => {
                if (!savedOrder.includes(b.dataset.tab)) navList.appendChild(b);
            });
        }

        // Content
        const content = document.createElement('div');
        content.className = 'ytkit-content';

        const searchState = document.createElement('section');
        searchState.className = 'ytkit-search-state';
        searchState.id = 'ytkit-search-state';
        searchState.hidden = true;
        searchState.setAttribute('aria-live', 'polite');

        const searchStateBadge = document.createElement('span');
        searchStateBadge.className = 'ytkit-search-state-badge';
        searchStateBadge.textContent = t('panelSearchStateBadge', 'Search');

        const searchStateTitle = document.createElement('h2');
        searchStateTitle.className = 'ytkit-search-state-title';
        searchStateTitle.id = 'ytkit-search-state-title';
        searchStateTitle.textContent = t('panelSearchStateTitle', 'Search across all settings');

        const searchStateCopy = document.createElement('p');
        searchStateCopy.className = 'ytkit-search-state-copy';
        searchStateCopy.id = 'ytkit-search-state-copy';
        searchStateCopy.textContent = t('panelSearchStateCopy', 'Type a control, page, or category to narrow the menu instantly.');

        const searchStateActions = document.createElement('div');
        searchStateActions.className = 'ytkit-search-state-actions';
        const searchStateClear = document.createElement('button');
        searchStateClear.type = 'button';
        searchStateClear.className = 'ytkit-reset-group-btn';
        searchStateClear.id = 'ytkit-search-state-clear';
        searchStateClear.textContent = t('panelSearchStateClear', 'Clear search');
        searchStateActions.appendChild(searchStateClear);

        searchState.appendChild(searchStateBadge);
        searchState.appendChild(searchStateTitle);
        searchState.appendChild(searchStateCopy);
        searchState.appendChild(searchStateActions);
        content.appendChild(searchState);

        // Results stay in their categories, so the likeliest ones are named
        // here. Outside the live region, which would read every one aloud.
        const searchBest = document.createElement('div');
        searchBest.className = 'ytkit-search-best';
        searchBest.id = 'ytkit-search-best';
        searchBest.hidden = true;
        searchBest.setAttribute('role', 'group');
        searchBest.setAttribute('aria-labelledby', 'ytkit-search-best-label');
        const searchBestLabel = document.createElement('span');
        searchBestLabel.className = 'ytkit-search-best-label';
        searchBestLabel.id = 'ytkit-search-best-label';
        searchBestLabel.textContent = t('panelSearchBest', 'Best matches');
        searchBest.appendChild(searchBestLabel);
        content.appendChild(searchBest);

        //  Video Hider Custom Pane
        function buildVideoHiderPane(config) {
            const videoHiderFeature = getFeatureById('hideVideosFromHome');
            const pane = document.createElement('section');
            pane.id = 'ytkit-pane-Video-Hider';
            pane.className = 'ytkit-pane ytkit-vh-pane';

            // Pane header
            const paneHeader = document.createElement('div');
            paneHeader.className = 'ytkit-pane-header';
            const paneLead = document.createElement('div');
            paneLead.className = 'ytkit-pane-lead';
            const paneIcon = document.createElement('span');
            paneIcon.className = 'ytkit-pane-icon';
            paneIcon.style.setProperty('--cat-color', config.color);
            paneIcon.setAttribute('aria-hidden', 'true');
            paneIcon.appendChild((ICONS['eye-off'] || ICONS.settings)());
            const paneTitle = document.createElement('div');
            paneTitle.className = 'ytkit-pane-title';
            const paneEyebrow = document.createElement('span');
            paneEyebrow.className = 'ytkit-pane-eyebrow';
            paneEyebrow.textContent = t('settingsPanelContentControls', 'Content Controls');
            const paneTitleH2 = document.createElement('h2');
            paneTitleH2.textContent = t('feature_hideVideosFromHome_name', 'Video Hider');
            const paneDescription = document.createElement('p');
            paneDescription.className = 'ytkit-pane-description';
            paneDescription.textContent = t(
                'videoHiderPaneDescription',
                'Review hidden videos, manage channel lists, and tune automatic filters without leaving the page.'
            );
            const paneMeta = document.createElement('div');
            paneMeta.className = 'ytkit-pane-meta';
            const paneStateChip = document.createElement('span');
            paneStateChip.className = 'ytkit-pane-chip ytkit-vh-status-chip';
            const paneHiddenChip = document.createElement('span');
            paneHiddenChip.className = 'ytkit-vh-summary-card__value';
            const paneAllowedChip = document.createElement('span');
            paneAllowedChip.className = 'ytkit-vh-summary-card__value';
            const paneChannelsChip = document.createElement('span');
            paneChannelsChip.className = 'ytkit-vh-summary-card__value';
            paneTitle.appendChild(paneEyebrow);
            paneTitle.appendChild(paneTitleH2);
            paneTitle.appendChild(paneDescription);
            paneMeta.appendChild(paneStateChip);
            paneTitle.appendChild(paneMeta);
            paneLead.appendChild(paneIcon);
            paneLead.appendChild(paneTitle);

            const paneSummary = document.createElement('div');
            paneSummary.className = 'ytkit-vh-summary';
            paneSummary.setAttribute('role', 'list');
            const createPaneSummaryCard = (kind, iconName, labelText, valueNode) => {
                const card = document.createElement('div');
                card.className = 'ytkit-vh-summary-card';
                card.dataset.kind = kind;
                card.setAttribute('role', 'listitem');
                const icon = document.createElement('span');
                icon.className = 'ytkit-vh-summary-card__icon';
                icon.setAttribute('aria-hidden', 'true');
                icon.appendChild((ICONS[iconName] || ICONS.settings)());
                const copy = document.createElement('span');
                copy.className = 'ytkit-vh-summary-card__copy';
                const label = document.createElement('span');
                label.className = 'ytkit-vh-summary-card__label';
                label.textContent = labelText;
                copy.appendChild(valueNode);
                copy.appendChild(label);
                card.appendChild(icon);
                card.appendChild(copy);
                paneSummary.appendChild(card);
                return label;
            };
            createPaneSummaryCard(
                'hidden',
                'eye-off',
                t('videoHiderHiddenVideosTab', 'Hidden Videos'),
                paneHiddenChip
            );
            createPaneSummaryCard(
                'allowed',
                'check',
                t('videoHiderAllowedVideosTab', 'Allowed Videos'),
                paneAllowedChip
            );
            const paneChannelsLabel = createPaneSummaryCard(
                'channels',
                'lock',
                t('videoHiderBlockedChannelsTab', 'Blocked Channels'),
                paneChannelsChip
            );

            // Enable toggle
            const toggleLabel = document.createElement('label');
            toggleLabel.className = 'ytkit-toggle-all';
            const toggleText = document.createElement('span');
            toggleText.textContent = t('settingsInsightsEnabled', 'Enabled');
            const toggleSwitch = document.createElement('div');
            toggleSwitch.className = 'ytkit-switch' + (appState.settings.hideVideosFromHome ? ' active' : '');
            const toggleInput = document.createElement('input');
            toggleInput.type = 'checkbox';
            // Keep this pane control distinct from the generic feature card
            // toggle, which uses the setting-derived id.
            toggleInput.id = 'ytkit-video-hider-enabled';
            toggleInput.name = 'hideVideosFromHome';
            toggleInput.setAttribute('aria-label', t('videoHiderEnableAria', 'Enable Video Hider'));
            toggleInput.checked = appState.settings.hideVideosFromHome;
            const reconcileVideoHiderSetting = (nextSettings, source) => {
                if (typeof applyExternalSettingsUpdate === 'function') {
                    applyExternalSettingsUpdate({ source, nextSettings });
                    return;
                }
                appState.settings = nextSettings;
                if (nextSettings.hideVideosFromHome) safeInitFeature(videoHiderFeature, source);
                else safeDestroyFeature(videoHiderFeature, source);
            };
            const syncVideoHiderToggle = () => {
                const isEnabled = appState.settings.hideVideosFromHome === true;
                toggleInput.checked = isEnabled;
                toggleSwitch.classList.toggle('active', isEnabled);
                updateVideoHiderMeta();
            };
            toggleInput.onchange = async () => {
                const previousSettings = { ...appState.settings };
                const nextSettings = {
                    ...previousSettings,
                    hideVideosFromHome: toggleInput.checked
                };
                try {
                    const saveResult = settingsManager.save(nextSettings);
                    // Replace the settings object before the async storage
                    // echo arrives so feature lifecycle and UI use one path.
                    reconcileVideoHiderSetting(nextSettings, 'video-hider-pane');
                    const result = await saveResult;
                    if (result?.ok === false) {
                        reconcileVideoHiderSetting(result.settings || previousSettings, 'video-hider-pane-rollback');
                    }
                } catch (error) {
                    DebugManager?.log?.('Settings', `Video Hider setting update failed: ${error?.message || 'unknown error'}`);
                    reconcileVideoHiderSetting(previousSettings, 'video-hider-pane-rollback');
                }
                syncVideoHiderToggle();
                updateAllToggleStates();
            };
            const toggleTrack = document.createElement('span');
            toggleTrack.className = 'ytkit-switch-track';
            const toggleThumb = document.createElement('span');
            toggleThumb.className = 'ytkit-switch-thumb';
            toggleTrack.appendChild(toggleThumb);
            toggleSwitch.appendChild(toggleInput);
            toggleSwitch.appendChild(toggleTrack);
            toggleLabel.appendChild(toggleText);
            toggleLabel.appendChild(toggleSwitch);
            const paneActions = document.createElement('div');
            paneActions.className = 'ytkit-pane-actions';
            paneActions.appendChild(toggleLabel);
            paneHeader.appendChild(paneLead);
            paneHeader.appendChild(paneActions);
            pane.appendChild(paneHeader);
            pane.appendChild(paneSummary);

            // Tab navigation
            const tabNav = document.createElement('div');
            tabNav.className = 'ytkit-vh-tabs';
            tabNav.style.setProperty('--ytkit-vh-accent', config.color);
            tabNav.setAttribute('role', 'tablist');
            tabNav.setAttribute('aria-label', t('videoHiderTabsAria', 'Video Hider Sections'));
            const tabContent = document.createElement('div');
            tabContent.id = 'ytkit-vh-content';
            tabContent.setAttribute('role', 'tabpanel');
            tabContent.setAttribute('aria-live', 'polite');
            tabContent.tabIndex = -1;
            const tabs = [
                { id: 'videos', label: t('videoHiderHiddenVideosTab', 'Hidden Videos') },
                { id: 'allowed', label: t('videoHiderAllowedVideosTab', 'Allowed Videos') },
                { id: 'channels', label: t('videoHiderBlockedChannelsTab', 'Blocked Channels') },
                { id: 'keywords', label: t('videoHiderKeywordRulesTab', 'Keyword Rules') },
                { id: 'settings', label: t('videoHiderFiltersLimitsTab', 'Filters & Limits') }
            ];
            const tabButtons = new Map();
            let activeTabId = tabs[0].id;

            // The hidden and allowed lists hold up to 50,000 ids and each
            // entry here is a thumbnail card. Building all of them froze the
            // panel long before that, so the newest come first, a page at a
            // time. The count shown survives the re-render after an action.
            const VIDEO_LIST_PAGE_SIZE = 60;
            const videoListShown = { videos: VIDEO_LIST_PAGE_SIZE, allowed: VIDEO_LIST_PAGE_SIZE };
            const appendPagedVideoCards = (ids, key, renderCard) => {
                const newestFirst = ids.slice().reverse();
                let shown = Math.min(newestFirst.length, videoListShown[key] || VIDEO_LIST_PAGE_SIZE);
                newestFirst.slice(0, shown).forEach(renderCard);
                if (shown >= newestFirst.length) return null;
                const moreBtn = document.createElement('button');
                moreBtn.type = 'button';
                moreBtn.className = 'ytkit-vh-clear-btn ytkit-vh-more-btn';
                const label = () => t('videoHiderShowMoreTpl', 'Show More ({shown} of {total} shown)')
                    .replace('{shown}', () => shown.toLocaleString(globalThis.YTKitCore?.formatLocale?.()))
                    .replace('{total}', () => newestFirst.length.toLocaleString(globalThis.YTKitCore?.formatLocale?.()));
                moreBtn.textContent = label();
                moreBtn.onclick = () => {
                    const next = Math.min(newestFirst.length, shown + VIDEO_LIST_PAGE_SIZE);
                    newestFirst.slice(shown, next).forEach(renderCard);
                    shown = next;
                    videoListShown[key] = shown;
                    if (shown >= newestFirst.length) moreBtn.remove();
                    else moreBtn.textContent = label();
                };
                return moreBtn;
            };

            // Channel Allowlist mode swaps which list the channels tab manages.
            // This pane always showed the blocklist, so in allowlist mode it
            // listed, counted and cleared the wrong channels. Same helpers as
            // the ytkit.js fallback pane.
            const isChannelAllowlistMode = () => appState.settings.hideVideosChannelAllowlist === true;
            const getManagedChannels = () => isChannelAllowlistMode()
                ? (videoHiderFeature?._getAllowedChannels?.() || [])
                : (videoHiderFeature?._getBlockedChannels?.() || []);
            const setManagedChannels = channels => {
                if (isChannelAllowlistMode()) videoHiderFeature?._setAllowedChannels?.(channels);
                else videoHiderFeature?._setBlockedChannels?.(channels);
            };
            const removeManagedChannel = channel => isChannelAllowlistMode()
                ? (videoHiderFeature?._removeAllowedChannel?.(channel) || [])
                : (videoHiderFeature?._removeBlockedChannel?.(channel) || []);
            const getChannelModeLabel = () => isChannelAllowlistMode()
                ? t('videoHiderAllowedChannelsTab', 'Allowed Channels')
                : t('videoHiderBlockedChannelsTab', 'Blocked Channels');

            // The lists come from the feature when its module loaded, else
            // straight from storage, so a missing module costs the editing
            // controls rather than the saved lists or the whole panel.
            const readVideoList = (method, storageKey) => {
                if (typeof videoHiderFeature?.[method] === 'function') return videoHiderFeature[method]() || [];
                const stored = storageRead(storageKey, []);
                return Array.isArray(stored) ? stored : [];
            };
            const getHiddenVideoList = () => readVideoList('_getHiddenVideos', STORAGE_KEYS.hiddenVideos);
            const getAllowedVideoList = () => readVideoList('_getAllowedVideos', STORAGE_KEYS.allowedVideos);
            const canEditVideoLists = () => typeof videoHiderFeature?._setHiddenVideos === 'function'
                && typeof videoHiderFeature?._setAllowedVideos === 'function';

            function getVideoCount() {
                return getHiddenVideoList().length;
            }

            function getChannelCount() {
                return getManagedChannels().length;
            }

            function getAllowedCount() {
                return getAllowedVideoList().length;
            }

            // Per-field title and channel rules from a BlockTube or ChannelSieve
            // import. Undo Import or an older backup were the only ways to
            // drop one, and nothing listed them.
            const getImportedFilterRules = () => {
                const stored = StorageManager.get(STORAGE_KEYS.importedFilterRules, []);
                const sanitize = globalThis.YTKitCore?.persistedDomains?.sanitizeImportedFilterRules;
                if (typeof sanitize === 'function') return sanitize(stored);
                return Array.isArray(stored) ? stored : [];
            };
            const importedFilterRuleKey = rule => [rule.field, rule.kind, rule.pattern, rule.flags || ''].join('|');

            // Saves the sanitized list, so a remove also drops rows the
            // sanitizer already ignored.
            async function saveImportedFilterRules(rules) {
                const key = STORAGE_KEYS.importedFilterRules;
                const previous = StorageManager.get(key, []);
                const result = await StorageManager.setSync(key, rules);
                if (result?.ok === false) {
                    // setSync updates the cache and remembers the echo before
                    // it writes, so a failed write has to put both back or the
                    // list reads as changed while the disk still has the rule.
                    StorageManager.syncFromExternal?.(key, previous);
                    StorageManager.consumeLocalEcho?.(key, rules);
                    if (activeTabId === 'keywords') renderTabContent('keywords');
                    showToast(t('videoHiderImportedRulesSaveFailed', 'That change wasn\'t saved. Try again.'), '#f59e0b', { duration: 4, tone: 'warning' });
                    return false;
                }
                videoHiderFeature?._restoreRemovedVideoNodes?.();
                // The same path an import takes, so Video Hider recompiles its
                // matchers and refilters the page now, not on the next reload.
                if (typeof handleExternalStorageChanges === 'function') {
                    handleExternalStorageChanges({ [key]: { newValue: rules } }, 'video-hider-imported-rules', { forceApplyLocal: true });
                } else {
                    videoHiderFeature?._setImportedFilterRulesCache?.(rules);
                    videoHiderFeature?._processAllVideos?.();
                }
                if (activeTabId === 'keywords') renderTabContent('keywords');
                else updateVideoHiderMeta();
                return true;
            }

            function createImportedFilterRulesSection() {
                const rules = getImportedFilterRules();
                const section = createVideoHiderSection(
                    t('videoHiderImportedRulesTitle', 'Imported Title and Channel Rules'),
                    rules.length
                        ? t('videoHiderImportedRulesCopy', 'Rules from a BlockTube or ChannelSieve import. Each one checks only the title or only the channel name.')
                        : t('videoHiderImportedRulesEmpty', 'Title and channel rules from a BlockTube or ChannelSieve import show up here.')
                );
                section.classList.add('ytkit-vh-imported-rules');
                if (!rules.length) return section;
                const list = document.createElement('div');
                list.className = 'ytkit-vh-stack';
                const sourceNames = { blocktube: 'BlockTube', channelsieve: 'ChannelSieve' };
                rules.forEach(rule => {
                    const shown = rule.kind === 'regex' ? `/${rule.pattern}/${rule.flags || ''}` : rule.pattern;
                    const item = document.createElement('article');
                    item.className = 'ytkit-vh-card ytkit-vh-card--rule';
                    item.dataset.ruleField = rule.field;
                    item.dataset.ruleKind = rule.kind;
                    const info = document.createElement('div');
                    info.className = 'ytkit-vh-item-main';
                    const label = document.createElement('div');
                    label.className = 'ytkit-vh-item-label';
                    label.textContent = rule.field === 'channel'
                        ? t('videoHiderImportedRuleChannelField', 'Channel rule')
                        : t('videoHiderImportedRuleTitleField', 'Title rule');
                    const pattern = document.createElement('div');
                    pattern.className = 'ytkit-vh-item-title';
                    pattern.setAttribute('translate', 'no');
                    pattern.textContent = shown;
                    const meta = document.createElement('div');
                    meta.className = 'ytkit-vh-item-meta';
                    meta.textContent = [
                        rule.kind === 'regex'
                            ? t('videoHiderImportedRuleRegex', 'Regex')
                            : t('videoHiderImportedRuleKeyword', 'Keyword'),
                        sourceNames[rule.source] || sourceNames.blocktube
                    ].join(' / ');
                    const actions = document.createElement('div');
                    actions.className = 'ytkit-vh-item-actions';
                    const removeBtn = document.createElement('button');
                    removeBtn.type = 'button';
                    removeBtn.className = 'ytkit-vh-list-btn';
                    removeBtn.textContent = t('videoHiderImportedRuleRemove', 'Remove');
                    removeBtn.setAttribute('aria-label', t('videoHiderImportedRuleRemoveAriaTpl', 'Remove rule {rule}').replace('{rule}', () => shown));
                    removeBtn.onclick = async () => {
                        const buttonsBefore = Array.from(list.querySelectorAll('.ytkit-vh-list-btn'));
                        const removedIdx = buttonsBefore.indexOf(removeBtn);
                        const target = importedFilterRuleKey(rule);
                        const ok = await saveImportedFilterRules(getImportedFilterRules().filter(entry => importedFilterRuleKey(entry) !== target));
                        if (ok) {
                            const remaining = Array.from(pane.querySelectorAll('.ytkit-vh-imported-rules .ytkit-vh-list-btn'));
                            const nextFocus = remaining[Math.min(removedIdx, remaining.length - 1)]
                                || pane.querySelector('.ytkit-vh-imported-rules .ytkit-vh-clear-btn')
                                || pane.querySelector('.ytkit-vh-tab.is-active');
                            try { nextFocus?.focus?.({ preventScroll: true }); } catch (_) { /* reason: focus restore is best-effort */ }
                        }
                        return ok;
                    };
                    info.appendChild(label);
                    info.appendChild(pattern);
                    info.appendChild(meta);
                    actions.appendChild(removeBtn);
                    info.appendChild(actions);
                    item.appendChild(info);
                    list.appendChild(item);
                });
                section.appendChild(list);
                const clearBtn = document.createElement('button');
                clearBtn.type = 'button';
                clearBtn.className = 'ytkit-vh-clear-btn';
                clearBtn.textContent = t('videoHiderImportedRulesClearTpl', 'Clear Imported Rules ({count})').replace('{count}', String(rules.length));
                clearBtn.onclick = async () => {
                    const backup = getImportedFilterRules();
                    if (!backup.length || !await saveImportedFilterRules([])) return;
                    showToast(t('videoHiderImportedRulesClearedTpl', 'Cleared imported rules ({count})').replace('{count}', String(backup.length)), '#6b7280', {
                        duration: 5,
                        tone: 'neutral',
                        action: {
                            text: t('toastActionUndo', 'Undo'),
                            onClick: async () => {
                                if (await saveImportedFilterRules(backup)) {
                                    showToast(t('videoHiderImportedRulesRestored', 'Imported rules restored'), '#22c55e');
                                }
                            }
                        }
                    });
                };
                section.appendChild(clearBtn);
                return section;
            }

            function getKeywordStatus() {
                return (appState.settings.hideVideosKeywordFilter || '').trim()
                    || (appState.settings.hideVideosBlurKeywords || '').trim() || getImportedFilterRules().length
                    ? t('videoHiderKeywordStatusLive', 'Live')
                    : t('videoHiderKeywordStatusEmpty', 'Empty');
            }

            function getSettingsStatus() {
                const scopeKeys = [
                    'hideVideosScopeHome',
                    'hideVideosScopeSubscriptions',
                    'hideVideosScopeSearch',
                    'hideVideosScopeWatch',
                    'hideVideosScopeChannels',
                    'hideVideosScopeOther'
                ];
                return (appState.settings.hideVideosDurationFilter || 0) > 0
                    || appState.settings.hideVideosSubsLoadLimit === false
                    || (appState.settings.hideVideosSubsLoadThreshold || 3) !== 3
                    || appState.settings.hideVideosRemoveHiddenCards === true
                    || appState.settings.hideVideosShowFilterReason === true
                    || appState.settings.hideVideosShowQuickHideButton === false
                    || appState.settings.markWatchedVideos === true
                    || appState.settings.hideVideosAllowChannelBlock === false
                    || appState.settings.hideVideosRememberRestoredVideos === false
                    || appState.settings.hideVideosLowViewFilter === true
                    || (appState.settings.hideVideosLowViewThreshold || 1000) !== 1000
                    || appState.settings.hideVideosHideLive === true
                    || appState.settings.hideVideosHideUpcoming === true
                    || appState.settings.hideVideosHideMixes === true
                    || appState.settings.hideVideosHidePlaylists === true
                    || appState.settings.hideVideosHideMovies === true
                    || appState.settings.hideVideosHideAutoDubbed === true
                    || (appState.settings.hideVideosWatchedRatio || 0) > 0
                    || scopeKeys.some(key => appState.settings[key] === false)
                    ? t('commonActive', 'Active')
                    : t('commonReady', 'Ready');
            }

            function updateVideoHiderMeta() {
                const isEnabled = !!appState.settings.hideVideosFromHome;
                pane.dataset.state = isEnabled ? 'active' : 'paused';
                paneStateChip.dataset.state = isEnabled ? 'active' : 'paused';
                paneStateChip.textContent = isEnabled
                    ? t('videoHiderFeatureOn', 'Feature On')
                    : t('videoHiderFeatureOff', 'Feature Off');
                // Bare counts: the card's label already names the list, and
                // "{count} videos hidden" over "Hidden Videos" said it twice
                // (and read "1 videos hidden").
                paneHiddenChip.textContent = String(getVideoCount());
                paneAllowedChip.textContent = String(getAllowedCount());
                paneChannelsChip.textContent = String(getChannelCount());
                const channelModeLabel = getChannelModeLabel();
                paneChannelsLabel.textContent = channelModeLabel;
                const channelTabLabel = tabButtons.get('channels')?.querySelector('.ytkit-vh-tab__label');
                if (channelTabLabel) channelTabLabel.textContent = channelModeLabel;

                const videoBadge = tabButtons.get('videos')?.querySelector('.ytkit-vh-tab__badge');
                const allowedBadge = tabButtons.get('allowed')?.querySelector('.ytkit-vh-tab__badge');
                const channelBadge = tabButtons.get('channels')?.querySelector('.ytkit-vh-tab__badge');
                const keywordBadge = tabButtons.get('keywords')?.querySelector('.ytkit-vh-tab__badge');
                const settingsBadge = tabButtons.get('settings')?.querySelector('.ytkit-vh-tab__badge');
                if (videoBadge) videoBadge.textContent = String(getVideoCount());
                if (allowedBadge) allowedBadge.textContent = String(getAllowedCount());
                if (channelBadge) channelBadge.textContent = String(getChannelCount());
                if (keywordBadge) keywordBadge.textContent = getKeywordStatus();
                if (settingsBadge) settingsBadge.textContent = getSettingsStatus();
            }

            function createVideoHiderLead(eyebrow, title, copy, empty = false) {
                const lead = document.createElement('section');
                lead.className = 'ytkit-vh-hero' + (empty ? ' is-empty' : '');
                const leadEyebrow = document.createElement('span');
                leadEyebrow.className = 'ytkit-vh-hero__eyebrow';
                leadEyebrow.textContent = eyebrow;
                const leadTitle = document.createElement('h3');
                leadTitle.className = 'ytkit-vh-hero__title';
                leadTitle.textContent = title;
                const leadCopy = document.createElement('p');
                leadCopy.className = 'ytkit-vh-hero__copy';
                leadCopy.textContent = copy;
                if (empty) {
                    const glyph = document.createElement('span');
                    glyph.className = 'ytkit-vh-empty-icon';
                    glyph.setAttribute('aria-hidden', 'true');
                    glyph.appendChild((ICONS['eye-off'] || ICONS.settings)());
                    lead.appendChild(glyph);
                }
                lead.appendChild(leadEyebrow);
                lead.appendChild(leadTitle);
                lead.appendChild(leadCopy);
                return lead;
            }

            function createVideoHiderSection(title, copy) {
                const section = document.createElement('section');
                section.className = 'ytkit-vh-section';
                const sectionHeader = document.createElement('div');
                sectionHeader.className = 'ytkit-vh-section-header';
                const sectionTitle = document.createElement('h3');
                sectionTitle.className = 'ytkit-vh-section-title';
                sectionTitle.textContent = title;
                const sectionCopy = document.createElement('p');
                sectionCopy.className = 'ytkit-vh-section-copy';
                sectionCopy.textContent = copy;
                sectionHeader.appendChild(sectionTitle);
                sectionHeader.appendChild(sectionCopy);
                section.appendChild(sectionHeader);
                return section;
            }

            function refreshVideoHiderAfterSettingChange() {
                settingsManager.save(appState.settings);
                videoHiderFeature?._restoreRemovedVideoNodes?.();
                videoHiderFeature?._processAllVideos?.();
                videoHiderFeature?._removeSubsHideAllButton?.();
                videoHiderFeature?._removeHomeHideAllButton?.();
                videoHiderFeature?._createSubsHideAllButton?.();
                videoHiderFeature?._createHomeHideAllButton?.();
                updateVideoHiderMeta();
            }

            function createVideoHiderToggle({ key, title, description, defaultChecked = true, onChange = null }) {
                const row = document.createElement('label');
                row.className = 'ytkit-vh-toggle-row';
                const copy = document.createElement('div');
                copy.className = 'ytkit-vh-toggle-copy';
                const label = document.createElement('div');
                label.className = 'ytkit-vh-toggle-title';
                label.textContent = title;
                const desc = document.createElement('div');
                desc.className = 'ytkit-vh-toggle-desc';
                desc.textContent = description;
                const toggle = document.createElement('div');
                const isChecked = defaultChecked
                    ? appState.settings[key] !== false
                    : appState.settings[key] === true;
                toggle.className = 'ytkit-switch' + (isChecked ? ' active' : '');
                const input = document.createElement('input');
                input.type = 'checkbox';
                input.name = key;
                input.checked = isChecked;
                input.setAttribute('aria-label', title);
                const track = document.createElement('span');
                track.className = 'ytkit-switch-track';
                const thumb = document.createElement('span');
                thumb.className = 'ytkit-switch-thumb';
                track.appendChild(thumb);
                toggle.appendChild(input);
                toggle.appendChild(track);
                copy.appendChild(label);
                copy.appendChild(desc);
                row.appendChild(copy);
                row.appendChild(toggle);
                input.onchange = () => {
                    appState.settings[key] = input.checked;
                    toggle.classList.toggle('active', input.checked);
                    if (onChange) onChange(input.checked);
                    else refreshVideoHiderAfterSettingChange();
                };
                return row;
            }

            function createVideoIdEntryForm({ id, title, copy, placeholder, buttonLabel, onSubmit }) {
                const section = createVideoHiderSection(title, copy);
                const form = document.createElement('form');
                form.className = 'ytkit-vh-inline-form';
                const input = document.createElement('input');
                input.type = 'text';
                input.id = id;
                input.className = 'ytkit-vh-text-input';
                input.placeholder = placeholder;
                input.autocomplete = 'off';
                input.spellcheck = false;
                input.inputMode = 'url';
                input.setAttribute('aria-label', title);
                const button = document.createElement('button');
                button.type = 'submit';
                button.className = 'ytkit-vh-list-btn';
                button.textContent = buttonLabel;
                const status = document.createElement('span');
                status.className = 'ytkit-vh-form-status';
                status.setAttribute('role', 'status');
                status.setAttribute('aria-live', 'polite');
                form.appendChild(input);
                form.appendChild(button);
                form.appendChild(status);
                form.addEventListener('submit', event => {
                    event.preventDefault();
                    const videoId = videoHiderFeature?._normalizeVideoIdInput?.(input.value);
                    if (!videoId) {
                        status.textContent = t(
                            'videoHiderInvalidVideoInput',
                            'Enter a valid YouTube video URL or 11-character video ID.'
                        );
                        input.focus();
                        return;
                    }
                    status.textContent = '';
                    onSubmit(videoId);
                });
                section.appendChild(form);
                return section;
            }

            // Paste a channel URL, handle or ID straight into whichever list
            // the current mode manages. The fallback pane had this; this one
            // could only add channels from a thumbnail's right-click menu.
            function createChannelEntryForm() {
                const allowlist = isChannelAllowlistMode();
                const section = createVideoHiderSection(
                    allowlist
                        ? t('videoHiderAddAllowedChannelTitle', 'Add Allowed Channel')
                        : t('videoHiderAddBlockedChannelTitle', 'Add Blocked Channel'),
                    allowlist
                        ? t('videoHiderAddAllowedChannelCopy', 'Paste a channel URL, handle, or channel ID. Only channels in this list are filtered by allowlist mode; an empty list is safe and applies no channel filter.')
                        : t('videoHiderAddBlockedChannelCopy', 'Paste a channel URL, handle, or channel ID to add it to the channel blocklist.'),
                );
                const form = document.createElement('form');
                form.className = 'ytkit-vh-inline-form';
                const input = document.createElement('input');
                input.type = 'text';
                input.id = allowlist ? 'ytkit-vh-add-allowed-channel' : 'ytkit-vh-add-blocked-channel';
                input.className = 'ytkit-vh-text-input';
                input.placeholder = allowlist
                    ? t('videoHiderChannelAllowlistPlaceholder', 'https://youtube.com/@channel or @handle')
                    : t('videoHiderChannelBlocklistPlaceholder', 'https://youtube.com/@channel or @handle');
                input.setAttribute('aria-label', allowlist
                    ? t('videoHiderAddAllowedChannelTitle', 'Add Allowed Channel')
                    : t('videoHiderAddBlockedChannelTitle', 'Add Blocked Channel'));
                input.autocomplete = 'off';
                input.spellcheck = false;
                input.inputMode = 'url';
                input.setAttribute('aria-label', title);
                const button = document.createElement('button');
                button.type = 'submit';
                button.className = 'ytkit-vh-list-btn';
                button.textContent = allowlist
                    ? t('videoHiderAllowChannelButton', 'Allow Channel')
                    : t('videoHiderBlockChannelButton', 'Block Channel');
                const status = document.createElement('span');
                status.className = 'ytkit-vh-form-status';
                status.setAttribute('role', 'status');
                status.setAttribute('aria-live', 'polite');
                form.appendChild(input);
                form.appendChild(button);
                form.appendChild(status);
                form.addEventListener('submit', event => {
                    event.preventDefault();
                    const channel = videoHiderFeature?._normalizeChannelInput?.(input.value);
                    if (!channel) {
                        status.textContent = t('videoHiderInvalidChannelInput', 'Enter a valid YouTube channel URL, handle, or channel ID.');
                        input.focus();
                        return;
                    }
                    status.textContent = '';
                    const result = allowlist
                        ? videoHiderFeature?._addAllowedChannel?.(channel)
                        : videoHiderFeature?._addBlockedChannel?.(channel);
                    videoHiderFeature?._restoreRemovedVideoNodes?.();
                    videoHiderFeature?._processAllVideos?.();
                    renderTabContent('channels');
                    updateVideoHiderMeta();
                    const record = result?.record || channel;
                    const name = record.name || record.id;
                    const message = result?.added
                        ? (allowlist
                            ? t('videoHiderAllowedChannelAddedToast', '{name} allowed')
                            : t('videoHiderBlockedChannelAddedToast', '{name} blocked'))
                        : (allowlist
                            ? t('videoHiderAlreadyAllowedChannelToast', '{name} is already allowed')
                            : t('videoHiderAlreadyBlockedChannelToast', '{name} is already blocked'));
                    // Isolate the handle so an Arabic sentence doesn't move its @ to the far end.
                    const isolated = String.fromCharCode(0x2068) + name + String.fromCharCode(0x2069);
                    showToast(message.replace('{name}', () => isolated), '#6b7280');
                });
                section.appendChild(form);
                return section;
            }

            function setActiveTab(nextTabId) {
                tabButtons.forEach((button, tabId) => {
                    const isActive = tabId === nextTabId;
                    button.classList.toggle('active', isActive);
                    button.setAttribute('aria-selected', String(isActive));
                    button.tabIndex = isActive ? 0 : -1;
                });
                renderTabContent(nextTabId);
            }

            function focusRelativeTab(currentTabId, offset) {
                const currentIndex = tabs.findIndex(tab => tab.id === currentTabId);
                const nextIndex = (currentIndex + offset + tabs.length) % tabs.length;
                const nextTabId = tabs[nextIndex]?.id;
                if (!nextTabId) return;
                tabButtons.get(nextTabId)?.focus();
                setActiveTab(nextTabId);
            }

            tabs.forEach((tabInfo, i) => {
                const tab = document.createElement('button');
                tab.type = 'button';
                tab.className = 'ytkit-vh-tab' + (i === 0 ? ' active' : '');
                tab.dataset.tab = tabInfo.id;
                tab.id = `ytkit-vh-tab-${tabInfo.id}`;
                tab.setAttribute('role', 'tab');
                tab.setAttribute('aria-controls', 'ytkit-vh-content');
                tab.setAttribute('aria-selected', String(i === 0));
                tab.tabIndex = i === 0 ? 0 : -1;
                const tabLabel = document.createElement('span');
                tabLabel.className = 'ytkit-vh-tab__label';
                tabLabel.textContent = tabInfo.label;
                const tabBadge = document.createElement('span');
                tabBadge.className = 'ytkit-vh-tab__badge';
                tab.appendChild(tabLabel);
                tab.appendChild(tabBadge);
                tab.onclick = () => {
                    setActiveTab(tabInfo.id);
                };
                tab.addEventListener('keydown', (event) => {
                    if (event.key === 'ArrowRight') {
                        event.preventDefault();
                        focusRelativeTab(tabInfo.id, 1);
                    } else if (event.key === 'ArrowLeft') {
                        event.preventDefault();
                        focusRelativeTab(tabInfo.id, -1);
                    } else if (event.key === 'Home') {
                        event.preventDefault();
                        const firstTabId = tabs[0]?.id;
                        if (!firstTabId) return;
                        tabButtons.get(firstTabId)?.focus();
                        setActiveTab(firstTabId);
                    } else if (event.key === 'End') {
                        event.preventDefault();
                        const lastTabId = tabs[tabs.length - 1]?.id;
                        if (!lastTabId) return;
                        tabButtons.get(lastTabId)?.focus();
                        setActiveTab(lastTabId);
                    }
                });
                tabButtons.set(tabInfo.id, tab);
                tabNav.appendChild(tab);
            });
            pane.appendChild(tabNav);

            pane.appendChild(tabContent);

            function renderTabContent(tab) {
                activeTabId = tab;
                tabContent.textContent = '';
                tabContent.setAttribute('aria-labelledby', `ytkit-vh-tab-${tab}`);
                updateVideoHiderMeta();

                if (tab === 'videos') {
                    const videos = getHiddenVideoList();
                    const createHiddenEntryForm = () => createVideoIdEntryForm({
                        id: 'ytkit-vh-add-hidden',
                        title: t('videoHiderAddHiddenVideoTitle', 'Add Hidden Video'),
                        copy: t('videoHiderAddHiddenVideoCopy', 'Paste a YouTube URL or video ID to add it directly to the hidden list.'),
                        placeholder: t('videoHiderVideoUrlPlaceholder', 'https://youtube.com/watch?v=...'),
                        buttonLabel: t('videoHiderHideVideoButton', 'Hide Video'),
                        onSubmit: videoId => {
                            const added = videoHiderFeature?._addHiddenVideos?.([videoId]) || [];
                            videoHiderFeature?._processAllVideos?.();
                            renderTabContent('videos');
                            updateVideoHiderMeta();
                            showToast(added.length > 0
                                ? t('videoHiderAddedHiddenVideoToast', 'Video added to hidden list')
                                : t('videoHiderAlreadyHiddenVideoToast', 'Video is already hidden'), '#6b7280');
                        }
                    });
                    if (videos.length === 0) {
                        tabContent.appendChild(createVideoHiderLead(
                            t('videoHiderHiddenEmptyEyebrow', 'Nothing Hidden'),
                            t('videoHiderHiddenEmptyTitle', 'No hidden videos yet'),
                            t('videoHiderHiddenEmptyCopy', 'Use the X button on video thumbnails to hide items you do not want to see. Restored videos can be remembered in the allowed list so filters do not re-hide them.'),
                            true
                        ));
                        tabContent.appendChild(createHiddenEntryForm());
                    } else {
                        const grid = document.createElement('div');
                        grid.className = 'ytkit-vh-grid';
                        tabContent.appendChild(createVideoHiderLead(
                            t('videoHiderReviewEyebrow', 'Restore & Review'),
                            tCount(videos.length, 'videoHiderHiddenReadyTpl', '{count} Hidden Video Ready to Review', '{count} Hidden Videos Ready to Review'),
                            t('videoHiderReviewCopy', 'Restore one item at a time, remove an entry from the list without creating an exception, or reset the whole list if you want YouTube recommendations to start fresh again.')
                        ));
                        tabContent.appendChild(createHiddenEntryForm());
                        const moreHidden = appendPagedVideoCards(videos, 'videos', vid => {
                            const item = document.createElement('article');
                            item.className = 'ytkit-vh-card ytkit-vh-card--video';
                            const thumbLink = document.createElement('a');
                            thumbLink.className = 'ytkit-vh-thumb-link';
                            thumbLink.href = `https://youtube.com/watch?v=${vid}`;
                            thumbLink.target = '_blank';
                            thumbLink.rel = 'noopener noreferrer';
                            thumbLink.setAttribute('aria-label', t(
                                'videoHiderOpenHiddenVideoAriaTpl',
                                'Open hidden video {videoId} on YouTube'
                            ).replace('{videoId}', vid));
                            const thumb = document.createElement('img');
                            thumb.className = 'ytkit-vh-thumb';
                            thumb.src = `https://i.ytimg.com/vi/${vid}/mqdefault.jpg`;
                            thumb.width = 176;
                            thumb.height = 100;
                            thumb.loading = 'lazy';
                            thumb.decoding = 'async';
                            thumb.alt = t(
                                'videoHiderHiddenVideoPreviewAltTpl',
                                'Preview thumbnail for hidden video {videoId}'
                            ).replace('{videoId}', vid);
                            thumb.onerror = () => {
                                thumb.remove();
                                thumbLink.classList.add('is-fallback');
                                const fallback = document.createElement('span');
                                fallback.className = 'ytkit-vh-thumb-fallback';
                                fallback.textContent = t('videoHiderPreviewUnavailable', 'Preview unavailable');
                                thumbLink.appendChild(fallback);
                            };
                            thumbLink.appendChild(thumb);
                            const info = document.createElement('div');
                            info.className = 'ytkit-vh-item-main';
                            const vidLabel = document.createElement('div');
                            vidLabel.className = 'ytkit-vh-item-label';
                            vidLabel.textContent = t('videoHiderVideoIdLabel', 'Video ID');
                            const vidId = document.createElement('div');
                            vidId.className = 'ytkit-vh-item-title ytkit-vh-item-title--code';
                            vidId.setAttribute('translate', 'no');
                            vidId.textContent = vid;
                            const summary = document.createElement('div');
                            summary.className = 'ytkit-vh-item-meta';
                            summary.textContent = t(
                                'videoHiderHiddenVideoSummary',
                                'Hidden from recommendations until you restore it. Restoring can add an exception so automatic rules leave it visible.'
                            );
                            const actions = document.createElement('div');
                            actions.className = 'ytkit-vh-item-actions';
                            const link = document.createElement('a');
                            link.className = 'ytkit-vh-link';
                            link.href = `https://youtube.com/watch?v=${vid}`;
                            link.target = '_blank';
                            link.rel = 'noopener noreferrer';
                            link.textContent = t('videoHiderOpenOnYouTube', 'Open on YouTube');
                            const removeBtn = document.createElement('button');
                            removeBtn.type = 'button';
                            removeBtn.className = 'ytkit-vh-list-btn';
                            removeBtn.textContent = t('videoHiderRestoreAllow', 'Restore & Allow');
                            removeBtn.setAttribute('aria-label', t(
                                'videoHiderRestoreHiddenVideoAriaTpl',
                                'Restore hidden video {videoId} and add an allowed-video exception'
                            ).replace('{videoId}', vid));
                            removeBtn.disabled = !canEditVideoLists();
                            removeBtn.onclick = () => {
                                videoHiderFeature?._unhideVideo?.(vid);
                                renderTabContent('videos');
                            };
                            const deleteBtn = document.createElement('button');
                            deleteBtn.type = 'button';
                            deleteBtn.className = 'ytkit-vh-list-btn';
                            deleteBtn.textContent = t('videoHiderRemoveFromList', 'Remove From List');
                            deleteBtn.setAttribute('aria-label', t(
                                'videoHiderRemoveHiddenVideoAriaTpl',
                                'Remove hidden video {videoId} from the hidden list without adding an exception'
                            ).replace('{videoId}', vid));
                            deleteBtn.disabled = !canEditVideoLists();
                            deleteBtn.onclick = () => {
                                const removed = videoHiderFeature?._removeHiddenVideos?.([vid]) || [];
                                videoHiderFeature?._restoreRemovedVideoNodes?.(new Set([vid]));
                                videoHiderFeature?._processAllVideos?.();
                                renderTabContent('videos');
                                updateVideoHiderMeta();
                                if (removed.length === 0) {
                                    showToast(t('videoHiderMissingHiddenVideoToast', 'Video was not in the hidden list'), '#6b7280');
                                    return;
                                }
                                // Same undo contract as "Clear Hidden List Only" and
                                // "Restore & Allow All" below. A single-entry delete is
                                // no less destructive than the bulk ones, and it is the
                                // easiest of the three to hit by accident.
                                showToast(t('videoHiderRemovedHiddenVideoToast', 'Video removed from hidden list'), '#6b7280', { duration: 5, tone: 'neutral', action: { text: t('toastActionUndo', 'Undo'), onClick: () => {
                                    videoHiderFeature?._addHiddenVideos?.(removed);
                                    videoHiderFeature?._processAllVideos?.();
                                    renderTabContent('videos');
                                    updateVideoHiderMeta();
                                    showToast(t('videoHiderHiddenListRestored', 'Hidden list restored'), '#22c55e');
                                }}});
                            };
                            actions.appendChild(link);
                            actions.appendChild(removeBtn);
                            actions.appendChild(deleteBtn);
                            info.appendChild(vidLabel);
                            info.appendChild(vidId);
                            info.appendChild(summary);
                            info.appendChild(actions);
                            item.appendChild(thumbLink);
                            item.appendChild(info);
                            grid.appendChild(item);
                        });
                        tabContent.appendChild(grid);
                        if (moreHidden) tabContent.appendChild(moreHidden);
                        const clearBtn = document.createElement('button');
                        clearBtn.type = 'button';
                        clearBtn.className = 'ytkit-vh-clear-btn';
                        clearBtn.textContent = t(
                            'videoHiderRestoreAllTpl',
                            'Restore & Allow All Hidden Videos ({count})'
                        ).replace('{count}', videos.length);
                        clearBtn.disabled = !canEditVideoLists();
                        clearBtn.onclick = () => {
                            const backup = [...videoHiderFeature._getHiddenVideos()];
                            const allowedAdded = videoHiderFeature._addAllowedVideos?.(backup) || [];
                            videoHiderFeature._setHiddenVideos([]);
                            videoHiderFeature._restoreRemovedVideoNodes?.(new Set(backup));
                            videoHiderFeature._processAllVideos();
                            renderTabContent('videos');
                            showToast(t(
                                'videoHiderRestoreHiddenVideosTpl',
                                'Restored {count} hidden videos'
                            ).replace('{count}', backup.length), '#6b7280', { duration: 5, tone: 'neutral', action: { text: t('toastActionUndo', 'Undo'), onClick: () => {
                                videoHiderFeature._setHiddenVideos(backup);
                                videoHiderFeature._removeAllowedVideos?.(allowedAdded);
                                videoHiderFeature._processAllVideos();
                                renderTabContent('videos');
                                updateVideoHiderMeta();
                                showToast(t('videoHiderHiddenVideosRestored', 'Hidden videos restored'), '#22c55e');
                            }}});
                        };
                        tabContent.appendChild(clearBtn);
                        const clearListBtn = document.createElement('button');
                        clearListBtn.type = 'button';
                        clearListBtn.className = 'ytkit-vh-clear-btn';
                        clearListBtn.textContent = t(
                            'videoHiderClearHiddenListTpl',
                            'Clear Hidden List Only ({count})'
                        ).replace('{count}', videos.length);
                        clearListBtn.disabled = !canEditVideoLists();
                        clearListBtn.onclick = () => {
                            const backup = [...videoHiderFeature._getHiddenVideos()];
                            videoHiderFeature._setHiddenVideos([]);
                            videoHiderFeature._restoreRemovedVideoNodes?.(new Set(backup));
                            videoHiderFeature._processAllVideos?.();
                            renderTabContent('videos');
                            updateVideoHiderMeta();
                            showToast(t(
                                'videoHiderClearHiddenEntriesTpl',
                                'Cleared {count} hidden list entries'
                            ).replace('{count}', backup.length), '#6b7280', { duration: 5, tone: 'neutral', action: { text: t('toastActionUndo', 'Undo'), onClick: () => {
                                videoHiderFeature._setHiddenVideos(backup);
                                videoHiderFeature._processAllVideos?.();
                                renderTabContent('videos');
                                updateVideoHiderMeta();
                                showToast(t('videoHiderHiddenListRestored', 'Hidden list restored'), '#22c55e');
                            }}});
                        };
                        tabContent.appendChild(clearListBtn);
                        const removePageBtn = document.createElement('button');
                        removePageBtn.type = 'button';
                        removePageBtn.className = 'ytkit-vh-clear-btn ytkit-vh-clear-btn--danger';
                        removePageBtn.disabled = typeof videoHiderFeature?._removeHiddenVideosOnPage !== 'function';
                        removePageBtn.textContent = t(
                            'videoHiderRemovePage',
                            'Remove Hidden Videos On This Page'
                        );
                        removePageBtn.onclick = () => {
                            videoHiderFeature?._removeHiddenVideosOnPage?.();
                            updateVideoHiderMeta();
                        };
                        tabContent.appendChild(removePageBtn);
                    }
                } else if (tab === 'allowed') {
                    const allowed = getAllowedVideoList();
                    const createAllowedEntryForm = () => createVideoIdEntryForm({
                        id: 'ytkit-vh-add-allowed',
                        title: t('videoHiderAddAllowedVideoTitle', 'Add Allowed Video'),
                        copy: t('videoHiderAddAllowedVideoCopy', 'Paste a YouTube URL or video ID to keep it visible even when a filter still matches.'),
                        placeholder: t('videoHiderVideoUrlPlaceholder', 'https://youtube.com/watch?v=...'),
                        buttonLabel: t('videoHiderAllowVideoButton', 'Allow Video'),
                        onSubmit: videoId => {
                            const added = videoHiderFeature?._addAllowedVideos?.([videoId], { force: true }) || [];
                            const removedHidden = videoHiderFeature?._removeHiddenVideos?.([videoId]) || [];
                            videoHiderFeature?._restoreRemovedVideoNodes?.(new Set([videoId]));
                            videoHiderFeature?._processAllVideos?.();
                            renderTabContent('allowed');
                            updateVideoHiderMeta();
                            showToast(added.length > 0
                                ? t('videoHiderAddedAllowedVideoToast', 'Video added to allowed list')
                                : (removedHidden.length > 0
                                    ? t('videoHiderMovedHiddenVideoToast', 'Video moved from hidden to allowed')
                                    : t('videoHiderAlreadyAllowedVideoToast', 'Video is already allowed')),
                                '#6b7280');
                        }
                    });
                    if (allowed.length === 0) {
                        tabContent.appendChild(createVideoHiderLead(
                            t('videoHiderAllowedEmptyEyebrow', 'No Exceptions'),
                            t('videoHiderAllowedEmptyTitle', 'No allowed videos yet'),
                            t('videoHiderAllowedEmptyCopy', 'Restore a hidden video while remembering restores is enabled to keep that video visible even when a keyword, duration, or channel rule still matches it.'),
                            true
                        ));
                        tabContent.appendChild(createAllowedEntryForm());
                    } else {
                        const grid = document.createElement('div');
                        grid.className = 'ytkit-vh-grid';
                        tabContent.appendChild(createVideoHiderLead(
                            t('videoHiderExceptionsEyebrow', 'Manual Exceptions'),
                            tCount(allowed.length, 'videoHiderAllowedProtectedTpl', '{count} Allowed Video Protected From Filters', '{count} Allowed Videos Protected From Filters'),
                            t('videoHiderExceptionsCopy', 'Remove an exception to let automatic rules evaluate the video again, or hide it again to move it back to the hidden list.')
                        ));
                        tabContent.appendChild(createAllowedEntryForm());
                        const moreAllowed = appendPagedVideoCards(allowed, 'allowed', vid => {
                            const item = document.createElement('article');
                            item.className = 'ytkit-vh-card ytkit-vh-card--video';
                            const thumbLink = document.createElement('a');
                            thumbLink.className = 'ytkit-vh-thumb-link';
                            thumbLink.href = `https://youtube.com/watch?v=${vid}`;
                            thumbLink.target = '_blank';
                            thumbLink.rel = 'noopener noreferrer';
                            thumbLink.setAttribute('aria-label', t(
                                'videoHiderOpenAllowedVideoAriaTpl',
                                'Open allowed video {videoId} on YouTube'
                            ).replace('{videoId}', vid));
                            const thumb = document.createElement('img');
                            thumb.className = 'ytkit-vh-thumb';
                            thumb.src = `https://i.ytimg.com/vi/${vid}/mqdefault.jpg`;
                            thumb.width = 176;
                            thumb.height = 100;
                            thumb.loading = 'lazy';
                            thumb.decoding = 'async';
                            thumb.alt = t(
                                'videoHiderAllowedVideoPreviewAltTpl',
                                'Preview thumbnail for allowed video {videoId}'
                            ).replace('{videoId}', vid);
                            thumb.onerror = () => {
                                thumb.remove();
                                thumbLink.classList.add('is-fallback');
                                const fallback = document.createElement('span');
                                fallback.className = 'ytkit-vh-thumb-fallback';
                                fallback.textContent = t('videoHiderPreviewUnavailable', 'Preview unavailable');
                                thumbLink.appendChild(fallback);
                            };
                            thumbLink.appendChild(thumb);
                            const info = document.createElement('div');
                            info.className = 'ytkit-vh-item-main';
                            const vidLabel = document.createElement('div');
                            vidLabel.className = 'ytkit-vh-item-label';
                            vidLabel.textContent = t('videoHiderVideoIdLabel', 'Video ID');
                            const vidId = document.createElement('div');
                            vidId.className = 'ytkit-vh-item-title ytkit-vh-item-title--code';
                            vidId.setAttribute('translate', 'no');
                            vidId.textContent = vid;
                            const summary = document.createElement('div');
                            summary.className = 'ytkit-vh-item-meta';
                            summary.textContent = t(
                                'videoHiderAllowedVideoSummary',
                                'Allowed by manual restore. Automatic filters skip this video while the exception remains.'
                            );
                            const actions = document.createElement('div');
                            actions.className = 'ytkit-vh-item-actions';
                            const link = document.createElement('a');
                            link.className = 'ytkit-vh-link';
                            link.href = `https://youtube.com/watch?v=${vid}`;
                            link.target = '_blank';
                            link.rel = 'noopener noreferrer';
                            link.textContent = t('videoHiderOpenOnYouTube', 'Open on YouTube');
                            const removeBtn = document.createElement('button');
                            removeBtn.type = 'button';
                            removeBtn.className = 'ytkit-vh-list-btn';
                            removeBtn.textContent = t('videoHiderRemoveException', 'Remove Exception');
                            removeBtn.setAttribute('aria-label', t(
                                'videoHiderRemoveAllowedVideoAriaTpl',
                                'Remove allowed-video exception for {videoId}'
                            ).replace('{videoId}', vid));
                            removeBtn.disabled = !canEditVideoLists();
                            removeBtn.onclick = () => {
                                videoHiderFeature?._removeAllowedVideos?.([vid]);
                                videoHiderFeature?._processAllVideos?.();
                                renderTabContent('allowed');
                            };
                            const hideAgainBtn = document.createElement('button');
                            hideAgainBtn.type = 'button';
                            hideAgainBtn.className = 'ytkit-vh-list-btn';
                            hideAgainBtn.textContent = t('videoHiderHideAgain', 'Hide Again');
                            hideAgainBtn.setAttribute('aria-label', t(
                                'videoHiderHideAllowedVideoAriaTpl',
                                'Hide allowed video {videoId} again'
                            ).replace('{videoId}', vid));
                            hideAgainBtn.disabled = !canEditVideoLists();
                            hideAgainBtn.onclick = () => {
                                videoHiderFeature?._addHiddenVideos?.([vid]);
                                videoHiderFeature?._processAllVideos?.();
                                renderTabContent('allowed');
                                updateVideoHiderMeta();
                            };
                            actions.appendChild(link);
                            actions.appendChild(removeBtn);
                            actions.appendChild(hideAgainBtn);
                            info.appendChild(vidLabel);
                            info.appendChild(vidId);
                            info.appendChild(summary);
                            info.appendChild(actions);
                            item.appendChild(thumbLink);
                            item.appendChild(info);
                            grid.appendChild(item);
                        });
                        tabContent.appendChild(grid);
                        if (moreAllowed) tabContent.appendChild(moreAllowed);
                        const clearBtn = document.createElement('button');
                        clearBtn.type = 'button';
                        clearBtn.className = 'ytkit-vh-clear-btn';
                        clearBtn.textContent = t(
                            'videoHiderClearAllowedTpl',
                            'Clear Allowed Videos ({count})'
                        ).replace('{count}', allowed.length);
                        clearBtn.disabled = !canEditVideoLists();
                        clearBtn.onclick = () => {
                            const backup = [...videoHiderFeature._getAllowedVideos()];
                            videoHiderFeature._setAllowedVideos([]);
                            videoHiderFeature._processAllVideos?.();
                            renderTabContent('allowed');
                            showToast(t(
                                'videoHiderClearAllowedVideosTpl',
                                'Cleared {count} allowed videos'
                            ).replace('{count}', backup.length), '#6b7280', { duration: 5, tone: 'neutral', action: { text: t('toastActionUndo', 'Undo'), onClick: () => {
                                videoHiderFeature._setAllowedVideos(backup);
                                videoHiderFeature._processAllVideos?.();
                                renderTabContent('allowed');
                                updateVideoHiderMeta();
                                showToast(t('videoHiderAllowedVideosRestored', 'Allowed videos restored'), '#22c55e');
                            }}});
                        };
                        tabContent.appendChild(clearBtn);
                    }
                } else if (tab === 'channels') {
                    const allowlist = isChannelAllowlistMode();
                    const channels = getManagedChannels();
                    tabContent.appendChild(createChannelEntryForm());
                    if (channels.length === 0) {
                        tabContent.appendChild(createVideoHiderLead(
                            allowlist
                                ? t('videoHiderChannelAllowlistEmptyEyebrow', 'Allowlist is empty')
                                : t('videoHiderChannelBlocklistEmptyEyebrow', 'Channel Blocks'),
                            allowlist
                                ? t('videoHiderChannelAllowlistEmptyTitle', 'No allowed channels yet')
                                : t('videoHiderChannelBlocklistEmptyTitle', 'No blocked channels yet'),
                            allowlist
                                ? t('videoHiderChannelAllowlistEmptyCopy', 'Add channels here or right-click the thumbnail X button to allow a channel. An empty allowlist is safe and applies no channel filter.')
                                : t('videoHiderChannelBlocklistEmptyCopy', 'Right-click the thumbnail X button when you want to block a channel everywhere that Video Hider runs. Channel IDs are preferred, with handles and URLs kept as fallbacks.'),
                            true
                        ));
                    } else {
                        const list = document.createElement('div');
                        list.className = 'ytkit-vh-stack';
                        tabContent.appendChild(createVideoHiderLead(
                            allowlist ? t('videoHiderChannelAllowlistEyebrow', 'Allowlist') : t('videoHiderChannelBlocklistEyebrow', 'Blocklist'),
                            t('videoHiderChannelListCount', '{count} in Your List').replace('{count}', () => (allowlist
                                ? tCount(channels.length, 'videoHiderAllowedChannelCountTpl', '{count} Allowed Channel', '{count} Allowed Channels')
                                : tCount(channels.length, 'videoHiderBlockedChannelCountTpl', '{count} Blocked Channel', '{count} Blocked Channels'))),
                            allowlist
                                ? t('videoHiderChannelAllowlistCopy', 'Only channels in this list remain eligible for channel-based filtering. Remove an entry to let that channel pass the allowlist check again. Astra Deck matches the canonical channel ID first, then falls back to handle, vanity path, URL, and legacy ID.')
                                : t('videoHiderChannelBlocklistCopy', 'Blocked channels stay hidden across supported feeds until you remove them here. Astra Deck matches the canonical channel ID first, then falls back to handle, vanity path, URL, and legacy ID.')
                        ));
                        channels.forEach(ch => {
                            const item = document.createElement('article');
                            item.className = 'ytkit-vh-card ytkit-vh-card--channel';
                            const icon = document.createElement('div');
                            icon.className = 'ytkit-vh-avatar';
                            icon.setAttribute('aria-hidden', 'true');
                            // Use Array.from() so multi-code-unit characters
                            // (emoji, CJK surrogates) aren't split into a
                            // dangling half-pair when we grab the first glyph.
                            icon.textContent = (Array.from(ch.name || ch.id || '?')[0] || '?').toUpperCase();
                            const info = document.createElement('div');
                            info.className = 'ytkit-vh-item-main';
                            const label = document.createElement('div');
                            label.className = 'ytkit-vh-item-label';
                            label.textContent = allowlist
                                ? t('videoHiderAllowedChannelLabel', 'Allowed Channel')
                                : t('videoHiderBlockedChannelLabel', 'Blocked Channel');
                            const name = document.createElement('div');
                            name.className = 'ytkit-vh-item-title';
                            name.textContent = ch.name || ch.id;
                            const handle = document.createElement('div');
                            handle.className = 'ytkit-vh-item-meta';
                            handle.setAttribute('translate', 'no');
                            handle.textContent = [ch.channelId || ch.id, ch.handle].filter(Boolean).join(' / ');
                            const actions = document.createElement('div');
                            actions.className = 'ytkit-vh-item-actions';
                            const channelUrl = videoHiderFeature?._getChannelUrl?.(ch) || '';
                            if (channelUrl) {
                                const link = document.createElement('a');
                                link.className = 'ytkit-vh-link';
                                link.href = channelUrl;
                                link.target = '_blank';
                                link.rel = 'noopener noreferrer';
                                link.textContent = t('videoHiderOpenChannel', 'Open Channel');
                                actions.appendChild(link);
                            }
                            const removeBtn = document.createElement('button');
                            removeBtn.type = 'button';
                            removeBtn.className = 'ytkit-vh-list-btn';
                            removeBtn.textContent = allowlist
                                ? t('videoHiderRemoveAllowedChannel', 'Remove from Allowlist')
                                : t('videoHiderUnblockChannel', 'Unblock');
                            removeBtn.setAttribute('aria-label', allowlist
                                ? `${t('videoHiderRemoveAllowedChannel', 'Remove from Allowlist')} ${ch.name || ch.id}`
                                : t('videoHiderUnblockChannelAriaTpl', 'Unblock channel {channelName}').replace('{channelName}', () => ch.name || ch.id));
                            removeBtn.onclick = () => {
                                removeManagedChannel(ch);
                                videoHiderFeature?._restoreRemovedVideoNodes?.();
                                videoHiderFeature?._processAllVideos?.();
                                renderTabContent('channels');
                                updateVideoHiderMeta();
                            };
                            info.appendChild(label);
                            info.appendChild(name);
                            info.appendChild(handle);
                            actions.appendChild(removeBtn);
                            info.appendChild(actions);
                            item.appendChild(icon);
                            item.appendChild(info);
                            list.appendChild(item);
                        });
                        tabContent.appendChild(list);
                        const clearBtn = document.createElement('button');
                        clearBtn.type = 'button';
                        clearBtn.className = 'ytkit-vh-clear-btn';
                        clearBtn.textContent = allowlist
                            ? `${t('videoHiderClearAllowedChannels', 'Clear Allowed Channels')} (${channels.length})`
                            : t('videoHiderClearBlockedChannelsTpl', 'Unblock All Channels ({count})').replace('{count}', channels.length);
                        clearBtn.onclick = () => {
                            const backup = [...getManagedChannels()];
                            setManagedChannels([]);
                            videoHiderFeature._restoreRemovedVideoNodes?.();
                            videoHiderFeature._processAllVideos();
                            renderTabContent('channels');
                            updateVideoHiderMeta();
                            showToast((allowlist
                                ? t('videoHiderClearedAllowedChannelsToast', 'Cleared {count} allowed channels')
                                : t('videoHiderUnblockedChannelsTpl', 'Unblocked {count} channels')
                            ).replace('{count}', String(backup.length)), '#6b7280', { duration: 5, tone: 'neutral', action: { text: t('toastActionUndo', 'Undo'), onClick: () => {
                                setManagedChannels(backup);
                                videoHiderFeature._processAllVideos();
                                renderTabContent('channels');
                                updateVideoHiderMeta();
                                showToast(t('videoHiderChannelsRestored', 'Channels restored'), '#22c55e');
                            }}});
                        };
                        tabContent.appendChild(clearBtn);
                    }
                } else if (tab === 'keywords') {
                    const container = createVideoHiderSection(
                        'Keyword Rules',
                        'Hide videos by title or channel text. Add comma-separated keywords, use ! to always allow a match, or start with / for regex.'
                    );
                    const field = document.createElement('label');
                    field.className = 'ytkit-vh-field';
                    field.htmlFor = 'ytkit-vh-keywords';
                    const fieldLabel = document.createElement('span');
                    fieldLabel.className = 'ytkit-vh-field-label';
                    fieldLabel.textContent = t('videoHiderKeywordsRulesLabel', 'Keywords & Rules');
                    const fieldCopy = document.createElement('span');
                    fieldCopy.className = 'ytkit-vh-field-copy';
                    fieldCopy.id = 'ytkit-vh-keywords-copy';
                    fieldCopy.textContent = t(
                        'videoHiderKeywordsRulesCopy',
                        'Separate entries with commas. Rules apply immediately after you update this field.'
                    );
                    field.appendChild(fieldLabel);
                    field.appendChild(fieldCopy);
                    const textarea = document.createElement('textarea');
                    textarea.id = 'ytkit-vh-keywords';
                    textarea.name = 'hideVideosKeywordFilter';
                    textarea.className = 'ytkit-vh-textarea';
                    textarea.spellcheck = false;
                    textarea.autocomplete = 'off';
                    textarea.setAttribute('aria-describedby', 'ytkit-vh-keywords-copy');
                    textarea.placeholder = t(
                        'videoHiderKeywordsPlaceholder',
                        'reaction, unboxing, prank, shorts…'
                    );
                    textarea.value = appState.settings.hideVideosKeywordFilter || '';
                    textarea.onchange = async () => {
                        appState.settings.hideVideosKeywordFilter = textarea.value;
                        settingsManager.save(appState.settings);
                        videoHiderFeature?._restoreRemovedVideoNodes?.();
                        videoHiderFeature?._processAllVideos?.();
                        updateVideoHiderMeta();
                    };
                    field.appendChild(textarea);
                    container.appendChild(field);
                    const blurField = document.createElement('label');
                    blurField.className = 'ytkit-vh-field';
                    blurField.htmlFor = 'ytkit-vh-blur-keywords';
                    const blurLabel = document.createElement('span');
                    blurLabel.className = 'ytkit-vh-field-label';
                    blurLabel.textContent = t('videoHiderBlurKeywordsLabel', 'Blur instead of hide');
                    const blurCopy = document.createElement('span');
                    blurCopy.className = 'ytkit-vh-field-copy';
                    blurCopy.id = 'ytkit-vh-blur-keywords-copy';
                    blurCopy.textContent = t(
                        'videoHiderBlurKeywordsCopy',
                        'Matching videos stay in the feed, blurred until you hover or tab to them. Same format as the keyword filter.'
                    );
                    const blurTextarea = document.createElement('textarea');
                    blurTextarea.id = 'ytkit-vh-blur-keywords';
                    blurTextarea.name = 'hideVideosBlurKeywords';
                    blurTextarea.className = 'ytkit-vh-textarea';
                    blurTextarea.spellcheck = false;
                    blurTextarea.autocomplete = 'off';
                    blurTextarea.setAttribute('aria-describedby', blurCopy.id);
                    blurTextarea.placeholder = textarea.placeholder;
                    blurTextarea.value = appState.settings.hideVideosBlurKeywords || '';
                    blurTextarea.onchange = () => {
                        appState.settings.hideVideosBlurKeywords = blurTextarea.value;
                        settingsManager.save(appState.settings);
                        videoHiderFeature?._restoreRemovedVideoNodes?.();
                        videoHiderFeature?._processAllVideos?.();
                        updateVideoHiderMeta();
                    };
                    blurField.appendChild(blurLabel);
                    blurField.appendChild(blurCopy);
                    blurField.appendChild(blurTextarea);
                    container.appendChild(blurField);
                    const hintPills = document.createElement('div');
                    hintPills.className = 'ytkit-vh-pill-list';
                    ['keyword hides matches', '!keyword always allows matches', '/pattern/i runs a regex rule'].forEach(copy => {
                        const pill = document.createElement('span');
                        pill.className = 'ytkit-vh-pill';
                        pill.textContent = copy;
                        hintPills.appendChild(pill);
                    });
                    container.appendChild(hintPills);
                    tabContent.appendChild(container);
                    tabContent.appendChild(createImportedFilterRulesSection());
                } else if (tab === 'settings') {
                    const container = document.createElement('div');
                    container.className = 'ytkit-vh-settings';

                    // Hidden card behavior
                    const behaviorSection = createVideoHiderSection(
                        'Hidden Card Behavior',
                        'Choose whether hidden matches stay collapsed or are removed from the current feed DOM.'
                    );
                    behaviorSection.appendChild(createVideoHiderToggle({
                        key: 'hideVideosRemoveHiddenCards',
                        title: t('videoHiderRemoveHiddenCardsTitle', 'Remove hidden cards automatically'),
                        description: t(
                            'videoHiderRemoveHiddenCardsDesc',
                            'When enabled, matching videos are removed from the feed DOM instead of only being hidden with CSS.'
                        ),
                        defaultChecked: false
                    }));
                    behaviorSection.appendChild(createVideoHiderToggle({
                        key: 'hideVideosShowFilterReason',
                        title: t('videoHiderShowFilterReasonTitle', 'Explain hidden cards'),
                        description: t('videoHiderShowFilterReasonDesc', 'Show a small note beside each hidden card explaining which local rule matched.'),
                        defaultChecked: false
                    }));
                    const removeCurrentPageBtn = document.createElement('button');
                    removeCurrentPageBtn.type = 'button';
                    removeCurrentPageBtn.className = 'ytkit-vh-clear-btn ytkit-vh-clear-btn--danger';
                    removeCurrentPageBtn.textContent = t(
                        'videoHiderRemovePage',
                        'Remove Hidden Videos On This Page'
                    );
                    removeCurrentPageBtn.onclick = () => {
                        videoHiderFeature?._removeHiddenVideosOnPage?.();
                        updateVideoHiderMeta();
                    };
                    behaviorSection.appendChild(removeCurrentPageBtn);
                    container.appendChild(behaviorSection);

                    // Thumbnail controls
                    const controlsSection = createVideoHiderSection(
                        'Thumbnail Controls',
                        'Tune the quick-hide affordances that appear on video thumbnails.'
                    );
                    controlsSection.appendChild(createVideoHiderToggle({
                        key: 'hideVideosShowQuickHideButton',
                        title: t('videoHiderShowThumbnailHideButtonTitle', 'Show thumbnail hide button'),
                        description: t(
                            'videoHiderShowThumbnailHideButtonDesc',
                            'Display the X button on supported video thumbnails for one-click hiding.'
                        )
                    }));
                    controlsSection.appendChild(createVideoHiderToggle({
                        key: 'markWatchedVideos',
                        title: t('videoHiderMarkWatchedToggle', 'Show mark-as-watched button'),
                        description: t('videoHiderMarkWatchedToggleDesc', 'Add a per-card control that marks a video watched locally. Marked cards dim, or hide when Remove hidden cards is enabled.'),
                        defaultChecked: false
                    }));
                    controlsSection.appendChild(createVideoHiderToggle({
                        key: 'hideVideosAllowChannelBlock',
                        title: t('videoHiderAllowRightClickBlockTitle', 'Allow right-click channel blocking'),
                        description: t(
                            'videoHiderAllowRightClickBlockDesc',
                            'Use right-click on the thumbnail X button to block the whole channel.'
                        )
                    }));
                    controlsSection.appendChild(createVideoHiderToggle({
                        key: 'hideVideosRememberRestoredVideos',
                        title: t('videoHiderRememberRestoredTitle', 'Remember restored videos'),
                        description: t(
                            'videoHiderRememberRestoredDesc',
                            'Keep restored videos visible by adding them to Allowed Videos, even when another rule still matches.'
                        )
                    }));
                    container.appendChild(controlsSection);

                    // Surface scope
                    const scopeSection = createVideoHiderSection(
                        'Run On',
                        'Limit where Video Hider evaluates videos and shows quick actions.'
                    );
                    [
                        {
                            key: 'hideVideosScopeHome',
                            title: t('videoHiderScopeHomeTitle', 'Home'),
                            description: t('videoHiderScopeHomeDesc', 'Hide matches on the YouTube home feed.')
                        },
                        {
                            key: 'hideVideosScopeSubscriptions',
                            title: t('videoHiderScopeSubscriptionsTitle', 'Subscriptions'),
                            description: t('videoHiderScopeSubscriptionsDesc', 'Hide matches and show bulk controls on the subscriptions feed.')
                        },
                        {
                            key: 'hideVideosScopeSearch',
                            title: t('videoHiderScopeSearchTitle', 'Search results'),
                            description: t('videoHiderScopeSearchDesc', 'Apply video and channel rules on search result pages.')
                        },
                        {
                            key: 'hideVideosScopeWatch',
                            title: t('videoHiderScopeWatchTitle', 'Watch pages'),
                            description: t('videoHiderScopeWatchDesc', 'Apply rules to recommendations beside and below the player.')
                        },
                        {
                            key: 'hideVideosScopeChannels',
                            title: t('videoHiderScopeChannelsTitle', 'Channel pages'),
                            description: t('videoHiderScopeChannelsDesc', 'Apply your filter rules on channel pages. Videos you hid yourself still show on their own channel.')
                        },
                        {
                            key: 'hideVideosScopeOther',
                            title: t('videoHiderScopeOtherTitle', 'Other YouTube surfaces'),
                            description: t('videoHiderScopeOtherDesc', 'Keep Video Hider active on miscellaneous browse surfaces.')
                        }
                    ].forEach(toggleInfo => {
                        scopeSection.appendChild(createVideoHiderToggle(toggleInfo));
                    });
                    container.appendChild(scopeSection);

                    // Content type filters
                    const typeSection = createVideoHiderSection(
                        'Content Type Filters',
                        'Opt into precise feed triage for low-view videos, live/upcoming items, mixes, playlists, movies, auto-dubbed videos, and mostly watched cards.'
                    );
                    [
                        {
                            key: 'hideVideosHideLive',
                            title: t('videoHiderHideLiveTitle', 'Hide live streams'),
                            description: t('videoHiderHideLiveDesc', 'Hide live-now cards and live recommendations when they appear in supported feeds.')
                        },
                        {
                            key: 'hideVideosHideUpcoming',
                            title: t('videoHiderHideUpcomingTitle', 'Hide upcoming premieres'),
                            description: t('videoHiderHideUpcomingDesc', 'Hide scheduled, upcoming, and reminder-driven video cards.')
                        },
                        {
                            key: 'hideVideosHideMixes',
                            title: t('videoHiderHideMixesTitle', 'Hide YouTube Mixes'),
                            description: t('videoHiderHideMixesDesc', 'Hide radio-style mixes and auto-generated recommendation mixes.')
                        },
                        {
                            key: 'hideVideosHidePlaylists',
                            title: t('videoHiderHidePlaylistsTitle', 'Hide playlist cards'),
                            description: t('videoHiderHidePlaylistsDesc', 'Hide playlist and multi-video cards from supported feed surfaces.')
                        },
                        {
                            key: 'hideVideosHideMovies',
                            title: t('videoHiderHideMoviesTitle', 'Hide movies'),
                            description: t('videoHiderHideMoviesDesc', 'Hide rental, purchase, free-with-ads, and movie-labeled cards.')
                        },
                        {
                            key: 'hideVideosHideAutoDubbed',
                            title: t('videoHiderHideAutoDubbedTitle', 'Hide auto-dubbed videos'),
                            description: t('videoHiderHideAutoDubbedDesc', 'Hide cards labeled as dubbed, auto-dubbed, or alternate-audio videos.')
                        }
                    ].forEach(toggleInfo => {
                        typeSection.appendChild(createVideoHiderToggle({ ...toggleInfo, defaultChecked: false }));
                    });

                    const lowViewToggle = createVideoHiderToggle({
                        key: 'hideVideosLowViewFilter',
                        title: t('videoHiderHideLowViewTitle', 'Hide low-view videos'),
                        description: t(
                            'videoHiderHideLowViewDesc',
                            'Hide videos below the view-count threshold when YouTube exposes a view count on the card.'
                        ),
                        defaultChecked: false
                    });
                    typeSection.appendChild(lowViewToggle);

                    const lowViewField = document.createElement('label');
                    lowViewField.className = 'ytkit-vh-field';
                    lowViewField.htmlFor = 'ytkit-vh-low-view-threshold';
                    const lowViewLabel = document.createElement('span');
                    lowViewLabel.className = 'ytkit-vh-field-label';
                    lowViewLabel.textContent = t('videoHiderLowViewThresholdLabel', 'Low-View Threshold');
                    const lowViewCopy = document.createElement('span');
                    lowViewCopy.className = 'ytkit-vh-field-copy';
                    lowViewCopy.id = 'ytkit-vh-low-view-copy';
                    lowViewCopy.textContent = t(
                        'videoHiderLowViewThresholdDesc',
                        'Videos below this view count are hidden only when low-view filtering is enabled.'
                    );
                    const lowViewRow = document.createElement('div');
                    lowViewRow.className = 'ytkit-vh-input-row';
                    const lowViewInput = document.createElement('input');
                    lowViewInput.type = 'number';
                    lowViewInput.id = 'ytkit-vh-low-view-threshold';
                    lowViewInput.name = 'hideVideosLowViewThreshold';
                    lowViewInput.className = 'ytkit-vh-number';
                    lowViewInput.inputMode = 'numeric';
                    lowViewInput.autocomplete = 'off';
                    lowViewInput.min = '0';
                    lowViewInput.max = '10000000';
                    lowViewInput.step = '100';
                    lowViewInput.value = appState.settings.hideVideosLowViewThreshold || 1000;
                    lowViewInput.setAttribute('aria-describedby', 'ytkit-vh-low-view-copy');
                    lowViewInput.onchange = async () => {
                        appState.settings.hideVideosLowViewThreshold = Math.max(0, Math.min(10000000, parseInt(lowViewInput.value, 10) || 0));
                        lowViewInput.value = appState.settings.hideVideosLowViewThreshold;
                        refreshVideoHiderAfterSettingChange();
                    };
                    const lowViewSuffix = document.createElement('span');
                    lowViewSuffix.className = 'ytkit-vh-inline-note';
                    lowViewSuffix.textContent = t('videoHiderViewsSuffix', 'views');
                    lowViewRow.appendChild(lowViewInput);
                    lowViewRow.appendChild(lowViewSuffix);
                    lowViewField.appendChild(lowViewLabel);
                    lowViewField.appendChild(lowViewCopy);
                    lowViewField.appendChild(lowViewRow);
                    typeSection.appendChild(lowViewField);

                    const watchedField = document.createElement('label');
                    watchedField.className = 'ytkit-vh-field';
                    watchedField.htmlFor = 'ytkit-vh-watched-ratio';
                    const watchedLabel = document.createElement('span');
                    watchedLabel.className = 'ytkit-vh-field-label';
                    watchedLabel.textContent = t('videoHiderWatchedRatioLabel', 'Hide Watched Ratio');
                    const watchedCopy = document.createElement('span');
                    watchedCopy.className = 'ytkit-vh-field-copy';
                    watchedCopy.id = 'ytkit-vh-watched-ratio-copy';
                    watchedCopy.textContent = t(
                        'videoHiderWatchedRatioDesc',
                        'Use 0 to disable. Cards with a resume bar at or above this percent are hidden.'
                    );
                    const watchedRow = document.createElement('div');
                    watchedRow.className = 'ytkit-vh-input-row';
                    const watchedInput = document.createElement('input');
                    watchedInput.type = 'number';
                    watchedInput.id = 'ytkit-vh-watched-ratio';
                    watchedInput.name = 'hideVideosWatchedRatio';
                    watchedInput.className = 'ytkit-vh-number';
                    watchedInput.inputMode = 'numeric';
                    watchedInput.autocomplete = 'off';
                    watchedInput.min = '0';
                    watchedInput.max = '100';
                    watchedInput.step = '5';
                    watchedInput.value = appState.settings.hideVideosWatchedRatio || 0;
                    watchedInput.setAttribute('aria-describedby', 'ytkit-vh-watched-ratio-copy');
                    watchedInput.onchange = async () => {
                        appState.settings.hideVideosWatchedRatio = Math.max(0, Math.min(100, parseInt(watchedInput.value, 10) || 0));
                        watchedInput.value = appState.settings.hideVideosWatchedRatio;
                        refreshVideoHiderAfterSettingChange();
                    };
                    const watchedSuffix = document.createElement('span');
                    watchedSuffix.className = 'ytkit-vh-inline-note';
                    watchedSuffix.textContent = t('videoHiderWatchedRatioSuffix', '% watched');
                    watchedRow.appendChild(watchedInput);
                    watchedRow.appendChild(watchedSuffix);
                    watchedField.appendChild(watchedLabel);
                    watchedField.appendChild(watchedCopy);
                    watchedField.appendChild(watchedRow);
                    typeSection.appendChild(watchedField);
                    container.appendChild(typeSection);

                    // Duration filter
                    const durSection = createVideoHiderSection(
                        'Duration Filter',
                        'Automatically hide videos shorter than your chosen minimum length.'
                    );
                    const durField = document.createElement('label');
                    durField.className = 'ytkit-vh-field';
                    durField.htmlFor = 'ytkit-vh-duration';
                    const durLabel = document.createElement('span');
                    durLabel.className = 'ytkit-vh-field-label';
                    durLabel.textContent = t('videoHiderMinimumDurationLabel', 'Minimum Duration');
                    const durHelper = document.createElement('span');
                    durHelper.className = 'ytkit-vh-field-copy';
                    durHelper.id = 'ytkit-vh-duration-copy';
                    durHelper.textContent = t('videoHiderMinimumDurationDesc', 'Use 0 to disable this rule.');
                    const durRow = document.createElement('div');
                    durRow.className = 'ytkit-vh-input-row';
                    const durInput = document.createElement('input');
                    durInput.type = 'number';
                    durInput.id = 'ytkit-vh-duration';
                    durInput.name = 'hideVideosDurationFilter';
                    durInput.className = 'ytkit-vh-number';
                    durInput.inputMode = 'numeric';
                    durInput.autocomplete = 'off';
                    durInput.min = '0';
                    durInput.max = '60';
                    durInput.step = '1';
                    durInput.value = appState.settings.hideVideosDurationFilter || 0;
                    durInput.setAttribute('aria-describedby', 'ytkit-vh-duration-copy');
                    durInput.onchange = async () => {
                        appState.settings.hideVideosDurationFilter = Math.max(0, Math.min(60, parseInt(durInput.value, 10) || 0));
                        durInput.value = appState.settings.hideVideosDurationFilter;
                        settingsManager.save(appState.settings);
                        videoHiderFeature?._restoreRemovedVideoNodes?.();
                        videoHiderFeature?._processAllVideos?.();
                        updateVideoHiderMeta();
                    };
                    const durSuffix = document.createElement('span');
                    durSuffix.className = 'ytkit-vh-inline-note';
                    durSuffix.textContent = t('videoHiderMinutesSuffix', 'minutes');
                    durRow.appendChild(durInput);
                    durRow.appendChild(durSuffix);
                    durField.appendChild(durLabel);
                    durField.appendChild(durHelper);
                    durField.appendChild(durRow);
                    durSection.appendChild(durField);
                    container.appendChild(durSection);

                    // Subscription Load Limiter
                    const limiterSection = createVideoHiderSection(
                        'Subscription Load Limiter',
                        'Stop endless loading on Subscriptions when too many consecutive batches are fully hidden.'
                    );
                    const limiterToggleRow = document.createElement('div');
                    limiterToggleRow.className = 'ytkit-vh-toggle-row';
                    const limiterToggleCopy = document.createElement('div');
                    limiterToggleCopy.className = 'ytkit-vh-toggle-copy';
                    const limiterToggleLabel = document.createElement('div');
                    limiterToggleLabel.className = 'ytkit-vh-toggle-title';
                    limiterToggleLabel.textContent = t('videoHiderLoadLimiterLabel', 'Enable Load Limiter');
                    const limiterToggleDesc = document.createElement('div');
                    limiterToggleDesc.className = 'ytkit-vh-toggle-desc';
                    limiterToggleDesc.textContent = t(
                        'videoHiderLoadLimiterDesc',
                        'Recommended if you hide a lot of subscription feed content.'
                    );
                    const limiterSwitch = document.createElement('div');
                    limiterSwitch.className = 'ytkit-switch' + (appState.settings.hideVideosSubsLoadLimit !== false ? ' active' : '');
                    limiterSwitch.style.cssText = 'cursor:pointer;';
                    const limiterInput = document.createElement('input');
                    limiterInput.type = 'checkbox';
                    limiterInput.name = 'hideVideosSubsLoadLimit';
                    limiterInput.setAttribute('aria-label', t(
                        'videoHiderLoadLimiterAria',
                        'Enable subscription load limiter'
                    ));
                    limiterInput.checked = appState.settings.hideVideosSubsLoadLimit !== false;
                    const limiterTrack = document.createElement('span');
                    limiterTrack.className = 'ytkit-switch-track';
                    const limiterThumb = document.createElement('span');
                    limiterThumb.className = 'ytkit-switch-thumb';
                    limiterTrack.appendChild(limiterThumb);
                    limiterSwitch.appendChild(limiterInput);
                    limiterSwitch.appendChild(limiterTrack);
                    limiterToggleCopy.appendChild(limiterToggleLabel);
                    limiterToggleCopy.appendChild(limiterToggleDesc);
                    limiterToggleRow.appendChild(limiterToggleCopy);
                    limiterToggleRow.appendChild(limiterSwitch);
                    limiterSection.appendChild(limiterToggleRow);
                    const thresholdRow = document.createElement('label');
                    thresholdRow.className = 'ytkit-vh-field';
                    thresholdRow.htmlFor = 'ytkit-vh-threshold';
                    const thresholdLabel = document.createElement('span');
                    thresholdLabel.className = 'ytkit-vh-field-label';
                    thresholdLabel.textContent = t('videoHiderConsecutiveBatchesLabel', 'Consecutive Hidden Batches');
                    const thresholdCopy = document.createElement('span');
                    thresholdCopy.className = 'ytkit-vh-field-copy';
                    thresholdCopy.id = 'ytkit-vh-threshold-copy';
                    thresholdCopy.textContent = t(
                        'videoHiderConsecutiveBatchesDesc',
                        'Lower values stop faster. Higher values allow more loading before the limiter steps in.'
                    );
                    const thresholdInputRow = document.createElement('div');
                    thresholdInputRow.className = 'ytkit-vh-input-row';
                    const thresholdInput = document.createElement('input');
                    thresholdInput.type = 'number';
                    thresholdInput.id = 'ytkit-vh-threshold';
                    thresholdInput.name = 'hideVideosSubsLoadThreshold';
                    thresholdInput.className = 'ytkit-vh-number';
                    thresholdInput.inputMode = 'numeric';
                    thresholdInput.autocomplete = 'off';
                    thresholdInput.min = '1';
                    thresholdInput.max = '20';
                    thresholdInput.step = '1';
                    thresholdInput.value = appState.settings.hideVideosSubsLoadThreshold || 3;
                    thresholdInput.setAttribute('aria-describedby', 'ytkit-vh-threshold-copy');
                    const thresholdNote = document.createElement('span');
                    thresholdNote.className = 'ytkit-vh-inline-note';
                    thresholdNote.textContent = t('videoHiderBatchesSuffix', 'batches');

                    const syncLimiterState = () => {
                        const isEnabled = limiterInput.checked;
                        limiterSwitch.classList.toggle('active', limiterInput.checked);
                        limiterToggleRow.classList.toggle('is-disabled', !isEnabled);
                        thresholdRow.classList.toggle('is-disabled', !isEnabled);
                        thresholdInput.disabled = !isEnabled;
                    };

                    limiterInput.onchange = async () => {
                        appState.settings.hideVideosSubsLoadLimit = limiterInput.checked;
                        syncLimiterState();
                        settingsManager.save(appState.settings);
                        if (!limiterInput.checked) videoHiderFeature?._removeLoadBlocker?.();
                        else videoHiderFeature?._resetSubsLoadState?.();
                        updateVideoHiderMeta();
                    };
                    thresholdInput.onchange = async () => {
                        appState.settings.hideVideosSubsLoadThreshold = Math.max(1, Math.min(20, parseInt(thresholdInput.value, 10) || 3));
                        thresholdInput.value = appState.settings.hideVideosSubsLoadThreshold;
                        settingsManager.save(appState.settings);
                        updateVideoHiderMeta();
                    };
                    thresholdInputRow.appendChild(thresholdInput);
                    thresholdInputRow.appendChild(thresholdNote);
                    thresholdRow.appendChild(thresholdLabel);
                    thresholdRow.appendChild(thresholdCopy);
                    thresholdRow.appendChild(thresholdInputRow);
                    limiterSection.appendChild(thresholdRow);
                    syncLimiterState();
                    container.appendChild(limiterSection);

                    // Stats
                    const statsSection = createVideoHiderSection(
                        t('settingsInsightsStatus', 'Status'),
                        t('videoHiderPaneDescription', 'Review hidden videos, manage channel lists, and tune automatic filters without leaving the page.')
                    );
                    const statsGrid = document.createElement('div');
                    statsGrid.className = 'ytkit-vh-stat-grid';
                    const videoCount = getVideoCount();
                    const allowedCount = getAllowedCount();
                    const channelCount = getChannelCount();
                    [{ label: t('videoHiderHiddenVideosTab', 'Hidden Videos'), value: videoCount },
                        { label: t('videoHiderAllowedVideosTab', 'Allowed Videos'), value: allowedCount },
                        { label: getChannelModeLabel(), value: channelCount }].forEach(stat => {
                        const statEl = document.createElement('div');
                        statEl.className = 'ytkit-vh-stat-card';
                        const val = document.createElement('div');
                        val.className = 'ytkit-vh-stat-value';
                        val.textContent = stat.value;
                        const lbl = document.createElement('div');
                        lbl.className = 'ytkit-vh-stat-label';
                        lbl.textContent = stat.label;
                        statEl.appendChild(val); statEl.appendChild(lbl);
                        statsGrid.appendChild(statEl);
                    });
                    statsSection.appendChild(statsGrid);
                    container.appendChild(statsSection);
                    tabContent.appendChild(container);
                }
            }

            updateVideoHiderMeta();
            renderTabContent(activeTabId);
            // The panel is built once and reused, so the lists rendered here go
            // stale the moment anything is hidden on the page. The nav handler
            // re-renders the open tab whenever the pane is selected.
            pane._ytkitRefresh = () => renderTabContent(activeTabId);
            pane._ytkitSyncVideoHiderToggle = syncVideoHiderToggle;
            return pane;
        }

        categoryOrder.forEach((cat, index) => {

            const categoryFeatures = featuresByCategory[cat];
            if (!categoryFeatures || categoryFeatures.length === 0) return;

            const config = CATEGORY_CONFIG[cat] || { icon: 'settings', color: '#60a5fa' };
            const catId = cat.replace(/[^a-zA-Z0-9]+/g, '-').replace(/-+$/, '');
            const parentFeatures = categoryFeatures.filter(f => !f.isSubFeature);
            const subFeatures = categoryFeatures.filter(f => f.isSubFeature);
            // Moved by the Shorts rule, not by its group's category mapping,
            // which moves the parent with it.
            const promotedSubFeatures = subFeatures.filter((feature) =>
                resolveSettingsPresentationCategory(feature, shortsPanelSettingKeys)
                    !== resolveSettingsPresentationCategory({ group: feature.group }, shortsPanelSettingKeys)
            );
            // Keep the established preference-first ordering, then use the
            // first three select controls as a compact category snapshot.
            const sortedParentFeatures = [...parentFeatures].sort((a, b) => {
                const aIsDropdown = a.type === 'select';
                const bIsDropdown = b.type === 'select';
                if (aIsDropdown && !bIsDropdown) return -1;
                if (!aIsDropdown && bIsDropdown) return 1;
                return 0;
            });

            const pane = document.createElement('section');
            pane.id = `ytkit-pane-${catId}`;
            pane.className = 'ytkit-pane' + (index === 0 ? ' active' : '');
            pane.dataset.category = catId;
            pane.style.setProperty('--cat-color', config.color);

            // Pane header
            const paneHeader = document.createElement('div');
            paneHeader.className = 'ytkit-pane-header';

            const paneLead = document.createElement('div');
            paneLead.className = 'ytkit-pane-lead';
            const paneIcon = document.createElement('div');
            paneIcon.className = 'ytkit-pane-icon';
            paneIcon.setAttribute('aria-hidden', 'true');
            paneIcon.appendChild((ICONS[config.icon] || ICONS.settings)());
            const paneTitle = document.createElement('div');
            paneTitle.className = 'ytkit-pane-title';

            const paneEyebrow = document.createElement('span');
            paneEyebrow.className = 'ytkit-pane-eyebrow';
            paneEyebrow.textContent = CATEGORY_META[cat]?.summary || t('settingsGroupSummaryFallback', 'Settings group');

            const paneTitleH2 = document.createElement('h2');
            paneTitleH2.textContent = categoryName(cat);
            const paneDescription = document.createElement('p');
            paneDescription.className = 'ytkit-pane-description';
            paneDescription.textContent = CATEGORY_META[cat]?.description || t(
                'settingsPaneDescriptionFallback',
                'Adjust how this part of YouTube behaves.'
            );
            paneDescription.title = paneDescription.textContent;
            const paneMeta = document.createElement('div');
            paneMeta.className = 'ytkit-pane-meta';
            const paneEnabledChip = document.createElement('span');
            paneEnabledChip.className = 'ytkit-pane-chip';
            paneEnabledChip.dataset.stat = 'enabled';
            paneEnabledChip.dataset.category = catId;
            paneEnabledChip.textContent = t('settingsCategoryOnTpl', '{count} on')
                .replace('{count}', countEnabledToggleFeatures(parentFeatures));
            const paneTotalChip = document.createElement('span');
            paneTotalChip.className = 'ytkit-pane-chip';
            paneTotalChip.textContent = t('settingsCategoryItemsTpl', '{count} items')
                .replace('{count}', parentFeatures.length);
            paneMeta.appendChild(paneEnabledChip);
            paneMeta.appendChild(paneTotalChip);

            paneTitle.appendChild(paneEyebrow);
            paneTitle.appendChild(paneTitleH2);
            paneTitle.appendChild(paneDescription);
            paneTitle.appendChild(paneMeta);
            paneLead.appendChild(paneIcon);
            paneLead.appendChild(paneTitle);

            const getPaneContextValue = (feature) => {
                const settingKey = feature.settingKey || feature.id;
                const currentValue = choiceOf(feature) ?? settingsManager.defaults[settingKey];
                if (feature.type === 'select') {
                    const options = normalizeSelectOptions(feature.options);
                    const normalizedValue = String(currentValue ?? options[0]?.value ?? '');
                    return options.find((option) => option.value === normalizedValue)?.label || normalizedValue;
                }
                if (feature.type === 'range') {
                    return feature.formatValue ? feature.formatValue(currentValue) : String(currentValue ?? '');
                }
                if (feature.type === 'color') return String(currentValue || t('schemaOverviewDiffDefault', 'Default'));
                return currentValue ? t('toggleStateOn', 'On') : t('toggleStateOff', 'Off');
            };
            const paneContextFeatures = sortedParentFeatures.slice(0, 3);
            const paneContext = document.createElement('div');
            paneContext.className = 'ytkit-pane-context';
            paneContext.setAttribute(
                'aria-label',
                t('panelPaneContextAriaTpl', '{category} current preferences')
                    .replace('{category}', () => categoryName(cat))
            );
            paneContextFeatures.forEach((feature) => {
                const item = document.createElement('div');
                item.className = 'ytkit-pane-context-item';
                const icon = document.createElement('span');
                icon.className = 'ytkit-pane-context-icon';
                icon.setAttribute('aria-hidden', 'true');
                icon.appendChild((ICONS[feature.icon] || ICONS.settings)());
                const copy = document.createElement('span');
                copy.className = 'ytkit-pane-context-copy';
                const label = document.createElement('span');
                label.className = 'ytkit-pane-context-label';
                const fullFeatureName = getFeatureName(feature);
                label.textContent = fullFeatureName
                    .replace(/^(Persistent|Preferred|Initial)\s+/, '')
                    .replace(/^Download\s+(?=Quality$)/, '')
                    .replace(/\s+(Selector|Format|Language)$/, '');
                label.title = fullFeatureName;
                const value = document.createElement('strong');
                value.className = 'ytkit-pane-context-value';
                value.dataset.featureId = feature.id;
                value.textContent = getPaneContextValue(feature);
                value.title = value.textContent;
                copy.appendChild(label);
                copy.appendChild(value);
                item.appendChild(icon);
                item.appendChild(copy);
                paneContext.appendChild(item);
            });

            const toggleAllLabel = document.createElement('label');
            toggleAllLabel.className = 'ytkit-toggle-all';

            const toggleAllText = document.createElement('span');
            toggleAllText.textContent = t('commonAll', 'All');

            const toggleAllSwitch = document.createElement('div');
            toggleAllSwitch.className = 'ytkit-switch';

            const toggleAllInput = document.createElement('input');
            toggleAllInput.type = 'checkbox';
            toggleAllInput.className = 'ytkit-toggle-all-cb';
            toggleAllInput.dataset.category = catId;

            const toggleAllTrack = document.createElement('span');
            toggleAllTrack.className = 'ytkit-switch-track';

            const toggleAllThumb = document.createElement('span');
            toggleAllThumb.className = 'ytkit-switch-thumb';

            toggleAllTrack.appendChild(toggleAllThumb);
            toggleAllSwitch.appendChild(toggleAllInput);
            toggleAllSwitch.appendChild(toggleAllTrack);
            toggleAllLabel.appendChild(toggleAllText);
            toggleAllLabel.appendChild(toggleAllSwitch);
            toggleAllInput.setAttribute('aria-label', t('settingsEnableAllAriaTpl', 'Enable all settings in {category}')
                .replace('{category}', () => categoryName(cat)));

            const paneActions = document.createElement('div');
            paneActions.className = 'ytkit-pane-actions';

            // Reset group button
            const resetBtn = document.createElement('button');
            resetBtn.type = 'button';
            resetBtn.className = 'ytkit-reset-group-btn';
            resetBtn.title = t('settingsResetGroupTitle', 'Reset this group to defaults');
            resetBtn.textContent = t('commonReset', 'Reset');
            // Reset/Undo must follow the key a feature actually stores
            // under: ~23 features (uiStyle, colorTheme, customCssCode, …) use
            // a settingKey that differs from their id, and keying on the id
            // silently skipped every one of them.
            const settingKeyOf = (feature) => feature.settingKey || feature.id;
            const syncFeatureControl = (feature) => {
                const value = choiceOf(feature);
                const toggle = document.getElementById(`ytkit-toggle-${feature.id}`);
                if (toggle) {
                    toggle.checked = Boolean(value);
                    const switchEl = toggle.closest('.ytkit-switch');
                    if (switchEl) switchEl.classList.toggle('active', toggle.checked);
                }
                const select = document.getElementById(`ytkit-select-${feature.id}`);
                if (select) showSelectValue(select, value);
                const range = document.getElementById(`ytkit-range-${feature.id}`);
                if (range) {
                    const shown = value ?? range.min;
                    range.value = shown;
                    // The saved number, which the popup can set beyond the slider's ends.
                    const display = range.parentElement?.querySelector('.ytkit-range-value');
                    if (display) display.textContent = feature.formatValue ? feature.formatValue(shown) : shown;
                }
                const color = document.getElementById(`ytkit-color-${feature.id}`);
                if (color) color.value = value || '#3b82f6';
                const input = document.getElementById(`ytkit-input-${feature.id}`);
                if (input) input.value = value ?? '';
                const contextValue = document.querySelector(`.ytkit-pane-context-value[data-feature-id="${feature.id}"]`);
                if (contextValue) {
                    contextValue.textContent = getPaneContextValue(feature);
                    contextValue.title = contextValue.textContent;
                }
            };
            const applyFeatureValue = (feature, value, reason, on = value) => {
                appState.settings[settingKeyOf(feature)] = value;
                if (feature.offValue !== undefined) appState.settings[feature.id] = on;
                try { destroyFeatureLifecycle(feature, reason); } catch (err) {
                    DebugManager.log('Reset', `Destroy failed for "${feature.id}": ${err.message}`);
                }
                if (on || feature.holdsOn?.(appState.settings) === true) {
                    try { initFeatureLifecycle(feature, reason); } catch (err) {
                        DebugManager.log('Reset', `Init failed for "${feature.id}": ${err.message}`);
                    }
                }
            };
            resetBtn.onclick = () => {
                const categoryFeatures = featuresByCategory[cat];
                const backup = {};
                const switchedOn = {};
                categoryFeatures.forEach(f => { backup[settingKeyOf(f)] = appState.settings[settingKeyOf(f)]; });
                categoryFeatures.filter(f => f.offValue !== undefined).forEach(f => { switchedOn[f.id] = !!appState.settings[f.id]; });
                categoryFeatures.forEach(f => {
                    const defaultValue = settingsManager.defaults[settingKeyOf(f)];
                    if (defaultValue !== undefined) applyFeatureValue(f, defaultValue, 'group-reset', f.offValue === undefined ? defaultValue : settingsManager.defaults[f.id]);
                });
                settingsManager.save(appState.settings);
                updateAllToggleStates();
                setPanelStatus(t('settingsResetDoneTpl', '{category} reset to defaults. Undo is available in the toast.')
                    .replace('{category}', () => categoryName(cat)), 'warn');
                categoryFeatures.forEach(syncFeatureControl);
                showToast(t('settingsResetToastTpl', '“{category}” reset to defaults').replace('{category}', () => categoryName(cat)), '#f97316', {
                    duration: 5,
                    action: { text: t('toastActionUndo', 'Undo'), onClick: async () => {
                    categoryFeatures.forEach(f => {
                        const previous = backup[settingKeyOf(f)];
                        if (previous !== undefined) applyFeatureValue(f, previous, 'group-reset-undo', switchedOn[f.id]);
                    });
                    settingsManager.save(appState.settings);
                    updateAllToggleStates();
                    setPanelStatus(t('settingsResetRestoredTpl', '{category} restored.').replace('{category}', () => categoryName(cat)), 'success');
                    categoryFeatures.forEach(syncFeatureControl);
                    showToast(t('settingsResetRestoredToastTpl', '“{category}” restored').replace('{category}', () => categoryName(cat)), '#22c55e');
                }}});
            };
            paneActions.appendChild(resetBtn);
            paneActions.appendChild(toggleAllLabel);

            paneHeader.appendChild(paneLead);
            if (paneContextFeatures.length > 0) paneHeader.appendChild(paneContext);
            paneHeader.appendChild(paneActions);
            pane.appendChild(paneHeader);

            // MediaDL status banner for Downloads pane
            if (cat === 'Downloads') {
                const banner = document.createElement('div');
                banner.id = 'ytkit-mediadl-banner';
                banner.className = 'ytkit-mediadl-banner';
                banner.dataset.state = 'checking';
                banner.setAttribute('role', 'region');
                banner.setAttribute('aria-labelledby', 'ytkit-mediadl-title');
                banner.setAttribute('aria-describedby', 'ytkit-mediadl-status-text');

                const bannerTop = document.createElement('div');
                bannerTop.className = 'ytkit-mediadl-banner__top';

                const bannerLeft = document.createElement('div');
                bannerLeft.className = 'ytkit-mediadl-banner__main';
                const statusDot = document.createElement('span');
                statusDot.id = 'ytkit-mediadl-status-dot';
                statusDot.className = 'ytkit-mediadl-banner__dot';
                statusDot.setAttribute('aria-hidden', 'true');
                const bannerInfo = document.createElement('div');
                bannerInfo.className = 'ytkit-mediadl-banner__copy';
                const bannerTitle = document.createElement('div');
                bannerTitle.id = 'ytkit-mediadl-title';
                bannerTitle.className = 'ytkit-mediadl-banner__title';
                bannerTitle.textContent = 'Astra Downloader';
                const bannerStatus = document.createElement('div');
                bannerStatus.id = 'ytkit-mediadl-status-text';
                bannerStatus.className = 'ytkit-mediadl-banner__status';
                bannerStatus.setAttribute('role', 'status');
                bannerStatus.setAttribute('aria-live', 'polite');
                bannerStatus.textContent = t('settingsDlCheckingStatus', 'Checking downloader status…');
                bannerInfo.appendChild(bannerTitle);
                bannerInfo.appendChild(bannerStatus);
                bannerLeft.appendChild(statusDot);
                bannerLeft.appendChild(bannerInfo);

                const bannerActions = document.createElement('div');
                bannerActions.id = 'ytkit-mediadl-banner-actions';
                bannerActions.className = 'ytkit-mediadl-banner__actions';
                bannerActions.setAttribute('aria-label', t('settingsDlActionsAria', 'Downloader actions'));

                bannerTop.appendChild(bannerLeft);
                bannerTop.appendChild(bannerActions);
                banner.appendChild(bannerTop);

                pane.appendChild(banner);

                // Check MediaDL status and update banner
                (async () => {
                    const result = await MediaDLManager.check();
                    if (!banner.isConnected) return;
                    const text = bannerStatus;
                    const actions = bannerActions;

                    const makeBannerButton = (label, variant = 'ghost') => {
                        const button = document.createElement('button');
                        button.type = 'button';
                        button.className = `ytkit-mediadl-banner__btn ytkit-mediadl-banner__btn--${variant}`;
                        button.textContent = label;
                        return button;
                    };

                    if (result.ok) {
                        banner.dataset.state = 'ready';
                        text.textContent = t('settingsDlRunningTpl', 'Running{version}. yt-dlp server ready.')
                            .replace('{version}', result.version ? ` (v${result.version})` : '');
                        // Add a "Check" refresh button
                        const refreshBtn = makeBannerButton(t('commonRefresh', 'Refresh'));
                        refreshBtn.onclick = async () => {
                            refreshBtn.textContent = t('commonChecking', 'Checking…');
                            refreshBtn.disabled = true;
                            refreshBtn.setAttribute('aria-busy', 'true');
                            banner.dataset.state = 'checking';
                            try {
                                const r = await MediaDLManager.check(true);
                                banner.dataset.state = r.ok ? 'ready' : 'missing';
                                text.textContent = r.ok
                                    ? t('settingsDlRunningTpl', 'Running{version}. yt-dlp server ready.')
                                        .replace('{version}', r.version ? ` (v${r.version})` : '')
                                    : t('settingsDlNotConnected', 'Not connected. Local downloads need the setup helper.');
                            } catch (_) {
                                banner.dataset.state = 'missing';
                                text.textContent = t('settingsDlNotConnected', 'Not connected. Local downloads need the setup helper.');
                            } finally {
                                refreshBtn.textContent = t('commonRefresh', 'Refresh');
                                refreshBtn.disabled = false;
                                refreshBtn.setAttribute('aria-busy', 'false');
                            }
                        };
                        actions.appendChild(refreshBtn);

                        // The installer was only reachable while the companion
                        // was missing, so a reader running an older build had
                        // nowhere in Settings to get the current one. Cookie
                        // support needs companion 2.13.0, so keep the setup
                        // file one click away even when the service is healthy.
                        const updateBtn = makeBannerButton(t('settingsDlGetSetup', 'Get setup file'));
                        updateBtn.title = t('settingsDlGetSetupTitle',
                            'Download the current Astra Downloader setup file to install or update it');
                        updateBtn.onclick = async () => {
                            updateBtn.textContent = t('dlInstallDownloadingSetupShort', 'Downloading setup…');
                            updateBtn.disabled = true;
                            updateBtn.setAttribute('aria-busy', 'true');
                            let resetScheduled = false;
                            try {
                                const assist = await MediaDLManager.runInstallAssist();
                                updateBtn.textContent = assist.downloaded
                                    ? t('dlInstallSetupReady', 'Setup ready')
                                    : t('dlInstallOpenSetup', 'Open setup file');
                                updateBtn.classList.toggle('is-success', !!assist.downloaded);
                                text.textContent = assist.downloaded
                                    ? t('settingsDlSetupDownloaded', 'Setup downloaded. Open the file, finish installation, then refresh.')
                                    : t('settingsDlSetupOpened', 'Setup opened. Finish installation, then refresh.');
                                resetScheduled = true;
                                setTimeout(() => {
                                    updateBtn.textContent = t('settingsDlGetSetup', 'Get setup file');
                                    updateBtn.classList.remove('is-success');
                                    updateBtn.disabled = false;
                                }, 3500);
                            } catch (_) {
                                updateBtn.textContent = t('settingsDlGetSetup', 'Get setup file');
                                updateBtn.classList.remove('is-success');
                                updateBtn.disabled = false;
                            } finally {
                                updateBtn.setAttribute('aria-busy', 'false');
                                if (!resetScheduled && !updateBtn.disabled) updateBtn.disabled = false;
                            }
                        };
                        actions.appendChild(updateBtn);
                    } else {
                        banner.dataset.state = 'missing';
                        text.textContent = t('settingsDlNotConnected', 'Not connected. Local downloads need the setup helper.');

                        // "Try Start" button — attempts auto-start via mediadl:// protocol
                        const startBtn = makeBannerButton(t('dlInstallStartService', 'Start service'));
                        startBtn.title = t('settingsDlStartTitle', 'Try to start the Astra Downloader service');
                        startBtn.onclick = async () => {
                            startBtn.textContent = t('dlInstallStarting', 'Starting…');
                            startBtn.disabled = true;
                            startBtn.setAttribute('aria-busy', 'true');
                            banner.dataset.state = 'checking';
                            text.textContent = t('settingsDlTryingStart', 'Trying to start the Astra Downloader service…');
                            try {
                                MediaDLManager.resetAutoStart();
                                // Omitting the argument uses the manager's own
                                // documented cold-start budget (8). Passing 5 here
                                // reinstated the ~7.5s timeout the budget bump
                                // exists to avoid — a cold one-file exe needs ~12s.
                                const r = await MediaDLManager.tryAutoStart();
                                if (r.ok) {
                                    banner.dataset.state = 'ready';
                                    text.textContent = t('settingsDlRunningTpl', 'Running{version}. yt-dlp server ready.')
                                        .replace('{version}', r.version ? ` (v${r.version})` : '');
                                    startBtn.textContent = t('settingsDlRunning', 'Running');
                                    startBtn.classList.add('is-success');
                                } else {
                                    banner.dataset.state = 'missing';
                                    text.textContent = t('settingsDlStartFailed', 'The service did not start. Run setup to repair Astra Downloader.');
                                    startBtn.textContent = t('dlInstallStartService', 'Start service');
                                    startBtn.disabled = false;
                                    showToast(t('settingsDlStartFailedToast', 'Astra Downloader did not start. Run setup to repair it.'), '#f59e0b', { duration: 4 });
                                }
                            } catch (_) {
                                banner.dataset.state = 'missing';
                                text.textContent = t('settingsDlStartFailed', 'The service did not start. Run setup to repair Astra Downloader.');
                                startBtn.textContent = t('dlInstallStartService', 'Start service');
                                startBtn.disabled = false;
                            } finally {
                                startBtn.setAttribute('aria-busy', 'false');
                            }
                        };
                        actions.appendChild(startBtn);

                        // "Install" button — downloads the setup file and copies the fallback command
                        const installBtn = makeBannerButton(t('dlInstallDownloadSetup', 'Download setup'), 'accent');
                        installBtn.title = t('settingsDlDownloadTitle', 'Download the Astra Downloader setup file and reveal it in Downloads');
                        installBtn.onclick = async () => {
                            installBtn.textContent = t('commonPreparing', 'Preparing…');
                            installBtn.disabled = true;
                            banner.dataset.state = 'checking';
                            text.textContent = t('settingsDlPreparingSetup', 'Preparing the setup file…');
                            const result = await MediaDLManager.runInstallAssist();
                            installBtn.textContent = result.downloaded
                                ? t('dlInstallSetupReady', 'Setup ready')
                                : t('settingsDlOpenSetup', 'Open setup');
                            installBtn.classList.toggle('is-success', !!result.downloaded);
                            banner.dataset.state = result.downloaded ? 'ready' : 'checking';
                            text.textContent = result.downloaded
                                ? t('settingsDlSetupDownloaded', 'Setup downloaded. Open the file, finish installation, then refresh.')
                                : t('settingsDlSetupOpened', 'Setup opened. Finish installation, then refresh.');
                            setTimeout(() => {
                                installBtn.textContent = t('dlInstallDownloadSetup', 'Download setup');
                                installBtn.classList.remove('is-success');
                                installBtn.disabled = false;
                            }, 3500);
                        };
                        actions.appendChild(installBtn);

                        // "Copy command" button
                        const dlBtn = makeBannerButton(t('settingsDlCopyCommand', 'Copy command'));
                        dlBtn.title = t('settingsDlCopyCommandTitle', 'Copy the fallback PowerShell install command');
                        dlBtn.onclick = async () => {
                            const copied = await MediaDLManager.copyInstallCommand();
                            if (copied) {
                                dlBtn.textContent = t('dlInstallCommandCopied', 'Command copied');
                                text.textContent = t('settingsDlCommandCopied', 'Fallback command copied. Use it only if the setup file cannot run.');
                                showToast(t('toastDlCmdCopied', 'Fallback install command copied. Use it only if you cannot run the downloaded setup file.'), '#3b82f6', { duration: 6 });
                                setTimeout(() => { dlBtn.textContent = t('settingsDlCopyCommand', 'Copy command'); }, 3000);
                            } else {
                                void openExternalUrl(MediaDLManager.INSTALLER_URL).catch(() => {});
                            }
                        };
                        actions.appendChild(dlBtn);
                    }
                })();
            }

            // Features grid
            const grid = document.createElement('div');
            grid.className = 'ytkit-features-grid';
            const sectionDefinitions = categorySections[cat] || [{
                labelKey: 'settingsSectionControls',
                fallback: 'Controls',
                match: /.*/
            }];
            const sectionBuckets = sectionDefinitions.map(() => []);
            sortedParentFeatures.forEach((feature) => {
                const sectionIndex = sectionDefinitions.findIndex((section) => section.match.test(feature.id));
                sectionBuckets[Math.max(0, sectionIndex)].push(feature);
            });
            promotedSubFeatures.forEach((feature) => {
                const sectionIndex = sectionDefinitions.findIndex((section) => section.match.test(feature.id));
                sectionBuckets[Math.max(0, sectionIndex)].push(feature);
            });
            sectionDefinitions.forEach((sectionDefinition, sectionIndex) => {
                const sectionFeatures = sectionBuckets[sectionIndex];
                if (!sectionFeatures.length) return;
                const sectionLabel = t(sectionDefinition.labelKey, sectionDefinition.fallback);
                const featureSection = document.createElement('section');
                featureSection.className = 'ytkit-feature-section';
                featureSection.dataset.section = sectionDefinition.labelKey;
                const sectionHeading = document.createElement('h3');
                sectionHeading.className = 'ytkit-feature-section-title';
                sectionHeading.id = `ytkit-section-${catId}-${sectionIndex}`;
                sectionHeading.textContent = sectionLabel;
                featureSection.setAttribute('aria-labelledby', sectionHeading.id);
                const sectionBody = document.createElement('div');
                sectionBody.className = 'ytkit-feature-section-body';
                const sectionPromotedSubFeatures = sectionFeatures.filter(
                    (feature) => promotedSubFeatures.includes(feature)
                );
                sectionFeatures.filter((feature) => !sectionPromotedSubFeatures.includes(feature)).forEach((feature) => {
                    sectionBody.appendChild(buildFeatureCard(feature, config.color));
                    const children = subFeatures.filter((subFeature) => subFeature.parentId === feature.id);
                    if (children.length > 0) {
                        const subContainer = document.createElement('div');
                        subContainer.className = 'ytkit-sub-features';
                        subContainer.dataset.parentId = feature.id;
                        children.forEach((subFeature) => {
                            subContainer.appendChild(buildFeatureCard(subFeature, config.color, true));
                        });
                        setSubFeatureAvailability(subContainer, !!appState.settings[feature.id]);
                        sectionBody.appendChild(subContainer);
                    }
                });
                const promotedByParent = new Map();
                sectionPromotedSubFeatures.forEach((feature) => {
                    const parentId = feature.parentId || '';
                    if (!promotedByParent.has(parentId)) promotedByParent.set(parentId, []);
                    promotedByParent.get(parentId).push(feature);
                });
                promotedByParent.forEach((promotedFeatures, parentId) => {
                    const dependency = document.createElement('div');
                    dependency.className = 'ytkit-shorts-dependency';
                    const dependencyCopy = document.createElement('span');
                    dependencyCopy.textContent = t(
                        'settingsShortsDependencyCopy',
                        'Daily Shorts limits run through Digital Wellbeing.'
                    );
                    const dependencyAction = document.createElement('button');
                    dependencyAction.type = 'button';
                    dependencyAction.textContent = t(
                        'settingsShortsDependencyAction',
                        'Open Digital Wellbeing'
                    );
                    dependencyAction.addEventListener('click', () => {
                        // The page the card is drawn on. The raw group only
                        // named one while Digital Wellbeing's group had a page
                        // of its own, and a remap would have made this a no-op.
                        const parentCard = document.querySelector(`.ytkit-feature-card[data-feature-id="${parentId}"]`);
                        const parentPane = parentCard?.closest('.ytkit-pane');
                        const parentNav = parentPane && document.querySelector(`.ytkit-nav-btn[data-tab="${parentPane.id.replace('ytkit-pane-', '')}"]`);
                        if (!parentNav) return;
                        selectPanelCategory(parentNav);
                        parentCard.scrollIntoView?.({ block: 'center' });
                        parentCard.querySelector('input, select, textarea, button')?.focus?.({ preventScroll: true });
                    });
                    dependency.append(dependencyCopy, dependencyAction);
                    sectionBody.appendChild(dependency);

                    const subContainer = document.createElement('div');
                    subContainer.className = 'ytkit-sub-features ytkit-promoted-sub-features';
                    subContainer.dataset.parentId = parentId;
                    promotedFeatures.forEach((feature) => {
                        subContainer.appendChild(buildFeatureCard(feature, config.color, true));
                    });
                    setSubFeatureAvailability(subContainer, !!appState.settings[parentId]);
                    sectionBody.appendChild(subContainer);
                });
                featureSection.appendChild(sectionHeading);
                featureSection.appendChild(sectionBody);
                grid.appendChild(featureSection);
            });

            pane.appendChild(grid);
            content.appendChild(pane);

            // Mounted next to its category so the sidebar order matches.
            if (cat === 'Content') content.appendChild(buildVideoHiderPane(config));
            if (cat === 'Content') {
                const zapperPane = globalThis.YTKitFeatures?.elementZapperInstance?.buildElementZapperPane?.();
                if (zapperPane) pane.appendChild(zapperPane);
            }
        });

        function createPanelActionButton({ id, label, icon, variant = 'secondary', ariaLabel }) {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = `ytkit-btn ytkit-btn-${variant}`;
            button.id = id;
            button.setAttribute('aria-label', ariaLabel || label);
            if (icon && typeof ICONS[icon] === 'function') button.appendChild(ICONS[icon]());
            const text = document.createElement('span');
            text.textContent = label;
            button.appendChild(text);
            return button;
        }

        function makeInsightSection(title, insightKey = '') {
            const section = document.createElement('section');
            section.className = 'ytkit-insight-section';
            // Stable curation hook: the visual system shows/hides sections and
            // rows by these keys instead of nth-child position, so inserting a
            // section or row cannot silently swap which stats are visible.
            if (insightKey) section.dataset.ytkitInsightSection = insightKey;
            const heading = document.createElement('h2');
            heading.className = 'ytkit-insight-heading';
            heading.textContent = title;
            section.appendChild(heading);
            return section;
        }

        function makeStatusRow(label, value, tone = 'neutral', id = '', insightKey = '') {
            const row = document.createElement('div');
            row.className = 'ytkit-status-row';
            row.dataset.tone = tone;
            if (insightKey) row.dataset.ytkitInsight = insightKey;
            const dot = document.createElement('span');
            dot.className = 'ytkit-status-dot';
            dot.setAttribute('aria-hidden', 'true');
            const labelEl = document.createElement('span');
            labelEl.className = 'ytkit-status-label';
            labelEl.textContent = label;
            const valueEl = document.createElement('span');
            valueEl.className = 'ytkit-status-value';
            if (id) valueEl.id = id;
            valueEl.textContent = value;
            row.appendChild(dot);
            row.appendChild(labelEl);
            row.appendChild(valueEl);
            return row;
        }

        function buildPanelInsightsRail() {
            const topLevelFeatures = liveFeatureList.filter((feature) => !feature.isSubFeature);
            const populatedSections = categoryOrder.filter((cat) => (featuresByCategory[cat] || []).length > 0).length;
            const rail = document.createElement('aside');
            rail.className = 'ytkit-insights';
            rail.setAttribute('aria-label', t('settingsInsightsAria', 'Settings status and backup actions'));

            const statusSection = makeInsightSection(t('settingsInsightsStatus', 'Status'), 'status');
            const statusCard = document.createElement('div');
            statusCard.className = 'ytkit-insight-card ytkit-status-card';
            const statusHero = document.createElement('div');
            statusHero.className = 'ytkit-status-hero';
            const statusHeroIcon = document.createElement('div');
            statusHeroIcon.className = 'ytkit-status-hero-icon';
            statusHeroIcon.setAttribute('aria-hidden', 'true');
            statusHeroIcon.appendChild(ICONS.check());
            const statusHeroCopy = document.createElement('div');
            statusHeroCopy.className = 'ytkit-status-hero-copy';
            const statusHeroTitle = document.createElement('strong');
            statusHeroTitle.textContent = t('commonReady', 'Ready');
            const statusHeroMeta = document.createElement('span');
            statusHeroMeta.textContent = t('settingsInsightsReadyDesc', 'Controls are loaded. Service health appears beside affected features.');
            statusHeroCopy.appendChild(statusHeroTitle);
            statusHeroCopy.appendChild(statusHeroMeta);
            statusHero.appendChild(statusHeroIcon);
            statusHero.appendChild(statusHeroCopy);
            statusCard.appendChild(statusHero);
            statusCard.appendChild(makeStatusRow(t('settingsInsightsExtension', 'Extension'), `v${YTKIT_VERSION}`, 'ok', '', 'extension'));
            statusCard.appendChild(makeStatusRow(t('settingsInsightsLiveApply', 'Live apply'), t('commonActive', 'Active'), 'ok', '', 'live-apply'));
            statusCard.appendChild(makeStatusRow(t('settingsInsightsEnabled', 'Enabled'), `${countEnabledToggleFeatures(topLevelFeatures)}/${topLevelFeatures.length}`, 'info', 'ytkit-insight-enabled-count', 'enabled'));
            statusCard.appendChild(makeStatusRow(t('settingsInsightsSections', 'Sections'), String(populatedSections), 'neutral', 'ytkit-insight-section-count', 'sections'));
            statusCard.appendChild(makeStatusRow(t('settingsInsightsProfile', 'Profile'), getActiveSettingsProfileLabel(), 'neutral', 'ytkit-insight-profile-name', 'profile'));
            statusSection.appendChild(statusCard);
            rail.appendChild(statusSection);

            const backupSection = makeInsightSection(t('settingsInsightsHealth', 'Health'), 'health');
            const backupCard = document.createElement('div');
            backupCard.className = 'ytkit-insight-card ytkit-backup-card';
            backupCard.appendChild(makeStatusRow(t('settingsInsightsLastSave', 'Last save'), t('settingsInsightsSavedLocally', 'Saved locally'), 'ok', 'ytkit-insight-saved-state'));
            backupCard.appendChild(makeStatusRow(t('settingsInsightsRuleEngine', 'Rule engine'), t('commonReady', 'Ready'), 'ok'));
            backupCard.appendChild(makeStatusRow(t('settingsInsightsRecovery', 'Recovery'), t('settingsInsightsUndoToasts', 'Undo toasts'), 'info'));
            backupSection.appendChild(backupCard);
            rail.appendChild(backupSection);

            const changesSection = makeInsightSection('Recent Activity', 'recent-activity');
            const changesCard = document.createElement('div');
            changesCard.className = 'ytkit-insight-card';
            const recentList = document.createElement('dl');
            recentList.className = 'ytkit-recent-list';
            [
                ['Active section', 'ytkit-insight-active-section', 'Video Player'],
                ['Save mode', '', 'Instant'],
                ['Recovery', '', 'Undo toasts'],
                ['Last export', 'ytkit-insight-last-export', 'Not yet'],
                ['Last import', 'ytkit-insight-last-import', 'Not yet']
            ].forEach(([label, id, value]) => {
                const term = document.createElement('dt');
                term.textContent = label;
                const desc = document.createElement('dd');
                if (id) desc.id = id;
                desc.textContent = value;
                recentList.appendChild(term);
                recentList.appendChild(desc);
            });
            changesCard.appendChild(recentList);
            changesSection.appendChild(changesCard);
            rail.appendChild(changesSection);

            return rail;
        }

        const insights = buildPanelInsightsRail();

        body.appendChild(sidebar);
        body.appendChild(content);
        body.appendChild(insights);

        // Footer
        const footer = document.createElement('footer');
        footer.className = 'ytkit-footer';

        const footerLeft = document.createElement('div');
        footerLeft.className = 'ytkit-footer-left';

        const githubLink = document.createElement('a');
        githubLink.href = 'https://github.com/SysAdminDoc/Astra-Deck';
        githubLink.target = '_blank';
        githubLink.rel = 'noopener noreferrer';
        githubLink.className = 'ytkit-github';
        githubLink.title = t('settingsGitHubTitle', 'View on GitHub');
        githubLink.setAttribute('aria-label', githubLink.title);
        githubLink.appendChild(ICONS.github());

        // Userscript installs have no popup, so this is their way to the
        // diagnostics bundle; extension users get it here too.
        const diagnosticsBtn = document.createElement('button');
        diagnosticsBtn.type = 'button';
        diagnosticsBtn.id = 'ytkit-copy-diagnostics';
        diagnosticsBtn.className = 'ytkit-github';
        diagnosticsBtn.title = t('settingsCopyDiagnosticsTitle', 'Copy diagnostics for a bug report');
        diagnosticsBtn.setAttribute('aria-label', diagnosticsBtn.title);
        diagnosticsBtn.style.cssText = 'cursor: pointer;';
        const bugIcon = ICONS.bug();
        bugIcon.style.color = 'currentColor';
        diagnosticsBtn.appendChild(bugIcon);
        diagnosticsBtn.addEventListener('click', async () => {
            try {
                const outcome = await copyBugReportBundle();
                const message = outcome === 'copied'
                    ? t('statusDiagCopied', 'Diagnostic copied to clipboard.')
                    : t('statusDiagSaved', 'Diagnostic log saved.');
                createToast(message, 'success');
                setPanelStatus(message, 'success');
            } catch (_) {
                // reason: the toast and panel status tell the user it failed
                const failed = t('statusDiagSaveFail', 'Could not save log');
                createToast(failed, 'error');
                setPanelStatus(failed, 'error');
            }
        });

        // Local downloader installer button
        const ytToolsBtn = document.createElement('button');
        ytToolsBtn.type = 'button';
        ytToolsBtn.className = 'ytkit-github';
        ytToolsBtn.classList.add('ytkit-downloader-link');
        ytToolsBtn.title = t('settingsDownloaderSetupTitle', 'Download the Astra Deck downloader setup file');
        ytToolsBtn.setAttribute('aria-label', t(
            'settingsDownloaderSetupTitle',
            'Download the Astra Deck downloader setup file'
        ));
        ytToolsBtn.style.cssText = 'cursor: pointer;';
        const dlIcon = ICONS.download();
        dlIcon.style.color = 'currentColor';
        ytToolsBtn.appendChild(dlIcon);

        ytToolsBtn.addEventListener('click', () => {
            MediaDLManager.runInstallAssist().catch(() => {
                void openExternalUrl(MediaDLManager.INSTALLER_URL).catch(() => {});
            });
        });
        const ytToolsLink = ytToolsBtn; // Alias for existing appendChild call

        const versionSpan = document.createElement('span');
        versionSpan.className = 'ytkit-version';
        versionSpan.textContent = t('settingsVersionPrefix', 'v') + YTKIT_VERSION;

        footerLeft.appendChild(githubLink);
        if (typeof copyBugReportBundle === 'function') footerLeft.appendChild(diagnosticsBtn);
        footerLeft.appendChild(ytToolsLink);
        footerLeft.appendChild(versionSpan);
        footerLeft.classList.add('ytkit-sidebar-footer');
        sidebar.appendChild(footerLeft);

        const footerStatus = document.createElement('span');
        footerStatus.className = 'ytkit-panel-status';
        footerStatus.id = 'ytkit-panel-status';
        footerStatus.setAttribute('role', 'status');
        footerStatus.setAttribute('aria-live', 'polite');
        footerStatus.dataset.tone = 'idle';
        footerStatus.textContent = t('settingsFooterSaved', 'Saved');

        const footerRight = document.createElement('div');
        footerRight.className = 'ytkit-footer-right';
        const footerActions = document.createElement('div');
        footerActions.className = 'ytkit-action-stack ytkit-footer-actions';
        footerActions.appendChild(createPanelActionButton({
            id: 'ytkit-export',
            label: t('commonExport', 'Export'),
            icon: 'download',
            variant: 'secondary',
            ariaLabel: t('settingsExportAriaTpl', 'Export {brand} settings').replace('{brand}', () => BRAND.name)
        }));
        footerActions.appendChild(createPanelActionButton({
            id: 'ytkit-import',
            label: t('commonImport', 'Import'),
            icon: 'upload',
            variant: 'secondary',
            ariaLabel: t('settingsImportAriaTpl', 'Import {brand} settings').replace('{brand}', () => BRAND.name)
        }));
        const historyImportAction = createPanelActionButton({
            id: 'ytkit-import-history',
            label: t('settingsImportHistoryLabel', 'Import History'),
            icon: 'upload',
            variant: 'secondary',
            ariaLabel: t('settingsImportHistoryAriaLabel', 'Import YouTube Takeout watch history')
        });
        historyImportAction.title = t('settingsImportHistoryAriaLabel', 'Import YouTube Takeout watch history');
        footerActions.appendChild(historyImportAction);
        footerActions.appendChild(createPanelActionButton({
            id: 'ytkit-reset-active-section',
            label: t('commonReset', 'Reset'),
            icon: 'settings',
            variant: 'danger',
            ariaLabel: t('settingsResetSectionAria', 'Reset the active settings section to defaults')
        }));
        footerActions.appendChild(createPanelActionButton({
            id: 'ytkit-close-footer',
            label: t('commonDone', 'Done'),
            icon: 'check',
            variant: 'primary',
            ariaLabel: t('panelCloseAria', 'Close settings')
        }));
        footerRight.appendChild(footerActions);

        footer.appendChild(footerStatus);
        footer.appendChild(footerRight);

        // Under 901px the sidebar turns into one row of category tabs with no
        // room for these tools, so they move into the footer beside the save
        // status and go back when the window widens. Moving the one element
        // keeps its ids and its place in the tab order single.
        const narrowPanelQuery = typeof globalThis.matchMedia === 'function'
            ? globalThis.matchMedia('(max-width: 900px)')
            : null;
        let panelWasConnected = false;
        const placeSidebarTools = () => {
            // A panel that was rebuilt or removed lets go of its listener.
            if (panel.isConnected) panelWasConnected = true;
            else if (panelWasConnected) {
                narrowPanelQuery?.removeEventListener?.('change', placeSidebarTools);
                return;
            }
            const narrow = !!narrowPanelQuery?.matches;
            if (narrow && footerLeft.parentElement !== footer) footer.insertBefore(footerLeft, footerRight);
            else if (!narrow && footerLeft.parentElement !== sidebar) sidebar.appendChild(footerLeft);
            footer.classList.toggle('ytkit-footer--tools', narrow);
        };
        placeSidebarTools();
        narrowPanelQuery?.addEventListener?.('change', placeSidebarTools);

        panel.appendChild(header);
        // Before the release note, which stamps the version it falls back on.
        newSettingKeys();
        const releaseNote = buildReleaseNote();
        if (releaseNote) panel.appendChild(releaseNote);
        panel.appendChild(body);
        panel.appendChild(footer);
        paintNewFilter(panel);

        document.body.appendChild(overlay);
        document.body.appendChild(panel);

        // Per-setting reset, delegated. One listener on the panel rather than a
        // button wired into every one of ~480 cards, and it survives the cards
        // being rebuilt by a search or a category switch.
        panel.addEventListener('click', (event) => {
            const trigger = event.target?.closest?.('.ytkit-card-reset');
            if (!trigger) return;
            const card = trigger.closest('.ytkit-feature-card');
            if (!card) return;
            event.preventDefault();
            event.stopPropagation();
            resetSingleSetting(card.dataset.featureId, card.dataset.settingKey);
        });

        openPanelToDeepLinkedSetting(panel);

        syncPanelCategorySelection(panel.querySelector('.ytkit-nav-btn.active') || panel.querySelector('.ytkit-nav-btn'));

        if (panel.dir === 'rtl') {
            injectStyle(`
                #ytkit-settings-panel[dir="rtl"] .ytkit-sidebar { border-right: none; border-left: 1px solid rgba(255,255,255,0.08); }
                #ytkit-settings-panel[dir="rtl"] .ytkit-command-search .ytkit-search-icon { left: auto !important; right: 16px !important; }
                #ytkit-settings-panel[dir="rtl"] .ytkit-command-search .ytkit-search-actions { right: auto !important; left: 8px !important; }
                #ytkit-settings-panel[dir="rtl"] .ytkit-command-search .ytkit-search-meta { right: auto !important; left: auto !important; }
                #ytkit-settings-panel[dir="rtl"] .ytkit-command-search .ytkit-search-input { padding: 0 44px 0 78px !important; }
                #ytkit-settings-panel[dir="rtl"] .ytkit-command-search .ytkit-search-input { padding-left: var(--ytkit-search-room, 78px) !important; }
                #ytkit-settings-panel[dir="rtl"] .ytkit-feature-card { text-align: right; }
            `, 'ytkit-rtl-panel', true);
        }

        attachUIEventListeners();
        updateAllToggleStates();
        updatePanelInsightState();
    }

function buildFeatureCard(f, accentColor, isSubFeature = false) {
        const card = document.createElement('div');
        const featureType = f.type || 'toggle';
        const featureName = getFeatureName(f);
        const featureDescription = String(getFeatureDescription(f) || '').trim();
        card.className = 'ytkit-feature-card'
            + ` ytkit-feature-card--${featureType}`
            + (isSubFeature ? ' ytkit-sub-card' : '')
            + (f.type === 'textarea' ? ' ytkit-textarea-card' : '')
            + (f.type === 'select' ? ' ytkit-select-card' : '')
            + (f.type === 'info' ? ' ytkit-info-card' : '')
            + (f.type === 'range' ? ' ytkit-range-card' : '')
            + (f.type === 'color' ? ' ytkit-color-card' : '');
        card.dataset.featureId = f.id;
        card.dataset.featureType = featureType;
        card.dataset.settingKey = f.settingKey || f.id;
        card.dataset.searchText = [
            featureName,
            featureDescription,
            f.id,
            f.settingKey,
            f.group,
            CATEGORY_META[f.group]?.name,
            f.type,
            f.parentId,
            ...(f.type === 'select' ? normalizeSelectOptions(f.options).map((option) => option.label) : []),
            ...(Array.isArray(f.pages) ? f.pages.map(formatPageLabel) : [])
        ].filter(Boolean).join(' ').toLowerCase();
        card.setAttribute('role', 'group');
        card.setAttribute('aria-label', featureName);
        if (accentColor) card.style.setProperty('--cat-color', accentColor);


        // Apply enabled accent stripe for boolean features
        const _cardIsEnabled = f._arrayKey
            ? (appState.settings[f._arrayKey] || []).includes(f._arrayValue)
            : (f.type !== 'select' && f.type !== 'color' && f.type !== 'range' && appState.settings[f.id]);
        if (_cardIsEnabled && !isSubFeature) card.classList.add('ytkit-card-enabled');

        // Info cards span the document without reintroducing a one-off boxed surface.
        if (f.type === 'info') {
            card.style.gridColumn = '1 / -1';
        }

        const featureMain = document.createElement('div');
        featureMain.className = 'ytkit-feature-main';

        const glyph = document.createElement('div');
        glyph.className = 'ytkit-feature-glyph';
        glyph.setAttribute('aria-hidden', 'true');
        glyph.style.setProperty('--feature-color', accentColor || '#ff4e45');
        glyph.appendChild((ICONS[f.icon] || ICONS.settings)());

        const info = document.createElement('div');
        info.className = 'ytkit-feature-info';

        const meta = document.createElement('div');
        meta.className = 'ytkit-feature-meta';
        let hasMeta = false;
        if (isSubFeature) {
            const typeBadge = document.createElement('span');
            typeBadge.className = 'ytkit-feature-badge';
            typeBadge.textContent = t('settingsSubFeatureBadge', 'Sub');
            meta.appendChild(typeBadge);
            hasMeta = true;
        }
        if (f.pages && f.pages.length === 1) {
            const pageBadge = document.createElement('span');
            pageBadge.className = 'ytkit-feature-badge ytkit-feature-badge-muted';
            pageBadge.textContent = formatPageLabel(f.pages[0]);
            meta.appendChild(pageBadge);
            hasMeta = true;
        }
        const featureHealth = getFeatureHealthSnapshot().find((entry) => entry.id === f.id);
        if (featureHealth && (featureHealth.status === 'degraded' || featureHealth.status?.endsWith('-error'))) {
            card.classList.add('ytkit-feature-card--degraded');
            const healthBadge = document.createElement('span');
            healthBadge.className = 'ytkit-feature-badge';
            healthBadge.dataset.tone = 'warning';
            const healthLabel = t('settingsHealthNeedsAttention', 'Needs attention');
            // `featureHealth.lastError` is `String(error.message)` from the
            // registry, so it used to put an untranslated exception in the
            // tooltip and, because aria-label overrode the visible text, that
            // exception was the ONLY thing a screen reader announced. The
            // localized cause sentence goes in the tooltip, and the accessible
            // name keeps the visible label in front of it.
            const healthCopy = describeHealthBadgeCopy(healthLabel, featureName, featureHealth.lastError);
            healthBadge.textContent = healthLabel;
            healthBadge.title = healthCopy.detail;
            healthBadge.setAttribute('aria-label', healthCopy.announcement);
            meta.appendChild(healthBadge);
            hasMeta = true;
        }

        const name = document.createElement('h3');
        name.className = 'ytkit-feature-name';
        name.textContent = featureName;

        const descriptionText = featureDescription;
        card.title = descriptionText || featureName;

        if (hasMeta) info.appendChild(meta);
        info.appendChild(name);
        if (descriptionText) {
            const description = document.createElement('p');
            description.className = 'ytkit-feature-desc';
            description.textContent = descriptionText;
            info.appendChild(description);
        }
        // Known-breakage notice. The feature's own toggle is untouched — the
        // user's choice is still their choice — so without this the row would
        // read as ON while nothing happened on the page. The copy is localized
        // here and the link is built from the entry's issue NUMBER, so nothing
        // the feed says reaches the user verbatim.
        const disableNotice = getFeatureDisableNotice(f.id);
        if (disableNotice) {
            card.classList.add('ytkit-feature-known-broken');
            const notice = document.createElement('p');
            notice.className = 'ytkit-feature-broken-note';
            notice.appendChild(document.createTextNode(t(
                'settingsFeatureKnownBroken',
                'Paused: a YouTube change broke this feature in this version of Astra Deck. '
                + 'Your setting is untouched and it starts working again when a fix ships.'
            ) + ' '));
            const issueLink = document.createElement('a');
            issueLink.className = 'ytkit-feature-broken-link';
            issueLink.href = disableNotice.issueUrl;
            issueLink.target = '_blank';
            issueLink.rel = 'noopener noreferrer';
            issueLink.textContent = t('settingsFeatureKnownBrokenIssueTpl', 'Issue #{issue}')
                .replace('{issue}', String(disableNotice.issue));
            notice.appendChild(issueLink);
            info.appendChild(notice);
        }
        const otherCopyNote = buildOtherCopyNote(f.id);
        if (otherCopyNote) info.appendChild(otherCopyNote);
        // The notice list itself, when the last refresh failed and Astra is
        // using its older signed copy.
        const feedStatus = f.id === 'featureDisableFeed' ? getFeatureDisableFeedStatus() : null;
        if (feedStatus?.state === 'stale') {
            const formatDate = (ms) => new Date(ms).toLocaleDateString(globalThis.YTKitCore?.formatLocale?.(), { month: 'short', day: 'numeric' });
            const stale = document.createElement('p');
            stale.className = 'ytkit-feature-broken-note ytkit-feature-feed-stale';
            stale.textContent = t(
                'settingsFeatureFeedStaleTpl',
                'Couldn\'t refresh the notice list. Using the copy checked {checked}, which is good until {expires}.'
            ).replace('{checked}', formatDate(feedStatus.checkedAt)).replace('{expires}', formatDate(feedStatus.expiresAt));
            info.appendChild(stale);
        }

        featureMain.appendChild(glyph);
        featureMain.appendChild(info);

        // Feature preview tooltip — also mirrored into aria-description so
        // assistive tech hears what sighted users see on hover/focus-within.
        const previewText = FEATURE_PREVIEWS[f.id];
        if (previewText) {
            card.dataset.preview = previewText;
            card.setAttribute('aria-description', previewText);
            card.classList.add('ytkit-has-preview');
        }

        card.appendChild(featureMain);

        const buildControls = {
            settingsProfiles: buildProfileControls,
            watchTimeTracker: buildWatchTimeTotals,
            hideVideosPassedOver: buildPassedOverTotals
        }[f.id]
            || (f._RECIPE ? buildPresetChanges : null);
        if (buildControls || typeof f.render === 'function') {
            const custom = buildControls ? buildControls(f) : f.render(card);
            if (custom instanceof Element) {
                custom.classList.add('ytkit-feature-custom');
                card.appendChild(custom);
            }
        }

        if (f.type === 'info') {
            // info-type features have no interactive control
        } else if (f.type === 'textarea') {
            const fieldShell = document.createElement('div');
            fieldShell.className = 'ytkit-field-shell ytkit-textarea-shell';
            const textarea = document.createElement('textarea');
            textarea.className = 'ytkit-input';
            textarea.id = `ytkit-input-${f.id}`;
            textarea.setAttribute('aria-label', featureName);
            textarea.placeholder = f.placeholder || t('settingsWordListPlaceholder', 'word1, word2, phrase');
            // The schema's own bound, enforced by the browser. Without it this
            // field happily produced a value the export and sync paths then
            // refused, so the setting looked saved and the backup was broken.
            const textareaEntry = globalThis.__YTKIT_SETTINGS_SCHEMA__
                ?.findSettingEntry?.(f.settingKey || f.id);
            if (typeof textareaEntry?.maxLength === 'number') {
                textarea.maxLength = textareaEntry.maxLength;
            }
            textarea.value = appState.settings[f.settingKey || f.id] ?? '';
            const hint = document.createElement('p');
            hint.className = 'ytkit-input-hint';
            hint.id = `ytkit-input-hint-${f.id}`;
            hint.setAttribute('role', 'alert');
            hint.hidden = true;
            textarea.setAttribute('aria-describedby', hint.id);
            // Auto-save on blur for textarea features
            textarea.addEventListener('blur', () => {
                const key = f.settingKey || f.id;
                const refused = refusedText(textarea, f);
                // Going to another tab or window blurs the box as well, but it
                // keeps its place. A half-typed line waits there.
                if (refused && document.activeElement === textarea) return;
                if (refused && textarea._ytkitGoodTexts) textarea.value = textBeforeRefused(textarea, refused);
                delete textarea._ytkitGoodTexts;
                const kept = textToSave(textarea, f);
                if (textarea.value !== kept) textarea.value = kept;
                showRefusedText(textarea, f, refused, true);
                const nextValue = textarea.value;
                appState.settings[key] = nextValue;
                settingsManager.save(appState.settings);
                document.dispatchEvent(new CustomEvent('ytkit-settings-changed', { detail: { key } }));
            });
            fieldShell.appendChild(textarea);
            fieldShell.appendChild(hint);

            card.appendChild(fieldShell);
        } else if (f.type === 'select') {
            const selectShell = document.createElement('label');
            selectShell.className = 'ytkit-select-shell';
            selectShell.setAttribute('for', `ytkit-select-${f.id}`);

            const select = document.createElement('select');
            select.className = 'ytkit-select';
            select.id = `ytkit-select-${f.id}`;
            select.setAttribute('aria-label', featureName);
            select.name = f.settingKey || f.id;
            const options = normalizeSelectOptions(f.options);
            const currentValue = String(choiceOf(f) ?? options[0]?.value ?? '');
            for (const optionDef of options) {
                const option = document.createElement('option');
                option.value = optionDef.value;
                option.textContent = optionDef.label;
                option.selected = optionDef.value === currentValue;
                select.appendChild(option);
            }
            showSelectValue(select, currentValue);

            const chrome = document.createElement('span');
            chrome.className = 'ytkit-select-shell-chrome';
            chrome.setAttribute('aria-hidden', 'true');

            selectShell.appendChild(select);
            selectShell.appendChild(chrome);
            card.appendChild(selectShell);
        } else if (f.type === 'range') {
            const settingKey = f.settingKey || f.id;
            const currentVal = appState.settings[settingKey] ?? f.min ?? 0;
            const wrapper = document.createElement('div');
            wrapper.className = 'ytkit-range-shell';
            const slider = document.createElement('input');
            slider.type = 'range';
            slider.min = f.min ?? 0;
            slider.max = f.max ?? 100;
            slider.step = f.step ?? 1;
            slider.value = currentVal;
            slider.className = 'ytkit-range';
            slider.id = `ytkit-range-${f.id}`;
            slider.setAttribute('aria-label', featureName);
            const valDisplay = document.createElement('span');
            valDisplay.className = 'ytkit-range-value';
            valDisplay.textContent = f.formatValue ? f.formatValue(currentVal) : currentVal;
            slider.oninput = () => { valDisplay.textContent = f.formatValue ? f.formatValue(slider.value) : slider.value; };
            wrapper.appendChild(slider);
            wrapper.appendChild(valDisplay);
            card.appendChild(wrapper);
        } else if (f.type === 'color') {
            const settingKey = f.settingKey || f.id;
            const currentVal = appState.settings[settingKey] || '';
            const wrapper = document.createElement('div');
            wrapper.className = 'ytkit-color-shell';
            const colorInput = document.createElement('input');
            colorInput.type = 'color';
            colorInput.id = `ytkit-color-${f.id}`;
            colorInput.setAttribute('aria-label', featureName);
            colorInput.value = currentVal || '#3b82f6';
            colorInput.className = 'ytkit-color-input';
            const clearBtn = document.createElement('button');
            clearBtn.type = 'button';
            clearBtn.className = 'ytkit-color-clear';
            clearBtn.setAttribute('aria-label', t(
                'settingsFeatureClearAriaTpl',
                'Clear {featureName}'
            ).replace('{featureName}', () => featureName));
            clearBtn.textContent = t('commonClear', 'Clear');
            // Back to the shipped colour. It used to store a fixed blue, which
            // turned "no accent override" into a blue override.
            clearBtn.onclick = () => { driveCardControl(f.id, settingsManager?.defaults?.[settingKey] ?? ''); };
            wrapper.appendChild(colorInput);
            wrapper.appendChild(clearBtn);
            card.appendChild(wrapper);
        } else {
            // For array-toggle sub-features, check array membership instead of boolean
            const isEnabled = f._arrayKey
                ? (appState.settings[f._arrayKey] || []).includes(f._arrayValue)
                : appState.settings[f.id];
            const switchDiv = document.createElement('div');
            switchDiv.className = 'ytkit-switch' + (isEnabled ? ' active' : '');
            switchDiv.style.setProperty('--switch-color', accentColor);

            const input = document.createElement('input');
            input.type = 'checkbox';
            input.className = 'ytkit-feature-cb';
            input.id = `ytkit-toggle-${f.id}`;
            input.setAttribute('aria-label', featureName);
            input.checked = isEnabled;

            const track = document.createElement('span');
            track.className = 'ytkit-switch-track';

            const thumb = document.createElement('span');
            thumb.className = 'ytkit-switch-thumb';

            const iconWrap = document.createElement('span');
            iconWrap.className = 'ytkit-switch-icon';
            iconWrap.appendChild(ICONS.check());

            thumb.appendChild(iconWrap);
            track.appendChild(thumb);
            switchDiv.appendChild(input);
            switchDiv.appendChild(track);
            card.appendChild(switchDiv);
        }

        // Reset this one setting. Appended LAST on purpose: the overlay smoke and a
        // screen reader both take the first interactive element in the card as its
        // control, and a hidden utility button in front of the real one reads as a
        // card with no control at all. Rendered on every card and hidden by CSS
        // unless the card is marked changed, so the button does not have to be
        // added and removed as values move; `updateAllToggleStates` maintains
        // the marker.
        if (f.type !== 'info') {
            const resetBtn = document.createElement('button');
            resetBtn.type = 'button';
            resetBtn.className = 'ytkit-card-reset';
            resetBtn.textContent = t('settingsCardReset', 'Reset');
            resetBtn.title = t('settingsCardResetTitleTpl', 'Reset “{name}” to its default')
                .replace('{name}', () => featureName);
            resetBtn.setAttribute('aria-label', resetBtn.title);
            card.appendChild(resetBtn);
        }

        return card;
    }

    // Settings Profiles: the picker in the setting's own card, shown while it's
    // on. The feature in ytkit.js does the work and offers the undo; this only
    // draws it, and redraws when a setting moves (updateAllToggleStates).
    const make = (tag, className, props = {}) => Object.assign(document.createElement(tag), { className }, props);
    const button = (text, onClick) => make('button', 'ytkit-selector-health__btn', { type: 'button', textContent: text, onclick: onClick });

    // A preset flips a dozen settings at once, so its card names them.
    function buildPresetChanges(preset) {
        const changes = globalThis.__YTKIT_SETTINGS_SCHEMA__?.describePresetChanges?.(preset.id, t, globalThis.YTKitCore?.formatLocale?.());
        if (!changes) return null;
        const box = make('details', 'ytkit-preset-changes');
        box.append(make('summary', '', { textContent: changes.summary }),
            ...changes.lines.map((text) => make('p', '', { textContent: text })));
        return box;
    }

    // Number tiles; each named value is the element to write its text into.
    function metricTiles(labels) {
        const tiles = make('div', 'ytkit-selector-health__metrics');
        const values = {};
        for (const [name, label] of Object.entries(labels)) {
            values[name] = make('strong', '');
            const node = make('div', 'ytkit-selector-health__metric');
            node.append(values[name], make('span', '', { textContent: label }));
            tiles.append(node);
        }
        return { tiles, values };
    }

    // Shown as long as there are counts, so they can still be cleared after
    // the switch is off.
    function buildPassedOverTotals() {
        const KEY = 'ytkit-passed-over';
        const box = make('div', 'ytkit-profiles');
        const { tiles, values } = metricTiles({
            counted: t('passedOverCounted', 'Videos counted'),
            hidden: t('passedOverHidden', 'Kept off Home')
        });
        const refresh = () => {
            const entries = Object.values(storageReadJSON(KEY, {}));
            const limit = Number(appState.settings.hideVideosPassedOverVisits) || 5;
            const on = appState.settings.hideVideosPassedOver === true;
            const totals = { counted: entries.length, hidden: on ? entries.filter((entry) => entry?.[0] >= limit).length : 0 };
            box.hidden = !on && !entries.length;
            for (const [name, node] of Object.entries(values)) {
                const text = totals[name].toLocaleString(globalThis.YTKitCore?.formatLocale?.());
                if (node.textContent !== text) node.textContent = text;
            }
            clear.disabled = !entries.length;
        };
        const store = async (counts) => {
            const result = await storageWrite(KEY, counts, { immediate: true });
            refresh();
            globalThis.YTKitFeatures?.passedOver?.current?.refilter();
            return result?.ok !== false;
        };
        const clear = button(t('passedOverClear', 'Forget counts'), async () => {
            const before = storageReadJSON(KEY, {});
            if (!await store({})) {
                showToast(t('videoHiderImportedRulesSaveFailed', "That change wasn't saved. Try again."), '#ef4444');
                return;
            }
            showToast(t('passedOverCleared', 'Counts cleared'), '#22c55e', {
                duration: 8,
                action: { text: t('toastActionUndo', 'Undo'), onClick: () => store(before) }
            });
        });
        const actions = make('div', 'ytkit-selector-health__actions');
        actions.append(clear);
        box.append(tiles, actions);
        box._ytkitRefresh = refresh;
        refresh();
        return box;
    }

    function buildWatchTimeTotals(tracker) {
        const box = make('div', 'ytkit-profiles');
        box.dataset.followsSetting = 'watchTimeTracker';
        box.hidden = appState.settings.watchTimeTracker !== true;
        const { tiles, values } = metricTiles({
            today: t('relativeAgeToday', 'Today'),
            week: t('watchTimeWeek', 'Last 7 days'),
            total: t('whaStatAllTime', 'All time')
        });
        const refresh = () => {
            const totals = tracker.totals();
            for (const [span, node] of Object.entries(values)) {
                const text = tracker._formatDuration(totals[span]);
                if (node.textContent !== text) node.textContent = text;
            }
        };
        const actions = make('div', 'ytkit-selector-health__actions');
        // Not just "Reset": the card has one of those, for the switch.
        actions.append(button(t('watchTimeReset', 'Reset totals'), async () => {
            const undo = await tracker.reset();
            if (!undo) {
                showToast(t('videoHiderImportedRulesSaveFailed', "That change wasn't saved. Try again."), '#ef4444');
                return;
            }
            showToast(t('watchTimeResetDone', 'Watch time reset'), '#22c55e', {
                duration: 8,
                action: { text: t('toastActionUndo', 'Undo'), onClick: undo }
            });
        }));
        box.append(tiles, actions);
        tracker._onTotals = refresh;
        box._ytkitRefresh = refresh;
        refresh();
        return box;
    }

    function buildProfileControls(profiles) {
        const box = make('div', 'ytkit-profiles');
        box.dataset.followsSetting = 'settingsProfiles';
        box.hidden = appState.settings.settingsProfiles !== true;

        const status = make('p', 'ytkit-profiles__status');
        status.setAttribute('role', 'status');
        const select = make('select', 'ytkit-profiles__field');
        select.setAttribute('aria-label', t('settingsProfilesPick', 'Saved profiles'));
        const act = (work) => async () => {
            box.setAttribute('aria-busy', 'true');
            try {
                await work(select.value);
            } finally {
                box.removeAttribute('aria-busy');
                refresh();
                // The button just pressed is now off or gone.
                (profiles.names().length ? select : input).focus();
            }
        };
        const applyBtn = button(t('settingsProfilesApply', 'Apply'), act((name) => profiles.load(name)));
        applyBtn.classList.add('ytkit-selector-health__btn--primary');
        const updateBtn = button(t('settingsProfilesUpdate', 'Save changes'), act((name) => profiles.save(name)));
        const renameBtn = button(t('settingsProfilesRename', 'Rename'), () => setRenaming(select.value));
        const deleteBtn = button(t('settingsProfilesDelete', 'Delete'), act((name) => profiles.delete(name)));
        const pickRow = make('div', 'ytkit-profiles__row');
        pickRow.append(select, applyBtn);
        const actions = make('div', 'ytkit-selector-health__actions');
        actions.append(updateBtn, renameBtn, deleteBtn);

        // Which two the top bar switch shows. With two profiles there is
        // nothing to pick.
        const sideRow = make('div', 'ytkit-profiles__row');
        const sideLabel = make('span', 'ytkit-profiles__status', { id: 'ytkit-profiles-sides', textContent: t('settingsProfilesSwitch', 'In the top bar') });
        sideRow.setAttribute('role', 'group');
        sideRow.setAttribute('aria-labelledby', 'ytkit-profiles-sides');
        const sides = [t('settingsProfilesSwitchFirst', 'First profile'), t('settingsProfilesSwitchSecond', 'Second profile')].map((label, index) => {
            const side = make('select', 'ytkit-profiles__field');
            side.setAttribute('aria-label', label);
            side.addEventListener('change', async () => {
                await profiles.setSwitchSide(index, side.value);
                refresh();
            });
            return side;
        });
        sideRow.append(sideLabel, ...sides);

        // One box for both a new name and a rename.
        const form = make('form', 'ytkit-profiles__row');
        const input = make('input', 'ytkit-profiles__field', {
            type: 'text', maxLength: 64, autocomplete: 'off',
            placeholder: t('settingsProfilesNamePlaceholder', 'Name for these settings')
        });
        input.setAttribute('aria-describedby', 'ytkit-profiles-hint');
        const submit = make('button', 'ytkit-selector-health__btn', { type: 'submit' });
        const cancelBtn = button(t('settingsProfilesCancel', 'Cancel'), () => { setRenaming(null); renameBtn.focus(); });
        form.append(input, submit, cancelBtn);
        const hint = make('p', 'ytkit-profiles__hint', { id: 'ytkit-profiles-hint', hidden: true });
        hint.setAttribute('role', 'alert');
        const showProblem = (problem) => {
            hint.hidden = !problem;
            input.toggleAttribute('aria-invalid', !!problem);
            if (problem) input.setAttribute('aria-invalid', 'true');
            hint.textContent = !problem ? '' : problem === 'taken'
                ? t('settingsProfilesNameTaken', 'You already have a profile with that name.')
                : t('settingsProfilesNameInvalid', 'Type a name of up to 64 characters, without <, > or \\.');
        };

        let renaming = null;
        function setRenaming(name) {
            renaming = name;
            input.value = name || '';
            showProblem(null);
            refresh();
            if (name) { input.focus(); input.select(); }
        }
        input.addEventListener('input', () => showProblem(null));
        input.addEventListener('keydown', (event) => {
            if (event.key !== 'Escape' || renaming === null) return;
            // Both: the browser closes the panel itself on an Escape nobody
            // claimed, whether or not the event went any further.
            event.preventDefault();
            event.stopPropagation();
            cancelBtn.click();
        });
        form.addEventListener('submit', async (event) => {
            event.preventDefault();
            const problem = profiles.nameProblem(input.value, renaming);
            showProblem(problem);
            if (problem) { input.focus(); return; }
            const name = input.value.trim();
            const done = renaming === null ? await profiles.save(name) : await profiles.rename(renaming, name);
            if (!done) return;
            setRenaming(null);
            select.value = name;
            refresh();
            select.focus();
        });

        function refresh() {
            const names = profiles.names();
            const active = profiles._activeName();
            const shown = Array.from(select.children, (option) => option.value);
            if (shown.join('\n') !== names.join('\n')) {
                const picked = names.includes(select.value) ? select.value : active;
                select.replaceChildren(...names.map((name) => make('option', '', { value: name, textContent: name })));
                if (names.includes(picked)) select.value = picked;
            }
            const using = names.includes(active);
            const changed = using && profiles.isChanged(active);
            const status_ = !names.length
                ? t('settingsProfilesEmpty', 'No profiles yet. Name your current settings to save them as one.')
                : !using ? t('settingsProfilesNoneActive', 'Pick a profile and press Apply to switch to it.')
                    : (changed ? t('settingsProfilesChangedTpl', 'Using {name}, with changes not saved to it.')
                        : t('settingsProfilesActiveTpl', 'Using {name}.')).replace('{name}', () => active);
            if (status.textContent !== status_) status.textContent = status_;
            pickRow.hidden = actions.hidden = !names.length || renaming !== null;
            sideRow.hidden = names.length < 3 || appState.settings.profileSwitchButton !== true;
            if (!sideRow.hidden) {
                const pair = profiles.switchPair();
                sides.forEach((side, index) => {
                    if (Array.from(side.children, (option) => option.value).join('\n') !== names.join('\n')) {
                        side.replaceChildren(...names.map((name) => make('option', '', { value: name, textContent: name })));
                    }
                    side.value = pair[index];
                });
            }
            updateBtn.hidden = !(changed && select.value === active);
            applyBtn.disabled = using && !changed && select.value === active;
            cancelBtn.hidden = renaming === null;
            input.setAttribute('aria-label', renaming === null
                ? t('settingsProfilesNewName', 'New profile name')
                : t('settingsProfilesRenameTpl', 'New name for {name}').replace('{name}', () => renaming));
            submit.textContent = renaming === null ? t('settingsProfilesSave', 'Save') : t('settingsProfilesRename', 'Rename');
        }
        select.addEventListener('change', refresh);
        box._ytkitRefresh = refresh;
        box.append(status, pickRow, actions, sideRow, form, hint);
        refresh();
        return box;
    }

// SponsorBlock, DeArrow or Return YouTube Dislike is installed as well. The row
    // says which of the two is working and lets the user pick the other.
function buildOtherCopyNote(id) {
        const copies = globalThis.YTKitFeatures?.otherCopies?.current;
        const name = copies?.nameOf(id);
        if (!name) return null;
        const note = document.createElement('p');
        note.className = 'ytkit-feature-broken-note ytkit-other-copy-note';
        const text = document.createElement('span');
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'ytkit-feature-note-action';
        note._ytkitRefresh = () => {
            // Switched off, there's nothing of Astra's to stand by.
            note.hidden = appState.settings[id] !== true || !copies.isFound(id);
            const standingBy = copies.isStandingBy(id);
            text.textContent = (standingBy
                ? t('otherCopyStandingByTpl', '{name} is also installed, so Astra\'s version is standing by.')
                : t('otherCopyBothTpl', '{name} is also installed, and both are running.')).replace('{name}', () => name);
            button.textContent = standingBy
                ? t('otherCopyUseAstra', 'Use Astra\'s anyway')
                : t('otherCopyUseOtherTpl', 'Leave it to {name}').replace('{name}', () => name);
        };
        button.addEventListener('click', () => copies.useAstra([id], copies.isStandingBy(id)));
        note.append(text, button);
        note._ytkitRefresh();
        return note;
    }

function updateAllToggleStates() {
        document.querySelectorAll('.ytkit-other-copy-note').forEach((note) => note._ytkitRefresh?.());
        document.querySelectorAll('.ytkit-feature-custom').forEach((controls) => {
            if (appState.settings[controls.dataset.followsSetting] !== false) controls._ytkitRefresh?.();
        });
        globalThis.YTKitCore?.refreshShortsLedgerPresentation?.(document, ledgerSettings(), t);
        // A card note about another setting (Video Loop Button's Player Dock
        // note) shows while that setting is on. Every refresh re-reads it, so
        // the popup, another tab, an import or an undo moves it too.
        document.querySelectorAll('[data-follows-setting]').forEach((note) => {
            note.hidden = appState.settings[note.dataset.followsSetting] === false;
        });
        // The changed marker drives both the per-card reset button's visibility
        // and the "Changed" filter, so it is refreshed wherever controls are.
        document.querySelectorAll('.ytkit-feature-card').forEach((card) => {
            card.dataset.changed = cardDiffersFromDefault(card) ? '1' : '';
        });
        document.querySelectorAll('.ytkit-toggle-all-cb').forEach(cb => {
            const catId = cb.dataset.category;
            const pane = document.getElementById(`ytkit-pane-${catId}`);
            if (!pane) return;
            const featureToggles = pane.querySelectorAll('.ytkit-feature-cb');
            const allChecked = featureToggles.length > 0 && Array.from(featureToggles).every(t => t.checked);
            cb.checked = allChecked;

            // Update switch visual state
            const switchEl = cb.closest('.ytkit-switch');
            if (switchEl) {
                switchEl.classList.toggle('active', allChecked);
            }
        });

        document.getElementById('ytkit-pane-Video-Hider')?._ytkitSyncVideoHiderToggle?.();

        // Update nav counts
        document.querySelectorAll('.ytkit-nav-btn').forEach(btn => {
            const catId = btn.dataset.tab;
            const pane = document.getElementById(`ytkit-pane-${catId}`);
            if (!pane) return;
            // Panes without feature cards (Video Hider) count stored list
            // entries instead; the generic enabled/total pass would zero them.
            if (typeof btn._ytkitRefreshCount === 'function') {
                btn._ytkitRefreshCount();
                return;
            }
            const paneFeatures = Array.from(pane.querySelectorAll('.ytkit-feature-card:not(.ytkit-sub-card)'))
                .map(card => getFeatureById(card.dataset.featureId))
                .filter(Boolean);
            const enabledCount = countEnabledToggleFeatures(paneFeatures);
            const totalCount = Number(btn.dataset.totalCount || paneFeatures.length || 0);
            const countEl = btn.querySelector('.ytkit-nav-count');
            if (countEl) {
                countEl.textContent = t(
                    'settingsCategoryFractionTpl',
                    '{enabled}/{total}'
                ).replace('{enabled}', enabledCount).replace('{total}', totalCount);
                countEl.classList.remove('is-match');
            }
            const stateEl = btn.querySelector('.ytkit-nav-state');
            if (stateEl) {
                stateEl.dataset.tone = enabledCount === 0 ? 'empty' : enabledCount >= totalCount ? 'complete' : 'partial';
            }
            const paneEnabledChip = pane.querySelector('.ytkit-pane-chip[data-stat="enabled"]');
            if (paneEnabledChip) paneEnabledChip.textContent = t(
                'settingsCategoryOnTpl',
                '{count} on'
            ).replace('{count}', enabledCount);
        });

        const sidebarEnabledCount = document.getElementById('ytkit-sidebar-enabled-count');
        if (sidebarEnabledCount) {
            const topLevelFeatures = liveFeatureList.filter((feature) => !feature.isSubFeature);
            sidebarEnabledCount.textContent = String(countEnabledToggleFeatures(topLevelFeatures));
        }

        const activeSearchInput = document.getElementById('ytkit-search');
        if (activeSearchInput?.value.trim() && typeof _panelSearchUpdater === 'function') {
            _panelSearchUpdater(activeSearchInput.value, { preserveScroll: true });
        }
        updatePanelInsightState();
    }

function attachUIEventListeners() {
        const doc = document;

        const clearPanelSearch = (focusInput = false) => {
            const searchInput = doc.getElementById('ytkit-search');
            if (!searchInput) return;
            if (searchInput.value) {
                searchInput.value = '';
            }
            if (typeof _panelSearchUpdater === 'function') {
                _panelSearchUpdater('');
            }
            if (focusInput) {
                searchInput.focus({ preventScroll: true });
            }
        };

        if (!_globalUIListenersAttached) {
            // Auto-close panel on SPA navigation — prevents overlay persisting on home/other pages
            doc.addEventListener('yt-navigate-start', () => {
                setSettingsPanelOpen(false);
            });

            _globalUIListenersAttached = true;
        }

        if (_panelUIListenersAttached || !document.getElementById('ytkit-settings-panel')) return;
        _panelUIListenersAttached = true;

        // Close panel + Tab navigation (single delegated handler)
        doc.addEventListener('click', (e) => {
            if (!isSettingsPanelOpen()) return;
            if (e.target.closest('.ytkit-close') || e.target.closest('#ytkit-close-footer')) {
                setSettingsPanelOpen(false);
                return;
            }
            if (e.target.closest('#ytkit-search-clear') || e.target.closest('#ytkit-search-state-clear')) {
                clearPanelSearch(true);
                return;
            }
            const navBtn = e.target.closest('.ytkit-nav-btn');
            if (navBtn) {
                selectPanelCategory(navBtn);
                // Clear search on tab click
                const searchInput = doc.getElementById('ytkit-search');
                if (searchInput && searchInput.value) {
                    searchInput.value = '';
                    searchInput.dispatchEvent(new Event('input', { bubbles: true }));
                }
                return;
            }
            // Export/Import
            if (e.target.closest('#ytkit-export')) {
                const configString = settingsManager.exportAllSettings();
                handleFileExport('astra_deck_settings.json', configString);
                createToast(t('settingsExportedToast', 'Settings exported successfully'), 'success');
                setPanelStatus(t('settingsExportedStatus', 'Settings exported. The download is ready.'), 'success');
                const lastExport = doc.getElementById('ytkit-insight-last-export');
                if (lastExport) lastExport.textContent = t('commonJustNow', 'Just now');
                return;
            }
            if (e.target.closest('#ytkit-reset-active-section')) {
                const activePane = doc.querySelector('.ytkit-pane.active');
                const activeName = doc.querySelector('.ytkit-nav-btn.active .ytkit-nav-label')?.textContent || 'active section';
                const sectionReset = activePane?.querySelector('.ytkit-reset-group-btn');
                if (sectionReset) {
                    sectionReset.click();
                setPanelStatus(t('settingsResetDoneTpl', '{category} reset to defaults. Undo is available in the toast.')
                    .replace('{category}', activeName), 'warn');
                } else {
                    setPanelStatus(t('settingsResetChooseSection', 'Choose a settings section before resetting.'), 'warn');
                }
                return;
            }
            // An import and its Undo write through this tab, so the storage
            // echoes are skipped as its own and each feature is handed the new
            // value here. A list left off keeps its old copy in memory, and
            // the next change to it saves that copy over the import: the
            // marked-watched list was missing.
            // Watch time joins only when the import (or its Undo) says it
            // replaced it: Watch Time Tracker then drops its cached ledger,
            // which would otherwise be saved back over the restored one on
            // the next tick. Comparing the stored value before and after
            // also fired when the tracker saved during the import, and threw
            // away the seconds it hadn't saved yet.
            const reloadImportedLists = (source, replacedKeys) => {
                const lists = [
                    [STORAGE_KEYS.settings, settingsManager.defaults],
                    [STORAGE_KEYS.hiddenVideos, []],
                    [STORAGE_KEYS.allowedVideos, []],
                    [STORAGE_KEYS.markedWatchedVideos, []],
                    [STORAGE_KEYS.blockedChannels, []],
                    [STORAGE_KEYS.allowedChannels, []],
                    [STORAGE_KEYS.importedFilterRules, []],
                    [STORAGE_KEYS.bookmarks, {}]
                ];
                if (STORAGE_KEYS.watchTime && Array.isArray(replacedKeys) && replacedKeys.includes(STORAGE_KEYS.watchTime)) {
                    lists.push([STORAGE_KEYS.watchTime, { days: {}, total: 0 }]);
                }
                handleExternalStorageChanges(Object.fromEntries(lists.map(([key, fallback]) => [
                    key, { newValue: StorageManager.get(key, fallback) }
                ])), source, { forceApplyLocal: true });
            };
            if (e.target.closest('#ytkit-import')) {
                handleFileImport(async (content) => {
                    const result = await settingsManager.importAllSettingsDetailed(content);
                    if (result?.ok) {
                        reloadImportedLists('import', result.replacedKeys);
                        showToast(result.message, '#22c55e', {
                            duration: 8,
                            action: {
                                text: t('toastActionUndo', 'Undo'),
                                onClick: async () => {
                                    const undo = await settingsManager.undoLastSettingsImport();
                                    if (undo?.ok) {
                                        reloadImportedLists('import-undo', undo.replacedKeys);
                                        showToast(undo.message, '#6b7280', { duration: 4, tone: 'neutral' });
                                        setPanelStatus(undo.message, 'warn');
                                    } else {
                                        const message = undo?.message || t('settingsImportUndoUnavailable', 'Import undo is no longer available.');
                                        showToast(message, '#f59e0b', { duration: 4, tone: 'warning' });
                                        setPanelStatus(message, 'warn');
                                    }
                                }
                            }
                        });
                        setPanelStatus(t('settingsImportDoneTpl', '{message} Undo is available in the toast.')
                            .replace('{message}', result.message), 'success');
                        const lastImport = doc.getElementById('ytkit-insight-last-import');
                        if (lastImport) lastImport.textContent = t('commonJustNow', 'Just now');
                    } else {
                        const message = result?.message || t('settingsImportInvalid', 'Import failed. Choose a valid Astra Deck settings export.');
                        createToast(message, 'error');
                        setPanelStatus(message, 'error');
                    }
                // UnTrap's export is saved as a .txt file.
                }, { accept: '.json,application/json,.txt,text/plain' });
                return;
            }
            if (e.target.closest('#ytkit-import-history')) {
                const preImportStats = StorageManager.get(STORAGE_KEYS.watchTime, null);
                handleFileImport(async (content) => {
                    const result = settingsManager.importYouTubeTakeoutWatchHistory(content);
                    if (result?.ok) {
                        const lastImport = doc.getElementById('ytkit-insight-last-import');
                        if (lastImport) lastImport.textContent = t('commonJustNow', 'Just now');
                        if (result.changed) {
                            handleExternalStorageChanges({
                                [STORAGE_KEYS.watchTime]: { newValue: StorageManager.get(STORAGE_KEYS.watchTime, { days: {}, total: 0 }) }
                            }, 'takeout-import', { forceApplyLocal: true });
                        }
                        // One undo contract, not two. A first-ever import used to
                        // get no undo at all, purely because there was no prior
                        // watch-time record to snapshot — which is exactly the case
                        // where the user is least sure the import was a good idea.
                        // Restoring the empty shape is the correct inverse of
                        // "there was nothing here before".
                        const undoTarget = preImportStats !== null ? preImportStats : { days: {}, total: 0 };
                        showToast(result.message, '#22c55e', {
                            duration: 8,
                            action: {
                                text: t('toastActionUndo', 'Undo'),
                                onClick: () => {
                                    StorageManager.setSync(STORAGE_KEYS.watchTime, undoTarget);
                                    handleExternalStorageChanges({
                                        [STORAGE_KEYS.watchTime]: { newValue: undoTarget }
                                    }, 'takeout-undo', { forceApplyLocal: true });
                                    const undoMessage = t('statusTakeoutImportUndone', 'Takeout import undone');
                                    createToast(undoMessage, 'success');
                                    setPanelStatus(undoMessage, 'success');
                                }
                            }
                        });
                        setPanelStatus(result.message, result.statusTone || result.tone || 'success');
                    } else {
                        const message = result?.message || t('settingsTakeoutImportInvalid', 'Import failed. Choose a valid YouTube Takeout watch-history JSON file.');
                        createToast(message, 'error');
                        setPanelStatus(message, 'error');
                    }
                }, { maxBytes: 500 * 1024 * 1024 });
            }
        });

        // Search functionality (debounced)
        let _searchDebounce = null;
        const BEST_MATCHES = 5;
        const _searchEntries = new WeakMap();
        // The English names, for someone who knows a setting by them while
        // using Astra in another language. Read on the first such search.
        let _englishMessages = null;
        let _englishAsked = false;
        function loadEnglishMessages() {
            if (_englishAsked || panelLanguage() === 'en') return;
            _englishAsked = true;
            globalThis.YTKitBrowser?.readLocaleMessages?.('en').then((messages) => {
                _englishMessages = messages;
                refreshChangedFilterView();
            }).catch((error) => {
                _englishAsked = false;
                DebugManager.log('Settings search', 'English names could not be read', error?.message);
            });
        }

        function searchEntryFor(card) {
            const rest = card.dataset.searchText
                || card.querySelector('.ytkit-feature-desc')?.textContent || '';
            const known = _searchEntries.get(card);
            if (known && known.rest === rest && known.english === _englishMessages) return known.entry;
            const key = `feature_${String(card.dataset.featureId || '').replace(/[^A-Za-z0-9]/g, '_')}`;
            const entry = globalThis.__YTKIT_SETTINGS_SCHEMA__.settingSearchEntry(card, {
                names: [card.querySelector('.ytkit-feature-name')?.textContent, _englishMessages?.[`${key}_name`]],
                phrases: [t(`${key}_search`, ''), _englishMessages?.[`${key}_search`]],
                rest
            });
            _searchEntries.set(card, { entry, rest, english: _englishMessages });
            return entry;
        }

        function showBestMatches(cards) {
            const best = doc.getElementById('ytkit-search-best');
            if (!best) return;
            best.querySelectorAll('button').forEach((button) => button.remove());
            best.hidden = cards.length === 0;
            for (const card of cards) {
                const button = document.createElement('button');
                button.type = 'button';
                button.className = 'ytkit-search-best-match';
                button.textContent = card.querySelector('.ytkit-feature-name')?.textContent || card.dataset.featureId;
                button.addEventListener('click', () => {
                    landOnCard(doc.getElementById('ytkit-settings-panel'), card);
                    _deepLinkFocus = null;
                });
                best.appendChild(button);
            }
        }

        function updateSearchState(rawLabel, query, matchCount) {
            const searchMeta = doc.getElementById('ytkit-search-count');
            const searchClearBtn = doc.getElementById('ytkit-search-clear');
            const searchState = doc.getElementById('ytkit-search-state');
            const searchStateTitle = doc.getElementById('ytkit-search-state-title');
            const searchStateCopy = doc.getElementById('ytkit-search-state-copy');

            if (searchClearBtn) searchClearBtn.hidden = !query;

            if (!query) {
                if (searchMeta) searchMeta.textContent = t('commonAll', 'All');
                if (searchState) {
                    searchState.hidden = true;
                    searchState.classList.remove('is-empty');
                }
                return;
            }

            if (searchMeta) {
                searchMeta.textContent = matchCount > 0
                    ? tCount(matchCount, 'settingsSearchSectionMatchesTpl', '{count} match', '{count} matches')
                    : t('settingsSearchNoMatches', 'No matches');
            }

            if (!searchState || !searchStateTitle || !searchStateCopy) return;

            searchState.hidden = false;
            searchState.classList.toggle('is-empty', matchCount === 0);

            if (matchCount > 0) {
                searchStateTitle.textContent = tCount(matchCount, 'settingsSearchMatchingTpl',
                    '{count} matching setting', '{count} matching settings');
                searchStateCopy.textContent = t('settingsSearchResultsTpl', 'Results for “{query}”. Changes save as you make them.')
                    // A function replacement: rawLabel is the raw search box
                    // text, and String.replace expands dollar-ampersand and
                    // friends inside a STRING replacement — a user typing one
                    // rewrites the message meant to quote them back.
                    .replace('{query}', () => rawLabel);
            } else {
                searchStateTitle.textContent = t('settingsSearchNoneTpl', 'No settings found for “{query}”')
                    // A function replacement: rawLabel is the raw search box
                    // text, and String.replace expands dollar-ampersand and
                    // friends inside a STRING replacement — a user typing one
                    // rewrites the message meant to quote them back.
                    .replace('{query}', () => rawLabel);
                searchStateCopy.textContent = t('settingsSearchHint', 'Try a feature name, page, or words like comments, transcript, download, or theme.');
            }
        }

        doc.addEventListener('input', (e) => {
            if (!isSettingsPanelOpen()) return;
            if (e.target.matches('#ytkit-search')) {
                clearTimeout(_searchDebounce);
                _searchDebounce = setTimeout(() => { _handleSearch(e.target.value); }, 150);
                return;
            }
        });
        function _handleSearch(rawQuery, options = {}) {
            const query = rawQuery.toLowerCase().trim();
            const rawLabel = rawQuery.trim();
            const allCards = doc.querySelectorAll('.ytkit-feature-card');
            const allPanes = doc.querySelectorAll('.ytkit-pane');
            const allNavBtns = doc.querySelectorAll('.ytkit-nav-btn');
            const contentArea = doc.querySelector('.ytkit-content');
            const preserveScroll = options.preserveScroll === true;

            _panelSearchUpdater = _handleSearch;

            // Cards, sections and sub-lists hide with the `hidden` property.
            // An inline display:none lost to the visual system's
            // `display: grid !important` on every card, so for a long time the
            // search counted its matches and hid nothing; the panel's
            // `[hidden] { display: none !important; }` rule wins that fight.
            // Clear all previous highlights
            doc.querySelectorAll('.ytkit-feature-name, .ytkit-feature-desc').forEach(el => {
                if (el._originalText !== undefined) el.textContent = el._originalText;
            });
            allCards.forEach(card => {
                card.hidden = false;
                card.classList.remove('ytkit-search-context-card');
                delete card.dataset.searchMatched;
            });
            doc.querySelectorAll('.ytkit-feature-section').forEach((section) => {
                section.hidden = false;
            });
            allPanes.forEach(pane => pane.classList.remove('ytkit-search-active', 'ytkit-search-empty-pane'));
            allNavBtns.forEach(btn => btn.classList.remove('ytkit-search-empty-nav'));
            showBestMatches([]);

            const keepCard = _changedOnly ? cardDiffersFromDefault : _newOnly ? cardIsNew : null;
            if (!query && keepCard) {
                const searchClearBtn = doc.getElementById('ytkit-search-clear');
                if (searchClearBtn) searchClearBtn.hidden = true;
                // No query, but one of the two filters is on. Same one-pass
                // rule as the search branch below, minus the highlighting.
                let keptCount = 0;
                allCards.forEach((card) => {
                    const keep = keepCard(card);
                    card.hidden = !keep;
                    if (keep) {
                        keptCount += 1;
                        card.dataset.searchMatched = 'true';
                    }
                });
                allPanes.forEach((pane) => {
                    pane.classList.add('ytkit-search-active');
                    pane.setAttribute('aria-hidden', 'false');
                });
                doc.querySelectorAll('.ytkit-sub-features').forEach((sub) => {
                    const visible = Array.from(sub.querySelectorAll('.ytkit-feature-card'))
                        .some((card) => !card.hidden);
                    sub.hidden = !visible;
                    // A new option under a feature that's off can't be used
                    // yet, so the feature it belongs to is shown with it.
                    const parentCard = _newOnly && visible
                        && doc.querySelector(`.ytkit-feature-card[data-feature-id="${sub.dataset.parentId}"]`);
                    if (parentCard?.hidden) {
                        parentCard.hidden = false;
                        parentCard.classList.add('ytkit-search-context-card');
                    }
                    setSubFeatureAvailability(sub, !!appState.settings[sub.dataset.parentId]);
                });
                doc.querySelectorAll('.ytkit-feature-section').forEach((section) => {
                    const visible = Array.from(section.querySelectorAll('.ytkit-feature-card'))
                        .some((card) => !card.hidden);
                    section.hidden = !visible;
                });
                allNavBtns.forEach((btn) => {
                    const pane = doc.getElementById(`ytkit-pane-${btn.dataset.tab}`);
                    if (!pane) return;
                    if (typeof btn._ytkitRefreshCount === 'function') {
                        pane.classList.add('ytkit-search-empty-pane');
                        btn.classList.add('ytkit-search-empty-nav');
                        return;
                    }
                    const visibleCards = Array.from(pane.querySelectorAll('.ytkit-feature-card')).filter((card) => !card.hidden).length;
                    pane.classList.toggle('ytkit-search-empty-pane', visibleCards === 0);
                    btn.classList.toggle('ytkit-search-empty-nav', visibleCards === 0);
                });
                const searchMetaEl = doc.getElementById('ytkit-search-count');
                if (searchMetaEl) {
                    if (_newOnly) {
                        searchMetaEl.textContent = t('settingsNewCountTpl', '{count} new').replace('{count}', String(keptCount));
                    } else {
                        searchMetaEl.textContent = keptCount > 0
                            ? t('settingsChangedCountTpl', '{count} changed').replace('{count}', String(keptCount))
                            : t('settingsChangedNone', 'Nothing changed');
                    }
                }
                const searchState = doc.getElementById('ytkit-search-state');
                const searchStateTitle = doc.getElementById('ytkit-search-state-title');
                const searchStateCopy = doc.getElementById('ytkit-search-state-copy');
                if (searchState && searchStateTitle && searchStateCopy) {
                    if (keptCount === 0) {
                        searchState.hidden = false;
                        searchState.classList.add('is-empty');
                        searchStateTitle.textContent = t('settingsChangedNone', 'Nothing changed');
                        searchStateCopy.textContent = t('schemaOverviewDiffEmpty', 'All settings use their defaults.');
                    } else {
                        searchState.hidden = true;
                        searchState.classList.remove('is-empty');
                    }
                }
                updateAllToggleStates();
                return;
            }

            if (!query) {
                // Reset to normal view
                doc.querySelectorAll('.ytkit-sub-features').forEach(sub => {
                    sub.hidden = false;
                    const parentId = sub.dataset.parentId;
                    const enabled = appState.settings[parentId];
                    setSubFeatureAvailability(sub, !!enabled);
                });
                // Restore normal tab behavior
                if (!doc.querySelector('.ytkit-pane.active')) {
                    allPanes[0]?.classList.add('active');
                    allNavBtns[0]?.classList.add('active');
                }
                syncPanelCategorySelection(doc.querySelector('.ytkit-nav-btn.active') || allNavBtns[0]);
                updateSearchState('', '', 0);
                updateAllToggleStates();
                return;
            }

            // Show all panes for searching
            allPanes.forEach(pane => {
                pane.classList.add('ytkit-search-active');
                pane.setAttribute('aria-hidden', 'false');
            });
            // Search must not fake availability: clearing only the opacity and
            // pointer-events left `inert`, `aria-disabled` and the per-control
            // disabled flags in place, so a matching sub-feature of a disabled
            // parent looked enabled and ignored every click. Re-assert the real
            // parent state instead.
            doc.querySelectorAll('.ytkit-sub-features').forEach(sub => {
                setSubFeatureAvailability(sub, !!appState.settings[sub.dataset.parentId]);
            });

            const { findSearchMarks, rankSettingSearch } = globalThis.__YTKIT_SETTINGS_SCHEMA__;
            const highlightText = (el) => {
                if (!el) return;
                if (el._originalText === undefined) el._originalText = el.textContent;
                const text = el._originalText;
                el.textContent = '';
                let done = 0;
                for (const [start, end] of findSearchMarks(text, rawQuery)) {
                    el.appendChild(document.createTextNode(text.slice(done, start)));
                    const mark = document.createElement('mark');
                    mark.className = 'ytkit-search-mark';
                    mark.textContent = text.slice(start, end);
                    el.appendChild(mark);
                    done = end;
                }
                el.appendChild(document.createTextNode(text.slice(done)));
            };

            loadEnglishMessages();
            // Both filters, one pass. A card has to satisfy the query AND the
            // Changed or New toggle, or the two disagree about display and
            // whichever ran last wins.
            const found = rankSettingSearch(Array.from(allCards, searchEntryFor), rawQuery)
                .map((match) => match.item)
                .filter((card) => !keepCard || keepCard(card));
            const matchCount = found.length;
            showBestMatches(matchCount > BEST_MATCHES ? found.slice(0, BEST_MATCHES) : []);
            allCards.forEach((card) => { card.hidden = true; });
            for (const card of found) {
                card.hidden = false;
                card.dataset.searchMatched = 'true';
                highlightText(card.querySelector('.ytkit-feature-name'));
                highlightText(card.querySelector('.ytkit-feature-desc'));
            }

            doc.querySelectorAll('.ytkit-sub-features').forEach(sub => {
                const parentId = sub.dataset.parentId;
                const visibleChildren = Array.from(sub.querySelectorAll('.ytkit-feature-card')).filter(card => !card.hidden);
                sub.hidden = visibleChildren.length === 0;
                if (visibleChildren.length > 0 && parentId) {
                    const parentCard = doc.querySelector(`.ytkit-feature-card[data-feature-id="${parentId}"]`);
                    if (parentCard && parentCard.hidden) {
                        parentCard.hidden = false;
                        parentCard.classList.add('ytkit-search-context-card');
                    }
                }
            });
            doc.querySelectorAll('.ytkit-feature-section').forEach((section) => {
                const visibleCards = Array.from(section.querySelectorAll('.ytkit-feature-card'))
                    .some((card) => !card.hidden);
                section.hidden = !visibleCards;
            });

            // Update nav buttons with match counts
            allNavBtns.forEach(btn => {
                const catId = btn.dataset.tab;
                const pane = doc.getElementById(`ytkit-pane-${catId}`);
                if (pane) {
                    // A pane with no feature cards can never match a feature
                    // search — mark it empty and leave its own count alone.
                    if (typeof btn._ytkitRefreshCount === 'function') {
                        pane.classList.add('ytkit-search-empty-pane');
                        btn.classList.add('ytkit-search-empty-nav');
                        return;
                    }
                    const directMatches = pane.querySelectorAll('.ytkit-feature-card[data-search-matched="true"]').length;
                    const visibleCards = Array.from(pane.querySelectorAll('.ytkit-feature-card')).filter(card => !card.hidden).length;
                    const countEl = btn.querySelector('.ytkit-nav-count');
                    pane.classList.toggle('ytkit-search-empty-pane', visibleCards === 0);
                    btn.classList.toggle('ytkit-search-empty-nav', directMatches === 0);
                    if (countEl) {
                        // The number alone: "3 matches" beside a name left
                        // the name too little room in a narrow window.
                        countEl.textContent = String(directMatches);
                        countEl.classList.toggle('is-match', directMatches > 0);
                    }
                }
            });

            if (contentArea && !preserveScroll) contentArea.scrollTop = 0;
            updateSearchState(rawLabel, query, matchCount);
        }
        _panelSearchUpdater = _handleSearch;

        // Feature toggles
        doc.addEventListener('change', async (e) => {
            const run = onControlChange(e);
            // Reset waits on this, not a timer: a switch turned on can sit on
            // a host-permission prompt before anything is saved.
            if (e.target?.dataset?.ytkitDriven === 'true') e.target.ytkitDrivenEdit = run;
            return run;
        });
        async function onControlChange(e) {
            if (!isSettingsPanelOpen() && e.target?.dataset?.ytkitDriven !== 'true') return;
            if (e.target.matches('.ytkit-feature-cb')) {
                const input = e.target;
                const card = input.closest('[data-feature-id]');
                if (!card) return;
                const featureId = card.dataset.featureId;
                const isEnabled = input.checked;
                const feature = getFeatureById(featureId);

                if (isEnabled) {
                    const wasDisabled = input.disabled;
                    input.disabled = true;
                    input.setAttribute('aria-busy', 'true');
                    try {
                        await requestFeatureOptionalHosts(featureId, true);
                    } catch (error) {
                        input.checked = false;
                        const deniedSwitch = input.closest('.ytkit-switch');
                        if (deniedSwitch) deniedSwitch.classList.remove('active');
                        const deniedCard = input.closest('.ytkit-feature-card');
                        if (deniedCard && !deniedCard.classList.contains('ytkit-sub-card')) {
                            deniedCard.classList.remove('ytkit-card-enabled');
                        }
                        const featureName = getFeatureName(feature) || featureId;
                        // raw-error-copy: the COBALT_INSTANCE_INVALID message is Astra's own
                        // localized copy carried on an Error, not text from a service.
                        const message = error?.code === 'COBALT_INSTANCE_INVALID' && error?.message
                            ? error.message
                            : t('settingsHostAccessNeededTpl', '{name} needs host access before it can be enabled. Try again and approve the browser prompt.')
                                .replace('{name}', () => featureName);
                        showToast(message, '#ef4444', { duration: 6 });
                        setPanelStatus(message, 'error');
                        DebugManager.log('Permissions', `${featureId} enable blocked: ${error?.message || 'host access denied'}`);
                        updateAllToggleStates();
                        return;
                    } finally {
                        input.disabled = wasDisabled;
                        input.removeAttribute('aria-busy');
                    }
                }

                // Update switch visual
                const switchEl = input.closest('.ytkit-switch');
                if (switchEl) switchEl.classList.toggle('active', isEnabled);

                // Update card enabled accent stripe
                const cardEl = input.closest('.ytkit-feature-card');
                if (cardEl && !cardEl.classList.contains('ytkit-sub-card')) {
                    cardEl.classList.toggle('ytkit-card-enabled', isEnabled);
                }
                const contextValue = doc.querySelector(
                    `.ytkit-pane-context-value[data-feature-id="${featureId}"]`
                );
                if (contextValue) {
                    contextValue.textContent = isEnabled ? t('toggleStateOn', 'On') : t('toggleStateOff', 'Off');
                    contextValue.title = contextValue.textContent;
                }

                let finalEnabled = isEnabled;
                // Array-toggle sub-features: modify parent array instead of boolean
                if (feature?._arrayKey) {
                    let arr = appState.settings[feature._arrayKey] || [];
                    if (!Array.isArray(arr)) arr = [];
                    if (isEnabled && !arr.includes(feature._arrayValue)) {
                        // A new array: a list never saved is the defaults' own
                        // array, and pushing into it moved the default too.
                        arr = [...arr, feature._arrayValue];
                    } else if (!isEnabled) {
                        arr = arr.filter(v => v !== feature._arrayValue);
                    }
                    appState.settings[feature._arrayKey] = arr;
                    settingsManager.save(appState.settings);
                    // Re-init parent feature to apply changes
                    const parentFeature = getFeatureById(feature.parentId);
                    if (parentFeature) {
                        try { destroyFeatureLifecycle(parentFeature, 'array-toggle'); } catch(err) {
                            DebugManager.log('Toggle', `Array parent destroy failed for "${parentFeature.id}": ${err.message}`);
                        }
                        if (appState.settings[parentFeature.id] !== false) {
                            try { initFeatureLifecycle(parentFeature, 'array-toggle'); } catch(err) {
                                DebugManager.log('Toggle', `Array parent init failed for "${parentFeature.id}": ${err.message}`);
                            }
                        }
                    }
                } else {
                    const useSharedVideoHiderReconciliation = featureId === 'hideVideosFromHome'
                        && typeof applyExternalSettingsUpdate === 'function';
                    if (useSharedVideoHiderReconciliation) {
                        const previousSettings = { ...appState.settings };
                        const nextSettings = {
                            ...previousSettings,
                            hideVideosFromHome: isEnabled
                        };
                        try {
                            const saveResult = settingsManager.save(nextSettings);
                            applyExternalSettingsUpdate({ source: 'toggle', nextSettings });
                            const result = await saveResult;
                            if (result?.ok === false) {
                                applyExternalSettingsUpdate({
                                    source: 'toggle-rollback',
                                    nextSettings: result.settings || previousSettings
                                });
                                input.checked = appState.settings.hideVideosFromHome === true;
                            }
                        } catch (error) {
                            DebugManager?.log?.('Settings', `Video Hider toggle failed: ${error?.message || 'unknown error'}`);
                            applyExternalSettingsUpdate({
                                source: 'toggle-rollback',
                                nextSettings: previousSettings
                            });
                            input.checked = appState.settings.hideVideosFromHome === true;
                        }
                        finalEnabled = appState.settings.hideVideosFromHome === true;
                    } else {
                        appState.settings[featureId] = isEnabled;
                        settingsManager.save(appState.settings);
                    }

                    // Conflict enforcement — auto-disable conflicting features
                    if (isEnabled && CONFLICT_MAP[featureId]) {
                        const conflicts = CONFLICT_MAP[featureId].conflicts || [];
                        // Value-aware, so codecSelector counts only while it names a codec and
                        // is switched back to "auto", never to false (which fails validation).
                        const conflictRules = globalThis.__YTKIT_SETTINGS_SCHEMA__;
                        const activeConflicts = conflicts.filter(cid => conflictRules?.isSettingConflictOn?.(cid, appState.settings) ?? !!appState.settings[cid]);
                        if (activeConflicts.length > 0) {
                            activeConflicts.forEach(cid => {
                                const cf = getFeatureById(cid);
                                appState.settings[cid] = conflictRules?.settingConflictOffValue?.(cid) ?? false;
                                settingsManager.save(appState.settings);
                                if (cf?._initialized) {
                                    try { destroyFeatureLifecycle(cf, 'conflict'); } catch(err) {
                                        DebugManager.log('Conflict', `Destroy failed for "${cid}": ${err.message}`);
                                    }
                                }
                                // Update toggle UI in settings panel
                                const toggle = document.querySelector(`[data-feature-id="${cid}"] input[type="checkbox"]`);
                                if (toggle) {
                                    toggle.checked = false;
                                    const switchEl = toggle.closest('.ytkit-switch');
                                    if (switchEl) switchEl.classList.remove('active');
                                }
                                const select = document.getElementById(`ytkit-select-${cid}`);
                                if (select) showSelectValue(select, choiceOf(cf));
                            });
                            const conflictNames = activeConflicts.map(cid => {
                                const cf = getFeatureById(cid);
                                return getFeatureName(cf) || cid;
                            }).join(', ');
                            const conflictReason = CONFLICT_MAP[featureId].reason || t(
                                'settingsConflictWithTpl',
                                'conflicts with {featureName}'
                            ).replace('{featureName}', () => getFeatureName(feature) || featureId);
                            showToast(t(
                                'settingsAutoDisabledConflictTpl',
                                'Auto-disabled {features}. {reason}'
                            ).replace('{features}', () => conflictNames).replace('{reason}', () => conflictReason), '#f59e0b', { duration: 5 });
                        }
                    }

                    if (feature && !useSharedVideoHiderReconciliation) {
                        if (isEnabled) {
                            // Reset crash counter on manual toggle-on
                            delete getFeatureCrashCounts()[featureId]; persistCrashCounts();
                            try { initFeatureLifecycle(feature, 'toggle'); } catch(err) {
                                console.error(`[YTKit] Error initializing "${featureId}":`, err);
                                DebugManager.log('Toggle', `Init failed for "${featureId}": ${err.message}`);
                            }
                        } else if (feature.holdsOn?.(appState.settings) !== true) {
                            // A feature holding itself on (Digital Wellbeing's
                            // lock) stops once the hold ends instead.
                            try { destroyFeatureLifecycle(feature, 'toggle'); } catch(err) {
                                console.error(`[YTKit] Error destroying "${featureId}":`, err);
                                DebugManager.log('Toggle', `Destroy failed for "${featureId}": ${err.message}`);
                            }
                        }
                    }

                    // If this is a sub-feature, reinit the parent to pick up the change
                    if (feature?.isSubFeature && feature.parentId) {
                        const parentFeature = getFeatureById(feature.parentId);
                        if (parentFeature && appState.settings[parentFeature.id] !== false) {
                            try { destroyFeatureLifecycle(parentFeature, 'sub-feature-toggle'); } catch(err) {
                                DebugManager.log('Toggle', `Parent destroy failed for "${parentFeature.id}": ${err.message}`);
                            }
                            try { initFeatureLifecycle(parentFeature, 'sub-feature-toggle'); } catch(err) {
                                DebugManager.log('Toggle', `Parent init failed for "${parentFeature.id}": ${err.message}`);
                            }
                        }
                    }
                }

                // Toggle sub-features visibility (greyed out, not hidden)
                const subContainer = doc.querySelector(`.ytkit-sub-features[data-parent-id="${featureId}"]`);
                if (subContainer) {
                    setSubFeatureAvailability(subContainer, isEnabled);
                }

                updateAllToggleStates();
                setPanelStatus((finalEnabled ? t('spStatusEnabledTpl', '{name} enabled') : t('spStatusDisabledTpl', '{name} disabled'))
                    .replace('{name}', () => getFeatureName(feature) || featureId), 'success');
            }

            // Toggle all
            if (e.target.matches('.ytkit-toggle-all-cb')) {
                const isEnabled = e.target.checked;
                const catId = e.target.dataset.category;
                const pane = doc.getElementById(`ytkit-pane-${catId}`);

                const changedInputs = pane
                    ? Array.from(pane.querySelectorAll('.ytkit-feature-card:not(.ytkit-sub-card) .ytkit-feature-cb'))
                        .filter((cb) => cb.checked !== isEnabled)
                    : [];
                if (isEnabled && changedInputs.length) {
                    const featureIds = changedInputs
                        .map((cb) => cb.closest('[data-feature-id]')?.dataset.featureId)
                        .filter(Boolean);
                    try {
                        await requestFeatureOptionalHosts(featureIds, true);
                    } catch (error) {
                        e.target.checked = false;
                        const deniedSwitch = e.target.closest('.ytkit-switch');
                        if (deniedSwitch) deniedSwitch.classList.remove('active');
                        // raw-error-copy: the COBALT_INSTANCE_INVALID message is Astra's own
                        // localized copy carried on an Error, not text from a service.
                        const message = error?.code === 'COBALT_INSTANCE_INVALID' && error?.message
                            ? error.message
                            : t('settingsHostAccessNeededAll', 'Some settings need host access. Try again and approve the browser prompt.');
                        showToast(message, '#ef4444', { duration: 6 });
                        setPanelStatus(message, 'error');
                        DebugManager.log('Permissions', `Enable-all blocked: ${error?.message || 'host access denied'}`);
                        return;
                    }
                }

                // Update the switch visual state
                const switchEl = e.target.closest('.ytkit-switch');
                if (switchEl) {
                    switchEl.classList.toggle('active', isEnabled);
                }

                if (pane) {
                    changedInputs.forEach(cb => {
                        cb.checked = isEnabled;
                        cb.dispatchEvent(new Event('change', { bubbles: true }));
                    });
                    setPanelStatus(isEnabled
                        ? t('settingsSectionAllEnabled', 'Enabled all settings in this section.')
                        : t('settingsSectionAllDisabled', 'Disabled all settings in this section.'), 'success');
                }
            }
        }

        // Textarea input — debounce reinit to avoid destroy/init churn per keystroke
        // Per-feature reinit debounce. A single shared timer let a color
        // input within 300ms of a range drag (or a second control) cancel the
        // FIRST feature's pending destroy/init — its value was saved but
        // never applied until an unrelated reinit or navigation.
        const _reinitTimers = new Map();
        doc.addEventListener('input', (e) => {
            if (!isSettingsPanelOpen() && e.target?.dataset?.ytkitDriven !== 'true') return;
            if (e.target.matches('.ytkit-input')) {
                const card = e.target.closest('[data-feature-id]');
                if (!card) return;
                const featureId = card.dataset.featureId;
                const feature = getFeatureById(featureId);
                const key = feature?.settingKey || featureId;
                if (feature && !acceptTypedText(e.target, feature)) return;
                appState.settings[key] = feature ? textToSave(e.target, feature) : e.target.value;
                settingsManager.save(appState.settings);
                setPanelStatus(t('settingsValueSavedTpl', '{name} saved.')
                    .replace('{name}', () => getFeatureName(feature) || t('settingsTextSettingFallback', 'Text setting')), 'success');
                if (feature) {
                    // Per-feature, like the range and colour handlers below.
                    // The shared `_textareaReinitTimer` meant editing feature
                    // A's text setting and then feature B's within the debounce
                    // cancelled A's pending destroy/init: A's value was saved
                    // and the panel said so, but it was never applied.
                    if (_reinitTimers.has(featureId)) clearTimeout(_reinitTimers.get(featureId));
                    _reinitTimers.set(featureId, setTimeout(() => {
                        _reinitTimers.delete(featureId);
                        try { destroyFeatureLifecycle(feature, 'SettingsPanel'); } catch (e) {
                            DebugManager.log('SettingsPanel', `destroy failed for ${feature.id}: ${e.message}`);
                        }
                        try { initFeatureLifecycle(feature, 'SettingsPanel'); } catch (e) {
                            DebugManager.log('SettingsPanel', `re-init failed for ${feature.id}: ${e.message}`);
                        }
                    }, 600));
                }
            }
            // Select dropdown
            if (e.target.matches('.ytkit-select')) {
                const card = e.target.closest('[data-feature-id]');
                if (!card) return;
                const featureId = card.dataset.featureId;
                const feature = getFeatureById(featureId);

                // Use settingKey if specified, otherwise use featureId
                const settingKey = feature?.settingKey || featureId;
                // Option values are strings. A number setting (speed, rotation,
                // videos per row) stored as one fails the schema: export reset
                // it to the default and the popup showed "Unrecognized: 1.5".
                const rawValue = e.target.value;
                const newValue = typeof settingsManager.defaults?.[settingKey] === 'number'
                    && rawValue.trim() !== '' && Number.isFinite(Number(rawValue))
                    ? Number(rawValue)
                    : rawValue;

                // Off leaves the last choice stored, for the popup's switch.
                const hasOff = feature?.offValue !== undefined;
                const isOn = !hasOff || rawValue !== feature.offValue;
                if (hasOff) appState.settings[featureId] = isOn;
                if (isOn) appState.settings[settingKey] = newValue;
                // Naming a codec switches Force H.264 off, like a toggle's conflict pair.
                const conflictKey = hasOff ? featureId : settingKey;
                const conflictRules = globalThis.__YTKIT_SETTINGS_SCHEMA__;
                const selectConflicts = conflictRules?.resolveSettingConflicts?.(appState.settings, conflictKey)?.switchedOff || [];
                for (const cid of selectConflicts) {
                    appState.settings[cid] = conflictRules.settingConflictOffValue(cid);
                    const cf = getFeatureById(cid);
                    if (cf?._initialized) {
                        try { destroyFeatureLifecycle(cf, 'conflict'); } catch (err) {
                            DebugManager.log('Conflict', `Destroy failed for "${cid}": ${err.message}`);
                        }
                    }
                    const toggle = document.querySelector(`[data-feature-id="${cid}"] input[type="checkbox"]`);
                    if (toggle) {
                        toggle.checked = false;
                        toggle.closest('.ytkit-switch')?.classList.remove('active');
                    }
                }
                if (selectConflicts.length) {
                    showToast(t('settingsAutoDisabledConflictTpl', 'Auto-disabled {features}. {reason}')
                        .replace('{features}', () => selectConflicts.map((cid) => getFeatureName(getFeatureById(cid)) || cid).join(', '))
                        .replace('{reason}', () => CONFLICT_MAP[conflictKey]?.reason || ''), '#f59e0b', { duration: 5 });
                }
                settingsManager.save(appState.settings);

                // Reinitialize the feature to apply changes immediately
                if (feature) {
                    if (typeof feature.destroy === 'function') {
                        try { destroyFeatureLifecycle(feature, 'select'); } catch (_e) { /* reason: select reinit should continue even if destroy fails */ }
                    }
                    if (isOn && typeof feature.init === 'function') {
                        try { initFeatureLifecycle(feature, 'select'); } catch (e) { console.warn('[YTKit] Feature reinit error:', e); }
                    }
                }

                const selectedText = e.target.options[e.target.selectedIndex]?.text ?? rawValue;
                const contextValue = doc.querySelector(
                    `.ytkit-pane-context-value[data-feature-id="${featureId}"]`
                );
                if (contextValue) {
                    contextValue.textContent = selectedText;
                    contextValue.title = selectedText;
                }
                const choiceName = getFeatureName(feature) || t('settingsGenericSettingFallback', 'Setting');
                const choiceChanged = t('settingsChoiceChangedTpl', '{name} changed to {value}.')
                    .replace('{name}', () => choiceName)
                    .replace('{value}', () => selectedText);
                createToast(choiceChanged, 'success');
                setPanelStatus(choiceChanged, 'success');
            }
            // Range slider — debounce reinit to avoid destroy/init churn during drag
            if (e.target.matches('.ytkit-range')) {
                const card = e.target.closest('[data-feature-id]');
                if (!card) return;
                const featureId = card.dataset.featureId;
                const feature = getFeatureById(featureId);
                const settingKey = feature?.settingKey || featureId;
                const pending = e.target.dataset.ytkitPendingValue;
                delete e.target.dataset.ytkitPendingValue;
                const val = parseFloat(pending ?? e.target.value);
                appState.settings[settingKey] = val;
                const valueLabel = card.querySelector('.ytkit-range-value');
                if (valueLabel) valueLabel.textContent = feature?.formatValue ? feature.formatValue(val) : val;
                settingsManager.save(appState.settings);
                setPanelStatus(t('settingsValueSavedTpl', '{name} saved.')
                    .replace('{name}', () => getFeatureName(feature) || t('settingsRangeSettingFallback', 'Range setting')), 'success');
                if (feature) {
                    if (_reinitTimers.has(featureId)) clearTimeout(_reinitTimers.get(featureId));
                    _reinitTimers.set(featureId, setTimeout(() => {
                        _reinitTimers.delete(featureId);
                        try { destroyFeatureLifecycle(feature, 'Range'); } catch(err) {
                            DebugManager.log('Range', `Destroy failed for "${featureId}": ${err.message}`);
                        }
                        try { initFeatureLifecycle(feature, 'Range'); } catch(err) {
                            DebugManager.log('Range', `Init failed for "${featureId}": ${err.message}`);
                        }
                    }, 300));
                }
            }
            // Color picker
            if (e.target.matches('[id^="ytkit-color-"]')) {
                const card = e.target.closest('[data-feature-id]');
                if (!card) return;
                const featureId = card.dataset.featureId;
                const feature = getFeatureById(featureId);
                const settingKey = feature?.settingKey || featureId;
                const pending = e.target.dataset.ytkitPendingValue;
                delete e.target.dataset.ytkitPendingValue;
                appState.settings[settingKey] = pending !== undefined ? pending : e.target.value;
                settingsManager.save(appState.settings);
                setPanelStatus(t('settingsColorUpdatedTpl', '{name} updated.')
                    .replace('{name}', () => getFeatureName(feature) || t('settingsColorSettingFallback', 'Color setting')), 'success');
                if (feature) {
                    // Native color dialogs fire `input` continuously while
                    // dragging — debounce the full destroy/init cycle like the
                    // range handler does.
                    if (_reinitTimers.has(featureId)) clearTimeout(_reinitTimers.get(featureId));
                    _reinitTimers.set(featureId, setTimeout(() => {
                        _reinitTimers.delete(featureId);
                        try { destroyFeatureLifecycle(feature, 'Color'); } catch(err) {
                            DebugManager.log('Color', `Destroy failed for "${featureId}": ${err.message}`);
                        }
                        try { initFeatureLifecycle(feature, 'Color'); } catch(err) {
                            DebugManager.log('Color', `Init failed for "${featureId}": ${err.message}`);
                        }
                    }, 300));
                }
            }
            // The Reset button and the Changed filter read this marker. A
            // switch refreshes it through updateAllToggleStates; these edits
            // never did, so a card kept a Reset button after being set back.
            const editedCard = e.target.closest?.('.ytkit-feature-card');
            if (editedCard) editedCard.dataset.changed = cardDiffersFromDefault(editedCard) ? '1' : '';
        });
    }

        return {
            isSettingsPanelOpen,
            setSettingsPanelOpen,
            // Deep linking crosses back into ytkit.js, which handles the
            // YTKIT_OPEN_PANEL message but has no view of this closure. The
            // requested key is closure state here, so the request has to come
            // through the runtime rather than a bare call.
            requestSettingFocus,
            toggleSettingsPanel,
            countEnabledToggleFeatures,
            buildSettingsPanel,
            buildFeatureCard,
            updateAllToggleStates,
            showSelectValue,
            attachUIEventListeners
        };
    }

    const features = globalThis.YTKitFeatures || (globalThis.YTKitFeatures = {});
    features.settingsPanel = Object.freeze({
        buildSettingsPanelSheets,
        createSettingsPanelRuntime,
        resolveSettingsPresentationCategory,
        groupFeaturesBySettingsPresentation,
        appendSettingsSearchStatus
    });

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = {
            buildSettingsPanelSheets,
            createSettingsPanelRuntime,
            resolveSettingsPresentationCategory,
            groupFeaturesBySettingsPresentation,
            appendSettingsSearchStatus
        };
    }
})();
