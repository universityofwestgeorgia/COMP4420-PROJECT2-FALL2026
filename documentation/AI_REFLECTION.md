# AI use reflection

I used Codex to help plan the MVP, draft parts of the README and backlogs, and implement and test project storage, route checks, and removal. Its help is identified in the relevant commits and documents. I reviewed the changes and ran the build and test commands before deploying the app myself on EC2.

Codex was useful for turning the project requirements into smaller tasks and for suggesting tests. During deployment, the downloaded `sqlite3` binary did not work on Amazon Linux, so I rebuilt it on the instance and reran the tests. This reinforced the need to verify AI suggestions in the actual environment.
