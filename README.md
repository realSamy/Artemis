# ARTEMIS

**Autonomous Red-Team & Enterprise Monitoring Intelligence System**

A multi-agent AI-powered cybersecurity platform for autonomous offensive penetration testing and real-time defensive SIEM monitoring, powered by Google Gemini 2.5 Pro and the Agent Development Kit (ADK).

## Architecture

```
┌──────────────────────────────────────────────────────────────┐
│  Layer 5: Admin Panel (Next.js 15)                          │
│  Dashboard · Campaigns · Alerts · CVE Intel · Approvals     │
└──────────────────────┬───────────────────────────────────────┘
                       │ REST / SSE / WebSocket
┌──────────────────────┴───────────────────────────────────────┐
│  Layer 4: Agentic Orchestration (Google ADK)                 │
│  Orchestrator Agent ──┬── Red Team Agent                     │
│                       ├── Blue Team Agent                    │
│                       └── CVE Intelligence Agent             │
└──────────────────────┬───────────────────────────────────────┘
                       │ FunctionTool calls
┌──────────────────────┴───────────────────────────────────────┐
│  Layer 3: Tool Execution                                     │
│  KES (Kali Service) · Wazuh SIEM · NVD/ExploitDB APIs       │
└──────────────────────┬───────────────────────────────────────┘
                       │
┌──────────────────────┴───────────────────────────────────────┐
│  Layer 2: Data & Messaging                                   │
│  PostgreSQL 17 + TimescaleDB · Redis 7 (Pub/Sub + Queues)    │
└──────────────────────┬───────────────────────────────────────┘
                       │
┌──────────────────────┴───────────────────────────────────────┐
│  Layer 1: Target Infrastructure (Isolated Docker Network)    │
│  DVWA · Vulnerable Apache                                    │
└──────────────────────────────────────────────────────────────┘
```

## Prerequisites

| Tool | Version | Purpose |
|------|---------|---------|
| **Node.js** | 24.13.0+ | Agent runtime & Admin Panel |
| **npm** | 11+ | Package management (workspaces) |
| **Docker Desktop** | Latest | Infrastructure services |
| **Google AI Studio API Key** | — | Gemini 2.5 Pro access for agents |

Optional:
- **NVD API Key** — increases rate limits for CVE intelligence
- **GitHub Token** — enables PoC search via GitHub API

---

## Deployment Guide

### 1. Clone and Configure

```bash
git clone <repo-url> && cd Athenix
cp .env.example .env
```

Edit `.env` and set your API keys:

```env
# Required — get from https://aistudio.google.com/apikey
GOOGLE_API_KEY=your_key_here
GOOGLE_GENAI_API_KEY=your_key_here    # must match GOOGLE_API_KEY

# Optional — improves CVE intelligence
NVD_API_KEY=your_nvd_key
GITHUB_TOKEN=your_github_token
```

> **Important**: `GOOGLE_API_KEY` and `GOOGLE_GENAI_API_KEY` must both be set to the same value. The ADK library reads `GOOGLE_GENAI_API_KEY` internally.

### 2. Install Dependencies

```bash
npm install
```

This installs all workspace dependencies (`agents/` and `admin-panel/`) from the monorepo root.

### 3. Start Infrastructure Services

#### Core services (PostgreSQL, Redis, Wazuh):

```bash
docker compose up -d postgres redis wazuh-manager
```

Wait for health checks to pass (~60 seconds for Wazuh):

```bash
docker compose ps
```

Expected output — all services should show `Up` and PostgreSQL/Redis should show `(healthy)`.

#### Kali Execution Service (first build takes 15–30 minutes):

```bash
docker compose up -d kali-service
```

> The Kali image is large (~3 GB) — it installs Nmap, Metasploit, Nuclei, Nikto, SQLMap, Gobuster, and other pentesting tools on top of `kalilinux/kali-rolling`.

#### Verify services:

```bash
# PostgreSQL
docker compose exec postgres psql -U artemis -d artemis -c "SELECT 1"

# Redis
docker compose exec redis redis-cli ping

# Wazuh API (JWT auth)
curl -sk -u 'wazuh-wui:Wazuh_Ap1_S3cret!' \
  -X POST https://localhost:55000/security/user/authenticate

# Kali Execution Service
curl -s http://localhost:8001/health
```

### 4. Initialize Database

On a fresh deployment, run the migrations in order:

