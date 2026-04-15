FROM kalilinux/kali-rolling

RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y \
    python3 python3-pip \
    nmap masscan \
    metasploit-framework \
    nuclei \
    nikto \
    sqlmap \
    gobuster ffuf dirb \
    hydra medusa \
    enum4linux \
    impacket-scripts \
    smbclient \
    curl wget \
    && apt-get clean && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY requirements.txt .
RUN pip3 install -r requirements.txt --break-system-packages

COPY . .

EXPOSE 8001
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8001", "--workers", "2"]
