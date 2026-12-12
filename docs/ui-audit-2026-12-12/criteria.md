# Guideline evidence register

**Contenox harness · 12 December 2026**\
[Release recommendation and workplan](README.md) · [Source document](../CONTENOX_UI_GUIDELINES.md) · [Browser measurements](measurements.json)

Each ID in §§2–16 appears once below. The topic uses the first sentence or principle in the original rule. Follow its work item for source paths, acceptance tests and screenshots. A rule can be affected by several issues. The linked item is the primary one.

| Status | Meaning |
| --- | --- |
| Observed | The sampled behavior matched the rule. Other cases may still need tests. |
| Partial | Some of the rule works. A limit, inconsistency or untested portion remains. |
| Gap | A behavior failed or the expected capability was absent in the UI and source reviewed. |
| Unverified | The available evidence cannot establish the contract. |
| Optional | The guidelines explicitly leave this capability optional. |

| Guideline section | Observed | Partial | Gap | Unverified | Optional |
| --- | --- | --- | --- | --- | --- |
| 2. General principles | 1 | 7 | 2 | 0 | 0 |
| 3. Workbench model | 0 | 3 | 3 | 0 | 0 |
| 4. Window, layout and docking | 0 | 4 | 4 | 1 | 1 |
| 5. Perspectives | 4 | 2 | 1 | 0 | 0 |
| 6. Editors and primary content | 5 | 4 | 5 | 0 | 0 |
| 7. Views and supporting tools | 4 | 5 | 1 | 0 | 0 |
| 8. Selection, activation and navigation | 1 | 5 | 3 | 0 | 0 |
| 9. Commands and interaction surfaces | 1 | 6 | 4 | 1 | 0 |
| 10. Standard component behavior | 2 | 6 | 1 | 2 | 0 |
| 11. Visual design and information density | 3 | 6 | 1 | 0 | 0 |
| 12. Status, feedback, errors and progress | 0 | 7 | 1 | 1 | 0 |
| 13. Contenox-specific resource and agent integration | 2 | 9 | 1 | 1 | 0 |
| 14. Accessibility and keyboard operation | 0 | 2 | 4 | 1 | 0 |
| 15. Settings and persistence | 0 | 3 | 2 | 1 | 0 |
| 16. UI package and component architecture | 2 | 3 | 2 | 1 | 0 |
| **Total** | 25 | 72 | 35 | 9 | 1 |

The repository guideline is the baseline. Its opening paragraph is shorter than in the downloaded copy. All 142 numbered rules and the review checklist match. P0, P1 and P2 reflect release risk assigned in this review. A single issue can affect several rules. Rule counts describe coverage, not a weighted product score. Missing features are separate from observed data loss. Code observations identify likely causes for engineering to verify.

## Section 17 · Workbench and agent scenarios

Five scenarios matched the tested behavior, seven were partial and six had gaps. The restart check uses a browser reload as the first boundary. A full desktop restart remains open.

