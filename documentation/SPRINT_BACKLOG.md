# Sprint backlog

The deadline is **December 4, 2026, 11:59 PM**. These are short project sprints rather than fixed two-week iterations. Estimates are planning values and should be updated as work progresses.

| Sprint | Backlog items | Task | Estimate | Status |
| --- | --- | --- | ---: | --- |
| 1 — Foundation | PB-01, PB-02 | Review and merge the existing one-page Node starter through a PR | 1 h | Done |
| 1 — Foundation | PB-01, PB-02 | Create database schema and storage functions | 2 h | Done |
| 1 — Foundation | PB-01, PB-02 | Add validation and persistence tests | 2 h | Done |
| 1 — Foundation | PB-01, PB-02 | Build the projects page and add-project form | 2 h | Done |
| 2 — Checks | PB-03, PB-04 | Add route configuration and validation | 2 h | Done |
| 2 — Checks | PB-04, PB-05 | Implement GET checks, timing, and timeout handling outside route handlers | 3 h | Implementation complete; PR pending |
| 2 — Checks | PB-04, PB-05 | Test successful, slow, unexpected, and unreachable responses | 2 h | Implementation complete; PR pending |
| 2 — Checks | PB-03, PB-05 | Build the project detail page and result table | 2 h | Implementation complete; PR pending |
| 3 — Finish | PB-06 | Add removal with tests | 1 h | Planned |
| 3 — Finish | All MVP | Make CI run syntax/build checks and the real test suite for pushes and PRs to `dev` and `release` | 1 h | Planned |
| 3 — Finish | All MVP | Review feature PRs and final `dev` to `release` PR | 1 h | Planned |
| 3 — Finish | All MVP | Deploy, verify all pages, capture required screenshots, and document deployment | 3 h | Planned |
| 3 — Finish | All MVP | Record AI use, prepare the local repository ZIP without `node_modules`, and remove cloud resources after capture | 2 h | Planned |

**Total initial estimate: 22 hours.** After each work session, update task status and remaining hours. Keep PB-07 through PB-09 out of the committed sprint scope until the MVP is complete.

## Definition of done for each implemented story

- Significant logic has meaningful tests and they pass locally and in CI.
- Code is readable, with useful names and specifications/docstrings where needed.
- The change is committed on a `feature/*` branch with AI use identified when applicable.
- A human reviews and merges the pull request into `dev`.

AI assistance: this sprint backlog was drafted with Codex.