```bash
docker compose exec postgres psql -U artemis -d artemis \
  -f /docker-entrypoint-initdb.d/001_init.sql

docker compose exec postgres psql -U artemis -d artemis \
  -f /docker-entrypoint-initdb.d/002_cve_queue.sql

docker compose exec postgres psql -U artemis -d artemis \
  -f /docker-entrypoint-initdb.d/003_audit.sql

docker compose exec postgres psql -U artemis -d artemis \
  -f /docker-entrypoint-initdb.d/004_timescale.sql
```

> **Note**: If you bring up PostgreSQL for the first time with `docker compose up`, the migrations in `db/migrations/` are automatically run via the `docker-entrypoint-initdb.d` mount. Manual migration is only needed if the database was already initialized.

Optionally seed demo data:

```bash
docker compose exec postgres psql -U artemis -d artemis -f /docker-entrypoint-initdb.d/../seed.sql
```

### 5. Start the Admin Panel

**Development mode** (with hot reload):

```bash
npm run dev --workspace=admin-panel
```

The dashboard is available at **http://localhost:3000**.

**Demo credentials**: `admin@artemis.local` / `admin_password_change_me`

### 6. Build and Start Agents

```bash
# Build TypeScript
npm run build --workspace=agents

# Start all agents (from the project root)
node agents/dist/orchestrator/campaign-handler.js   # Orchestrator — listens for campaigns
node agents/dist/blue-team/runner.js                # Blue Team — monitors Wazuh every 60s
node agents/dist/cve-intel/scheduler.js             # CVE Intel — runs every 6h
```

Or use npm scripts from the `agents/` directory:

```bash
cd agents
npm run start:campaign-handler   # Orchestrator campaign handler
npm run start:blue-team          # Blue Team SIEM monitor
npm run start:cve-intel          # CVE Intelligence scheduler
```

> **Tip**: Each agent can be run from either the project root or the `agents/` directory — the `.env` file is resolved automatically relative to the agent source location.

### 7. Start Target Lab

For testing pentesting capabilities, start the vulnerable targets on an isolated Docker network. Since this repository provides a dedicated test environment, you should spin it up before dispatching the Red Team Agent.

```bash
cd infra/target-lab
docker compose build --no-cache
docker compose up -d
```

**Target IPs (accessible from the `target-net` network within the Kali container):**
- **DVWA** (Damn Vulnerable Web Application): `172.30.0.11`
- **Vulnerable Apache** (Apache 2.4.49 - CVE-2021-41773): `172.30.0.12`

> *Note: These are explicitly isolated from the host machine to prevent accidental exposure and can only be attacked by the Kali service inside the stack.*

---

## Service Reference

| Service | Port | Description |
|---------|------|-------------|
| **Admin Panel** | 3000 | Next.js dashboard — campaigns, findings, alerts, topology |
| **PostgreSQL 17** | 5432 | Primary database with TimescaleDB for time-series data |
| **Redis 7** | 6379 | Pub/Sub messaging and job queues |
| **Kali Service** | 8001 | FastAPI wrapper for pentesting tools (authenticated via `x-secret` header) |
| **Wazuh API** | 55000 | SIEM REST API (JWT auth) |
| **Wazuh Agent** | 1514/udp | Syslog/agent event receiver |
| **Wazuh Enrollment** | 1515 | Agent auto-enrollment |

---

## Admin Panel Pages

| Route | Description |
|-------|-------------|
| `/dashboard` | Overview stats, severity pie chart, alert timeline |
| `/campaigns` | List, create, and manage security assessment campaigns |
| `/campaigns/[id]` | Campaign detail with real-time agent feed and findings |
| `/campaigns/new` | Create a new campaign with target scope and risk settings |
| `/alerts` | Live SIEM alert console from Wazuh |
| `/cve` | CVE intelligence board — queued, assessed, and tested CVEs |
| `/approvals` | Human-in-the-loop approval queue for high-risk actions |
| `/topology` | Network topology map of discovered hosts |
| `/audit` | Immutable audit log of all agent actions |
| `/login` | Authentication page |

---

## Agents

