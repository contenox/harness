# Workbench fixes and release checks

This page tracks work after the [12 December audit](README.md). The audit and its screenshots describe the earlier build. The [updated guidelines](../CONTENOX_UI_GUIDELINES.md) include design targets that still need implementation.

## Release decision

Hold the release. The checks below use the working tree of the harness and a locally built runtime. [The runtime lock](../../runtime.lock.json) still points to `v1.0.0-rc.19`. The Stop fix and precise text ranges require the runtime changes. Repeat the checks against a packaged build containing both sets of changes before promoting it.

## Results on Windows

The harness and shared UI production builds and TypeScript checks passed. Lint passed on the changed harness source. The test runs passed 1,363 harness tests and 2,074 UI tests including Storybook interactions. Two Chromium runs passed 21 and 23 scenarios, covering 44 distinct scenarios. The tests used disposable local runtimes, scripted model responses and connector fixtures. Four live-provider cases were skipped.

All five targeted runtime packages passed. The development desktop check passed with an isolated profile. The desktop unit suite passed 40 tests and skipped one Windows symlink test that requires elevated privileges.

## Workbench changes

| Workflow | Evidence and result |
| --- | --- |
| Write or code | [Editor and Outline](evidence/editor-workbench.png) and [CSV with a live table](evidence/workbench-csv.png). Outline follows Markdown, JSON and YAML. Split also supports editable CSV, TSV and SVG. Plain text and TypeScript reclaim the full canvas. Code symbol providers remain an open item. |
| Find and compare | [Search](evidence/workbench-search.png) and [Diff](evidence/workbench-diff.png) use the document tab strip. Returning to Search retains the query and results. The scripted agent wrote two local files with approval. The selected change remained active after opening Search and the changed file. |
| Navigate and ask | [Floating chat over Search](evidence/workbench-floating.png). Tested keyboard and pointer movement, minimizing, resizing while hidden and docking with the same draft. The navigation section remembers its collapsed state. A pending approval remains visible there and clears after Stop. |
| Browse | [Desktop Browser](evidence/desktop-browser.png). The toolbar installed the real connector in a disposable profile. A local page kept its form input and native tab identity across a file, Search and a command palette round trip. Chat temporarily docks while the native page is visible. The tab close button hides the view. **Close browser** ends the native session. |

Layout controls cover the existing perspectives, adjustable dividers, independent navigation, the terminal and chat placement. Arbitrary view docking, custom named perspectives and a complete keyboard shortcut editor remain design targets.

## What to verify

| Item | Behavior in this build | Remaining checks |
| --- | --- | --- |
| [W01](README.md#w01) | An explicitly chosen project and dirty documents survive navigating through Settings, Backends and Inbox. Two sessions in the same project see one working copy. A late save cannot close a newer edit. Desktop quit offers Keep editing and Discard. | Check folder moves across multiple chats and external changes while away. Drafts are held in memory for the lifetime of the window. There is no crash recovery. |
| [W02](README.md#w02) | The workflow name, source, base revision and manual event are held by project and workflow. Moving between event sections and Settings preserves a new draft. Discard requires confirmation. | Exercise competing revisions, interrupted saves and switching projects while editing an existing workflow. |
| [W03](README.md#w03) | Explicitly stopping a pending write retires its approval. A late response cannot reopen it. A separate request stays pending. Disconnects retain their existing recovery path. | Repeat with two desktop clients and the packaged runtime. |
| [W04](README.md#w04) | Two tabs with the same filename show enough parent folders to distinguish them. | Preserve selection, scroll and undo across file switches and route remounts. |
| [W05](README.md#w05) | Find shows line excerpts and opens the match. Returning from the editor keeps results. Replace is opt-in. Dirty and saving files are excluded. An empty replacement requires explicit file selection and confirmation. | Check long result lists, keyboard focus on return and every filtered explorer action. |
| [W06](README.md#w06) | The title bar and Ctrl/Cmd+K open the picker. Type `>` for commands. On desktop Ctrl/Cmd+P opens files and Ctrl/Cmd+Shift+P opens commands where available. Source editing chords and terminal input retain priority. Lookup is local and independent of the embedding role. | Expand command coverage, expose key recording and conflict resolution, and test keyboard layouts and screen readers. |

## Reproduce

From the runtime checkout, create `.build/verification` and build with `go build -o .build/verification/contenox-runtime.exe ./cmd/contenox` on Windows. Set `CONTENOX_RUNTIME_BIN` to the absolute path of that executable in the harness checkout. Use disposable profiles and the normal build dependencies.

- Run `go test ./runtime/workspacereplace ./runtime/internal/localfileapi ./runtime/nativeturn ./runtime/hitlservice ./runtime/acpsvc` in the runtime checkout.
- In `packages/ui`, run `npm run build`, `npm run typecheck` and `npm test`. In `packages/harness`, run `npm run typecheck` and `npm test`. In `desktop`, run `npm test`.
- In `packages/harness`, use Bash to run `bash e2e/run.sh approval-stop workbench-layout workbench-lifecycle writing-workspace connector-catalog`. Each run builds the UI unless `HARNESS_SKIP_BUILD` is set. Use a fresh run for `bash e2e/run.sh tests/functional.e2e.ts workspace-search`.
- With both the desktop dependencies and the built UI available, run `node e2e/desktop-drafts.mjs` from `packages/harness`. This starts the desktop application in an isolated home, installs Browser there, verifies the live page with a loopback server and exercises native quit, save and discard. The test removes its temporary profile. Set `CONTENOX_WORKBENCH_SHOTS` to an existing output folder to save a capture of the desktop test window.

[Canvas and layout tests](../../packages/harness/e2e/tests/workbench-layout.e2e.ts) · [Navigation and search tests](../../packages/harness/e2e/tests/workbench-lifecycle.e2e.ts) · [Stop and Inbox test](../../packages/harness/e2e/tests/approval-stop.e2e.ts) · [Native desktop check](../../packages/harness/e2e/desktop-drafts.mjs)
