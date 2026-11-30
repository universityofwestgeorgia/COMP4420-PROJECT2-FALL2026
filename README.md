# Project 2: Endpoint Monitor

[![Node.js CI](https://github.com/universityofwestgeorgia/COMP4420-PROJECT2-FALL2026/actions/workflows/node.js.yml/badge.svg?branch=dev)](https://github.com/universityofwestgeorgia/COMP4420-PROJECT2-FALL2026/actions/workflows/node.js.yml)

## Purpose

Build a small Node.js web application that checks whether selected pages and API routes on the student's own sites respond as expected. The project replaces the original Container Deck concept with the new monitoring idea discussed with the instructor.

## Two-page flow

1. **Projects page (`/`)**: list saved projects, add a project with a name and base URL, or remove a project after confirmation. Selecting a project opens its detail page.
2. **Project detail page (`/projects/:id`)**: list that project's routes with the latest response time, expected response time, and pass/fail status. Add, check, or remove a route; removal asks for confirmation.

Each route is a relative path under its project's base URL, such as `/`, `/api/health`, or `/about`. The first version checks GET requests. For each route, store an expected HTTP status (default `200`) and a maximum response time in milliseconds. A check passes only when it receives the expected status within the configured time. Timeouts, network errors, wrong status codes, and slow responses are failures with a visible explanation.

## Persistence and access

Use one local SQLite database for projects, routes, and the latest check result. Closing the browser does not erase the list; restarting the Node.js process reads it again. The MVP has no user accounts, so everyone who can access the deployed app sees the same data.

For the class demonstration, use only public routes on the student's own sites and avoid credentials or private URLs. An openly accessible version would also let visitors change the shared list unless editing access is restricted; this is a known limitation to resolve before a longer-lived public deployment.

## MVP boundary

- Checks run when the user requests them; continuous scheduling is a later enhancement.
- Show only the latest result for each route; historical charts are a later enhancement.
- No login, container control, Docker integration, or deployment automation is required for this MVP.
- The app must run with documented Node.js commands on the student's computer and in the course VLab environment.

## Verification targets

- A reachable route on one of the student's sites returns the expected status.
- A missing route reports the unexpected status.
- A stopped or unreachable site reports a connection error or timeout.
- A route slower than its configured threshold reports a failure.
- Saved projects and routes remain after restarting the app.

## Run locally

Use Node.js 20. From the repository root:

```sh
cd app
npm ci
npm start
```

Open `http://localhost:8080`, add a project with its base URL, then add GET route paths on its detail page. Select **Run check** beside a route to record its latest HTTP status, response time, and result. A response above the configured time limit is marked slow; the request is aborted five seconds after that limit if it still has not responded. Projects, routes, and latest results are stored in `app/data/monitor.db`, which is ignored by Git.

Use **Delete** beside a project or route to remove it. The browser asks for confirmation. Deleting a project also removes all its routes and check results; deleting a route removes its latest result.

## AWS deployment and evidence

The application was deployed on an Amazon Linux 2023 EC2 instance in `us-east-2` for the class demonstration. The recorded deployment steps, verification commands, and the SQLite native dependency fix are in [the deployment guide](documentation/DEPLOYMENT.md). A brief [AI use reflection](documentation/AI_REFLECTION.md) records how Codex assisted with the project.

The screenshots below show the deployed pages with the URL visible and the EC2 instance with its public address. The app was started in the SSH session for the demonstration, so the URL is available only while that process and instance are running.

### Projects page

![Deployed projects page showing saved projects and the public URL](documentation/projects-page-ec2.png)

### Project detail and route checks

![Deployed project detail page showing successful route checks and the public URL](documentation/project-detail-checks-ec2.png)

### EC2 instance

![Running EC2 instance showing its public IPv4 address and DNS name](documentation/ec2-instance-details.png)