| Agent | Runner | Role | Key Tools |
|-------|--------|------|-----------|
| **Orchestrator** | `campaign-handler.js` | Campaign lifecycle, scope enforcement, approval gates, sub-agent delegation | `create_campaign`, `update_campaign`, `close_campaign`, `request_approval`, `write_audit_log` + AgentTools for sub-agents |
| **Red Team** | *(invoked by Orchestrator)* | Autonomous penetration testing | `nmap_scan`, `run_exploit`, `nuclei_scan`, `nikto_scan`, `sqlmap_scan`, `gobuster_scan`, `report_finding` |
| **Blue Team** | `runner.js` | Continuous SIEM monitoring, incident classification, detection tuning | `get_wazuh_alerts`, `get_wazuh_agent_events`, `correlate_events`, `trigger_active_response`, `create_incident_ticket`, `suggest_detection_rule` |
| **CVE Intel** | `scheduler.js` | Vulnerability intelligence pipeline (runs every 6h) | `fetch_recent_cves`, `search_exploitdb`, `search_github_poc`, `assess_applicability`, `queue_exploit_task` |

### Agent Communication Flow

```
Admin Panel                Redis                    Agents
     │                       │                        │
     │── POST /api/campaigns ──► queue:campaign_requests ──► Orchestrator
     │                       │                        │
     │                       │   ◄── agent_events ──── ├── Red Team (delegated)
     │◄── SSE live feed ─────│   ◄── new_finding ───── │
     │                       │   ◄── approval_queue ── │
     │── approve/deny ───────│──► approval_response ──►│
     │                       │                        │
     │                       │   ◄── alert_stream ──── Blue Team (polling)
     │                       │   ◄── cve_queue_update ─ CVE Intel (scheduled)
```

---

## Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `GOOGLE_API_KEY` | Yes | — | Google AI Studio API key |
| `GOOGLE_GENAI_API_KEY` | Yes | — | Same as `GOOGLE_API_KEY` (read by ADK internally) |
| `GEMINI_MODEL` | No | `gemini-2.5-pro` | Gemini model for all agents |
| `KES_URL` | No | `http://localhost:8001` | Kali Execution Service URL |
| `KES_SECRET` | Yes | — | Shared secret for KES authentication |
| `DATABASE_URL` | No | `postgresql://artemis:...@localhost:5432/artemis` | PostgreSQL connection string |
| `REDIS_URL` | No | `redis://localhost:6379` | Redis connection URL |
| `WAZUH_API_URL` | No | `https://localhost:55000` | Wazuh Manager API URL |
| `WAZUH_API_USER` | No | `wazuh-wui` | Wazuh API username |
| `WAZUH_API_PASSWORD` | Yes | — | Wazuh API password (must meet complexity: upper, lower, digit, special char) |
| `WAZUH_VERIFY_SSL` | No | `false` | Set to `false` for self-signed Wazuh certs |
| `NEXTAUTH_SECRET` | Yes | — | Secret for NextAuth.js session encryption |
| `NEXTAUTH_URL` | No | `http://localhost:3000` | Admin panel URL |
| `ADMIN_EMAIL` | No | `admin@artemis.local` | Demo admin email |
| `ADMIN_PASSWORD` | No | `admin_password_change_me` | Demo admin password |
| `NVD_API_KEY` | No | — | NVD API key (increases rate limit from 5→50 req/30s) |
| `GITHUB_TOKEN` | No | — | GitHub token for PoC search |
| `CVE_FETCH_INTERVAL_HOURS` | No | `6` | Hours between CVE intelligence cycles |

---

## Project Structure

