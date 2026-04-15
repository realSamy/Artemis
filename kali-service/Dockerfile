FROM kalilinux/kali-rolling

RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y \
    python3 python3-pip \
    # ── Network scanning ──
    nmap masscan \
    # ── Exploitation ──
    metasploit-framework \
    exploitdb \
    # ── Vuln scanning ──
    nuclei \
    nikto \
    # ── Web assessment ──
    sqlmap \
    gobuster ffuf dirb wfuzz \
    # ── Password attacks ──
    hydra medusa \
    # ── Enumeration ──
    enum4linux \
    smbclient \
    dnsrecon \
    snmp \
    # ── SSL/TLS ──
    sslscan testssl.sh \
    # ── Network utilities ──
    curl wget \
    ncat socat \
    iproute2 iputils-ping dnsutils net-tools \
    tcpdump arp-scan hping3 \
    # ── Impacket ──
    impacket-scripts \
    # ── Wordlists ──
    wordlists \
    && apt-get clean && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY requirements.txt .
RUN pip3 install -r requirements.txt --break-system-packages

COPY . .

EXPOSE 8001
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8001", "--workers", "2"]
