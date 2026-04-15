ALLOWED_COMMANDS = {
    # Network scanning
    "nmap",
    "masscan",
    "zmap",
    # Web assessment
    "nikto",
    "gobuster",
    "ffuf",
    "dirb",
    "whatweb",
    # Vulnerability scanning
    "nuclei",
    "openvas-start",
    # Exploitation
    "msfconsole",
    "msfvenom",
    # Web attacks
    "sqlmap",
    "wpscan",
    # Password attacks
    "hydra",
    "medusa",
    "john",
    "hashcat",
    # Enumeration
    "enum4linux",
    "nbtscan",
    "smbclient",
    "rpcclient",
    "ldapsearch",
    # Network utilities
    "curl",
    "wget",
    "ping",
    "traceroute",
    "dig",
    "host",
    "whois",
    "nc",
    # Impacket suite
    "impacket-smbclient",
    "impacket-psexec",
    "impacket-secretsdump",
    "impacket-GetUserSPNs",
}

HIGH_RISK_COMMANDS = {
    "msfconsole",
    "msfvenom",
    "sqlmap",
    "hydra",
    "medusa",
    "impacket-psexec",
    "impacket-secretsdump",
}

BLOCKED_FLAGS = {
    "--os-pwn",
    "--os-shell",
    "--file-write",
    "--file-dest",
    "-e",
}


def validate_command(parts: list[str]) -> tuple[bool, str]:
    """Validate a command against the allowlist.
    Returns (is_valid, reason_if_invalid).
    """
    if not parts:
        return False, "Empty command"

    base = parts[0]
    if base not in ALLOWED_COMMANDS:
        return False, f"Command '{base}' is not in the allowlist"

    for flag in parts[1:]:
        if flag in BLOCKED_FLAGS:
            return False, f"Flag '{flag}' is explicitly blocked"

    return True, ""


def is_high_risk(parts: list[str]) -> bool:
    """Check if a command is classified as high-risk."""
    return bool(parts) and parts[0] in HIGH_RISK_COMMANDS
