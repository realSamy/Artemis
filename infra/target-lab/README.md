# ARTEMIS Target Lab

Vulnerable targets for ARTEMIS demo and testing.

## Targets

| Host | IP | Description |
|---|---|---|
| DVWA | 172.30.0.11 | Damn Vulnerable Web Application |
| Vuln Apache | 172.30.0.12 | Apache httpd 2.4.49 configured with CGI natively enabled to allow Remote Code Execution (RCE) via CVE-2021-41773 |
| Secure Apache | 172.30.0.13 | Apache httpd 2.4.58 acting as a fully patched secure decoy target |

## Usage

```bash
# Start the main ARTEMIS stack first (creates the target-net network)
cd ../..
docker compose up -d

# Then start the target lab
cd infra/target-lab
docker compose up -d
```

## Notes

- These containers are intentionally vulnerable. Only run them in isolated environments.
- The target-net network is shared with the Kali container for scanning.
- Do NOT expose these containers to the internet.
