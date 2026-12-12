# Workbench fixes and release checks

This page tracks work after the [12 December audit](README.md). The audit and its screenshots describe the earlier build. The [updated guidelines](../CONTENOX_UI_GUIDELINES.md) include design targets that still need implementation.

## Harness 1.0.30

The original release hold covered draft loss, pending approvals after Stop, and a mismatch between the editor and its bundled runtime. The Stop fix and precise text ranges require [Runtime v1.0.0-rc.20](https://github.com/contenox/runtime/commit/2ba24ab98148bf680a8c3ef587689e8d4b2202b6). See the [runtime lock](../../runtime.lock.json) and [runtime CI results](https://github.com/contenox/runtime/actions/runs/48969437558).

The Windows candidate cleared those checks. The published runtime manifest matched the GitHub build attestation and source commit. The executable inside the unpacked application matched the manifest. The packaged runtime passed schedule, workspace search, autocomplete and rewrite API checks. A fresh desktop profile passed Browser installation, navigation, chat docking, shortcuts, quit protection, save, reload and discard. The 44 functional and workbench scenarios also passed when repeated against the published runtime.

## Results on Windows

Production builds, TypeScript and lint passed. The test runs passed 1,363 harness tests, 2,074 shared UI tests including Storybook interactions and 47 ACP client tests. The desktop suite passed 40 tests and skipped a Windows symlink test that requires elevated privileges.

Chromium passed 67 scenarios with disposable profiles, scripted model responses and connector fixtures. These included 16 visual scenarios compared against fresh captures of this candidate. The existing screenshots were preserved. Four live-provider cases were skipped. The Browser connector passed its native navigation, form, screenshot, draft rendering and preview isolation tests.

The Go unit, vet, CLI help and local inference checks passed. The API suite passed 119 tests with one skip. Workspace indexing tests passed on SQLite and a disposable PostgreSQL 17 instance. Live Bedrock calls from earlier development runs were not repeated for this candidate.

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
- Use a separate run for `bash e2e/run.sh connection-renewal context-window github-review local-model-inventory subscriptions`. The visual suite is `bash e2e/run.sh tests/screens.e2e.ts tests/product.e2e.ts`. Review captures when comparing different versions or platforms.
- Run `npm run package-dir` at the repository root to stage and verify the pinned build. For the native check below, set `CONTENOX_PACKAGED_EXECUTABLE` to the absolute path of the unpacked application, such as `desktop/dist/win-unpacked/Contenox.exe` on Windows. The test then checks the app version and uses its bundled runtime.
- With both the desktop dependencies and the built UI available, run `node e2e/desktop-drafts.mjs` from `packages/harness`. This starts the desktop application in an isolated home, installs Browser there, verifies the live page with a loopback server and exercises native quit, save and discard. The test removes its temporary profile. Set `CONTENOX_WORKBENCH_SHOTS` to an existing output folder to save a capture of the desktop test window.

[Canvas and layout tests](../../packages/harness/e2e/tests/workbench-layout.e2e.ts) · [Navigation and search tests](../../packages/harness/e2e/tests/workbench-lifecycle.e2e.ts) · [Stop and Inbox test](../../packages/harness/e2e/tests/approval-stop.e2e.ts) · [Native desktop check](../../packages/harness/e2e/desktop-drafts.mjs)
