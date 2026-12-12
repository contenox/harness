# Contenox Workbench UI Guidelines

**Scope** · Window layout, visual conventions, commands and interaction behavior\
**Audience** · Designers, frontend developers and implementation agents\
**Status** · Proposed project-wide design standard

## 1. Purpose and design intent

Contenox is a professional workbench. It brings technical work and agent-assisted execution into a coherent working environment.

A user can open a folder, edit a proposal, compare a source file, inspect a run and return to the same sentence. Throughout that sequence the window stays recognizable. The same menus, tabs, view controls and status line serve every task. A conversation is optional. Reading, editing, search by text and saving local files work without a configured model.

### What the user should recognize immediately

- **Where am I?** The window identifies the project and current editor. Each visible group has a selected tab. One part has the active title treatment.
- **What will this action affect?** The selection, active part and current editor are separately visible. A menu opened on a file acts on that file. A view menu changes how the view presents its contents.
- **How do I get back?** Back returns to a location. Show view recovers a tool. Restore undoes a maximize. Reset perspective restores an arrangement. None of these operations discards a draft.

The default is a compact desktop workbench. Use adjoining panes, a common title and tab row in each pane, small grouped tools, and a single status line. The user can change the arrangement. Each part keeps the same controls when moved. [Window layout](#4-window-layout-and-docking), [command placement](#9-commands-and-interaction-surfaces) and [visual rules](#11-visual-design-and-information-density) define the defaults.

### How to apply this guide

This is a target for design and review. Some commands and arrangements described here are still to be implemented. **Must** marks a contract. **Should** describes the default, with a specific reason required for a departure. **May** marks an option. Preserve existing file formats, shortcuts, user settings and permissions during migration. The numbered rules are stable review references.

## 2. General principles

**G-01 — Keep the user in control.** The user determines the working context, visible tools, selection, active artifact and arrangement of the workbench. A command may change these only as a predictable consequence of the user's action.

**G-02 — Make the work primary.** Allocate the most useful space to the content and tools needed for the current task. Application navigation, branding, configuration and promotional content must not compete with that task.

**G-03 — Integrate before inventing.** Place a new command in its menu, a new resource in the existing navigation and a new view in a compatible stack. Reuse an existing part when the task and input are the same.

**G-04 — Preserve context.** The user should be able to interrupt a task, inspect related information, perform another task and return without recreating the previous working state.

**G-05 — Prefer direct manipulation.** Where safe, let the user act directly on the object of interest. Selecting, renaming, moving, comparing and opening objects should not require unnecessary navigation or intermediate forms.

**G-06 — Support exploration and recovery.** Prefer reversible operations. Preserve unfinished work, offer cancellation when meaningful and explain the consequences of irreversible actions before execution.

**G-07 — Provide proportional feedback.** Show results and failures close to the originating action. Routine operations should not interrupt the user. Important changes must be observable without relying on a transient message.

**G-08 — Support both focus and density.** Keep related tools visible together. Double-clicking a part tab or invoking Maximize gives that group the working area. Restore returns every neighbor to its previous place.

**G-09 — Treat assistance as a capability.** AI-generated content, delegated work and tool execution are available when useful. They must not impose a conversational workflow on unrelated tasks.

**G-10 — Remain responsive.** Rendering, navigation, editing and cancellation must not be blocked by indexing, network activity, model inference, connector requests or agent execution.

## 3. Workbench model

A **workbench window** owns the menus, toolbar, perspective switcher, editor area, supporting views and status line. A **perspective** is a named arrangement of these parts for a sustained task. Switching perspective changes the tools in sight while preserving the work.

| Concept | Meaning in Contenox |
| --- | --- |
| Workspace and project | The workspace is the working context. A project identifies a collection of resources, usually rooted in a folder. Several sessions may use the same project. |
| Resource | An identifiable file, folder, conversation, mission, run or other object. Its name and location can change. |
| Working copy | The current editable content and the revision it started from. All presentations of the same workspace resource coordinate through it. Local files remain on disk. A search index is derived data. |
| Part | An editor or a view. A tab identifies the part, its title shows activation and its body hosts the interaction. |
| Editor | The object the user is working on, such as a draft, comparison, conversation or run report. An editor can be read-only. |
| View | A tool that helps the user locate, inspect or act on objects. Workspace, Outline and Terminal are supporting views. |
| Editor group and view stack | A group contains editor tabs. A stack contains view tabs. Each shows one selected tab. A split makes two groups or stacks visible together. |
| Command | One operation with a name, target, availability, handler and optional binding. |
| Selection | The object, range or set chosen in a part. See §8 for how it relates to keyboard focus, activation and the current editor. |

**WB-01** — Separate resource state from presentation state. A document, conversation or mission must not depend on the presence of a specific panel for its existence or continued operation.

**WB-02** — The workbench coordinates part activation, layout, command routing and navigation. Individual features must not independently implement competing versions of these mechanisms.

**WB-03** — Use stable resource identities. Renaming a file or changing a visible label should not inadvertently create a new logical resource or lose its associated UI state.

**WB-04** — Keep workspace identity, active perspective, active editor and active part distinct. A session is not the application shell; a conversation is not a prerequisite for opening the workspace.

**WB-05** — Design parts to be composed into different arrangements without changes to their domain behavior. Avoid assuming that a part always resides on a particular side of the window.

**WB-06** — Avoid duplicate representations of the same state with independent mutation paths. Present multiple views of a resource through shared state and consistent commands.

## 4. Window, layout and docking

### 4.1 The initial window

Start with the active editor and place the tools it needs around it. The diagram shows an **Editor first** window with Search, Diff and Browser available alongside a document. Outline follows the active document. Brackets mark the selected tab in each stack. An asterisk marks an unsaved file.

```text
 Release notes.mdx — Atlas — Contenox
 File   Edit   Navigate   Search   Project   Run   Window   Help
 New   Save   Save all  |  Back   Forward  |  Find file             Editor first ▾
┌─────────────────────┬──────────────────────────────────────────┬──────────────────┐
│ [Workspace]       ▾ │ [*Release notes.mdx] Search Diff Browser │ [Outline]    ▾ □ │
│ ▾ Atlas        +  ↻ │                                          │ ▾ Release notes  │
│   ▾ docs            │  ## Availability                         │   Availability   │
│     Release notes…  │                                          │   Migration      │
│   ▸ src             │  The update is available on Friday.      │                  │
│                     ├──────────────────────────────────────────┤                  │
│                     │ [Terminal]         Problems          ▾ □ │                  │
│ ▸ Navigation        │  $                                      │                  │
└─────────────────────┴──────────────────────────────────────────┴──────────────────┘
 Atlas / docs / Release notes.mdx            1 match      Ln 6, Col 4    Modified
```

| Region | Default placement and behavior |
| --- | --- |
| Window | Put the current resource and project in the title. Use the platform menu, with one compact toolbar below. Group frequent commands at the start. Keep the named perspective switcher at the other end. In the browser expose the same menu commands from the shell. |
| Leading edge | Use one navigation stack. Workspace shows the project roots and file tree. Sessions can share this stack. Put actions for a root beside its name. Collapse the destinations from Inbox through Settings independently. Remember that choice. Keep the pending approval count visible on the collapsed control. |
| Editor area | Files, Search, Diff and Browser share one primary tab strip. Each can use the full canvas. Opening a match or a changed file selects its file tab. Returning to the original tab keeps its query, selection and scroll position. |
| Other edge | Use Outline, Properties or the assistant when requested. A view opens on the current input. A user may move Outline below Workspace to gain width. |
| Below the editors | Reserve the lower stack for Terminal, execution output and diagnostics. Keep these visible alongside the active canvas tab when space permits. |
| Bottom of the window | One status line spans the window. Keep feedback and contextual fields in stable positions (§12). |

**Choose controls from the active input.** Show Edit, Split and Preview only for editable formats with a renderer. Markdown, delimited tables and SVG each have a different renderer. Only offer Outline where a structural provider is available. Switching to a resource without that capability reclaims the space and preserves the user's preference for the next compatible resource. A supported document with no entries can explain its empty outline.

**Keep chat independent.** In Editor first, let the user dock, float or minimize the current conversation. Preserve the active tab, draft and working copy. A floating conversation opens near the bottom center, can be moved by pointer and keyboard and leaves the rest of the window interactive. Dock it temporarily beside a native surface that would cover it.

**Keep Browser reachable.** In the desktop app provide a toolbar route to setup and an open command for authorized workspaces. Switching away hides the native surface while retaining the live page. Closing the browser session is an explicit action. Never expose a page or its controls outside its authorized scope.

Closed regions take no space. At a narrow width, first overflow infrequent tools, then offer supporting stacks as edge controls with their names available. Keep the current work and a visible route back to it. Restore the user's sizes when space returns. Never persist an automatic compact arrangement over a chosen desktop layout.

### 4.2 Layout behavior

**L-01** — Allow the user to resize visible neighboring regions. Respect the minimum usable dimensions of their contents. At small window sizes, preserve access through tabs, compact controls or explicit hide/show behavior rather than rendering unusable slivers.

**L-02** — A view should dock into a compatible stack or split beside it. Show the proposed bounds before the drop. The center joins the stack, a boundary splits it and a gap in the tab strip reorders tabs. Reject incompatible targets visibly. Escape cancels the move. Offer the same destinations through Move in the tab menu.

**L-03** — Hiding or closing a view must not destroy the resources or ongoing operations it represents. Reopening the view restores its useful state where possible.

**L-04** — Window → Show view lists the current perspective’s usual tools first. All views… opens a searchable list. Selecting a visible view activates it. Selecting a hidden one restores it in its previous stack or the nearest compatible location. The window menu remains available with every view closed.

**L-05** — Maximize expands the selected group or stack within the window. Double-click its tab or unused title area, use the title control or invoke the keyboard command. Repeat to restore sizes, active tabs and focus. Keep the menu, perspective switcher and status accessible. Do not create a new mode.

**L-06** — Minimize moves a supporting stack to a compact control at its nearest edge. Activating the control temporarily reveals the selected view. Escape returns focus to the previous part. Restore docks the stack in its previous place. Preserve input and keep open menus, dialogs and active edits usable during a temporary reveal.

**L-07** — Each stack gets one header. Tabs occupy the title position. The selected part supplies the local tools. The stack supplies the layout controls. Never add a separate title repeating the selected tab or a toolbar row containing only a handful of icons.

**L-08** — Preserve open parts, layout, sizes and active state across normal application restarts. Store layout preferences separately from project content. Provide a reset operation that affects layout only.

**L-09** — Changes to a user's layout must not be overwritten merely because the application was updated. Recover from missing or incompatible parts with a valid layout and without data loss.

**L-10** — Multiple windows and detached parts may be supported when the runtime permits it. The same ownership, identity and lifecycle rules apply; window boundaries must not introduce unsynchronized editable copies of a resource.

## 5. Perspectives

A perspective answers “Which tools should be in reach for the next stretch of work?” The two existing choices are the starting point.

| Perspective | First use | When the user opens something else |
| --- | --- | --- |
| **Editor first** | Workspace at the leading edge and the last active editor in the center. With no file open, offer Open folder, Open file and New file. | Opening Outline or the assistant adds a supporting view. Opening a terminal uses the lower stack. The current file stays visible when space permits. |
| **Chat first** | Sessions at the leading edge and the selected conversation in the editor area. Keep project identity visible with the session. | Opening a file reveals a document editor. The conversation remains open. The user can show the same conversation beside the file and return to its draft. |

Use the same part names, commands, menus and geometry in both. Show the current choice by name in the switcher. List recent perspectives there. Window → Perspective also offers Switch, Save as… and Reset. When switching, restore the destination’s arrangement and activate the last relevant part, falling back to the current editor.

**P-01** — Define perspectives in terms of visible parts, their arrangement and relevant commands. Do not implement them as independent applications, mutually exclusive routes or duplicate feature trees.

**P-02** — The window shares its open editors across perspectives in a workspace. Preserve working copies, selection, undo, drafts and ongoing work. Each perspective remembers where the parts were docked, their sizes and which tabs were selected. Switching does not reopen a file from disk.

**P-03** — If the same logical view occurs in multiple perspectives, retain its underlying state unless the user has explicitly requested an independent instance. Layout-specific properties may vary by perspective.

**P-04** — Users should be able to move, stack, hide and resize parts, then save an arrangement under a new name. Reset names the perspective it affects, asks before replacing a customization and leaves open resources, credentials, running operations and other perspectives intact.

**P-05** — Create a new built-in perspective only for a substantial, recurring workflow. A single additional tool ordinarily belongs in an existing perspective.

**P-06** — Do not automatically switch perspectives in response to a background event, a model response or an agent action. When a user command would benefit from another perspective, offer that choice rather than forcing it.

**P-07** — If a perspective does not need editors initially, it may hide the editor area explicitly. Opening an artifact must make the editor available again; it must not open invisibly behind a zero-width region.

## 6. Editors and primary content

Choose an editor for a task the user returns to, works on at length or needs to compare with something else. A mission report and a read-only diff qualify. A list of reports belongs in a supporting view.

**E-01** — Open a resource in an appropriate editor when it is the principal object of work. A navigator, compact inspector or transient popup must not become the only way to carry out substantial editing or review.

**E-02** — Use the resource name on the tab. When two names collide, append the shortest distinct parent suffix, as in **Update.md — April** and **Update.md — June**. Include it in the close button’s accessible name. Expose the full path in the tooltip and through a keyboard-accessible command.

**E-03** — Permit several different resources to remain open concurrently. Opening a resource that is already open should normally reveal its existing editor. Explicitly opening it beside another editor or in another supported representation may create an additional presentation of the same resource.

**E-04** — All editable presentations of the same resource must coordinate edits and saving. A second editor must not silently acquire an independent conflicting document buffer.

**E-05** — Prefix a modified tab with an asterisk and announce “Modified”. Keep the marker until the matching revision is saved. An older save completing after another edit leaves the marker in place. Show Saving, Read-only, Conflict or Save failed in the status line as applicable. Offer Save as… for a readable file that cannot be written in place.

**E-06** — Keep the working copy alive through a tab, session, project, settings or perspective change. Ask Save, Discard or Cancel before disposing of the last unsaved copy. Cancel leaves the user at the original edit. A failed save keeps the copy open. Guard window close and reload where supported and offer crash recovery where feasible. Workflow source and its name form one draft.

**E-07** — An external change includes a write by an agent. Refresh an unchanged file without losing position. On conflict keep both versions and offer Compare, reload from disk or an explicit overwrite. If the file was removed, preserve edited text and offer Save as…. A rename updates open references without resetting the editor.

**E-08** — A document’s Edit, Split and Preview controls select representations of the same working copy. The preview reflects unsaved text, including front matter and supported dialect syntax. Switching representation does not create another resource tab, save implicitly or change the file format.

**E-09** — Where meaningful, synchronize selection or position between related representations. Preserve independent scrolling when the user requests it. Preview updates must not steal focus or reset the reader's position unnecessarily.

**E-10** — An editor tab menu offers Move, Open beside, Close, Close others and Close all where applicable. Open beside creates a second presentation. Move relocates the existing one. Both honor the group boundaries in L-02. Closing a group resolves every affected unsaved copy before disposal.

**E-11** — Preserve caret, selection, scroll and representation per presentation, and undo and redo with the working copy. Switching files and returning must still allow Undo. Keep group membership across temporary changes in visibility.

**E-12** — A rendered artifact should use typography appropriate to its content. A source editor, structured data grid and prose preview have different requirements. Do not impose the surrounding application chrome's typography on the document itself.

**E-13** — A conversation editor should retain the same navigation, tab and activation behavior as other primary artifacts. Inline conversation controls may differ where required by the content.

**E-14** — Long-running or non-document resources use the lifecycle appropriate to their domain. Sending a message, cancelling a run or accepting a decision is an explicit operation, not a document save. Do not invent a dirty-file state for operations that do not use one.

## 7. Views and supporting tools

A view should have a clear purpose and work in several possible arrangements. Examples include an explorer, a document outline, a list of sessions, properties, a terminal, agent activity and an approvals queue.

**V-01** — Give each view one stable short name. Use it in Show view, the tab, the keyboard switcher and accessible labels. Display changing input such as a file name or match count as secondary information. Keep the title and controls present in empty and error states.

**V-02** — Prefer cohesive views over large multipurpose panels that contain several independently useful tools. If two tools can be used separately or positioned differently, consider making them separate parts.

**V-03** — Outline opens on the current editor. Moving the caret identifies the enclosing heading or symbol without taking focus. Activating an outline entry reveals its source range and corresponding preview location where available. Clear the previous file’s entries immediately. Distinguish an empty outline from an unsupported resource as described in §4.

**V-04** — Provide useful states for an empty selection, loading, no results, unavailable resources and errors. The absence of content must not be confused with a failed request or an operation still in progress.

**V-05** — Normally reveal an existing view rather than duplicating it. Additional instances are appropriate for independent terminals, pinned inspectors, comparisons or other explicitly distinct contexts.

**V-06** — Direct actions such as Rename commit immediately through the resource service, update every presentation and report failure at the originating control. Editing a property of an open document changes its working copy and participates in the same Undo and Save. Expensive or dependent settings use an explicit form.

**V-07** — Do not introduce an invisible secondary editing buffer or a private save mechanism into a simple supporting view. If a substantial editing transaction is required, use an editor or an explicit form with a clear apply/cancel contract.

**V-08** — Put the selected view’s frequent tools at the end of its tab row. Every toolbar action also has a menu command. Keep the view menu and stack controls reachable when the tools overflow. Moving a tab moves its tools with it.

**V-09** — Distinguish operations affecting the displayed representation (filter, sort, group, link, layout) from operations affecting selected resources (rename, open, delete, copy, inspect). Place them in the appropriate interaction surface.

**V-10** — Hiding a terminal, execution monitor or assistant view must not terminate an ongoing operation. Explicit close, stop or dispose operations should make their consequences clear.

## 8. Selection, activation and navigation

### Follow the target of a command

Open **Plan.md**, edit it, then select **Budget.md** in Workspace without opening it. The two names differ deliberately. This is the reference case for command routing.

| User action | Visible context | Command target |
| --- | --- | --- |
| Select Budget.md in the tree | Workspace is active. Budget.md is selected. Plan.md remains the current editor. | Rename acts on Budget.md. File → Save writes Plan.md. |
| Type into the tree filter | The filter has keyboard focus. The editor tab still marks Plan.md as modified. | Copy, Delete and Undo operate on the input. If they cannot apply, they stay unavailable. |
| Open the menu on a different row | The menu target becomes visible before the menu opens. | Act on that row, or on the existing multiple selection if the row belongs to it. Never silently target a previous selection. |
| Invoke Show in → Workspace from Plan.md | Reveal the file, expand ancestors and select Plan.md. | Do not open a second editor. Back returns to the previous work location. |
| Activate a search result | The editor reveals and selects the match. The results view retains its place. | Next match advances within that result set. Back returns to the prior location. |

**N-01** — The focused control receives keyboard input. The active part owns part-level command context. The current editor remains available as document context when focus moves to a supporting view. Represent the active part with a subtle but unambiguous indication.

**N-02** — In a navigation tree, single click or arrow movement selects. Double-click or Enter opens. The disclosure control expands without opening. Respect an existing single-click open setting and preserve established bindings on upgrade. Selection alone never checks, applies, runs, authorizes or sends anything.

**N-03** — Use a common selection mechanism that allows related views to obtain the current resource or selection. View-specific internal selections must not be indiscriminately published as new global working context.

**N-04** — Link with editor makes Workspace reveal the current file as editors change. Keep the toggle in the view menu and retain its setting. Pin holds a particular input in a supporting view until unpinned. A passive update never opens an editor, moves focus or creates a second navigation event.

**N-05** — Provide explicit cross-tool navigation: reveal in explorer, open source, inspect properties, show related run, or open comparison. These operations should select and reveal the target, opening the appropriate part when needed.

**N-06** — Maintain a meaningful navigation history for resource and location changes. Back and forward should restore useful navigation state, not replay every focus event or every character typed.

**N-07** — Find file searches names and paths in the current workspace, including files absent from the embedding index. Show the parent path and recent resources. Enter opens the selection, Escape returns to the original control. Keep command lookup available alongside file lookup.

**N-08** — Make Find a read-only operation. Identify the scope, retain the query and group results by path with line, excerpt and match count. Replace is a separate choice. Preview the actual edits and name the affected files before applying. An empty replacement means removal and must be clearly identified. Label model-assisted search separately.

**N-09** — A background event must not change the active part, scroll position or selection unless the user has opted into a relevant follow mode. New results should become available without interrupting unrelated work.

## 9. Commands and interaction surfaces

A file can be opened from Workspace, a search result, a keyboard shortcut or a command popover. In each case the same command resolves the file, reveals the editor and records one navigation step. The workbench owns the command. Each surface gives it an appropriate presentation.

### 9.1 Decide where a command belongs

| Surface | Order and scope |
| --- | --- |
| Window menu | File · Edit · Navigate · Search · Project · Run · Window · Help. Follow the platform’s conventions for application settings and window management. Task-specific menus sit near the related operation. Never reorder the permanent groups on focus change. |
| Window toolbar | Group New and Save, Back and Forward, then Find and task tools. One compact **Search or run a command** entry shows the effective shortcut. Keep perspective controls at the far end. |
| View toolbar | Frequent operations on the selected view. The corresponding entries remain available in the view or object menu. |
| View menu | Sort, group, filter, presentation, Link with editor, then view settings. Show checked state. This menu stays available with an empty selection. |
| Object menu | New when a target container exists, Open, Show in, edit and manage, task actions, then Properties. Omit empty groups. Keep commands for this type in place when temporarily unavailable and explain why. |
| Tab menu | Part operations such as Move, Open beside, Minimize, Maximize or Restore and Close. Keep Delete file out of this menu. |

For a file, **Rename** belongs on the object, **Sort by name** on the view, **Move to group** on the tab, and **Show view** under Window. The same file in a filtered tree or search result retains its applicable object commands. A right-click inside a text selection preserves the selection and offers text operations first. Put Fix grammar and Improve phrasing with those operations when applicable.

### 9.2 Command and search popover

One keyboard-first popover serves files, commands and navigation. It opens over the upper center of the working area without moving a pane, blurring the document or opening a new page. Keep the underlying selection legible. Use one focused search field, a compact scrolling list and a short footer for the available keys. The panel may grow downwards. Its input stays fixed as results arrive.

```text
┌──────────────────────────────────────────────────────────┐
│ Files    upd                                      Atlas  │
├──────────────────────────────────────────────────────────┤
│ › Update.md                      docs / April            │
│   Update.md                      docs / June             │
│   update.go                      src / sync              │
├──────────────────────────────────────────────────────────┤
│ ↑ ↓ Choose         Enter Open           Esc Cancel       │
└──────────────────────────────────────────────────────────┘
```

| Entry | What the user can do |
| --- | --- |
| Search or run a command | With no query, show recent resources and actions relevant to the current selection. Match file names, commands, views, sessions, projects and operational records. Group similar results. Preserve access to agents, fleet, missions and Inbox. |
| Find file | Filter local names and paths in the current workspace. Show a short parent path. A location such as `docs/plan.md:42` opens at that line. A file lookup works without indexing, login or a provider. |
| Commands | Type `>` or choose Commands. Show a short verb, relevant target or category, and the effective shortcut. For a selected paragraph, offer writing actions. For a file, offer file actions. |
| Go to heading or symbol | Type `@` or choose Outline. Use the current document’s outline, including prose headings and code symbols where available. Type `:42` to go directly to a line. |
| Search workspace | Pass the query to the Search tab for content matches. Keep Find in the current editor separate. Sending content to a model requires its own explicit action and scope. |

Expose each scope as a named choice. Prefixes are accelerators. Inside Files, allow literal paths beginning with a prefix. A result that needs another choice, such as **Move to group…**, replaces the list inside this panel. Show the previous step and current target. Escape goes back one step with the query and highlight intact.

**Result behavior**

- Display the scope and original command target. Put the name first, muted path or context second and the shortcut at the trailing edge. Highlight the matching characters. Use one selected row, a clear focus indicator and small group labels. Avoid a colored badge on every result.
- Prefer exact names and paths, then prefix and fuzzy matches. Use recent successful choices to break ties within the applicable context. Keep typed text local. Show cached local results immediately while slower sources respond. Drop stale results and preserve the highlighted item by identity. If it disappears, require a fresh selection before executing.
- Keep focus in the input. Up and Down move the highlight. Enter accepts the visible item once. A click accepts the clicked item. Do not execute while an input method is composing text. A stationary pointer must not override a keyboard choice when results change.
- A temporary file or symbol preview must be reversible. Browsing results leaves tabs, history, recent items, disk and permissions untouched. Escape at the first step or clicking outside restores the original editor, caret, selection, scroll and focus. Accepting a result moves focus to the destination.
- Recheck the target, availability and permissions at acceptance. A moved selection cannot redirect a pending command to different text. For an approval, open the exact decision for review. Highlighting or opening the result never grants access.

### 9.3 Keyboard shortcuts

Provide **Settings → Keyboard shortcuts** and a command that opens it. The editor lists command, effective keys, context and origin. Search by label, command ID or recorded keystroke. Offer Record, Change, Remove binding and Restore default. Show unbound commands. Recording captures the sequence without running it. Escape cancels. No configuration file is required.

| Desktop starting point | Scope and fallback |
| --- | --- |
| Ctrl+K or Cmd+K | Open the mixed popover in the shell and writing editor. Respect a source editor that already uses the sequence as a chord prefix. |
| Ctrl+P or Cmd+P | Find file where available. Keep the browser’s native Print command. |
| Ctrl+Shift+P or Cmd+Shift+P | Open Commands where available. Preserve existing editor command bindings. |
| Shift+F10 or the platform context-menu key | Open the selected object’s menu. Give the view menu a separate keyboard command. |
| Escape | Close the innermost transient control or cancel a pending chord. Leave the underlying draft intact. |

These are proposed defaults subject to host reservations and existing bindings. Display only shortcuts that work in the current context. Always expose a keyboard-reachable launcher through the window menu and toolbar. Users can bind Next editor, Next view, Switch perspective and Return to editor independently.

**Resolution and conflicts**

1. Resolve the current scope before consuming a key. Give an open menu, dialog or picker first refusal, then the focused control, the active part and finally the window. Respect native text editing, terminal input, assistive technology, international layouts and composition. Never intercept a bare letter or slash globally while typing.
2. Check both complete sequences and chord prefixes against overlapping scopes. Show the competing command, context and which would win. Offer to choose another sequence, narrow the scope or explicitly reassign. The same keys can coexist in disjoint contexts. Show pending chords and a way to cancel them.
3. Save user overrides by command ID, platform and context on this device. Update the desktop menu, popover, context menus, tooltips and dispatch together. Prevent native and renderer handlers from firing the command twice. Removing an override restores the default. Removing a binding leaves the command available through other surfaces.

### 9.4 Command contracts

**C-01** — Define a command once, with a stable identifier, meaningful label, target resolution, enabled/disabled state and execution handler. Menus, toolbars, shortcuts and other entry points must call the same behavior and observe the same availability rules.

**C-02** — Use context-aware command routing. Copy targets the focused text control or selected resource as appropriate. Save targets the applicable document rather than whichever panel was most recently rendered. Destructive commands must have an unambiguous target.

**C-03** — The command popover and Find file share one picker with explicit scope, reversible navigation and the same command availability as the initiating part. Follow §9.2.

**C-04** — Every window command has a stable home in the menu structure in §9.1. Use the native menu when available and expose equivalent commands in the browser.

**C-05** — Promote only frequent menu commands to a toolbar. Keep group positions stable, including while a command is temporarily unavailable.

**C-06** — Use the object menu order in §9.1. Right-click and the keyboard menu key must resolve the same visible selection.

**C-07** — Keep menus for presentation controls separate from object context menus. Changing a filter should not appear to change the underlying objects.

**C-08** — The same object should have the same recognizable operations across different presentations. Only genuine context-specific constraints should alter the available actions.

**C-09** — Use short, specific verbs. Append an ellipsis when more input is required to define the action, as in Save as…. A confirmation alone does not require an ellipsis.

**C-10** — Route shortcut resolution and remapping through the shared bindings in §9.3. Never require feature code to duplicate a shortcut label.

**C-11** — Make file lookup, commands, search, save, close, editor and view traversal, return to editor, move, split, resize, maximize, restore and perspective switching keyboard-accessible. Each has a named command even where the host reserves a suggested key.

**C-12** — Keyboard, pointer and assistive-technology paths must respect the same permissions, validation and confirmation rules. No hidden alternate command path may bypass them.

## 10. Standard component behavior

Use the shared components for the following behaviors. Extend a shared component when one of its contracts is missing. Keep domain actions in the feature.

| Component | Required behavior |
| --- | --- |
| Part header | One title or tab strip, selected part’s tools, view menu, then layout controls. See §11. |
| Tab strip | Left and Right, Home and End select available tabs. Reveal the selection. Show a list of hidden tabs when space runs out. Keep the current tab and its close control reachable. |
| Splitter | Provide a generous hit area around the visible divider, keyboard steps, minimum sizes and a named orientation and value. |
| Tree | One Tab stop for the rows. Up and Down traverse visible rows. Right expands or enters a child. Left collapses or goes to the parent. Support Home, End, type-ahead, Enter and the object menu key. |
| List or table | Keep row identity, current selection and column headings. Use clear labels for bulk actions and a keyboard path to row actions. |
| Properties | Identify the input and group related values. Distinguish read-only values, immediate edits and explicit Apply. |
| Quick picker | Expose the input, list, selected option, result count and empty state. Maintain keyboard focus while filtering. See §9.2. |
| Menu | Use stable groups and show shortcuts. Support keyboard traversal and a forgiving pointer path into submenus. Escape returns to the parent item or opener. |
| Dialog | State the task and target. Name the primary action, preserve invalid input and restore focus on cancellation. |
| Tooltip | Give the full label, shortcut and additional context. Provide another route to essential information. |
| Progress | Identify the operation, show a real total when known and link to details and cancellation if supported. |
| Empty state | Distinguish empty input, no matches, unavailable service and failure. Offer the next applicable command. |

### Trees, lists and tables

**UI-01** — A selected row uses the selection surface. Keyboard focus adds an outline. A checked box indicates inclusion in an operation. Changing the highlighted row leaves the checked set unchanged. Hover never replaces any of these indications.

**UI-02** — Support platform-appropriate range and multiple selection where the resource operations support it. Show the number and scope of selected items when bulk actions are offered.

**UI-03** — Avoid replacing structured, comparable data with decorative cards. Use tables or trees for repeated objects with common attributes. Use richer presentations when the content requires it.

**UI-04** — Use Rename or F2 where available to edit a name in place. Enter commits a valid value. Escape restores the original name. Keep invalid text selected for correction. Moving focus cannot commit a destructive or costly action.

**UI-05** — Maintain row identity and scroll position across incremental updates, filtering and background refresh where possible. Do not reorder selected or actively edited items unexpectedly.

**UI-06** — For large collections, use efficient rendering and data loading without compromising keyboard navigation, selection or accessibility. Loading additional items should not reset the view.

### Forms, creation and configuration

**UI-07** — Use inline editing for a single value and a compact dialog for a short transaction. Use steps when a choice changes the next question. Back preserves entered values. Show the target and consequence before Finish. Use a resource editor for sustained work such as workflow source.

**UI-08** — Provide sensible defaults. Derive a target project, folder or artifact from explicit context when unambiguous and display that target before committing. Do not ask for information the application already has.

**UI-09** — Keep mandatory and optional information distinguishable. Validate as early as useful without aggressively interrupting input. Explain invalid values beside the relevant field. Preserve input after recoverable failure.

**UI-10** — Use explicit confirmation for high-impact creation or modification steps. A cancellation must not leave unexpected partially created resources. If atomicity is impossible, report what was created and provide a recovery path.

**UI-11** — Reveal a created object in its navigator. Open the new file or the main artifact of a set. After configuration, return to the initiating part with its input intact. Never switch perspectives merely because creation succeeded.

## 11. Visual design and information density

### 11.1 A common frame

The window should read as one continuous working surface. Use quiet neutral backgrounds, fine shared dividers and aligned baselines. Reserve elevation for temporary surfaces such as menus and the command popover. In a row of neighboring panes the content starts on the same line. A view can move from the side to the bottom without acquiring another style.

| Element | Visual contract |
| --- | --- |
| Part header | Leading title or tabs, flexible space, local actions, menu, then stack controls at the trailing edge. A selected tab joins the body visually. The title occupies the same slot when only one view is present. |
| Hierarchy | Use a single shared edge between panes. Align disclosure arrows, object icons, labels and trailing indicators down a tree. A root row names a real folder and carries that folder’s actions. Never leave a strip of detached icons between the title and first item. |
| Tabs | Use shallow adjoining tabs. Keep the close target at the end of its tab. Preserve the modified marker, distinguishing path suffix and overflow control before shortening the middle of a label. Avoid separate floating pills for each file. |
| Tools | Use flat icon buttons in small functional groups. Retain the hit area when the glyph is small. A pressed tool shows a persistent checked state. Hovering over a row cannot cause its text or neighboring controls to move. |
| Editor | Let the document own its typography. Prose may use a readable measure and generous leading. Keep code, diffs and terminal output aligned in monospace. Put source, preview and comparison controls beside the editor tabs when they fit. |
| Popover | Align a single-line input, results and shortcut hints on a common grid. Use the existing picker width of about 36 rem as a starting point, constrain it to the available window, and scroll results independently. A thin border and shallow shadow separate it from the visible editor. |
| Status | One quiet line at the bottom. Align changing counts and positions so a new digit does not shift adjacent commands. |

**Desktop sizing reference.** At normal scale start with the shared pane header (40 px), root row (28 px minimum), tree row (24 px), interface text (about 13 px) and icons (14–16 px). These are shared component reference sizes, not fixed limits. Grow rows for text scaling, longer translations and coarse pointers. Reserve extra space for the document before adding another permanent toolbar. Change density through shared primitives across both perspectives.

### 11.2 What is active?

| State | Visible treatment |
| --- | --- |
| Selected tab | Joins its content surface. Each visible group keeps its selected tab even when inactive. |
| Active part | One title or selected tab in the workbench carries a narrow accent rule and stronger title. This follows activation between editors and views. |
| Current editor while a view is active | Its tab remains selected and identifiable in the window title. Keep its modified marker visible. Do not give it a second active accent. |
| Focused control | A clear keyboard focus outline inside the part. On opening a menu or picker, keep the originating part identifiable. |
| Attention in a background part | A small count or severity marker on its existing tab or edge control. Give the marker an accessible description. Leave selection and scroll alone. |

### 11.3 Shared visual rules

**D-01** — Use Contenox tokens for surface, text, divider, hover, selection, focus and severity. Extend the shared primitives for both perspectives. Feature-specific sidebar, title or tab overrides require a documented shared component gap.

**D-02** — Maintain a clear distinction between application chrome and artifact content. Use a compact, legible interface for tools, and content-appropriate layout for documents and other primary artifacts.

**D-03** — Reserve emphasis for the active part, current selection and commands needing attention. Use the distinctions in §11.2. A disabled tool remains recognizable without competing with enabled tools.

**D-04** — Reuse the shared icon set. A file has the same object icon in Workspace, Find file and its editor tab. An action uses the same symbol in a toolbar and menu. Give every icon-only control an accessible name and a tooltip with the effective shortcut.

**D-05** — Align headers, row heights, indents, baselines and hit areas across adjacent parts. Use the shared sizing reference in §11.1. Preserve these relationships in a different stack or perspective.

**D-06** — Use the pane boundary to group content. Avoid extra card borders, nested page headings, ornamental shadows and large empty margins in docked tools.

**D-07** — Check light, dark and high-contrast states. Map embedded editor selections, suggestion lists, completion highlights, diffs and focus indicators to the same semantic roles as native workbench controls. A library default accent must not take over a single interaction. Provide cues beyond color.

**D-08** — Use consistent wording and capitalization across the application. Prefer short sentence-case UI labels unless existing shared conventions specify otherwise. Keep terminology stable; do not label the same resource Session in one place and Conversation in another unless the concepts are intentionally distinct.

**D-09** — Keep text labels and layout flexible for localization, long resource names and text scaling. Important content must not become inaccessible because a label is truncated.

**D-10** — Review the same part alone, beside a neighbor and in a narrow stack. Fix shared alignment and interaction defects at their source. Keep visual redesign separate from an unrelated refactor.

## 12. Status, feedback, errors and progress

Use one status line. The leading field identifies the selection or gives brief feedback. The trailing fields show active editor information and work in progress. For text show position and save state. For a terminal show session and input ownership. A running operation can add a compact count leading to details. A temporary message cannot obscure an unresolved save error.

| Event | Where it appears |
| --- | --- |
| Invalid field | Beside the field, with the input retained. |
| Failed save or conflict | In the editor and its status, with Retry or Compare. |
| Located warning or error | At the affected text and in Problems. Include file, location, severity and message. Opening it reveals the range. |
| Running work | Concise status and an inspectable output or run view. |
| Decision or important background outcome | The originating part and Inbox share the same record. |
| Urgent decision that cannot safely wait | A dialog that names the operation, target and consequence. |

**F-01** — Give persistent problems a persistent location. Do not communicate a failed save, denied permission or incomplete run solely through a disappearing notification.

**F-02** — Show the resource, operation and failure in plain language. Provide a useful next step, such as retry, inspect details, resolve conflict or change configuration. Technical details should be accessible without overwhelming the initial message.

**F-03** — Local input errors should be displayed near the relevant input. Artifact diagnostics should identify the location and support direct navigation where possible. Avoid modal interruption for ordinary validation.

**F-04** — Use determinate progress only when a meaningful total is known. Otherwise indicate ongoing activity and its current phase. Do not fabricate completion percentages or imply that an unconfirmed operation has succeeded.

**F-05** — Allow an operation to continue while its view is hidden when the runtime supports it. Show Stopping until cancellation is confirmed. A confirmed stop, failure or completion must replace the pending state in every surface, including history after reconnect.

**F-06** — Aggregate repetitive or low-priority notifications. Do not steal focus, open dialogs or switch perspectives for routine background outcomes.

**F-07** — Status indicators should be compact and directly relevant to the workspace or current artifact. A status item may open the relevant detailed view; it should not become an unrelated promotional or navigation surface.

**F-08** — Distinguish offline, disconnected, unavailable, unauthorized and failed states. Local work must remain usable when remote capabilities are unavailable, subject to the actual storage and runtime capabilities.

**F-09** — Unexpected failures should have diagnostic information suitable for troubleshooting. Redact secrets and avoid exposing private resource content in general-purpose logs or notifications unnecessarily.

## 13. Contenox-specific resource and agent integration

The following rules apply the general workbench model to Contenox's domain. They describe intended behavior, not a claim that every capability is currently implemented.

### 13.1 Placement and identity

| Capability | Typical treatment |
| --- | --- |
| Workspace and project navigation | Explorer or project-selection view; compact workspace identity in the shell. |
| Documents and structured files | Editors with representations appropriate to the artifact. |
| Sessions | Navigable collection; open a particular session as a conversation editor for sustained work. |
| Chat / assistant | Contextual view when supporting another artifact; conversation editor when dialogue is the primary task. Both reference the same conversation when appropriate. |
| Search and Diff | Primary tabs for reading matches, reviewing edits and navigating to files. |
| Browser | Primary tab for the live page in a workspace with Browser access. |
| Outline and properties | Supporting views for compatible resources. |
| Missions | Collection view; detailed mission definition, results or review in a primary part. |
| Fleet and agents | Operational views and detailed resource inspectors/editors as appropriate. |
| Inbox | Persistent collection of actionable items and significant outcomes, accessible from the workbench. |
| Terminal and execution traces | Supporting execution views; optionally primary parts for sustained investigation. |
| Connectors and backends | Configuration surfaces with contextual access to connection and availability state. |
| Permissions | Central policy/configuration plus contextual decisions at the relevant operation. |
| Account and subscription | Application-level settings, separate from ordinary artifact navigation. |

This table suggests roles, not compulsory menu entries or fixed docking positions. Preserve existing domain terminology where it carries a specific meaning.

### 13.2 Assistant context

**A-01** — Clearly identify the conversation and relevant workspace context. If the assistant follows the active document, make that behavior apparent. Let the user pin or explicitly select context when supported.

**A-02** — Distinguish a reference to a resource from a copy of its content and from authorization to act on it. Selecting a file does not grant permission to disclose or modify it.

**A-03** — An assistant panel and a conversation editor must not silently fork the conversation simply because the presentation changed. Preserve draft input and conversation history when moving between them.

**A-04** — Model output belongs to the task where it was requested. Background responses must not insert text at the user's current caret, replace a different selection or change the current perspective.

### 13.3 Delegation and review

**A-05** — Distinguish mission definition, execution attempt and result. Show the relationship between them. A completed run does not necessarily mean its output was accepted or successfully applied.

**A-06** — Use truthful execution states based on runtime events. Where supported, distinguish queued, running, awaiting input, awaiting authorization, cancellation requested, completed, failed and cancelled. Do not infer completion from an agent's prose.

**A-07** — Keep operation identity, scope, relevant inputs and resulting artifacts inspectable. Provide navigation from mission to run, from run to affected resources and from an artifact to relevant change details when such provenance exists.

**A-08** — Present proposed modifications separately from committed modifications when the workflow supports review. Use comparisons and explicit accept/reject actions for proposed changes. Do not present already applied actions as though they are still awaiting acceptance.

**A-09** — For concurrent agent and human edits, use the same resource coordination and conflict rules as any other external modification. Do not privilege model-generated content over unsaved human work.

**A-10** — Keep permission requests bound to the actual requested action, target and scope. Provide the available allow/deny decisions, distinguish one-time authorization from persistent policy, and represent the resulting permission state accurately.

**A-11** — Permission checks and execution controls must be enforced by the relevant runtime boundary, not just by disabled UI controls. Closing a permission prompt must never constitute approval.

**A-12** — Track a decision by request ID across Chat, Inbox and reconnects. A pending decision survives hiding a view. During cancellation, suspend conflicting actions until the runtime reconciles the request. Once resolved, remove Allow and Deny everywhere and reject stale responses at the runtime boundary. Keep the outcome inspectable.

**A-13** — Do not make the user supervise an operation merely to keep it alive. UI visibility, conversation streaming and execution lifetime are separate concerns. The interface should accurately communicate what continues when a part or window closes, according to the actual runtime guarantees.

## 14. Accessibility and keyboard operation

**AC-01** — Make essential interactions available without a pointer. Provide keyboard equivalents for drag-and-drop, context menus, view activation, resizing, tab movement, maximize/restore and closing transient surfaces.

**AC-02** — Use appropriate semantic roles and accessible names for controls, tab groups, trees, dialogs and workbench landmarks. Expose expanded, selected, checked, disabled and busy states where relevant.

**AC-03** — Maintain a visible focus indication. When a view is hidden, a dialog is closed or a command completes, restore focus to a sensible surviving control. Never trap focus in an invisible part.

**AC-04** — Preserve logical navigation order while allowing efficient movement between parts. Avoid making a large tree or grid require tabbing through every row. Respect platform keyboard conventions and assistive-technology interactions.

**AC-05** — A drag or hover interaction must not be the only way to discover or execute an essential action. Ensure touchpad and keyboard users have an equivalent route.

**AC-06** — Make meaningful changes available to assistive technology without announcing every streaming token or background update. Respect reduced-motion and text scaling preferences.

**AC-07** — Test themes, contrast, long labels, zoom, keyboard operation and common screen-reader paths. Visual compactness is not a justification for inaccessible controls.

## 15. Settings and persistence

**S-01** — Separate application preferences, workspace preferences, domain configuration and transient part state. Indicate the scope of a setting when it matters. Do not write presentation preferences into user documents.

**S-02** — Group settings by task and provide search. View-specific options are accessible from the corresponding view menu. Give model roles a common overview of provider, destination, status and test action. Connection forms offer supported sign-in or token entry, show the project or device scope and keep advanced configuration optional.

**S-03** — Persist safe, useful preferences: layout, perspective arrangements, editor restoration, selected view tabs, relevant filters, pin/follow settings and configured keybindings. Respect resource access and retention policies.

**S-04** — Provide clearly scoped reset operations. Resetting a view, perspective or layout must not delete project files, conversations, agent runs or credentials.

**S-05** — Protect private values. Secrets should not be serialized as ordinary UI state, exposed in command labels or included in diagnostic exports by default.

**S-06** — Version persisted layout and preference formats. Handle invalid or stale entries gracefully and keep usable parts when one part cannot be restored.

## 16. UI package and component architecture

### Wiring an action once

For **Show outline**, register one command with a stable ID, translated label, search aliases, applicable input and default bindings. Register it independently of the visible tab. The menu, toolbar, popover and desktop accelerator invoke it with the same editor identity. If the editor has no outline provider, explain the unavailable action. If the view is already open, activate it. Otherwise restore it and initialize it from that editor.

Build on the [existing picker](../packages/harness/src/components/palette/CommandPalette.tsx) and [search and ranking logic](../packages/harness/src/lib/palette/paletteState.ts). Keep loading and ranking results separate from resolving and running commands. Use stable IDs for command bindings and for highlighted results. Store recent choices only after acceptance. Never store copied text, credentials or command arguments in shortcut or search history.

Use [PaneFrame](../packages/ui/src/components/PaneFrame.tsx), [Tabs](../packages/ui/src/components/Tabs.tsx), [FileTree](../packages/ui/src/components/FileTree.tsx) and [ResizablePanel](../packages/ui/src/components/ResizablePanel.tsx) as shared extension points. Include interaction stories for shared behavior and application tests for resource lifetimes, context changes and desktop dispatch.

### Ownership

| Layer | Owns | Must not own |
| --- | --- | --- |
| Design system | Tokens, icons, shared primitives and interaction states | Domain rules and resource lifecycles |
| Workbench shell | Docking, stacks, editor groups, perspectives, activation, layout persistence | Document parsing, agent execution or permission policy |
| Workbench services | Command dispatch, selection, navigation, view/editor registration, feedback routing | Feature-specific business logic |
| Feature parts | Domain-specific rendering and interaction | Independent application shells or conflicting global shortcuts |
| Resource/application services | Resource identity, edits, persistence, execution, authorization and domain state | Assumptions about panel placement or visibility |

**I-01** — Register parts declaratively where practical using a stable identifier, type, title, compatible hosts and lifecycle. Register commands independently of their rendered controls. Perspectives reference parts rather than directly constructing feature-specific layouts.

**I-02** — A part must be able to mount, hide, reveal, activate and dispose without confusing its presentation lifecycle with the underlying resource lifecycle. Destruction of a component must not implicitly cancel a run or discard a document.

**I-03** — Centralize shared interaction state at the appropriate scope. Persist domain state independently of layout state. Do not duplicate it inside feature components unless the copy has a defined synchronization or transaction model.

**I-04** — Keep shell dependencies directed toward neutral part and command contracts. Feature modules should not need to import one another's rendered components just to reveal an object or invoke a standard operation.

**I-05** — Use the existing component library, styling system and application services first. Before introducing a new abstraction, inspect current packages and identify whether the necessary behavior already exists. Consolidate overlapping implementations when justified.

**I-06** — Design for incremental migration. A fixed-position view can first adopt the common part contract; layout mobility can follow. Prefer small, working changes over replacing the entire shell to achieve a new layout immediately.

**I-07** — Do not create speculative placeholder features, introduce a full plugin platform or change runtime architecture simply because the workbench model would permit it. Establish the smallest abstraction that supports present needs and foreseeable compositions.

**I-08** — Preserve native platform behavior, existing shortcuts, settings, file formats and compatibility unless a deliberate migration is specified. Document necessary tradeoffs and gaps rather than hiding them behind new UI.

## 17. Implementation and review checklist

Use this checklist when proposing a new UI package, component, part or layout change. Verify applicable items through behavior tests, not screenshots alone. Planned capabilities that are not implemented must be identified rather than marked complete.

### Before implementing a feature

- [ ] Identify the primary task and the resource the user acts on.
- [ ] Decide whether the feature is an editor, supporting view, command, transient control or configuration surface.
- [ ] Identify existing primitives, commands and services that can be reused.
- [ ] Define resource ownership, save/commit semantics, failure handling and permissions.
- [ ] Define how the feature participates in selection, activation and navigation.
- [ ] Determine the smallest reasonable default placement without imposing a fixed location.

### Workbench acceptance scenarios

- [ ] Open two distinct documents, edit one, switch perspectives and return. The edits, caret and documents remain available.
- [ ] Open the same resource through two navigation paths. The expected existing editor is revealed; no conflicting buffer appears.
- [ ] Open source and preview together. Both represent the same document; editing and saving remain coherent.
- [ ] Resize and move a supporting view, stack it with another, hide it, reopen it and restore its layout using keyboard-accessible commands.
- [ ] Maximize a part and restore it. The previous arrangement, tabs and sizes return.
- [ ] Change selection in an explorer. A following inspector updates; a pinned inspector does not. Focus stays with the user's active control.
- [ ] Invoke a command from a menu, toolbar and shortcut. Its target, effect, validation and permissions agree.
- [ ] Restart with a customized layout and open artifacts. Valid state restores; missing parts do not break the workbench.
- [ ] Reset a perspective. No user artifact or unrelated domain state is deleted.
- [ ] Resize the window and increase text size. Controls remain reachable and primary content remains usable.

### Agent and resource acceptance scenarios

- [ ] Start an authorized long-running operation, hide its view and open another document. The operation behaves according to its runtime lifecycle and remains inspectable without focus theft.
- [ ] Receive an agent result while editing an unrelated file. The editor, caret and draft remain intact.
- [ ] Modify an open document externally while it contains unsaved user edits. A conflict is handled without silent data loss.
- [ ] Move a conversation between supporting and primary presentations. History and draft input remain associated with the same conversation.
- [ ] Inspect a run, its available provenance and affected artifacts. Navigation works in both relevant directions.
- [ ] Deny or dismiss an authorization request. No unapproved action is executed.
- [ ] Simulate a failed save, failed run, unavailable backend and offline state. Each state is accurately represented and offers appropriate recovery.
- [ ] Cancel an operation. The UI distinguishes the request from its confirmed outcome.

### Command and keyboard review

- [ ] With Plan.md modified, select Budget.md in Workspace. Check the visible target for Save, Rename and Copy with focus in the filter and in the tree. Open the object menu from a filtered result.
- [ ] Find two files with the same name offline. Preview the second and cancel. Check the exact original selection, scroll position, undo stack, tab list and history. Accept a line or heading and use Back.
- [ ] Type a second query before the first completes. Deliver results out of order. Keyboard selection stays on the intended item and Enter executes once. Test a composing input method and a target removed mid-search.
- [ ] Record a shortcut that collides with an editor chord. Check that the conflict is identified, cancel the change, then assign a free key. Verify each menu, hint and activation path after restart. Reset just that binding.
- [ ] Use the picker in prose, source code and a terminal. Confirm that editor chords, terminal input, platform shortcuts and permission checks still work. Verify focus and result announcements with a screen reader.

### Visual and component review

- [ ] Capture the same document, tree, Outline and output in both perspectives. The visible parts align. Each stack has one title row and exactly one part in the window appears active.
- [ ] Check the same view docked at the side, stacked below, temporarily revealed and restored. Its title, menu, keyboard path and commands remain recognizable.
- [ ] Compare the command popover with a context menu. The same action has the same label, effective shortcut and meaning. The underlying work remains legible.
- [ ] Check light, dark and high contrast with real prose, source and a suggestion list. Distinguish active part, current editor, selection, focus and unsaved state without relying on color.
- [ ] Check long German labels and duplicate paths at normal and doubled text size. Reach every overflow item and return to the editor without a pointer.
- [ ] Cover empty, loading, no results, unavailable, error, disabled, selected and focused states in the shared stories. Verify cross-part behavior in the running workbench.

## 18. Adoption priorities

1. Protect drafts and runtime decisions across navigation, cancellation and reconnection. Make each failure reproducible before changing the implementation.
2. Connect existing menus, shortcuts and the command popover to shared commands and context. Add file and heading lookup, clear search scopes and binding conflict checks.
3. Bring the current editors and views onto the shared frame. Align headers, active state, tab identity, keyboard traversal, status and feedback in both perspectives.
4. Restore existing sizes, open resources and hidden parts reliably. Add move, stack, maximize and reset incrementally. Verify operations continue while their views are hidden.
5. Check full workflows on the packaged desktop and in the browser. Measure typing, file switching and search while indexing or a run is in progress. Review with real documents, source trees and localized labels.

A user should be able to edit a paragraph, look up a file, inspect a run and return to the same sentence with the same selection and a working Undo.
