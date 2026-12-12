# Workspace knowledge in Contenox

A user can ask an assistant about meeting minutes, research or source files in the active workspace and receive passages with file and line citations. Markdown stays on disk and opens in the existing editor. The user's runtime owns retrieval and storage.

## Runtime and model tool

The verified embedding role makes `workspace_search` available to agents with file-read permission. Tool discovery and startup leave the workspace alone. A search reconciles eligible files, ranks passages using keywords and vector similarity, and returns citations. Read grants, folder boundaries, exclusions and file sizes apply during reconciliation.

SQLite is the default. PostgreSQL can store the same derived index with `CONTENOX_INDEX_POSTGRES_DSN`. Configure a chat provider and an embedding provider independently. Amazon Nova and Titan Text Embeddings V2 provide an AWS-only route. Nova can also use results from a local Qwen embedding model.

## Setup

In **Backends → Providers**, the workspace search control lists connected embedding models. Selecting one identifies the destination of file passages and questions before activation. In **Local AI → Check hardware**, the runtime recommends a curated retrieval model that fits the detected hardware. The runtime verifies retrieval with sample documents and a question. Pausing the role hides the tool.

## Index lifecycle

| On a model search call | Runtime behavior |
| --- | --- |
| First search | Build the workspace generation, then answer. |
| Unchanged files | Reuse indexed passages and vectors. Validate the returned citations against disk. |
| External edit, addition or rename | Embed the new or changed files. Remove old paths on the same call. |
| Deletion or exclusion | Remove the corresponding passages, vectors and full-text entries. |
| New embedding space or passage format | Build a new generation in a transaction. Publish a successful build and collect obsolete generations. |
| Runtime restart | Read the workspace again and compare persisted content hashes. Reuse compatible vectors. |

Local document embedding uses the worker scheduler's background priority during the requesting call. The user's chat model and its token source can change independently of the index. Index work has no periodic schedule.

## Release verification

Exercise file selection, chunking, policy changes, ignored and deleted files, vector dimensions, independent semantic and keyword ranking, cancellation, generation replacement and collection. Run the storage fixtures on SQLite and PostgreSQL. Verify the actual model tool path by asking Nova about temporary minutes, editing the minutes externally and asking again. In the harness, exercise the connected-provider form, pausing search, and hardware-based setup with a local embedding model.

The 200-file lifecycle fixture records initial indexing, an unchanged reconciliation, one edit and one deletion separately. Their document embedding counts were 200, zero, one and zero. Initial construction also made one dimension probe.

The warm retrieval benchmark searches 5,000 passages with 1,024-dimensional vectors. On the Windows test machine, three iterations averaged 189 ms on SQLite and 435 ms on PostgreSQL. These measurements use a deterministic query embedder and exclude network model latency. Exact vector ranking visits every indexed chunk, so larger collections need their own latency measurements.
