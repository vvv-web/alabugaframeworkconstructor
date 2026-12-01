# Changelog

## Unreleased

Store guided learning once per browser, migrate previous project preferences and keep dismissal, completion and progress across projects. New projects do not reopen the guide; manual launch can resume learning in the current document or restart a completed lesson.

Render block catalog examples using the public Framework widget renderer, explain each block, put text/images/tables first and use one column on phones. Restrict material descriptions to their IndexedDB key range instead of loading unrelated AI drafts.

Configure editable fields before attaching them to the document, batch geometry measurements and limit live outline previews to eight. Restore inspector focus after runtime layout and return storage dialog focus to the mobile structure control when its original opener becomes hidden. Keep inspector field sizes supplied by Framework. Preserve a valid explicit-frame slide layout when automatic rearrangement fails its safety checks.

Restore catalog focus to an available control after viewport changes. Keep tutorial navigation visible in constrained cards and allow result instructions beside wide slides. Cancel deferred viewport restoration on resize. Prevent a cancelled fitting calculation from overwriting the status of changed options.

Preserve local Framework archive pins during registry configuration and support builds without private registry credentials. Exercise unhealthy-release rollback with isolated real Docker containers, preserve the active image manifest until a new pair is healthy and serialize production deployment jobs. Add reproducible clean-install, interface-capture and browser-performance commands.

Ground arbitrary comparison subjects in their source facts, keep explicit document topics, prevent unrelated divider copy and check source card titles against their selected explanations. Content acceptance is reported separately from technical readiness.

Widen the initial AI request form and keep draft review and apply actions visible while editing or scrolling. Explain what blocks application and show continuation while the outline or generated content is incomplete.

Keep text content and site structure open by default in the inspector. Group optional styling and slide annotations in disclosures that stay open during edits. Distinguish template previews from layout changes and group automatic fitting by slide or presentation.

Place the editable JSON backup beside HTML export on desktop and pair the actions in the mobile Project menu. Explain browser storage and portable copies after the first successful autosave. Use the same backup label in the gallery and document settings.

Give the demo separate actions for opening the editor, browsing samples and reading the Framework reference. Offer a compact site/presentation choice in the empty gallery and show search and sorting once projects exist. Keep sample copies, the block editing lesson and AI drafts explicit.

Add a read-only service diagnostic for the editor, API, Ollama, model readiness and both documentation sites. Record the Git revision in local image builds and check the running web and API build metadata. Reuse an existing native or containerized API when launching the editor from the native command.

Give editor styles one explicit entry and separate shell, canvas, inspector, dialog, responsive and shared rules while preserving cascade order. Remove hidden stylesheet imports from UI helpers and retain dedicated demo and lazy AI entries. Check stylesheet owners, duplicate imports, cycles and unreachable files during builds. Reserve the editor slide frame in CSS to prevent WebKit ResizeObserver feedback when opening the inspector, with cross-browser and Docker sizing regressions.

Split IndexedDB storage into transaction primitives, project/revision/draft repositories, material preparation, cleanup and portable-file modules while retaining all existing storage exports. Separate the pure project parser and image preparation from renderer imports. Abort transactions after synchronous callback exceptions so failed material descriptions cannot leave partial image entries. Cover rollback, competing save/cleanup transactions and upload retry through browser and Docker regressions.

Extract canvas rendering, inline bindings, widget tools and scroll preservation into `EditorCanvas`; move inspector drafts, validation, settings and focus into `EditorInspector`. Wire view operations through callbacks in the editor shell and dispose their resources with the session. Cover invalid drafts and repeated preview remounts in browser and Docker regressions.

Extract editor document/session ownership, write versions, recovery checkpoints and teardown into an injected `EditorSession`, with conflict dialog UI in its own module. Keep queued snapshots durable on disposal and prevent stale asynchronous results from replacing a different project. Cover storage failures, copy recovery, reload, undo and project switching with session regressions.

Format editor TypeScript/CSS with pinned Prettier and enforce its configuration in CI. Check workspace dependency directions, public AI exports, document module dependencies and cycles in relative imports, with negative fixtures covering the command itself. Keep existing editor behavior and document formats.

Keep section/slide names as outline metadata, independent from visible text elements. Compact settings and portable JSON retain names, while canvas, thumbnails, preview, fitting and standalone HTML render only element content. Preserve empty and matching values without automatic copying or deletion. Cover independent edits, undo/redo, reload and export with regressions, including a header named "4" that must not display an extra heading. Return 400 for malformed or invalid generation requests and use localized widget names in AI draft properties.

