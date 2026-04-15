# Autonomous Red-Team & Enterprise Monitoring Intelligence System

<p align="center">
  <img src="assets/github-branding.png" alt="Athenix Branding" width="100%">
</p>

## Table of Contents
1. [About Athenix](#1-about-athenix)
2. [Core Features](#2-core-features)
3. [Architectural Overview](#3-architectural-overview)
4. [Prerequisites](#4-prerequisites)
5. [Docker Deployment Guide](#5-docker-deployment-guide)
6. [Local Development Deployment](#6-local-development-deployment)
7. [Codebase Anatomy & Subsystems](#7-codebase-anatomy--subsystems)
8. [Agent Configurations](#8-agent-configurations)
9. [Environment Configuration Reference](#9-environment-configuration-reference)
10. [Troubleshooting](#10-troubleshooting)
11. [License](#11-license)

---

## 1. About Athenix
Athenix is a comprehensive, multi-agent AI-powered cybersecurity platform designed for autonomous offensive penetration testing and real-time defensive Security Information and Event Management (SIEM) monitoring. Built upon the Agent Development Kit (ADK) and powered by Large Language Models (such as Google Gemini and local models natively via Ollama), Athenix systematically evaluates network infrastructures, tracks vulnerabilities, and identifies structural defense shortcomings in an automated continuous loop.

## 2. Core Features
- **Autonomous Penetration Testing**: Deploys a Red Team agent capable of intelligently chaining Kali Linux tooling (e.g., Nmap, Metasploit, Nuclei, Nikto, SQLMap) over isolated execution services.
- **CVE Intelligence Pipeline**: Scheduled agents automatically fetch incoming High/Critical CVEs from the National Vulnerability Database (NVD), harvest Proof-of-Concept exploits across GitHub and ExploitDB, and correlate them against discovered topography.
- **Real-Time Blue Team Monitoring**: Communicates with the Wazuh SIEM REST API to correlate live telemetry and logs, intelligently classifying alerts and proposing Custom Detection Rules.
- **Human-in-the-Loop Governance**: Integrates a robust approval queue that pauses critical or destructive agent activity sequences until they receive explicit authorization from security engineers.
- **Immutable Distributed Auditing**: Employs PostgreSQL database constraints (Triggers and Hyper-tables) to construct a cryptographically stringent, unalterable log of all agent tool utilization.
- **Real-Time SSE Feeds**: Server-Sent Events systematically broadcast live command outputs and agent communication matrices dynamically directly into the Next.js React Dashboard.

## 3. Architectural Overview
Athenix operates via an explicitly segmented 5-layer technological stack to maintain security, resilience, and horizontal scaling.

- **Layer 5 (Presentation)**: Next.js 15 Application utilizing React App Routers and Server Components. Provides visual dashboards for Alert Triage, Campaign status, and Intelligence queues.
- **Layer 4 (Agentic Orchestration)**: Google ADK orchestration layer driving four independent Node.js-based LlmAgents (Orchestrator, Red Team, Blue Team, CVE Intel). 
- **Layer 3 (Tool Execution)**: External communication layer bridging the Agents to the `Kali Execution Service` (REST FastApi wrapper), `Wazuh API`, and OSINT databases.
- **Layer 2 (Data & Messaging)**: Primary PostgreSQL 17 relational datastore leveraging TimescaleDB for time-series events, paired with a Redis 7 cluster for asynchronous Pub/Sub and Job-queuing structures.
- **Layer 1 (Target Infrastructure)**: Fully segregated Docker Bridge Networks isolating malicious vulnerability targets (DVWA, Metasploitable) strictly to the authenticated Kali Execution container.

## 4. Prerequisites
The following dependencies should be installed for host deployments:
- **Node.js**: Version 24.13.0 or higher
- **NPM**: Version 11 or higher
- **Docker Desktop / Engine**: Latest compatible version
- **Google AI Studio API Key**: Required for Gemini Pro inference fallback.

**Optional Extensions**:
- **Ollama**: Required only if substituting cloud inferences for localized LLMs (e.g. `minimax-m2.7:cloud`).
- **NVD API Key**: Dramatically increases rate limits during CVE discovery.
- **GitHub Token**: Grants exhaustive capabilities for repository scanning of PoCs.
- **Shodan API Key**: Enables deeper search parameters via Shodan API for reconnaissance and external visibility.

## 5. Docker Deployment Guide
The production methodology leverages Docker Compose to instantiate the entire unified platform.

### Initialization
Clone the repository and prepare the environment template:
```bash
git clone <repo-url> && cd Athenix
cp .env.example .env
```
Ensure you rigorously configure your variables within `.env` (See the Environment Configuration chapter).

### Deployment
Bring up the foundational storage routing components:
```bash
docker compose up -d postgres redis wazuh-manager
```
Allow approximately 60 seconds for the database to complete initialization. Run the fundamental database migrations. (Note: These may automatically execute via the `docker-entrypoint` volume mounting, but manual verification provides safety guarantees):
```bash
docker compose exec postgres psql -U artemis -d artemis -f /docker-entrypoint-initdb.d/001_init.sql
docker compose exec postgres psql -U artemis -d artemis -f /docker-entrypoint-initdb.d/002_cve_queue.sql
docker compose exec postgres psql -U artemis -d artemis -f /docker-entrypoint-initdb.d/003_audit.sql
docker compose exec postgres psql -U artemis -d artemis -f /docker-entrypoint-initdb.d/004_timescale.sql
docker compose exec postgres psql -U artemis -d artemis -f /docker-entrypoint-initdb.d/005_users.sql
```

Deploy the Kali Execution container (Building the dependencies will take 15-30 minutes):
```bash
docker compose up -d kali-service
```

Launch the Node.js application stack:
```bash
docker compose up -d admin-panel agents
```
The Administrator Dashboard is now accessible at `http://localhost:3000`.

## 6. Local Development Deployment
If you require active debugging, live reloading, or localized dependency execution.

1. Ensure the databases and execution layers are established via docker:
```bash
docker compose up -d postgres redis kali-service wazuh-manager
```
2. Install Workspace dependencies globally across the monorepo:
```bash
npm install
```
3. Boot the Next.js React frontend:
```bash
npm run dev --workspace=admin-panel
```
4. Transpile and instantiate the respective AI Agents:
```bash
npm run build --workspace=agents

# Instantiate agents independently across terminal panes
npm run start:campaign-handler --workspace=agents
npm run start:blue-team --workspace=agents
npm run start:cve-intel --workspace=agents
```

## 7. Codebase Anatomy & Subsystems

### `admin-panel/`
The Next.js 15 Web Application.
- `app/`: Houses Next.js server actions, page routing, API handlers, and React Server Components. Live agent feeds are mapped here by subscribing to Redis channels and establishing SSE response pipelines.
- `components/`: Contains discrete modular UX components (Charts, Cards, Topology Trees) built upon Tailwind and standard library UX packages.

### `agents/`
The Core Brain architecture.
- `shared/`: Carries globally scoped utility schemas, database singletons (PG/Redis), and the Audit Logger middleware.
- `orchestrator/`: Monitors the Redis `campaign_requests` queue. Moderates the logical sequencing and parses approval requirements prior to executing the sub-agents.
- `red-team/`: Directly interacts with the Kali API layer implementing strict input validations and dynamically resolving scanning findings into PostgreSQL relational items.
- `blue-team/`: Consistently polls the localized Wazuh implementation analyzing rule triggers, mitigating False-Positives via statistical algorithms, and appending actionable incidents.
- `cve-intel/`: Executes purely on interval schedules fetching JSON APIs to maintain updated threat intelligence caches.

### `kali-service/`
The Python FastAPI Execution Layer. 
- Designed explicitly to run purely within an isolated Docker layer containing native Pentesting tools. Exposes REST commands securely via authenticated headers binding shell execution to Pexpect TTY sessions specifically for Metasploit consoles.

### `db/` and `infra/`
Contains architectural configurations.
- `db/schema.sql`: Authoritative blueprint of relations and hyper-tables.
- `infra/wazuh`: Specialized custom alerting XML files restricting anomalous activities to the target environments.
- `infra/target-lab`: An encapsulated Docker stack launching explicitly vulnerable systems like DVWA solely attached to internal execution network configurations.

## 8. Agent Configurations

Athenix permits precise manipulation of its Large Language Model operations. The core routing algorithm supports an automated hierarchy evaluating configurations provided.

By default, supplying `OLLAMA_API_BASE` shifts generation execution across to an internal Ollama container. If inference strictly demands Google Gemini infrastructure, enforce the variable `ARTEMIS_LLM_PROVIDER=gemini`.

**Internal Workflow Rules**:
1. If provider equals `gemini`, `GEMINI_MODEL` assumes standard Google string assignments (`gemini-2.5-pro`).
2. If provider equals `ollama`, `GEMINI_MODEL` utilizes localized model tags (`llama3`, `minimax-m2.7:cloud`).
3. If provider equals `auto` (Default), initialization defaults towards Ollama configurations when the API Base parameter exists, cleanly falling back to Gemini appropriately.

## 9. Environment Configuration Reference

| Parameter | Required | Default | Definition |
|-----------|----------|---------|------------|
| `GOOGLE_API_KEY` | Yes* | — | Primary Google Studio authentication context. (*Not required strictly under Ollama overrides).* |
| `GOOGLE_GENAI_API_KEY` | Yes* | — | Required redundancy for Google SDKs. |
| `GEMINI_MODEL` | Yes | `gemini-2.5-pro` | Name of the generative AI model format. |
| `ARTEMIS_LLM_PROVIDER` | No | `auto` | Enforces the API protocol standard (`auto`, `gemini`, `ollama`). |
| `OLLAMA_API_BASE` | No | — | Target host URI exposing standard LLM inference completion paths (e.g. `http://host.docker.internal:11434`). |
| `KES_URL` | No | `http://localhost:8001` | Physical route toward the Kali Container service. |
| `KES_SECRET` | Yes | — | Encrypted handshake ensuring untrusted execution calls cannot target the Kali layer. |
| `POSTGRES_DB` | Yes | `artemis` | Default relation store. |
| `DATABASE_URL` | Yes | — | Combined URI Connection string bridging the node applications to PostgreSQL instances. |
| `REDIS_URL` | Yes | `redis://localhost:6379` | Message brokering target. |
| `NVD_API_KEY` | No | — | NVD credential structure. |
| `GITHUB_TOKEN` | No | — | GITHUB credential structure. |
| `SHODAN_API_KEY` | No | — | SHODAN reconnaissance credential structure. |

## 10. Troubleshooting

### Container Networking Abstractions
When attempting to interface the `agents` Docker Container to a localized host-based LLM instance (Ollama), standard loopback URLs (`http://localhost`) fail resulting in timeouts. Configure your environment variable as `OLLAMA_API_BASE=http://host.docker.internal:11434`. This safely bridges container logic explicitly towards the host machine executing the Local Client.

### Database Timescale Extensibility Issues
When conducting migrations manually, failing to apply the files recursively constructs a relational break. Migration `004_timescale.sql` depends precisely on `timescaledb` extension availability within the Postgres instance. Always rely on `timescale/timescaledb:latest-pg17` image containers to satisfy deployment expectations natively.

### Admin Panel Rendering Desynchronizations
If components within the Admin Panel crash emitting React Hydration mismatch logic (frequently manifesting as a visible white screen after compiling layout blocks), it implies the Client Browser timezone directly contradicts the Node.js UTC server standard. The project mitigates this utilizing specialized `ClientDate` components for hydration boundaries. Avoid introducing raw Javascript Date evaluation mechanisms.

### SSE Stream Connection Resource Limits
When navigating actively across `Campaign` detail routes featuring Auto Refresh cycles, browser networking rules can quickly throttle request limits. Athenix leverages precise React Transitions to deprecate heavy requests minimizing overlapping HTTP connection allocations against underlying Live Feeds. Modifications directly onto Dashboard components should rigorously obey `useTransition` and un-mount lifecycle evaluations when bridging Redis Event channels avoiding complete UI dead-locks.

## 11. License
Private — All rights reserved.