```
Athenix/
├── agents/                        # Google ADK multi-agent system
│   ├── shared/                    # Shared utilities
│   │   ├── types.ts               # TypeScript interfaces for all entities
│   │   ├── db-client.ts           # PostgreSQL client (pg.Pool)
│   │   ├── redis-client.ts        # Redis Pub/Sub + job queue client
│   │   ├── kes-client.ts          # Kali Execution Service HTTP client
│   │   └── logger.ts              # Structured logger with audit persistence
│   ├── orchestrator/              # Master orchestrator agent
│   │   ├── index.ts               # LlmAgent definition with sub-agents
│   │   ├── runner.ts              # Standalone CLI runner
│   │   ├── campaign-handler.ts    # Redis queue consumer for campaigns
│   │   └── tools/                 # campaign, approval, audit tools
│   ├── red-team/                  # Penetration testing agent
│   │   ├── index.ts               # LlmAgent with pentest workflow
│   │   ├── tools/                 # nmap, metasploit, nuclei, nikto, sqlmap, gobuster, findings
│   │   └── parsers/               # Output parsers (nmap XML, nuclei JSON, generic)
│   ├── blue-team/                 # SOC analyst agent
│   │   ├── index.ts               # LlmAgent for SIEM monitoring
│   │   ├── runner.ts              # Polling runner (60s interval)
│   │   └── tools/                 # wazuh, correlate, respond, tickets, rules
│   └── cve-intel/                 # CVE intelligence agent
│       ├── index.ts               # LlmAgent for CVE analysis
│       ├── scheduler.ts           # Cron-style runner (6h interval)
│       └── tools/                 # nvd, exploitdb, github-poc, applicability, queue
├── admin-panel/                   # Next.js 15 security dashboard
│   ├── app/                       # App Router (pages + API routes)
│   │   ├── dashboard/             # Stats overview
│   │   ├── campaigns/             # Campaign CRUD + live agent feed
│   │   ├── alerts/                # SIEM alert console
│   │   ├── cve/                   # CVE intelligence board
│   │   ├── approvals/             # Human-in-the-loop queue
│   │   ├── topology/              # Network topology map (D3)
│   │   ├── audit/                 # Immutable audit log viewer
│   │   ├── login/                 # Authentication
│   │   └── api/                   # REST endpoints
│   ├── components/                # UI components
│   │   ├── charts/                # SeverityPie, AlertTimeline, CVSSHistogram
│   │   ├── sidebar.tsx            # Navigation sidebar
│   │   ├── finding-card.tsx       # Finding display card
│   │   ├── approval-card.tsx      # Approval request card
│   │   ├── alert-console.tsx      # Real-time alert feed
│   │   └── topology-map.tsx       # D3 network graph
│   └── lib/                       # Auth, DB, Redis, utilities
├── kali-service/                  # Python FastAPI execution service
│   ├── main.py                    # FastAPI app with routes
│   ├── executor.py                # One-shot subprocess execution
│   ├── streamer.py                # Streaming command output
│   ├── msf_session.py             # Metasploit PTY session manager
│   ├── allowlist.py               # Command allowlist + blocked flags
│   ├── models.py                  # Pydantic request/response models
│   ├── Dockerfile                 # Kali Linux + pentesting tools
│   └── tests/                     # Pytest unit tests
├── db/
│   ├── schema.sql                 # Canonical schema (8 tables)
│   ├── migrations/                # Ordered migration files (001–004)
│   └── seed.sql                   # Demo data
├── infra/
│   ├── wazuh/                     # Wazuh SIEM configuration
│   │   ├── local_rules.xml        # Custom ARTEMIS detection rules (100001–100004)
│   │   ├── ossec.conf             # Manager config (reference only)
│   │   └── active-response.sh     # IP blocking script
│   ├── kali-config/
│   │   └── seccomp-profile.json   # Seccomp security profile
│   └── target-lab/
│       └── docker-compose.yml     # DVWA + vulnerable Apache targets
├── docker-compose.yml             # Production stack
├── docker-compose.dev.yml         # Dev overrides (hot reload)
├── .env.example                   # Environment variable template
├── package.json                   # npm workspaces root
├── turbo.json                     # Turborepo task config
└── tsconfig.base.json             # Shared TypeScript config
```

## Tech Stack

| Layer | Technology | Version |
|-------|-----------|---------|
| **LLM** | Google Gemini 2.5 Pro via `@google/adk` | 0.5.x |
| **Agent Framework** | Google Agent Development Kit (ADK) | 0.5.x |
| **Frontend** | Next.js, React, Tailwind CSS v4, shadcn/ui, Recharts, D3 | 15.x, 19.x |
| **Auth** | NextAuth.js v5 (beta) | 5.0.0-beta.30 |
| **API / Backend** | FastAPI, Pydantic v2, pexpect | Latest |
| **Database** | PostgreSQL + TimescaleDB | 17.x |
| **Cache / Queue** | Redis | 7.x |
| **SIEM** | Wazuh Manager | 4.7.3 |
| **Pentest Tools** | Nmap, Metasploit, Nuclei, Nikto, SQLMap, Gobuster, Hydra | Latest (Kali rolling) |
| **Runtime** | Node.js | 24.x LTS |
| **Container** | Docker with seccomp + AppArmor profiles | Latest |

---

## Database Schema