| # | Scenario from §17 | Result | What was verified | Next |
| --- | --- | --- | --- | --- |
| 1 | Open two distinct documents, edit one, switch perspectives and return. The edits, caret and documents remain available. | Partial | Layout changes retained a draft. A file switch lost undo. Exact caret restoration across all transitions needs a regression. [One.md · WorkingCopy after switching files](evidence/view-return.png) · [One.md · WorkingCopy still present after Ctrl+Z](evidence/no-undo.png) | [W04](README.md#w04) |
| 2 | Open the same resource through two navigation paths. The expected existing editor is revealed; no conflicting buffer appears. | Gap | Two sessions in the same project showed different text for Shared.md. [Shared.md · First session has DRAFT](evidence/shared-1.png) · [Shared.md · Second session shows disk text](evidence/shared-2.png) | [W01](README.md#w01) |
| 3 | Open source and preview together. Both represent the same document; editing and saving remain coherent. | Observed | The offline MDX edit appeared in source and preview. Conflict handling kept the disk version intact. [Desktop · DRAFT in source and preview, Unsaved changes below](evidence/desktop-before.png) · [Conflict · Disk and human drafts side by side](evidence/compare.png) | [W14](README.md#w14) |
| 4 | Resize and move a supporting view, stack it with another, hide it, reopen it and restore its layout using keyboard-accessible commands. | Gap | The assistant divider did not respond to ArrowLeft. Move and stack commands were absent. [Editor first · Assistant and document at 1,440 px](evidence/assistant.png) | [W07](README.md#w07) |
| 5 | Maximize a part and restore it. The previous arrangement, tabs and sizes return. | Gap | No part maximize action was found through controls, source review or the palette. [Palette · No matches for maximize](evidence/palette-max.png) | [W08](README.md#w08) |
| 6 | Change selection in an explorer. A following inspector updates; a pinned inspector does not. Focus stays with the user's active control. | Partial | Outline followed the document. No pinned secondary view was found. [Outline · Headings alongside source and preview](evidence/outline.png) | [W13](README.md#w13) |
| 7 | Invoke a command from a menu, toolbar and shortcut. Its target, effect, validation and permissions agree. | Partial | Ctrl+S and Save reached a save path. There is no common command set for the native menu, palette and toolbar. [Save · Simulated 503 with draft retained](evidence/save-error.png) · [Conflict · External edit detected](evidence/conflict.png) | [W06](README.md#w06) |
| 8 | Restart with a customized layout and open artifacts. Valid state restores; missing parts do not break the workbench. | Gap | Browser reload lost a clean tab. Restoring a customized layout on full desktop restart remains unverified. [Editor first · Chat draft after a layout change](evidence/draft-check.png) · [Reload · Editor first retained, Budget.md no longer open](evidence/reload-clean.png) | [W08](README.md#w08) |
| 9 | Reset a perspective. No user artifact or unrelated domain state is deleted. | Gap | A scoped layout reset was not found. Data preservation on reset cannot be exercised yet. [Settings · Runtime and writing defaults](evidence/settings.png) | [W08](README.md#w08) |
| 10 | Resize the window and increase text size. Controls remain reachable and primary content remains usable. | Partial | The enlarged German tab strip extends beyond the initial viewport. Native zoom and a full keyboard pass remain open. [Subscribe · German, doubled root font at 1,024 px](evidence/subscribe-large.png) · [Subscribe · Partly clipped Waiting at 412 px](evidence/subscribe-small.png) | [W10](README.md#w10) |
| 11 | Start an authorized long-running operation, hide its view and open another document. The operation behaves according to its runtime lifecycle and remains inspectable without focus theft. | Observed | A read-only mission progressed while hidden and was inspectable afterward. Focus remained in Monaco. [Second mission · Working](evidence/run-active.png) · [Team.md · Working draft during background run](evidence/run-background.png) · [Second mission · Needs you](evidence/run-list.png) | [W12](README.md#w12) |
| 12 | Receive an agent result while editing an unrelated file. The editor, caret and draft remain intact. | Partial | The working text and editor focus persisted during a scripted background run. Precise caret position and an actual patch arriving need tests. [Team.md · Working draft during background run](evidence/run-background.png) | [W12](README.md#w12) |
| 13 | Modify an open document externally while it contains unsaved user edits. A conflict is handled without silent data loss. | Observed | External text stayed on disk. The human edit stayed available for comparison. [Conflict · External edit detected](evidence/conflict.png) · [Conflict · Disk and human drafts side by side](evidence/compare.png) | [W14](README.md#w14) |
| 14 | Move a conversation between supporting and primary presentations. History and draft input remain associated with the same conversation. | Observed | The conversation draft survived a round trip through Chat first. An existing permission remained associated with its session. [Editor first · Chat draft after a layout change](evidence/draft-check.png) · [Approval · Request retained across layouts](evidence/approval-hide.png) | [W08](README.md#w08) |
| 15 | Inspect a run, its available provenance and affected artifacts. Navigation works in both relevant directions. | Partial | Agent, session and report were inspectable. The scripted run supplied no changed artifact to test a return link. [Mission · Active attempt and identifiers](evidence/mission-detail.png) · [Mission · Blocker after missing report](evidence/mission-late.png) | [W12](README.md#w12) |
| 16 | Deny or dismiss an authorization request. No unapproved action is executed. | Observed | The denied file was absent on disk. The assistant’s contradictory scripted statement remains a presentation issue. [Chat · Request to write audit-review.txt](evidence/approval.png) · [Denial · Tool error alongside scripted success claim](evidence/denied.png) | [W03](README.md#w03) |
| 17 | Simulate a failed save, failed run, unavailable backend and offline state. Each state is accurately represented and offers appropriate recovery. | Partial | A 503 preserved the draft. A blocked run reached Inbox and writing worked without a model. A full network outage was not simulated. [Save · Simulated 503 with draft retained](evidence/save-error.png) · [Inbox · Blocked mission](evidence/inbox-after.png) · [Desktop · Offline MDX open under New session](evidence/desktop-single.png) | [W11](README.md#w11) |
| 18 | Cancel an operation. The UI distinguishes the request from its confirmed outcome. | Gap | Chat removed the permission card. After reload Inbox still offered a choice. Final runtime cancellation was not confirmed. [Chat · Request for cancelled.txt before Stop](evidence/before-cancel.png) · [Chat · Decision no longer visible after Stop](evidence/cancel-end.png) · [Inbox · Allow and Deny after reload and 30 seconds](evidence/cancel-refresh.png) | [W03](README.md#w03) |

## Section 17 · Visual and component review

| # | Scenario from §17 | Result | What was verified | Next |
| --- | --- | --- | --- | --- |
| 19 | The feature uses the existing theme, primitives, terminology and icon vocabulary. | Partial | Shared controls dominate the shell. One word suggestion selection still uses prominent inherited blue. [Desktop · DRAFT in source and preview, Unsaved changes below](evidence/desktop-before.png) | [W15](README.md#w15) |
| 20 | Frequent actions are discoverable without filling the header with every possible action. | Observed | Frequent explorer actions and overflow are separated in a compact header. [Outline · Headings alongside source and preview](evidence/outline.png) | [W14](README.md#w14) |
| 21 | Essential states are visible without reliance on color, hover or transient notifications. | Partial | Explicit save errors are useful. A stopped request has no consistent final outcome across surfaces. [Save · Simulated 503 with draft retained](evidence/save-error.png) · [Inbox · Allow and Deny after reload and 30 seconds](evidence/cancel-refresh.png) | [W03](README.md#w03) |
| 22 | Empty, loading, error, disabled, selected and focused states are handled as applicable. | Partial | Error and empty states exist. A missing mission remained in loading during the check and Browser lacked a reason. [Missing mission · Still loading at 12.5 seconds](evidence/missing-final.png) · [Browser route · No native host](evidence/browser-late.png) | [W11](README.md#w11) |
| 23 | Keyboard and assistive-technology paths are available for essential interactions. | Gap | The tree and splitter have confirmed keyboard gaps. Screen-reader verification remains open. [Explorer · Focus moves to the folder action](evidence/tree-focus.png) · [Editor first · Assistant and document at 1,440 px](evidence/assistant.png) | [W07](README.md#w07) |
| 24 | No layout change introduces an unrelated visual redesign or unnecessary new navigation layer. | Observed | The two arrangements share existing views. Continue with targeted changes in those components. [Chat first · Conversation draft](evidence/chat-first.png) · [Editor first · Assistant and document at 1,440 px](evidence/assistant.png) | [W13](README.md#w13) |

## Section 17 · Before implementation

These checks guide each change. They cannot be inferred from a finished screen.

| Checklist | Apply to this plan |
| --- | --- |
| Identify the primary task and the resource the user acts on. | Identify the person doing the task and the precise project, file, workflow or operation at risk. |
| Decide whether the feature is an editor, supporting view, command, transient control or configuration surface. | Name the host and what can be hidden or disposed. For W01 the file outlives the editor. |
| Identify existing primitives, commands and services that can be reused. | Map actions to existing shell, file service, Monaco and UI library contracts. Extend the existing stories first. |
| Define resource ownership, save/commit semantics, failure handling and permissions. | Record ownership, base revision, dirty transitions, save failure, approval and cancellation for the affected resource. |
| Define how the feature participates in selection, activation and navigation. | Define the active target, keyboard order, return location and focus after interruption. |
| Determine the smallest reasonable default placement without imposing a fixed location. | Keep the current default location until the command to reveal, restore or move that part is tested. |

## Rule register

### 2. General principles

| ID | Rule or opening sentence | Status | Assessment | Work |
| --- | --- | --- | --- | --- |
| <a id="g-01"></a>G-01 | Keep the user in control | Partial | Layout choice and sidebar are explicit. Returning changes pane sizes. | [W08](README.md#w08) |
| <a id="g-02"></a>G-02 | Make the work primary | Partial | Source can take the main area. New session dominates the title when editing a file. | [W09](README.md#w09) |
| <a id="g-03"></a>G-03 | Integrate before inventing | Observed | The explorer, tabs, document controls and stories use shared library components. | [W14](README.md#w14) |
| <a id="g-04"></a>G-04 | Preserve context | Gap | Settings, Backends and Inbox each discarded a dirty document on return. | [W01](README.md#w01) |
| <a id="g-05"></a>G-05 | Prefer direct manipulation | Partial | Context menus support rename. Locating and opening a search match takes a replacement preview. | [W05](README.md#w05) |
| <a id="g-06"></a>G-06 | Support exploration and recovery | Gap | Direct file close protects work. The workflow tab leaves no chance to recover. | [W02](README.md#w02) |
| <a id="g-07"></a>G-07 | Provide proportional feedback | Partial | Save errors persist. A stopped action still asks for approval elsewhere. | [W03](README.md#w03) |
| <a id="g-08"></a>G-08 | Support both focus and density | Partial | A split preview and assistant coexist. Two independent editors cannot be arranged. | [W13](README.md#w13) |
| <a id="g-09"></a>G-09 | Treat assistance as a capability | Partial | Start writing works offline. Initial language and navigation still revolve around chat. | [W09](README.md#w09) |
| <a id="g-10"></a>G-10 | Remain responsive | Partial | Focus survived a background mission. Large folders eagerly render every item. No latency certification. | [W07](README.md#w07) |

### 3. Workbench model

| ID | Rule or opening sentence | Status | Assessment | Work |
| --- | --- | --- | --- | --- |
| <a id="wb-01"></a>WB-01 | Separate resource state from presentation state | Gap | Editor text is owned below the session route while paths are held elsewhere. | [W01](README.md#w01) |
| <a id="wb-02"></a>WB-02 | The workbench coordinates part activation, layout, command routing and navigation | Gap | The palette, Electron menu, editor and pane actions lack common routing. | [W06](README.md#w06) |
| <a id="wb-03"></a>WB-03 | Use stable resource identities | Partial | Move events remap buffers. The active editor is keyed by path and view continuity is unproven on rename. | [W04](README.md#w04) |
| <a id="wb-04"></a>WB-04 | Keep workspace identity, active perspective, active editor and active part distinct | Partial | No configured model is required for writing. The file area remains under a session route. | [W01](README.md#w01) |
| <a id="wb-05"></a>WB-05 | Design parts to be composed into different arrangements without changes to their domain behavior | Partial | Shared parts accept props. The containing view assumes particular columns and tab types. | [W13](README.md#w13) |
| <a id="wb-06"></a>WB-06 | Avoid duplicate representations of the same state with independent mutation paths | Gap | Shared.md showed different current text across sessions in one workspace. | [W01](README.md#w01) |

### 4. Window, layout and docking

| ID | Rule or opening sentence | Status | Assessment | Work |
| --- | --- | --- | --- | --- |
| <a id="l-01"></a>L-01 | Allow the user to resize visible neighboring regions | Partial | Preview resizes with keys. The chat splitter only moved with the pointer. Side columns are fixed. | [W07](README.md#w07) |
| <a id="l-02"></a>L-02 | A view SHOULD support docking into other compatible regions and stacking with other views | Gap | Supporting tools occupy a fixed stack without a move or dock target. | [W13](README.md#w13) |
| <a id="l-03"></a>L-03 | Hiding or closing a view must not destroy the resources or ongoing operations it represents | Partial | Hiding the active file for terminal is supported. Search loses its query on unmount. | [W05](README.md#w05) |
| <a id="l-04"></a>L-04 | Every docked region must have a discoverable recovery path through a common view selector, menu or command | Partial | Individual toggles exist. The common palette does not include every supporting view. | [W06](README.md#w06) |
| <a id="l-05"></a>L-05 | Provide a maximize/restore operation for the active part or its containing group | Gap | No part maximize and restore command was found. Window fullscreen has different semantics. | [W08](README.md#w08) |
| <a id="l-06"></a>L-06 | Support minimizing supporting tools to compact edge controls where useful | Gap | Sidebar and assistant can hide. Temporary reveal with pinning was not found. | [W13](README.md#w13) |
| <a id="l-07"></a>L-07 | Keep the hierarchy predictable | Partial | PaneFrame is shared. Some tools carry repeated titles or independent headers. | [W08](README.md#w08) |
| <a id="l-08"></a>L-08 | Preserve open parts, layout, sizes and active state across normal application restarts | Gap | Layout preference survives. Clean tabs, divider size and a layout reset are missing. | [W08](README.md#w08) |
| <a id="l-09"></a>L-09 | Changes to a user's layout must not be overwritten merely because the application was updated | Unverified | Bad writing preferences are handled. Upgrade migration of a complete layout was not testable. | [W08](README.md#w08) |
| <a id="l-10"></a>L-10 | Multiple windows and detached parts MAY be supported when the runtime permits it | Optional | Detached editors are optional. No work scheduled until shared identity is reliable. | [W13](README.md#w13) |

### 5. Perspectives

| ID | Rule or opening sentence | Status | Assessment | Work |
| --- | --- | --- | --- | --- |
| <a id="p-01"></a>P-01 | Define perspectives in terms of visible parts, their arrangement and relevant commands | Observed | Chat first and Editor first share the chat and file components. | [W08](README.md#w08) |
| <a id="p-02"></a>P-02 | Switching perspectives must preserve open editors, unsaved edits, resource identity and ongoing work within the same workspace | Partial | The active draft survived the layout switch. Previous sizing did not. | [W08](README.md#w08) |
| <a id="p-03"></a>P-03 | If the same logical view occurs in multiple perspectives, retain its underlying state unless the user has explicitly requested an independent instance | Partial | Conversation input survived. Search state is scoped to the mounted pane. | [W05](README.md#w05) |
| <a id="p-04"></a>P-04 | Users SHOULD be able to add, move, remove and resize parts within a perspective, save the arrangement under a meaningful name and restore its default arrangement | Gap | There is no named user arrangement or restore-defaults action. | [W13](README.md#w13) |
| <a id="p-05"></a>P-05 | Create a new built-in perspective only for a substantial, recurring workflow | Observed | The two built-in choices serve different recurring primary tasks. | [W13](README.md#w13) |
| <a id="p-06"></a>P-06 | Do not automatically switch perspectives in response to a background event, a model response or an agent action | Observed | The scripted background mission left the selected layout and editing focus intact. | [W12](README.md#w12) |
| <a id="p-07"></a>P-07 | If a perspective does not need editors initially, it may hide the editor area explicitly | Observed | Opening via the tree revealed the editor at the tested sizes. | [W08](README.md#w08) |

### 6. Editors and primary content

| ID | Rule or opening sentence | Status | Assessment | Work |
| --- | --- | --- | --- | --- |
| <a id="e-01"></a>E-01 | Open a resource in an appropriate editor when it is the principal object of work | Observed | Document tabs and dedicated mission detail support sustained work. | [W04](README.md#w04) |
| <a id="e-02"></a>E-02 | Identify editor tabs by the resource's name | Gap | Two Update.md tabs had no distinguishing parent or full path on the tab. | [W04](README.md#w04) |
| <a id="e-03"></a>E-03 | Permit several different resources to remain open concurrently | Observed | Two files stayed open together. Reopening an existing path reused its tab in the same session. | [W04](README.md#w04) |
| <a id="e-04"></a>E-04 | All editable presentations of the same resource must coordinate edits and saving | Gap | A second session opened an independent clean view of the same dirty path. | [W01](README.md#w01) |
| <a id="e-05"></a>E-05 | Use a consistent lifecycle for editable artifacts: open, modify, save or discard, close | Partial | Save status, errors and conflict controls exist. A route return misleadingly labels the old text Saved. | [W01](README.md#w01) |
| <a id="e-06"></a>E-06 | Closing, switching perspective or changing selection must not silently discard unsaved work | Gap | The close dialog is bypassed by leaving the route. Workflow navigation loses drafts too. | [W01](README.md#w01) |
| <a id="e-07"></a>E-07 | Detect external changes to open local resources, including changes made by agent tools | Observed | A changed disk version triggered conflict handling on save and preserved both texts. | [W14](README.md#w14) |
| <a id="e-08"></a>E-08 | Editors may support multiple representations such as source, formatted preview, table, diagram or metadata | Observed | Source and preview reflected the same unsaved text, including offline MDX. | [W14](README.md#w14) |
| <a id="e-09"></a>E-09 | Where meaningful, synchronize selection or position between related representations | Partial | Outline navigation targets source and preview. Independent scroll restoration across remounts needs tests. | [W04](README.md#w04) |
| <a id="e-10"></a>E-10 | Support moving editor tabs between groups, splitting editors and closing individual tabs without affecting unrelated resources | Gap | Individual close exists. Independent group splitting and moving tabs are absent. | [W13](README.md#w13) |
| <a id="e-11"></a>E-11 | Preserve the useful local state of an editor: selection, caret, scroll position, representation, undo history where supported, and group membership | Gap | Undo failed after changing files and returning. Hiding the editor for a tool behaved better. | [W04](README.md#w04) |
| <a id="e-12"></a>E-12 | A rendered artifact SHOULD use typography appropriate to its content | Observed | Rendered content, prose source and code use distinct typography. | [W14](README.md#w14) |
| <a id="e-13"></a>E-13 | A conversation editor should retain the same navigation, tab and activation behavior as other primary artifacts | Partial | Session navigation uses a separate sidebar and lifecycle from document tabs. | [W13](README.md#w13) |
| <a id="e-14"></a>E-14 | Long-running or non-document resources use the lifecycle appropriate to their domain | Partial | Sending a message and dispatching a mission are explicit. Cancellation disposition remains ambiguous. | [W03](README.md#w03) |

### 7. Views and supporting tools

| ID | Rule or opening sentence | Status | Assessment | Work |
| --- | --- | --- | --- | --- |
| <a id="v-01"></a>V-01 | Give each view a stable identity, a recognizable short title and a clear content area | Partial | Tool tabs share a frame. Active-part indication and layout controls vary by host. | [W08](README.md#w08) |
| <a id="v-02"></a>V-02 | Prefer cohesive views over large multipurpose panels that contain several independently useful tools | Partial | Explorer and outline are separate, but other tools compete for a single surface. | [W13](README.md#w13) |
| <a id="v-03"></a>V-03 | A view that follows the current artifact or selection should initialize from the relevant current context when opened | Observed | Outline picked up the current document and headings when opened. | [W04](README.md#w04) |
| <a id="v-04"></a>V-04 | Provide useful states for an empty selection, loading, no results, unavailable resources and errors | Partial | Meaningful empty states exist. The missing browser host left a largely blank canvas. | [W11](README.md#w11) |
| <a id="v-05"></a>V-05 | Normally reveal an existing view rather than duplicating it | Observed | Selecting an existing file or pane in a session reveals its current instance. | [W08](README.md#w08) |
| <a id="v-06"></a>V-06 | View actions that change a resource should operate on that resource's authoritative model | Partial | File menu mutations refresh the tree. Other presentations can still hold separate buffers. | [W01](README.md#w01) |
| <a id="v-07"></a>V-07 | Do not introduce an invisible secondary editing buffer or a private save mechanism into a simple supporting view | Gap | The workflow editor uses a separate draft that disappears when switching event tabs. | [W02](README.md#w02) |
| <a id="v-08"></a>V-08 | Expose only frequent view-specific actions in the view toolbar | Observed | Frequent explorer actions and overflow options are split across the two header levels. | [W14](README.md#w14) |
| <a id="v-09"></a>V-09 | Distinguish operations affecting the displayed representation (filter, sort, group, link, layout) from operations affecting selected resources (rename, open, delete, copy, inspect) | Observed | Filtering and agent view are separate from actions on a file. | [W14](README.md#w14) |
| <a id="v-10"></a>V-10 | Hiding a terminal, execution monitor or assistant view must not terminate an ongoing operation | Partial | A mission ran while hidden. Live shell process lifetime across detachment remains unverified. | [W12](README.md#w12) |

### 8. Selection, activation and navigation

| ID | Rule or opening sentence | Status | Assessment | Work |
| --- | --- | --- | --- | --- |
| <a id="n-01"></a>N-01 | The focused control receives keyboard input | Partial | Focus rings and active tabs exist. There is no consistent indication of active command scope. | [W07](README.md#w07) |
| <a id="n-02"></a>N-02 | Selecting an object is not the same as opening, editing, checking, executing or approving it | Observed | Selecting a mission did not start a run. Dispatch required an explicit action. | [W12](README.md#w12) |
| <a id="n-03"></a>N-03 | Use a common selection mechanism that allows related views to obtain the current resource or selection | Partial | Selected file flows to the tree and outline. Cross-part selection lacks a shared target service. | [W06](README.md#w06) |
| <a id="n-04"></a>N-04 | Provide an optional link/follow behavior where it is useful | Partial | The explorer follows a path. A user-controlled follow or pin option was not found. | [W13](README.md#w13) |
| <a id="n-05"></a>N-05 | Provide explicit cross-tool navigation: reveal in explorer, open source, inspect properties, show related run, or open comparison | Partial | Mission-to-session links exist. A search result targets the file without the matching line. | [W12](README.md#w12) |
| <a id="n-06"></a>N-06 | Maintain a meaningful navigation history for resource and location changes | Gap | Browser history changes routes. It cannot traverse file locations or recover lost context. | [W06](README.md#w06) |
| <a id="n-07"></a>N-07 | Provide quick access to workspace resources and recently used artifacts | Gap | Quick access covers sessions and roots. Searching the palette for a visible file returned no result. | [W06](README.md#w06) |
| <a id="n-08"></a>N-08 | Scope search explicitly: current editor, current selection, workspace or another supported source | Gap | The search query vanished after inspecting a match. Scope and match navigation are incomplete. | [W05](README.md#w05) |
| <a id="n-09"></a>N-09 | A background event must not change the active part, scroll position or selection unless the user has opted into a relevant follow mode | Partial | The background run preserved focus. Pending permissions can reveal the assistant automatically. | [W12](README.md#w12) |

### 9. Commands and interaction surfaces

| ID | Rule or opening sentence | Status | Assessment | Work |
| --- | --- | --- | --- | --- |
| <a id="c-01"></a>C-01 | Define a command once, with a stable identifier, meaningful label, target resolution, enabled/disabled state and execution handler | Gap | The palette has IDs, but menu, key and toolbar handlers are separately defined. | [W06](README.md#w06) |
| <a id="c-02"></a>C-02 | Use context-aware command routing | Partial | Monaco routes Save to the current editor. Duplicate tab names make close targets ambiguous. | [W06](README.md#w06) |
| <a id="c-03"></a>C-03 | Provide a searchable command palette | Partial | Ctrl+K includes actions and resource navigation. File quick open and several workbench commands are absent. | [W06](README.md#w06) |
| <a id="c-04"></a>C-04 | Organize window-level commands into predictable categories such as File, Edit, Navigate, View, Tools and Help, using native menus or equivalent discoverable surfaces suited to the host platform | Gap | The native menu has categories but no common registry with editor commands and the palette. | [W06](README.md#w06) |
| <a id="c-05"></a>C-05 | A toolbar is a shortcut to frequent actions | Partial | Common actions have buttons. The palette and menus do not cover the same set. | [W06](README.md#w06) |
| <a id="c-06"></a>C-06 | Object context menus must reflect the selected resource type and permitted operations | Partial | File and directory menus differ. Filtered results drop the menu entirely. | [W07](README.md#w07) |
| <a id="c-07"></a>C-07 | Keep menus for presentation controls separate from object context menus | Observed | The explorer options and entry menus are distinct and independently labelled. | [W14](README.md#w14) |
| <a id="c-08"></a>C-08 | The same object should have the same recognizable operations across different presentations | Gap | ExplorerTree receives no menu in filtered mode. The same file loses management actions. | [W05](README.md#w05) |
| <a id="c-09"></a>C-09 | Use concise, action-oriented labels | Partial | Start writing is actionable. Fire a mission, Envelope and execution terms need plainer context. | [W09](README.md#w09) |
| <a id="c-10"></a>C-10 | Support conventional keyboard editing and navigation behavior, respecting the host OS, existing shortcuts and text input methods | Partial | Ctrl+K respects code chords. View, editor and window bindings are distributed. | [W06](README.md#w06) |
| <a id="c-11"></a>C-11 | Provide keyboard-accessible commands for quick open, palette, search, save, close, next/previous editor, focus movement, view visibility, split, maximize/restore and perspective switching | Gap | No central keyboard path for quick open, group move, maximize, reset or perspective switching was found. | [W06](README.md#w06) |
| <a id="c-12"></a>C-12 | Keyboard, pointer and assistive-technology paths must respect the same permissions, validation and confirmation rules | Unverified | The denial check is real. Parity across every invocation and policy boundary remains untested. | [W14](README.md#w14) |

### 10. Standard component behavior

| ID | Rule or opening sentence | Status | Assessment | Work |
| --- | --- | --- | --- | --- |
| <a id="ui-01"></a>UI-01 | Keep selected, focused, hovered, checked and disabled states distinguishable | Partial | Trees distinguish current selection. The preview starts with a replacement target checked without explicit selection. | [W05](README.md#w05) |
| <a id="ui-02"></a>UI-02 | Support platform-appropriate range and multiple selection where the resource operations support it | Partial | Replacement shows a count. Keyboard ranges and bulk selection across other eligible lists need verification. | [W05](README.md#w05) |
| <a id="ui-03"></a>UI-03 | Avoid replacing structured, comparable data with decorative cards | Observed | The file tree, runtime state and permission rule lists group comparable data by resource. | [W14](README.md#w14) |
| <a id="ui-04"></a>UI-04 | Handle inline editing with a clear entry, commit and cancel contract | Partial | Name and source can be edited. A tab change acts like a silent cancel of both fields in Workflows. | [W02](README.md#w02) |
| <a id="ui-05"></a>UI-05 | Maintain row identity and scroll position across incremental updates, filtering and background refresh where possible | Unverified | No controlled scroll and row identity test during an incremental refresh. | [W07](README.md#w07) |
| <a id="ui-06"></a>UI-06 | For large collections, use efficient rendering and data loading without compromising keyboard navigation, selection or accessibility | Partial | The last item was accessible in a large collection. All rows and their controls mounted at once. Keyboard travel scales poorly. | [W07](README.md#w07) |
| <a id="ui-07"></a>UI-07 | Use inline controls for simple, reversible changes; a compact dialog for a short isolated transaction; a structured multistep flow only when meaningful decisions depend on earlier inputs; and an editor for sustained or complex configuration | Observed | The new project dialog, provider-specific connection forms and separate workflow editor reflect the size of the task. | [W09](README.md#w09) |
| <a id="ui-08"></a>UI-08 | Provide sensible defaults | Partial | GitHub exposes global and current project scope. The repository landing page can lack an obvious way to pick the project. | [W09](README.md#w09) |
| <a id="ui-09"></a>UI-09 | Keep mandatory and optional information distinguishable | Partial | Required fields are visible in project and connection forms. Validation on expired credentials remains open. | [W09](README.md#w09) |
| <a id="ui-10"></a>UI-10 | Use explicit confirmation for high-impact creation or modification steps | Gap | Direct close prompts and the search diff offer a checkpoint. Changing event tabs silently resets unfinished edits. | [W02](README.md#w02) |
| <a id="ui-11"></a>UI-11 | After creating an artifact, reveal or open it when that naturally continues the task | Unverified | The new project dialog was opened and cancelled. A full cross-surface creation and reveal sequence was not run. | [W14](README.md#w14) |

### 11. Visual design and information density

| ID | Rule or opening sentence | Status | Assessment | Work |
| --- | --- | --- | --- | --- |
| <a id="d-01"></a>D-01 | Continue using the Contenox design system | Partial | Shared controls and theme tokens are in use. The active Monaco theme inherits the prominent blue word-suggestion selection. | [W15](README.md#w15) |
| <a id="d-02"></a>D-02 | Maintain a clear distinction between application chrome and artifact content | Observed | Compact controls surround a distinct rendered document and source area. | [W14](README.md#w14) |
| <a id="d-03"></a>D-03 | Use visual emphasis sparingly | Partial | The save failure is legible next to the file. A denied tool result competes with a contradictory assistant response. | [W03](README.md#w03) |
| <a id="d-04"></a>D-04 | Reuse one icon vocabulary | Observed | The navigation and explorer share line icons. No unnamed visible buttons surfaced in the 14-route button probe. | [W07](README.md#w07) |
| <a id="d-05"></a>D-05 | Keep repeated controls, row heights, padding and header structure consistent | Partial | Familiar header rows recur. At large text sizes tab actions can move outside the visible strip. | [W10](README.md#w10) |
| <a id="d-06"></a>D-06 | Prefer restrained dividers and hierarchy over excessive cards, outlines, shadows and nested boxes | Partial | The editor has a restrained frame. The Backends heading and inner Backends tab repeat context. | [W09](README.md#w09) |
| <a id="d-07"></a>D-07 | Support light and dark themes with semantic color roles | Partial | Both themes were inspected. Check selected suggestion colors and control outlines for contrast. | [W15](README.md#w15) |
| <a id="d-08"></a>D-08 | Use consistent wording and capitalization across the application | Partial | Save and Compare are direct. Backends has two meanings. Mission copy assumes familiarity with Envelope and HITL. | [W09](README.md#w09) |
| <a id="d-09"></a>D-09 | Keep text labels and layout flexible for localization, long resource names and text scaling | Gap | Duplicate basenames lack disambiguation. German labels moved beyond the visible strip at doubled root font size. | [W10](README.md#w10) |
| <a id="d-10"></a>D-10 | Avoid arbitrary visual redesign during architectural refactoring | Observed | The existing workbench reuses a visual vocabulary across the two layouts. Preserve it in the remediation. | [W14](README.md#w14) |

### 12. Status, feedback, errors and progress

| ID | Rule or opening sentence | Status | Assessment | Work |
| --- | --- | --- | --- | --- |
| <a id="f-01"></a>F-01 | Give persistent problems a persistent location | Partial | Save errors and mission blockers persist. The stopped action still appears actionable in Inbox. | [W03](README.md#w03) |
| <a id="f-02"></a>F-02 | Show the resource, operation and failure in plain language | Partial | Compare gives a path out of a conflict. An unhosted browser view offers navigation but no explanation. | [W11](README.md#w11) |
| <a id="f-03"></a>F-03 | Local input errors should be displayed near the relevant input | Partial | Required fields and document-level failures are visible. Links from diagnostics to a specific text location need verification. | [W09](README.md#w09) |
| <a id="f-04"></a>F-04 | Use determinate progress only when a meaningful total is known | Partial | A background mission changed status. A missing mission showed loading for at least 12.5 seconds. | [W11](README.md#w11) |
| <a id="f-05"></a>F-05 | Long-running operations must continue independently of the visible part where appropriate | Gap | Hidden missions remained inspectable. Stop did not reconcile the pending decision after reload. | [W03](README.md#w03) |
| <a id="f-06"></a>F-06 | Aggregate repetitive or low-priority notifications | Partial | A hidden mission becoming blocked preserved editor focus. Repeated notifications under load remain untested. | [W12](README.md#w12) |
| <a id="f-07"></a>F-07 | Status indicators should be compact and directly relevant to the workspace or current artifact | Partial | Word count and save state are compact. The reopened tab says Saved after its edits disappeared. | [W04](README.md#w04) |
| <a id="f-08"></a>F-08 | Distinguish offline, disconnected, unavailable, unauthorized and failed states | Partial | Desktop writing worked with no configured model. Missing-host guidance is weak. Live service outages were not induced. | [W11](README.md#w11) |
| <a id="f-09"></a>F-09 | Unexpected failures should have diagnostic information suitable for troubleshooting | Unverified | No canary scan of diagnostic exports, traces and model exceptions was performed. | [W14](README.md#w14) |

### 13. Contenox-specific resource and agent integration

| ID | Rule or opening sentence | Status | Assessment | Work |
| --- | --- | --- | --- | --- |
| <a id="a-01"></a>A-01 | Clearly identify the conversation and relevant workspace context | Partial | Project and session surfaces exist. New session can remain the title while editing a specific file. | [W09](README.md#w09) |
| <a id="a-02"></a>A-02 | Distinguish a reference to a resource from a copy of its content and from authorization to act on it | Partial | A pending write presents a target and separate authorization. Copied text versus a linked resource needs a payload test. | [W12](README.md#w12) |
| <a id="a-03"></a>A-03 | An assistant panel and a conversation editor must not silently fork the conversation simply because the presentation changed | Observed | Chat first and Editor first preserved a typed assistant draft within one session. | [W08](README.md#w08) |
| <a id="a-04"></a>A-04 | Model output belongs to the task where it was requested | Partial | A scripted background result did not overwrite the open file. Delayed suggestions across selection changes need a separate check. | [W12](README.md#w12) |
| <a id="a-05"></a>A-05 | Distinguish mission definition, execution attempt and result | Partial | Mission identity and activity are visible. Relationships across repeated attempts need clearer navigation. | [W12](README.md#w12) |
| <a id="a-06"></a>A-06 | Use truthful execution states based on runtime events | Gap | Stop and Inbox disagree. A denial surfaced as an error followed by a scripted success claim. | [W03](README.md#w03) |
| <a id="a-07"></a>A-07 | Keep operation identity, scope, relevant inputs and resulting artifacts inspectable | Partial | Agent, session and envelope are visible. No real changed artifact was available to prove return navigation. | [W12](README.md#w12) |
| <a id="a-08"></a>A-08 | Present proposed modifications separately from committed modifications when the workflow supports review | Partial | Workflow proposals and diff views exist. Apply, reject and reopen with a real change were not exercised here. | [W12](README.md#w12) |
| <a id="a-09"></a>A-09 | For concurrent agent and human edits, use the same resource coordination and conflict rules as any other external modification | Partial | External modification while dirty was caught on save. Two sessions do not expose one authoritative draft. | [W01](README.md#w01) |
| <a id="a-10"></a>A-10 | Keep permission requests bound to the actual requested action, target and scope | Partial | The approval names the tool, target and action. After Stop a potentially obsolete decision remained in Inbox. | [W03](README.md#w03) |
| <a id="a-11"></a>A-11 | Permission checks and execution controls must be enforced by the relevant runtime boundary, not just by disabled UI controls | Unverified | The denied file stayed absent. Enforcement across reconnect and a stale decision was not established. | [W03](README.md#w03) |
| <a id="a-12"></a>A-12 | Keep pending decisions accessible after a user changes perspective or hides an assistant view | Partial | A pending write survived changing layouts and visiting Inbox. It remained actionable after Stop as well. | [W03](README.md#w03) |
| <a id="a-13"></a>A-13 | Do not make the user supervise an operation merely to keep it alive | Observed | A read-only mission continued while its view was hidden and later surfaced a blocker. | [W12](README.md#w12) |

### 14. Accessibility and keyboard operation

| ID | Rule or opening sentence | Status | Assessment | Work |
| --- | --- | --- | --- | --- |
| <a id="ac-01"></a>AC-01 | Make essential interactions available without a pointer | Gap | The assistant divider did not respond to directional keys. The tree lacks efficient keyboard traversal. | [W07](README.md#w07) |
| <a id="ac-02"></a>AC-02 | Use appropriate semantic roles and accessible names for controls, tab groups, trees, dialogs and workbench landmarks | Gap | Neither document tab resolved to a panel. The chat splitter had no name and exposed a horizontal orientation for a vertical line. | [W07](README.md#w07) |
| <a id="ac-03"></a>AC-03 | Maintain a visible focus indication | Partial | Focus remained in the editor during a background result. Restoration across all commands and dialogs remains unverified. | [W07](README.md#w07) |
| <a id="ac-04"></a>AC-04 | Preserve logical navigation order while allowing efficient movement between parts | Gap | From April, Tab reaches its actions button and ArrowDown stays put. Large trees multiply focus stops. | [W07](README.md#w07) |
| <a id="ac-05"></a>AC-05 | A drag or hover interaction must not be the only way to discover or execute an essential action | Gap | Drag moved the assistant divider. A working keyboard alternative was not found there. | [W07](README.md#w07) |
| <a id="ac-06"></a>AC-06 | Make meaningful changes available to assistive technology without announcing every streaming token or background update | Unverified | A screen reader and reduced-motion behavior were not tested. Static presence of live regions would be insufficient. | [W14](README.md#w14) |
| <a id="ac-07"></a>AC-07 | Test themes, contrast, long labels, zoom, keyboard operation and common screen-reader paths | Partial | Sampled light, dark, long labels, German, enlarged text and keyboard. Measure contrast, native zoom and screen-reader behavior next. | [W14](README.md#w14) |

### 15. Settings and persistence

| ID | Rule or opening sentence | Status | Assessment | Work |
| --- | --- | --- | --- | --- |
| <a id="s-01"></a>S-01 | Separate application preferences, workspace preferences, domain configuration and transient part state | Partial | GitHub shows chat scope. Writing preferences, runtime defaults and project model choices occupy different routes without one scope summary. | [W09](README.md#w09) |
| <a id="s-02"></a>S-02 | Organize configuration by meaningful subject, with search where practical | Partial | Writing settings are grouped. An end-to-end search spanning provider setup, local inventory and role assignment was not found. | [W09](README.md#w09) |
| <a id="s-03"></a>S-03 | Persist safe, useful preferences: layout, perspective arrangements, editor restoration, selected view tabs, relevant filters, pin/follow settings and configured keybindings | Gap | The selected layout persisted after reload. Clean open files, tool context and custom width did not all survive. | [W08](README.md#w08) |
| <a id="s-04"></a>S-04 | Provide clearly scoped reset operations | Gap | No dedicated reset for just the layout or perspective was found. | [W08](README.md#w08) |
| <a id="s-05"></a>S-05 | Protect private values | Unverified | An empty token form is visible. No token was supplied. Storage, logs and redaction still need verification. | [W14](README.md#w14) |
| <a id="s-06"></a>S-06 | Version persisted layout and preference formats | Partial | Invalid writing preferences have fallback handling. A versioned whole-layout format with migration was not found. | [W08](README.md#w08) |

### 16. UI package and component architecture

| ID | Rule or opening sentence | Status | Assessment | Work |
| --- | --- | --- | --- | --- |
| <a id="i-01"></a>I-01 | Register parts declaratively where practical using a stable identifier, type, title, compatible hosts and lifecycle | Partial | Route and pane identifiers exist. Movability and lifecycle are still encoded by the containing feature. | [W13](README.md#w13) |
| <a id="i-02"></a>I-02 | A part must be able to mount, hide, reveal, activate and dispose without confusing its presentation lifecycle with the underlying resource lifecycle | Gap | Unmounting the page disposes document text while leaving its tab. Workflow and search show similar failures. | [W01](README.md#w01) |
| <a id="i-03"></a>I-03 | Centralize shared interaction state at the appropriate scope | Gap | Separate stores hold open paths and text. A second session can expose another current version of one file. | [W01](README.md#w01) |
| <a id="i-04"></a>I-04 | Keep shell dependencies directed toward neutral part and command contracts | Partial | Shared library controls are reusable. The chat feature still orchestrates files, assistant, search, terminal and diff directly. | [W06](README.md#w06) |
| <a id="i-05"></a>I-05 | Use the existing component library, styling system and application services first | Observed | Existing library tree, tabs, resizable panel and editor surfaces provide reusable implementation points. | [W14](README.md#w14) |
| <a id="i-06"></a>I-06 | Design for incremental migration | Partial | Both arrangements already use common components. A lifecycle and command contract can be introduced one part at a time. | [W13](README.md#w13) |
| <a id="i-07"></a>I-07 | Do not create speculative placeholder features, introduce a full plugin platform or change runtime architecture simply because the workbench model would permit it | Observed | Existing workbench parts can be improved in place. No plugin platform is required by these findings. | [W13](README.md#w13) |
| <a id="i-08"></a>I-08 | Preserve native platform behavior, existing shortcuts, settings, file formats and compatibility unless a deliberate migration is specified | Unverified | Legacy aliases reached Chat in the sample. Full upgrade, OS shortcut and file-format compatibility remain unverified. | [W14](README.md#w14) |

## Section 18 · Adoption order

The [plan](README.md#plan) starts with resource ownership and commands. Cancellation and approval reconciliation move forward because the two visible states disagreed. Next come existing part lifetimes, navigation, keyboard access and restoration. Independent groups and movable tools can follow those changes. No additional built-in perspective is needed to address the reproduced problems.
