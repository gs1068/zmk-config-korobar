"""パソコンの上の KOROBAR（native_sim）を立ち上げ、Studio の疑似の端末（uart_1）を TCP の 7777 番に出す。

コンテナの中で動かす（task test:studio）。 設定は flash.bin に残るので、立ち上げ直しても前に書いた値が読める。
"""

from __future__ import annotations

import os
import re
import select
import socket
import subprocess
import sys
import termios
import tty

EXE, FLASH = sys.argv[1], sys.argv[2]
sim = subprocess.Popen([EXE, f"-flash={FLASH}", "-rt"], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
assert sim.stdout
pty = None
for line in sim.stdout:
    print(line, end="", flush=True)
    m = re.search(r"uart_1 connected to pseudotty: (\S+)", line)
    if m:
        pty = m.group(1)
        break
if pty is None:
    sys.exit("uart_1 の疑似の端末が見つからない")

fd = os.open(pty, os.O_RDWR | os.O_NOCTTY)
tty.setraw(fd)
termios.tcflush(fd, termios.TCIOFLUSH)
srv = socket.create_server(("0.0.0.0", 7777))
print("READY", flush=True)
conn, _ = srv.accept()
log = sim.stdout.fileno()
os.set_blocking(log, False)
while True:
    r, _, _ = select.select([fd, conn, log], [], [])
    if fd in r:
        conn.sendall(os.read(fd, 4096))
    if conn in r:
        data = conn.recv(4096)
        if not data:
            break
        os.write(fd, data)
    if log in r:
        try:
            sys.stdout.write(os.read(log, 4096).decode(errors="replace"))
            sys.stdout.flush()
        except BlockingIOError:
            pass
sim.terminate()