| Table | Type | Description |
|-------|------|-------------|
| `campaigns` | Regular | Security assessment campaigns with scope and status |
| `findings` | Regular | Discovered vulnerabilities with CVSS scores |
| `cve_queue` | Regular | CVE intelligence pipeline items |
| `approval_requests` | Regular | Human-in-the-loop approval records |
| `network_hosts` | Regular | Discovered hosts with ports and services |
| `incidents` | Regular | Security incidents from blue team correlation |
| `siem_alerts` | Hypertable | Time-series SIEM alerts (partitioned by timestamp) |
| `audit_log` | Hypertable | Immutable agent action audit trail (with triggers preventing modification) |

---

## Wazuh SIEM Custom Rules

| Rule ID | Level | Description | MITRE ATT&CK |
|---------|-------|-------------|---------------|
| 100001 | 8 | Nmap HTTP scan detected | T1595 (Active Scanning) |
| 100002 | 12 | SQL injection or path traversal attempt | T1190 (Exploit Public-Facing App) |
| 100003 | 15 | Metasploit framework activity | T1059 (Command Execution) |
| 100004 | 8 | Port scan — multiple connection attempts | T1046 (Network Service Discovery) |

---

## Troubleshooting

### API key error: "GOOGLE_GENAI_API_KEY or GEMINI_API_KEY"

Both `GOOGLE_API_KEY` and `GOOGLE_GENAI_API_KEY` must be set in `.env`. The ADK library reads `GOOGLE_GENAI_API_KEY`.

### Wazuh "Insecure user password"

The Wazuh API enforces password complexity. Your `WAZUH_API_PASSWORD` must contain uppercase, lowercase, digits, and special characters. Default: `Wazuh_Ap1_S3cret!`

### Wazuh `ossec.conf` missing / services not starting

Do **not** mount files directly into `/var/ossec/etc/`. Use the `/wazuh-config-mount/` path instead, which the Wazuh Docker init script overlays after populating defaults. This is already configured correctly in `docker-compose.yml`.

### Kali service build is slow

The first `docker compose build kali-service` downloads and installs Metasploit, Nmap, Nuclei, and other tools (~3 GB). Subsequent builds use Docker cache. Use `docker compose -f docker-compose.yml -f docker-compose.dev.yml up kali-service` for hot reload during development.

### Blue Team agent can't connect to Wazuh

Ensure `WAZUH_VERIFY_SSL=false` is set in `.env` (Wazuh uses self-signed certificates). The Blue Team agent disables TLS verification when this is set.

### Database migration errors with TimescaleDB

Run migrations in order (001 → 004). Migration 004 creates TimescaleDB hypertables and requires the TimescaleDB extension. The `timescale/timescaledb:latest-pg17` Docker image includes this extension pre-installed.

---

## License

Private — All rights reserved.
### Ollama networking in Docker

If you are running Ollama on your host machine and your agents are running inside Docker, ensure that your `.env` configures `OLLAMA_API_BASE` correctly. Do **not** use `http://localhost:11434` as `localhost` resolves to the container itself.

Instead, use:
```env
OLLAMA_API_BASE=http://host.docker.internal:11434
```

### Next.js React Hydration & Audit Log UI Crashes (Date Mismatch)

If the Admin Panel streams logs correctly in Development mode but crashes the React array map (blank screen) in the production Docker container, this is caused by a Timezone mismatch. The Node Server inside Docker runs in UTC, whilst the User's browser runs in their local timezone.

Avoid raw `new Date().toLocaleString()` directly within Server or Client component rendering paths. Use the custom `<ClientDate />` hydration-safe component which defers the date rendering until `useEffect` mount.


### Ollama networking in Docker

If you are running Ollama on your host machine and your agents are running inside Docker, ensure that your `.env` configures `OLLAMA_API_BASE` correctly. Do **not** use `http://localhost:11434` as `localhost` resolves to the container itself.

Instead, use:
```env
OLLAMA_API_BASE=http://host.docker.internal:11434
```

### Next.js React Hydration & Audit Log UI Crashes (Date Mismatch)

If the Admin Panel streams logs correctly in Development mode but crashes the React array map (blank screen) in the production Docker container, this is caused by a Timezone mismatch. The Node Server inside Docker runs in UTC, whilst the User's browser runs in their local timezone.

Avoid raw `new Date().toLocaleString()` directly within Server or Client component rendering paths. Use the custom `<ClientDate />` hydration-safe component which defers the date rendering until `useEffect` mount.

