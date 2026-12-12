# Contenox harness UI audit

**12 December 2026 · Release recommendation · HOLD**

> These findings describe the audited build. See [subsequent fixes, remaining checks and reproduction steps](verification.md) for the current working tree.

Opening Settings, Backends or Inbox can discard unsaved text. Leaving Workflows can discard a second kind of draft. Stop and Inbox disagree about a pending file write.

Until fixed, save files before navigating away and save a workflow revision before switching event tabs. Treat any request still listed after Stop as unresolved. No unauthorized write was observed.

The editor handles conflicts and save failures while a document is open. Leaving the workspace bypasses those protections. File tabs can survive longer than the text behind them, while the assistant and Inbox can disagree about the same action. Fix those lifetimes before adding more ways to rearrange the interface.

142 rules reviewed · 25 observed · 72 partial · 35 gap · 9 unverified · 1 optional\
18 workbench and agent scenarios · 5 observed · 7 partial · 6 gap\
96 original screenshots · 15 work items

[Prioritized plan](#plan) · [Coverage by surface](#surfaces) · [All rules and acceptance scenarios](criteria.md) · [Browser measurements](measurements.json) · [UI guidelines](../CONTENOX_UI_GUIDELINES.md)

## Why hold the release

### W01 · A tab survives while its text disappears

In the desktop app compare the last line and the bottom status. DRAFT disappears from the source and preview after Settings. The saved part of the file stays intact. [W01](#w01)

| Before | On return |
| --- | --- |
| ![Desktop · DRAFT in source and preview, Unsaved changes below](evidence/desktop-before.png) | ![Desktop · Back from Settings, DRAFT gone and Saved shown](evidence/desktop-after.png) |

[Desktop · DRAFT in source and preview, Unsaved changes below](evidence/desktop-before.png) · [Desktop · Back from Settings, DRAFT gone and Saved shown](evidence/desktop-after.png)

### W02 · A workflow resets when you inspect its schedule

Check the name field and the first line of source. Switching back from Schedules returns a fresh template without asking what to do with the draft. [W02](#w02)

| Before | On return |
| --- | --- |
| ![Workflows · Name and unfinished edit](evidence/wf-start.png) | ![Workflows · Back from Schedules with fields reset](evidence/wf-back.png) |

[Workflows · Name and unfinished edit](evidence/wf-start.png) · [Workflows · Back from Schedules with fields reset](evidence/wf-back.png)

### W03 · Stop leaves an actionable request elsewhere

Look for cancelled.txt. Chat drops the card. After a reload more than 30 seconds later, Inbox still offers Allow and Deny. The file stayed absent. The runtime response to a late approval is unknown. [W03](#w03)

| Chat after Stop | Inbox after reload |
| --- | --- |
| ![Chat · Decision no longer visible after Stop](evidence/cancel-end.png) | ![Inbox · Allow and Deny after reload and 30 seconds](evidence/cancel-refresh.png) |

[Chat · Decision no longer visible after Stop](evidence/cancel-end.png) · [Inbox · Allow and Deny after reload and 30 seconds](evidence/cancel-refresh.png)

### What is already working

Preserve the offline editor, shared source and preview, outline, explicit close prompt, save failure recovery, external conflict comparison, permission checks and the ability to keep typing during a background mission. Keep both writing and coding workflows in the same shell.

[Direct tab close · Unsaved changes prompt](evidence/guard.png) · [Save · Simulated 503 with draft retained](evidence/save-error.png) · [Conflict · Disk and human drafts side by side](evidence/compare.png) · [Team.md · Working draft during background run](evidence/run-background.png) · [Outline · Headings alongside source and preview](evidence/outline.png)

<a id="plan"></a>

## Prioritized workplan

P0 blocks a release recommendation. P1 covers daily reliability and usability before a broad rollout. P2 covers follow-up improvements. Owners are suggested disciplines. S is a localized change, M spans shared controls or services, and L changes resource ownership or layout across the app. These are relative estimates, without calendar commitments.

| Order | Work | Exit condition or sequencing |
| --- | --- | --- |
| 01 · Stop losing work | [W01](#w01) · [W02](#w02) · [W03](#w03) · [W14](#w14) | Block the release. Start W14 with three failing browser tests. In parallel, guard editor navigation, keep unfinished workflows and reconcile Stop with Inbox. Require proof on disk and after reload before reconsidering release. |
| 02 · Make daily work dependable | [W04](#w04) · [W05](#w05) · [W06](#w06) · [W07](#w07) · [W09](#w09) · [W10](#w10) | After resource ownership is fixed, retain undo and separate Find from Replace. In parallel, align the existing commands, tree, splitters and setup language. Retest both layouts and the compact German UI. |
| 03 · Restore a known arrangement | [W08](#w08) · [W11](#w11) · [W12](#w12) | After common commands and keyboard controls, persist and recover the existing parts. Resolve missing-resource states and wire run history to changed files. Make these improvements before expanding the layout system. |
| 04 · Extend only where needed | [W13](#w13) · [W15](#w15) | Add independent editor groups and movable supporting views in small steps. The word-suggestion theme fix can ship independently after contrast checks. Defer detached windows. |

| Priority | Work item | Proposed owner | Size | Dependency |
| --- | --- | --- | --- | --- |
| P0 | [W01 · Keep document drafts alive through navigation](#w01) | Workbench + file services | L | Start here |
| P0 | [W02 · Protect workflow drafts](#w02) | Events + workbench | S | In parallel with W01 |
| P0 | [W03 · Reconcile stopped actions with Inbox](#w03) | Chat + runtime integration | M | Start now with W01 |
| P1 | [W14 · Make the release checks repeatable](#w14) | QA + design systems | M | Start now, ongoing |
| P1 | [W04 · Keep tab identity, undo and cursor state](#w04) | Editor + UI library | M | After W01 |
| P1 | [W05 · Make search safe for reading and revisiting](#w05) | Workspace search | M | After W01, coordinate with W06 |
| P1 | [W06 · Unify commands and quick open](#w06) | Workbench + desktop | M | Can start with W01 |
| P1 | [W07 · Fix keyboard and semantic gaps in shared controls](#w07) | UI library + accessibility | M | Alongside W06 |
| P1 | [W08 · Make pane sizing and recovery dependable](#w08) | Workbench shell | M | After W06 and W07 |
| P1 | [W09 · Name the current project and clarify setup](#w09) | Onboarding + settings | M | Independent, use W06 when available |
| P1 | [W10 · Make narrow and translated views recoverable](#w10) | UI library + feature owners | S | In parallel with W07 |
| P2 | [W11 · Give missing and disconnected resources a useful exit](#w11) | Operations + integrations | S | Independent |
| P2 | [W12 · Connect work records, results and review](#w12) | Operations + chat | M | After W03 and W06 |
| P2 | [W15 · Align the editor suggestion list with the shared theme](#w15) | Design system + editor | S | Independent quick win |
| P2 | [W13 · Introduce editor groups and movable supporting views incrementally](#w13) | Workbench + UI library | L | After W01, W04, W06 and W08 |

**First release gate** — Require a repeatable failing test for each P0 first. Then rerun the same cases against the packaged candidate and the pinned runtime. Require exact recovery or an explicit discard, no silent save or run, and one authoritative decision outcome after reconnect. The stop check must prove a cancelled request cannot be executed. Keep W14 active throughout.

## Findings and acceptance tests

<a id="w01"></a>

### W01 · Keep document drafts alive through navigation

**P0** · Workbench + file services · Size L · Start here

Edit text in a Markdown or MDX file without saving, visit Settings, Backends or Inbox, then go back. In all three cases the file reopened from disk as Saved. The desktop Settings return lost DRAFT from both the page and preview. Direct tab close did warn. Two sessions also displayed different versions of Shared.md in the same project. No overwrite was attempted.

**Implementation evidence** — The tab store survives route changes. useChatSession creates its own workspace files and useEditorBuffers keeps the text in a mounted reducer. A restored path is insufficient to recover edits.\
[useEditorBuffers.ts](../../packages/harness/src/hooks/useEditorBuffers.ts) · [chatPaneStore.ts](../../packages/harness/src/hooks/chatPaneStore.ts) · [useChatSession.ts](../../packages/harness/src/pages/chat/hooks/useChatSession.ts) · [useWorkspaceFiles.ts](../../packages/harness/src/hooks/useWorkspaceFiles.ts) · [FilesPane.tsx](../../packages/harness/src/pages/chat/components/FilesPane.tsx)

**Change** — First guard every navigation that could discard unsaved text, including project switch and window close. Offer Save, Discard and Cancel. Then move ownership above routes and sessions, keyed by workspace and canonical resource ID. Remap open references on rename. Keep revision checks and conflicts. Keep working copies separate from the search index.

**Done when tested** — Run MDX, plain text and code through all three routes, two chats, rename and project switch. The exact text, dirty flag and base revision survive. Cancel stays in place. A failed save keeps the draft. A second session sees the same text. Test native close and reload with a disposable profile.

**Guidelines** — [E-04](criteria.md#e-04) · [E-06](criteria.md#e-06) · [WB-01](criteria.md#wb-01) · [WB-03](criteria.md#wb-03) · [WB-04](criteria.md#wb-04) · [I-02](criteria.md#i-02) · [WB-06](criteria.md#wb-06)

**Captures** — [Desktop · DRAFT in source and preview, Unsaved changes below](evidence/desktop-before.png) · [Desktop · Back from Settings, DRAFT gone and Saved shown](evidence/desktop-after.png) · [Direct tab close · Unsaved changes prompt](evidence/guard.png) · [Shared.md · First session has DRAFT](evidence/shared-1.png) · [Shared.md · Second session shows disk text](evidence/shared-2.png) · [Browser · Before Settings](evidence/before-Settings.png) · [Browser · Back from Settings](evidence/after-Settings.png) · [Browser · Before Backends](evidence/before-Backends.png) · [Browser · Back from Backends](evidence/after-Backends.png) · [Browser · Before Inbox](evidence/before-Inbox.png) · [Browser · Back from Inbox](evidence/after-Inbox.png) · [Meeting.md · DRAFT beside a pending write](evidence/pending-edit.png) · [Meeting.md · Decision persists, DRAFT disappears](evidence/pending-return.png)

<a id="w02"></a>

### W02 · Protect workflow drafts

**P0** · Events + workbench · Size S · In parallel with W01

In Subscribe → Workflows, enter publish-draft and add // unfinished. Visit Schedules and return. Both fields reset with no decision. The screenshots show the same project.

**Implementation evidence** — ProjectEvents conditionally mounts Workflows. WorkflowEditor owns the name, source and event inputs in component state.\
[SubscribePage.tsx](../../packages/harness/src/pages/admin/events/SubscribePage.tsx) · [Workflows.tsx](../../packages/harness/src/pages/admin/events/Workflows.tsx) · [WorkflowEditor.tsx](../../packages/harness/src/pages/admin/events/WorkflowEditor.tsx)

**Change** — Retain the draft by project and workflow identity, including an unsaved new workflow. Ask before abandoning it. Preserve invalid input and server errors. Keep Save revision and Run separate.

**Done when tested** — Switch all five tabs, change project, change workflow and leave the page. Return with the exact source and name. Cancel and failed revision saves preserve input. No revision or execution is created on navigation.

**Guidelines** — [E-06](criteria.md#e-06) · [UI-10](criteria.md#ui-10) · [I-02](criteria.md#i-02) · [V-07](criteria.md#v-07)

**Captures** — [Workflows · Name and unfinished edit](evidence/wf-start.png) · [Workflows · Back from Schedules with fields reset](evidence/wf-back.png) · [Subscribe · Schedules](evidence/schedules.png)

<a id="w03"></a>

### W03 · Reconcile stopped actions with Inbox

**P0** · Chat + runtime integration · Size M · Start now with W01

A requested file write was denied. The file stayed absent. An error appeared in the tool step alongside scripted assistant prose claiming success. Stop removed a separate pending write from Chat. Over 30 seconds later, after reload, Inbox still offered Allow and Deny for cancelled.txt. The file stayed absent. No late approval was attempted. This is a release gate for an unresolved decision. Unauthorized execution was never observed.

**Implementation evidence** — The transcript presents tool events and model text separately. The controller forwards cancellation. The UI evidence alone cannot distinguish a stale listing from a live runtime decision. A model sentence can conflict with the actual outcome.\
[acpWorkspaceController.ts](../../packages/harness/src/hooks/acpWorkspaceController.ts) · [PermissionCard.tsx](../../packages/harness/src/pages/chat/components/PermissionCard.tsx) · [ChatSessionTab.tsx](../../packages/harness/src/pages/chat/components/ChatSessionTab.tsx)

**Change** — Make the final runtime disposition visible beside the response and in history. Keep model prose intact and subordinate to the recorded outcome. Show cancellation requested until acknowledged. Trace the same request ID through Chat, Inbox and the runtime on reconnect. When the runtime confirms cancellation, expire the decision and reject late submissions at the boundary. If the operation is still pending, show that fact in both places until it resolves.

**Done when tested** — Use scripted contradictory replies, denial, timeout, lost connection and late completion. In a disposable automated fixture, send a stale decision to a cancelled non-writing stub and assert it has zero side effects. Verify disk state, final status and Inbox agree after reload. Stop must never authorize a tool. Preserve the existing permission gates.

**Guidelines** — [A-06](criteria.md#a-06) · [A-10](criteria.md#a-10) · [A-11](criteria.md#a-11) · [A-12](criteria.md#a-12) · [F-05](criteria.md#f-05)

**Captures** — [Chat · Request to write audit-review.txt](evidence/approval.png) · [Denial · Tool error alongside scripted success claim](evidence/denied.png) · [Chat · Request for cancelled.txt before Stop](evidence/before-cancel.png) · [Chat · Decision no longer visible after Stop](evidence/cancel-end.png) · [Inbox · Pending request after Stop](evidence/cancel-inbox.png) · [Inbox · Allow and Deny after reload and 30 seconds](evidence/cancel-refresh.png) · [Inbox · Same pending request for hidden.txt](evidence/pending-inbox.png)

<a id="w14"></a>

### W14 · Make the release checks repeatable

**P1** · QA + design systems · Size M · Start now, ongoing

The existing tests cover direct close and layout switches. They did not catch route disposal, workflow draft loss or divergent buffers. Some higher-risk paths still lack evidence.

**Implementation evidence** — Component stories isolate interaction contracts. They cannot establish persistence, runtime authority, focus under actual network delays or native window behavior alone.\
[writing-workspace.e2e.ts](../../packages/harness/e2e/tests/writing-workspace.e2e.ts) · [functional.e2e.ts](../../packages/harness/e2e/tests/functional.e2e.ts) · [vitest.config.ts](../../packages/ui/vitest.config.ts) · [runtime.lock.json](../../runtime.lock.json) · [routes.tsx](../../packages/harness/src/config/routes.tsx)

**Change** — Add regression tests before fixing each verified defect. Keep Storybook tests for shared states. Add cross-route and restart fixtures, cancellation and authorization checks, native keyboard and screen-reader review, representative large collections and sensitive-value checks with canary strings.

**Done when tested** — Require the P0 scenarios on each candidate. Run the Section 17 checks in the criteria register on the actual pinned runtime and installer. Exercise one local and one authorized cloud configuration separately. Record failures and avoid treating unchecked cases as passes.

**Guidelines** — [AC-07](criteria.md#ac-07) · [I-05](criteria.md#i-05) · [I-06](criteria.md#i-06) · [F-09](criteria.md#f-09) · [S-05](criteria.md#s-05)

**Captures** — [Desktop · First launch with no provider](evidence/desktop-start.png) · [Explorer · Expanded 1,000-file fixture](evidence/many.png) · [GitHub setup · Narrow layout at 412 px](evidence/token-small.png) · [Conflict · Disk and human drafts side by side](evidence/compare.png)

<a id="w04"></a>

### W04 · Keep tab identity, undo and cursor state

**P1** · Editor + UI library · Size M · After W01

April/Update.md and June/Update.md produce identical tabs and identical close labels with no tab title. A dirty document retains its text through another file, but Ctrl+Z on return leaves the inserted word in place. The failure occurred even when the file remained open.

**Implementation evidence** — FilesPane derives labels from basename and keys the active editor by path. Tab identity outlives the displayed Monaco instance.\
[FilesPane.tsx](../../packages/harness/src/pages/chat/components/FilesPane.tsx) · [DocumentSurface.tsx](../../packages/harness/src/pages/chat/components/DocumentSurface.tsx) · [MonacoView.tsx](../../packages/harness/src/components/editors/MonacoView.tsx)

**Change** — Disambiguate on collision using the shortest parent suffix. Provide a full path on demand and a unique close name. Retain the text model and view state per resource, releasing on explicit final close. Keep preview choice and scroll per presentation.

**Done when tested** — With two identical names and two folders and two workspaces, select the right tab by keyboard, edit, switch away and back, undo and redo. Verify caret, selection, scroll and view. Rename without losing state. Close a sibling without disturbing the current editor.

**Guidelines** — [E-02](criteria.md#e-02) · [E-11](criteria.md#e-11) · [WB-03](criteria.md#wb-03) · [N-06](criteria.md#n-06)

**Captures** — [April and June · Identical Update.md tabs](evidence/names.png) · [One.md · WorkingCopy after switching files](evidence/view-return.png) · [One.md · WorkingCopy still present after Ctrl+Z](evidence/no-undo.png)

<a id="w05"></a>

### W05 · Make search safe for reading and revisiting

**P1** · Workspace search · Size M · After W01, coordinate with W06

Find Customer feedback and press Preview with the replacement blank. The first result is a checked removal diff with Replace 1 match. No write occurred. Open Market.md from the result and return to Search. The query is empty. The file opens by path without a match location.

**Implementation evidence** — SearchPane is a conditional replace form whose query, preview and checked set are local. File open receives only the path. FileTreePanel omits the entry menu entirely when a filter is active.\
[SearchPane.tsx](../../packages/harness/src/pages/chat/components/SearchPane.tsx) · [workspaceReplace.ts](../../packages/harness/src/lib/workspaceReplace.ts) · [ChatSessionTab.tsx](../../packages/harness/src/pages/chat/components/ChatSessionTab.tsx) · [FileTreePanel.tsx](../../packages/harness/src/pages/chat/components/FileTreePanel.tsx)

**Change** — Lead with read-only results and show path, line and excerpt. Make replacement explicit. Route a result to the match. Preserve scope, selection and scroll on return. Keep stale and dirty-file protections. Distinguish literal search from the assistant’s indexed retrieval. Keep eligible file actions available in filtered results.

**Done when tested** — Enter on a plain query cannot write. Opening a match reveals its range. Back returns to the same results. Empty replacement requires deliberate removal with scope and count. Recheck changes before writing and report any skipped files.

**Guidelines** — [N-07](criteria.md#n-07) · [N-08](criteria.md#n-08) · [G-05](criteria.md#g-05) · [UI-02](criteria.md#ui-02) · [V-06](criteria.md#v-06)

**Captures** — [Search · Blank replacement previews a removal](evidence/query.png) · [Market.md · Opened from a result](evidence/query-result.png) · [Search · Empty Find field on return](evidence/query-return.png) · [Providers · Workspace search and embedding role](evidence/embedding.png)

<a id="w06"></a>

### W06 · Unify commands and quick open

**P1** · Workbench + desktop · Size M · Can start with W01

Ctrl+K found actions, but Update.md and maximize returned No matches. Native File primarily installs CLI tools and exposes logs. View handles browser controls. Editor commands, shortcuts and palette sources are separate.

**Implementation evidence** — The palette builds from cached sessions, projects and operational entities. Local editor handlers and Electron menus implement separate entry points.\
[CommandPalette.tsx](../../packages/harness/src/components/palette/CommandPalette.tsx) · [usePaletteSources.ts](../../packages/harness/src/components/palette/usePaletteSources.ts) · [providers.tsx](../../packages/harness/src/lib/palette/providers.tsx) · [main.mjs](../../desktop/src/main.mjs)

**Change** — Give existing commands stable IDs, scope, label, availability reason and shortcut. Route palette, menu, context and toolbar to them. Add file quick open independent of embeddings, recent resources and Back or Forward. Preserve Monaco chords and typing in IMEs.

**Done when tested** — Open an unindexed file from the keyboard. Save, close, show views and switch layout from appropriate surfaces with the same target. In a text field, Copy targets text. Escape restores focus. Invalid targets cannot be executed through another route.

**Guidelines** — [C-01](criteria.md#c-01) · [C-03](criteria.md#c-03) · [C-04](criteria.md#c-04) · [C-11](criteria.md#c-11) · [N-07](criteria.md#n-07) · [WB-02](criteria.md#wb-02)

**Captures** — [Ctrl+K · Command palette](evidence/palette.png) · [Palette · No matches for Update.md](evidence/palette-file.png) · [Palette · No matches for maximize](evidence/palette-max.png)

<a id="w07"></a>

### W07 · Fix keyboard and semantic gaps in shared controls

**P1** · UI library + accessibility · Size M · Alongside W06

ArrowDown stayed on April. Tab went to Actions for April. The 1,000-file fixture rendered 1,012 tree items and 2,024 buttons including surrounding files. The assistant divider was unnamed and did not move on ArrowLeft. Neither document tab resolved to a panel through aria-controls.

**Implementation evidence** — Tree buttons participate individually in tab order. The generic splitter handles pointer events. The preview divider adds its own keys. Tab panel wiring is left to consumers.\
[FileTree.tsx](../../packages/ui/src/components/FileTree.tsx) · [Tabs.tsx](../../packages/ui/src/components/Tabs.tsx) · [ResizablePanel.tsx](../../packages/ui/src/components/ResizablePanel.tsx) · [RightPaneRegion.tsx](../../packages/harness/src/pages/chat/components/RightPaneRegion.tsx) · [FileTree.stories.tsx](../../packages/ui/src/components/FileTree.stories.tsx) · [Tabs.stories.tsx](../../packages/ui/src/components/Tabs.stories.tsx) · [ResizablePanel.stories.tsx](../../packages/ui/src/components/ResizablePanel.stories.tsx)

**Change** — Implement roving focus with directional, Home, End and type-ahead navigation, Shift+F10, reveal and menu focus return. Provide labelled, oriented splitters with keyboard steps and values. Connect tabs to real panels with unique IDs. Profile large folders before deciding on windowing.

**Done when tested** — One Tab enters the tree and one leaves. Reach the last nested item without touching intermediate menus. Resize with keys. Inspect the accessibility tree, verify focus after close and test with NVDA. Check both themes and larger text. Record timings on the same fixture.

**Guidelines** — [AC-01](criteria.md#ac-01) · [AC-02](criteria.md#ac-02) · [AC-03](criteria.md#ac-03) · [AC-04](criteria.md#ac-04) · [UI-06](criteria.md#ui-06) · [L-01](criteria.md#l-01)

**Captures** — [Explorer · Focus moves to the folder action](evidence/tree-focus.png) · [Explorer · Expanded 1,000-file fixture](evidence/many.png) · [Editor first · Assistant and document at 1,440 px](evidence/assistant.png) · [April and June · Identical Update.md tabs](evidence/names.png)

<a id="w08"></a>

### W08 · Make pane sizing and recovery dependable

**P1** · Workbench shell · Size M · After W06 and W07

At 1540 px, mouse drag moved the chat divider from x≈1226 to 1115. A round trip through Chat first returned it to 1226. Reload kept Editor first but dropped open files. The desktop Settings return also left an editor under New session.

**Implementation evidence** — RightPaneRegion clears inline sizing on layout changes. The preference persists a mode. The in-memory chat store carries open paths. The explorer and outline use fixed widths.\
[RightPaneRegion.tsx](../../packages/harness/src/pages/chat/components/RightPaneRegion.tsx) · [RightPaneRegion.module.css](../../packages/harness/src/pages/chat/components/RightPaneRegion.module.css) · [WorkspaceLayoutSelect.tsx](../../packages/harness/src/components/editors/WorkspaceLayoutSelect.tsx) · [writingPreferences.ts](../../packages/harness/src/lib/writingPreferences.ts)

**Change** — Save versioned, validated geometry, active parts and clean open-resource IDs per workspace and arrangement. Add one View selector, temporary maximize or restore, an explicit layout-only reset and accessible resize or hide controls. Keep secret data and unsaved content outside the layout snapshot.

**Done when tested** — Resize using mouse and keyboard, switch modes twice, reopen and restart. Restore tabs, widths and active resource. Skip a missing file cleanly. Reset keeps projects, chats and credentials. At narrow widths each hidden view is recoverable.

**Guidelines** — [L-01](criteria.md#l-01) · [L-04](criteria.md#l-04) · [L-05](criteria.md#l-05) · [L-08](criteria.md#l-08) · [P-02](criteria.md#p-02) · [S-04](criteria.md#s-04)

**Captures** — [Editor first · Chat draft after a layout change](evidence/draft-check.png) · [Reload · Editor first retained, Budget.md no longer open](evidence/reload-clean.png) · [Assistant · 1,280 px](evidence/assistant-1280.png) · [Assistant · 820 px](evidence/assistant-820.png)

<a id="w09"></a>

### W09 · Name the current project and clarify setup

**P1** · Onboarding + settings · Size M · Independent, use W06 when available

The desktop starts with How would you like to chat? even for offline writing. New session can remain the window title for an open document. Cloud connections live under Backends → Providers, next to another Backends tab for runtime endpoints. Embedding and inline suggestions live on separate surfaces.

**Implementation evidence** — These flows use different labels, scopes and entry points. Bedrock region and CLI guidance, GitHub token input and per-workspace consent are good building blocks.\
[TopBarTitle.tsx](../../packages/harness/src/components/TopBarTitle.tsx) · [BackendPage.tsx](../../packages/harness/src/pages/admin/backends/BackendPage.tsx) · [WorkspaceSearchSetup.tsx](../../packages/harness/src/components/providers/WorkspaceSearchSetup.tsx) · [SuggestionSetup.tsx](../../packages/harness/src/components/editors/SuggestionSetup.tsx) · [ConnectorForm.tsx](../../packages/harness/src/components/connectors/ConnectorForm.tsx)

**Change** — Use task-neutral entry copy and put current project and artifact in the shell. Expose one searchable model and provider overview with chat, embedding and completion roles, destination, status and test action. Link existing forms. Label device, runtime and project scope. Distinguish built-in support from emulated completion.

**Done when tested** — From a clean profile open a folder and save offline. Separately find Bedrock using a CLI profile, local model recommendations and GitHub token setup. Show what leaves the device before enabling a role. Test cancel, expired login and a missing engine. No real secrets in fixtures.

**Guidelines** — [G-09](criteria.md#g-09) · [WB-04](criteria.md#wb-04) · [D-08](criteria.md#d-08) · [S-01](criteria.md#s-01) · [S-02](criteria.md#s-02) · [F-08](criteria.md#f-08)

**Captures** — [Desktop · First launch with no provider](evidence/desktop-start.png) · [Desktop · Offline MDX open under New session](evidence/desktop-single.png) · [Settings · Runtime and writing defaults](evidence/settings.png) · [Backends · Provider selection](evidence/backends.png) · [AWS Bedrock · Region and CLI profile guidance](evidence/bedrock.png) · [Backends tab · Runtime endpoint form](evidence/backend-0.png) · [Providers · Workspace search and embedding role](evidence/embedding.png) · [Inline suggestions · Source, model and sample](evidence/autocomplete.png) · [GitHub setup · Scope and access token](evidence/token.png)

<a id="w10"></a>

### W10 · Make narrow and translated views recoverable

**P1** · UI library + feature owners · Size S · In parallel with W07

At 412 px the Subscribe strip ends beyond the viewport. In German at 1024 px with the root font doubled, Wartend started at x1044. Another view replaces the document at compact widths when Chat opens. Horizontal scrolling may recover controls, but the affordance is weak.

**Implementation evidence** — Responsive breakpoints, container queries and tab overflow are handled at different levels. A large sidebar can consume the available width.\
[Tabs.tsx](../../packages/ui/src/components/Tabs.tsx) · [SubscribePage.tsx](../../packages/harness/src/pages/admin/events/SubscribePage.tsx) · [useShellSidebar.ts](../../packages/harness/src/components/shell/useShellSidebar.ts) · [RightPaneRegion.module.css](../../packages/harness/src/pages/chat/components/RightPaneRegion.module.css)

**Change** — Make tab overflow apparent, reveal the active tab and offer a list of tabs. Switch to compact controls on actual available space. Give a clear keyboard route back to the editor. Retain the existing icon vocabulary and tokens.

**Done when tested** — Exercise DE and EN at 412, 820, 1024, 1280 and 1440 px, both themes, large text and native 200% zoom. Reach every tab and its close button, including the last tab. No horizontal page scroll or inaccessible operations.

**Guidelines** — [L-01](criteria.md#l-01) · [D-05](criteria.md#d-05) · [D-09](criteria.md#d-09) · [AC-07](criteria.md#ac-07)

**Captures** — [Subscribe · Partly clipped Waiting at 412 px](evidence/subscribe-small.png) · [Subscribe · German, doubled root font at 1,024 px](evidence/subscribe-large.png) · [Settings · German, doubled root font](evidence/settings-large.png) · [Assistant · 412 px](evidence/assistant-412.png) · [GitHub setup · Narrow layout at 412 px](evidence/token-small.png)

<a id="w11"></a>

### W11 · Give missing and disconnected resources a useful exit

**P2** · Operations + integrations · Size S · Independent

The missing mission screen still showed Loading missions after 12.5 seconds. The browser route without the desktop host showed blank content and navigation. The direct repository route asked for a project when its sidebar was collapsed. A missing permission set did explain the problem.

**Implementation evidence** — The mission page has an error branch, so the observation establishes delay only. The browser component returns early without its native host. Several routes assume context already exists.\
[MissionDetailPage.tsx](../../packages/harness/src/pages/admin/missions/MissionDetailPage.tsx) · [BrowserPage.tsx](../../packages/harness/src/pages/BrowserPage.tsx) · [RepositoryPage.tsx](../../packages/harness/src/pages/github/RepositoryPage.tsx)

**Change** — Classify missing, unconfigured, disconnected, forbidden and transient errors. Handle known missing resources promptly. Provide retry, select project, open the desktop app or go back as appropriate. Show a short operation identity on each error.

**Done when tested** — Test expired IDs, missing native bridge, no active project, denied access, unreachable provider and a failed save. Each shows an appropriate action and retains input. No permanent spinner for a confirmed missing resource.

**Guidelines** — [V-04](criteria.md#v-04) · [F-01](criteria.md#f-01) · [F-02](criteria.md#f-02) · [F-08](criteria.md#f-08)

**Captures** — [Missing mission · Still loading at 12.5 seconds](evidence/missing-final.png) · [Browser route · No native host](evidence/browser-late.png) · [Repository · Project required](evidence/github.png) · [Missing permission set · Error state](evidence/policy-missing.png) · [Save · Simulated 503 with draft retained](evidence/save-error.png)

<a id="w12"></a>

### W12 · Connect work records, results and review

**P2** · Operations + chat · Size M · After W03 and W06

Mission details expose an agent, envelope, session and tabs. A scripted run became Needs you after it failed to report. Inbox showed a blocker. From an ordinary file there is no corresponding route to its originating run in the tested UI.

**Implementation evidence** — Run state is spread between mission, session, event and file views. A run with zero changes cannot prove working artifact provenance.\
[MissionDetailPage.tsx](../../packages/harness/src/pages/admin/missions/MissionDetailPage.tsx) · [MissionActions.tsx](../../packages/harness/src/components/MissionActions.tsx) · [WorkflowReview.tsx](../../packages/harness/src/pages/admin/events/WorkflowReview.tsx) · [DiffPane.tsx](../../packages/harness/src/pages/chat/components/DiffPane.tsx)

**Change** — Surface the project, operation ID and final disposition together. When metadata exists, link changes to file and line, back to run and on to a review. Label proposed and already applied changes separately. Reduce internal terms in the dispatch and inbox copy.

**Done when tested** — Seed an actual changed file, one pending proposal and a rejected proposal. Navigate both directions without losing the editor. Verify failure, stopping, stopped and completed are distinct. A background result never takes focus.

**Guidelines** — [A-05](criteria.md#a-05) · [A-07](criteria.md#a-07) · [A-08](criteria.md#a-08) · [A-13](criteria.md#a-13) · [N-05](criteria.md#n-05)

**Captures** — [Mission · Researcher with read-only policy](evidence/mission-ready.png) · [Mission · Blocker after missing report](evidence/mission-late.png) · [Inbox · Blocked mission](evidence/inbox-after.png) · [Second mission · Working](evidence/run-active.png) · [Team.md · Working draft during background run](evidence/run-background.png) · [Second mission · Needs you](evidence/run-list.png) · [Diff · No changes in session](evidence/diff.png)

<a id="w15"></a>

### W15 · Align the editor suggestion list with the shared theme

**P2** · Design system + editor · Size S · Independent quick win

In the offline desktop MDX capture, typing DRAFT opens a bright blue selected row for the word draft. It dominates the otherwise muted document. This is the editor’s word suggestion list, a different control from the AI writing review.

**Implementation evidence** — The active Monaco light and dark themes inherit the base theme and set the suggestion surface and border but omit selected-row colors. A second library theme has similar definitions.\
[monacoAppTheme.ts](../../packages/harness/src/lib/monacoAppTheme.ts) · [MonacoView.tsx](../../packages/harness/src/components/editors/MonacoView.tsx) · [monacoTheme.ts](../../packages/ui/src/components/editors/monacoTheme.ts)

**Change** — Map selected, focused, text and match colors to accessible equivalents of existing Contenox states in one shared editor theme helper. Keep an unmistakable keyboard highlight. Avoid new sidebar styles or layout changes.

**Done when tested** — Open word suggestions in the packaged app, check Up, Down, Enter and Escape with light, dark and high contrast. Verify selection, AI inline text and diagnostics remain distinct in both prose and code. Measure contrast before signing off.

**Guidelines** — [D-01](criteria.md#d-01) · [D-03](criteria.md#d-03) · [D-07](criteria.md#d-07) · [D-10](criteria.md#d-10)

**Captures** — [Desktop · DRAFT in source and preview, Unsaved changes below](evidence/desktop-before.png) · [Outline · Headings alongside source and preview](evidence/outline.png)

<a id="w13"></a>

### W13 · Introduce editor groups and movable supporting views incrementally

**P2** · Workbench + UI library · Size L · After W01, W04, W06 and W08

Edit and rendered preview can share one document. Two independent documents cannot be placed side by side using the observed controls. Outline, terminal and assistant have fixed hosts. Chat and Editor first share components but do not save named arrangements.

**Implementation evidence** — The shell enumerates pane kinds and mounts them conditionally. Individual components assume particular hosts. No general arrangement format or common part activation contract was found.\
[ChatSessionTab.tsx](../../packages/harness/src/pages/chat/components/ChatSessionTab.tsx) · [panes.ts](../../packages/harness/src/pages/chat/lib/panes.ts) · [DocumentSurface.tsx](../../packages/harness/src/pages/chat/components/DocumentSurface.tsx) · [chatPaneStore.ts](../../packages/harness/src/hooks/chatPaneStore.ts)

**Change** — Start with a small registry of the existing parts and their commands. Add Open beside, Move and Stack for a second editor group and two supporting views. Make the same actions available from the keyboard. Add named layouts and pinning only after restoration is reliable.

**Done when tested** — Open two different files together, pin one context, move Outline and Terminal, hide and reopen them, then restore a named layout. Keep one editable model for the same file. No duplicate conversation, orphaned terminal or forced mode switch.

**Guidelines** — [L-02](criteria.md#l-02) · [L-06](criteria.md#l-06) · [P-04](criteria.md#p-04) · [E-10](criteria.md#e-10) · [I-01](criteria.md#i-01)

**Captures** — [Outline · Headings alongside source and preview](evidence/outline.png) · [Editor first · Assistant and document at 1,440 px](evidence/assistant.png) · [Terminal · Read-only shell](evidence/terminal-tool.png) · [Chat first · Conversation draft](evidence/chat-first.png)

<a id="surfaces"></a>

## Coverage by surface

Grouped by task across the [route configuration](../../packages/harness/src/config/routes.tsx). Each row links to original captures. The depth of each test is indicated in its observation.

| Area | Finding and evidence | Work |
| --- | --- | --- |
| Desktop entry and projects | A local folder and MDX file work without a model. The first question assumes chat and the window can still say New session with a document open. The project dialog makes the source folder required. [Desktop · First launch with no provider](evidence/desktop-start.png) · [Desktop · Offline MDX open under New session](evidence/desktop-single.png) · [New project · Folder selection](evidence/new-project.png) | [W09](#w09) · [W01](#w01) |
| Chat, session and layout | The seeded conversation loads and a typed prompt survives a layout switch. File text and pane sizes have different lifetimes. Switching to another session can expose an older file. [New session · Project and explorer](evidence/chat.png) · [Existing session · Conversation history](evidence/session.png) · [Chat first · Conversation draft](evidence/chat-first.png) · [Editor first · Chat draft after a layout change](evidence/draft-check.png) · [Reload · Editor first retained, Budget.md no longer open](evidence/reload-clean.png) | [W01](#w01) · [W08](#w08) · [W13](#w13) |
| Explorer and project navigation | Folder actions are available from the tree. Duplicate tab names conceal location. ArrowDown does not advance through rows. A large folder produces two buttons per item in this sample. [April and June · Identical Update.md tabs](evidence/names.png) · [Explorer · Focus moves to the folder action](evidence/tree-focus.png) · [Explorer · Expanded 1,000-file fixture](evidence/many.png) | [W04](#w04) · [W07](#w07) |
| Documents, outline and preview | MDX front matter, callouts, outline, live preview, close warning and conflict comparison are useful. A detour through Settings loses the draft. The desktop word list still has a prominent blue highlight. [Outline · Headings alongside source and preview](evidence/outline.png) · [Desktop · DRAFT in source and preview, Unsaved changes below](evidence/desktop-before.png) · [Desktop · Back from Settings, DRAFT gone and Saved shown](evidence/desktop-after.png) · [Direct tab close · Unsaved changes prompt](evidence/guard.png) · [Conflict · Disk and human drafts side by side](evidence/compare.png) · [Save · Simulated 503 with draft retained](evidence/save-error.png) | [W01](#w01) · [W04](#w04) · [W15](#w15) |
| Writing controls and language | Language and dictionary controls sit near the work. Inline suggestions expose a source, sample test and keys. Live language quality, grammar review and role provisioning were outside this pass. [Spelling · Languages and personal dictionary](evidence/spelling.png) · [Inline suggestions · Source, model and sample](evidence/autocomplete.png) | [W09](#w09) · [W14](#w14) |
| Search, commands and navigation | Previewing a simple search starts from a checked removal. Returning clears Find. The palette finds actions but does not locate the visible file by name. [Search · Blank replacement previews a removal](evidence/query.png) · [Search · Empty Find field on return](evidence/query-return.png) · [Ctrl+K · Command palette](evidence/palette.png) · [Palette · No matches for Update.md](evidence/palette-file.png) | [W05](#w05) · [W06](#w06) |
| Terminal and diff | The terminal announces read-only access and Take over shell. Diff explains an empty session. A real long-lived shell and nonempty change review need dedicated tests. [Terminal · Read-only shell](evidence/terminal-tool.png) · [Diff · No changes in session](evidence/diff.png) | [W08](#w08) · [W12](#w12) · [W13](#w13) |
| Inbox and decisions | Counts and pending permissions are visible. A denied test write stayed absent. A different request remained actionable in Inbox after Stop and reload. [Inbox · Empty queue](evidence/inbox.png) · [Chat · Request to write audit-review.txt](evidence/approval.png) · [Approval · Request retained across layouts](evidence/approval-hide.png) · [Denial · Tool error alongside scripted success claim](evidence/denied.png) · [Inbox · Allow and Deny after reload and 30 seconds](evidence/cancel-refresh.png) | [W03](#w03) · [W12](#w12) |
| Missions and results | Dispatch requires an explicit action. Mission detail, report and blocker are linked by the task. Jargon obscures scope. A missing ID stayed in loading during the observation window. [Missions · Empty list](evidence/missions.png) · [Mission · Researcher with read-only policy](evidence/mission-ready.png) · [Mission · Active attempt and identifiers](evidence/mission-detail.png) · [Mission · Blocker after missing report](evidence/mission-late.png) · [Inbox · Blocked mission](evidence/inbox-after.png) · [Missing mission · Still loading at 12.5 seconds](evidence/missing-final.png) | [W11](#w11) · [W12](#w12) |
| Fleet and agents | Fleet separates running and idle agents. The add form exposes executable, arguments, environment and allowed modes. It needs a tested error and recovery path for a missing executable. No agent was installed. [Fleet · Active and idle groups](evidence/fleet.png) · [Agents · Available and installed agents](evidence/agents.png) · [Agents · Custom agent setup](evidence/agent-form.png) | [W09](#w09) · [W11](#w11) · [W14](#w14) |
| Subscribe and workflows | All five tabs were visited. Leaving Workflows drops a new workflow’s name and source. The last tab also falls outside the initial strip at narrow widths. [Subscribe · Event log](evidence/subscribe.png) · [Subscribe · Subscriptions](evidence/subscriptions.png) · [Subscribe · Schedules](evidence/schedules.png) · [Workflows · Name and unfinished edit](evidence/wf-start.png) · [Workflows · Back from Schedules with fields reset](evidence/wf-back.png) · [Subscribe · Waiting](evidence/waiting.png) | [W02](#w02) · [W10](#w10) |
| Connectors and GitHub | Catalog, custom connector, GitHub token input and scope are available. The separate repository page points at a collapsed sidebar with no project selected. No live token was entered. [Connectors · Catalog](evidence/connectors.png) · [Connectors · Add custom connector](evidence/connector-form.png) · [GitHub setup · Scope and access token](evidence/token.png) · [GitHub setup · Narrow layout at 412 px](evidence/token-small.png) · [Repository · Project required](evidence/github.png) | [W09](#w09) · [W11](#w11) |
| Providers, endpoints and indexing | The Bedrock form explains CLI login. The adjacent endpoint form lists engines. Navigation names make them easy to confuse. Search embedding setup is present. No indexing job or provider request was triggered for this review. [Backends · Provider selection](evidence/backends.png) · [AWS Bedrock · Region and CLI profile guidance](evidence/bedrock.png) · [Backends tab · Runtime endpoint form](evidence/backend-0.png) · [Runtime state · Backend snapshot](evidence/backend-1.png) · [Providers · Workspace search and embedding role](evidence/embedding.png) | [W09](#w09) · [W14](#w14) |
| Local model setup | The missing engine and empty inventory are identified. Check hardware and model sizes are visible. Hardware fit, install and failure recovery need a separate environment test. [Local AI · Missing engine](evidence/backend-2.png) · [Local models · Inventory and hardware check](evidence/local-models.png) | [W09](#w09) · [W14](#w14) |
| Permissions and policies | The overview separates defaults for chats and missions. A missing permission set has an explicit error. The end-to-end status of a stopped request still needs reconciliation. [Permissions · Chat and mission defaults](evidence/permissions.png) · [Default policy · Rules by operation](evidence/policy.png) · [Missing permission set · Error state](evidence/policy-missing.png) | [W03](#w03) · [W11](#w11) |
| Settings and scale | Writing and runtime defaults share a page. German enlarged text and narrow screens expose overflow. Check scope, last-tab visibility and recovery of the editor when Chat takes the available width. [Settings · Runtime and writing defaults](evidence/settings.png) · [Settings · German, doubled root font](evidence/settings-large.png) · [Subscribe · Partly clipped Waiting at 412 px](evidence/subscribe-small.png) · [Subscribe · German, doubled root font at 1,024 px](evidence/subscribe-large.png) · [Assistant · 412 px](evidence/assistant-412.png) | [W09](#w09) · [W10](#w10) |
| Control plane and browser host | Control links to management pages. Without a desktop host the browser route shows navigation and an empty body. Capture a working native browser session before sign-off. [Control plane · Management destinations](evidence/control.png) · [Browser route · No native host](evidence/browser-late.png) | [W11](#w11) · [W14](#w14) |
| Login, exit, fallback and redirects | The login form, exit and unknown URL rendered. The sampled workbench, terminal, projects, console, chats, chat-acp and missing legacy-chat links resolved to Chat. No token exchange or migration of real legacy data was attempted. [Login · Runtime token form](evidence/login.png) · [Exit · Signed-out route](evidence/bye.png) · [Fallback · Unknown location](evidence/no-such-page.png) · [Legacy workbench · Redirected to Chat](evidence/workbench.png) | [W11](#w11) · [W14](#w14) |

## Verification plan

**Component and Storybook** — Exercise FileTree, ExplorerTree, Tabs, PaneFrame and ResizablePanel in keyboard-only, overflow, disabled, dirty, duplicate-name and restored states. Include narrow German, light and dark. Assert role, accessible name, controlled panel, focus return and value changes.

**Unit and integration** — Test one working copy per workspace and resource, remap on rename, base revisions, draft retention and prompt cancellation. Model stop-requested, confirmed, denied, expired and late responses by request ID. Test versioned layout repair without storing private values.

**Browser and runtime** — Repeat Settings, Backends, Inbox and the five event tabs with pending edits. Assert exact content, dirty state, disk hash, focus, history, undo and absence of unexpected writes. Test a stopped decision after reload against a harmless stub. Repeat with an active mission, stale save, network interruption and pending approval.

**Packaged desktop** — Run the release-pinned build from a clean profile and an upgraded one. Check native menus and shortcuts, close and reopen, both arrangements, large text, NVDA, offline editing and native terminal and browser lifetimes. Verify local and authorized cloud setup separately with disposable credentials.

**Performance and privacy** — Record cold and warm timings from action to usable frame for folder expansion, document switch, typing, preview and palette during indexing. Use fixed 1,000 and 10,000-file fixtures, report median and p95 on named hardware and compare with the current build. Scan saved layouts, logs and errors for synthetic canaries. No speed conclusion follows from DOM counts alone.

## Scope and limitations

**Build under review** — 12 December 2026 on Windows. Local working trees based on harness 0434fbab and runtime f8c4e21, including uncommitted changes. Production UI build, locally built runtime and an Electron desktop check build with a disposable profile. The release manifest pins v1.0.0-rc.19. The signed installer and that exact pinned combination still need verification.

**Coverage** — All nine management destinations, Chat and editor surfaces, nested setup and detail pages, public routes, missing resources and sampled redirect aliases. This is a route survey plus focused end-to-end testing. A rendered form alone says nothing about saving it or a service accepting it.

**Behavioral checks** — Chromium with a disposable SQLite workspace and scripted assistant replies against the local runtime. File checks used real test files. The 503 response was injected on the save request. External change was an independent disk write. The denial and Stop used separate requests. No late approval was submitted. Desktop covered an unconfigured start, local MDX editing, save, preview and Settings return.

**Display checks** — English at 1,440 × 900 with 820 × 720 and 412 × 850 samples. Editor flows also at 1,540 × 920. Desktop at 1,440 × 960. Light and dark themes. Five German surfaces at 1,024 × 710, including a stress check with the root font doubled. This does not reproduce OS display scaling or native browser zoom.

**Evidence limits** — No real credentials or paid requests, provider benchmarks, hardware installs, PostgreSQL, model quality, full Markdown dialect suite, agent visual preview call, live terminal persistence, native browser session, multi-window recovery, upgrade migration, secret redaction, screen reader or measured contrast in this pass. These remain open where relevant to shipping.

**How to read the results** — The repository guideline is the baseline. Its opening paragraph is shorter than in the downloaded copy. All 142 numbered rules and the review checklist match. P0, P1 and P2 reflect release risk assigned in this review. A single issue can affect several rules. Rule counts describe coverage, not a weighted product score. Missing features are separate from observed data loss. Code observations identify likely causes for engineering to verify.

[Rule-by-rule register and §17 checklist](criteria.md) · [Browser measurements](measurements.json) · [Release runtime pin](../../runtime.lock.json)