Update RU/EN guides for document schemas 1–5, IndexedDB/project envelope version 3, editable JSON backups and optional AI/documentation services. Read Framework version and minimum from package.json when building the guides.

Keep one active set of block controls and render its toolbar outside clipped authored sections. Preserve its screen size at canvas zoom, use separated free space and avoid neighboring widgets when positioning handles. Make section actions a compact icon list with a 12 px trigger gap, keyboard opening, Escape/focus restoration and outside-click closing. Close before applying an action so reordering cannot leave the menu open when that action becomes disabled.

Remove the collapsed grid heading margin. Center and fit composition previews inside padded Framework cards, with shared resize cleanup. Replace visible browser file controls with Framework upload actions while retaining native file events and accessible names. Use action icons for closing, copying and deleting, and retain a continuous pointer path to compact block tools.

Space expanded settings headings from the complete field, including its caption. Share the 16 px disclosure gap across motion, grid and advanced slide settings without doubling grid spacing; verify narrow layouts, expanded text spacing and collapsing.

Keep block settings, copy and delete reachable while the pointer crosses the toolbar gap; retain the selected block toolbar. Test continuous pointer travel, action results and undo, canvas zoom, and selected versus unselected hover/focus visibility.

Keep gallery and preview layout/content intact while a project and its editor preferences load. Dispose the previous surface and switch layout only when the replacement mounts; block field input while navigation is pending and restore interaction after success or failure. Add delayed-read regressions for both entry paths and preview navigation.

Pin the public Framework 1.2.0 package. Add independent tablet/mobile widths and minimum heights, keyboard/pointer resizing, automatic size reset and schema 4 round-trip through projects and standalone HTML. Preserve schema 3 for documents without overrides. Keep simulated device widths stable while opening properties, refresh their scope after switching devices and retain invalid drafts. Hide decorative catalog glyphs from screen readers. Verify native Chrome zoom and NVDA separately from viewport/axe checks.

Keep material, history, quality and storage dialog headings visible while their content scrolls, with separate storage actions. Wrap long material names and URLs, preserve focus after selection/closing, and disable deletion when no materials are selected, including after cleanup. Add responsive interaction and accessibility regressions to browser and Docker acceptance.

Extend this layout to gallery forms, help, deletion confirmation and composition/layout pickers. Keep form submission working with Enter, return rename focus to the same card after refresh, fit variant grids at 320 px and clear stale gallery notifications when navigating to the editor.

Keep catalog closing and save-conflict actions available while content scrolls. Restore outline-menu focus after private-name editing, retain input on write failure, prevent duplicate pending writes and keep a visible copy suffix for 200-character project titles. Add public-UI regressions for conflict recovery across two tabs and local draft downloads.

Update the exact Framework dependency from 1.0.2 to 1.1.0 across Constructor workspaces and the lockfile.

Require Framework 1.1.0 for managed UI component lifecycle and calendar DatePicker. Protect project writes with atomic versions and conflict recovery, checkpoint short sessions, and share validated file import between gallery and editor. Migrate IndexedDB 1–2 to version 3 with indexed revision history, batched asset hydration, bounded material caching and reference-checked asset cleanup.

Use the public standalone runtime in an isolated preview with real viewport widths, selected-slide restoration and shared export preflight. Fix copied section links, meaningful/private structure labels, asset loading/retry/search/descriptions, AI readiness states, live save announcements and duplicate editable landmarks. Simplify mobile tools and properties, offer dismissible guidance, name exported files after projects and support Ctrl/Cmd+S in inputs. Add integration regressions, production checks and RU/EN documentation.

Keep showcase diagnostics closable while reports and previews scroll, cancel requests on close and restore focus. Mount demo samples before rendering and reserve slide proportions to avoid WebKit ResizeObserver height cycles. Retry transient Windows locks when atomically publishing model setup progress; preserve resumable weight downloads. Add public-UI diagnostics and bounded state-publication regressions.

Retain AI section topics separately from outline premises, ground short prose in relevant source facts, avoid repeated shared-fact cards and preserve explicitly requested metric units without filling extra slots. Detect additional wrong-topic, procedural, comparison and repeated-copy failures. Record real-model request traces and render only current-run editorial assessments; the 20-task editorial target remains unmet.

Ground AI field meanings in the prompt, improve unreviewed headings while preserving author-confirmed titles, align new outline premises to their topics, and prevent repeated source paragraphs across sections. Build same-property comparison cells and distinct action cards from validated source references, with explicit provenance. Add separate control fixtures and reporting; the current content target remains unmet (14/20, control 4/6).

## 0.7.0

Constructor remains in the original repository and installs independently published Framework 1.0.2. Document schemas 1–3 and IndexedDB version 2 are preserved.
