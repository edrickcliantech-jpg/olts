import paramiko
import time
import logging
import re
import threading
from typing import Dict, Tuple, Optional

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

class SSHConnection:
    def __init__(self, host: str, port: int, username: str, password: str):
        self.host = host
        self.port = port
        self.username = username
        self.password = password
        self.client: Optional[paramiko.SSHClient] = None
        self.shell: Optional[paramiko.Channel] = None
        self.lock = threading.Lock()
        self.init_output = ""
        self._connect()

    def _connect(self):
        max_auth_retries = 2
        for i in range(max_auth_retries):
            try:
                logger.info(f"Connecting to {self.host}:{self.port} (Attempt {i+1})...")
                self.client = paramiko.SSHClient()
                self.client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
                
                self.client.connect(
                    hostname=self.host,
                    port=self.port,
                    username=self.username,
                    password=self.password,
                    look_for_keys=False,
                    allow_agent=False,
                    timeout=5,
                )
                
                self.shell = self.client.invoke_shell()

                time.sleep(0.3)
                self.init_output = ""
                if self.shell.recv_ready():
                    self.init_output += self.shell.recv(10240).decode('utf-8', errors='ignore')

                self.init_output += self._send_cmd("scroll 512")
                logger.info(f"Connected to {self.host}:{self.port}.")
                return
            except Exception as e:
                logger.error(f"Connection attempt {i+1} failed: {str(e)}")
                if "Reenter times" in str(e) or "EOF" in str(e):
                    logger.warning("Session limit reached. Waiting 3s...")
                    time.sleep(3)
                if i == max_auth_retries - 1:
                    raise e

    @staticmethod
    def _clean_output(raw: str) -> str:
        cleaned = raw.replace("\r", "")
        cleaned = re.sub(r"\x1b\[[0-9;]*[a-zA-Z]", "", cleaned)
        cleaned = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", "", cleaned)
        return cleaned.strip()

    def _read_until_prompt(self, timeout=10):
        output = ""
        start_time = time.time()
        while time.time() - start_time < timeout:
            if self.shell and self.shell.recv_ready():
                chunk = self.shell.recv(10240).decode('utf-8', errors='ignore')
                output += chunk
                if re.search(r"----\s*More\s*----", output):
                    self.shell.send(" ")
                    output = re.sub(r"----\s*More\s*----\s*", "", output)
                    start_time = time.time()
                if re.search(r"\{\s*<cr>\s*\|", output):
                    self.shell.send("\n")
                    output = re.sub(r"\{\s*<cr>\s*\|[^}]+}\s*:\s*", "", output)
                    start_time = time.time()
                if re.search(r"\[y/n\]|\[Y/N\]|\(y/n\)|\(Y/N\)|\[yes/no\]", output):
                    return output
                last_line = output.splitlines()[-1] if output.splitlines() else ""
                if re.search(r"[\w.-]+(?:\([^)]*\))?[>#]\s*$", last_line):
                    return output
            time.sleep(0.2)

        if output:
            logger.warning(f"Timeout. Last output: {repr(output[-100:])}")
            if self.shell:
                self.shell.send("\x03\n\n")
                time.sleep(1)
                if self.shell.recv_ready():
                    self.shell.recv(10240)
        return output

    def _send_cmd(self, command):
        if self.shell:
            self.shell.send(command + "\n")
        return self._read_until_prompt()

    def is_active(self) -> bool:
        try:
            if self.client is None or self.shell is None:
                return False
            t = self.client.get_transport()
            return t is not None and t.is_active() and not self.shell.closed
        except Exception:
            return False

    def close(self):
        try:
            if self.shell:
                self.shell.close()
        except Exception:
            pass
        try:
            if self.client:
                self.client.close()
        except Exception:
            pass

    def execute(self, command: str) -> str:
        with self.lock:
            if not self.is_active():
                self._connect()
            raw_output = self._send_cmd(command)
            return self._clean_output(raw_output)

    def get_init_output(self) -> str:
        return self._clean_output(self.init_output)

    def execute_reboot(self) -> str:
        with self.lock:
            try:
                if not self.is_active():
                    self._connect()
                if self.shell:
                    self.shell.send("reboot system\n")
                output = ""
                confirmation_sent = False
                start_time = time.time()
                while time.time() - start_time < 30:
                    if self.shell and self.shell.recv_ready():
                        chunk = self.shell.recv(10240).decode('utf-8', errors='ignore')
                        output += chunk
                        lower_output = output.lower()
                        if not confirmation_sent and any(t in lower_output for t in ["continue", "confirm", "sure", "[y/n]", "(y/n)", "y/n"]):
                            self.shell.send("y\n")
                            confirmation_sent = True
                        last_line = output.splitlines()[-1] if output.splitlines() else ""
                        if re.search(r"[\w.-]+(?:\([^)]*\))?[>#]\s*$", last_line):
                            return output
                    if self.client:
                        t = self.client.get_transport()
                        if t is None or not t.is_active() or (self.shell and self.shell.closed):
                            self.client = None
                            self.shell = None
                            return output or "Reboot command sent; SSH session closed."
                    time.sleep(0.2)
                return output or "Reboot command sent; no final prompt received."
            except Exception as e:
                self.client = None
                self.shell = None
                message = str(e)
                if "Socket is closed" in message or "Channel closed" in message or "EOF" in message:
                    return "Reboot command sent; SSH session closed."
                raise e


class SSHManager:
    _connections: Dict[Tuple[str, int, str], SSHConnection] = {}
    _lock = threading.Lock()

    def get_connection(self, host: str, port: int, username: str, password: str) -> SSHConnection:
        key = (host, port, username)
        with self._lock:
            conn = self._connections.get(key)
            if conn and conn.is_active():
                return conn
            if conn:
                conn.close()
            conn = SSHConnection(host, port, username, password)
            self._connections[key] = conn
            return conn

    def release(self, host: str, port: int, username: str):
        """Close and remove a cached connection."""
        key = (host, port, username)
        with self._lock:
            conn = self._connections.pop(key, None)
        if conn:
            conn.close()

    def ping(self, host: str, port: int, username: str, password: str) -> bool:
        key = (host, port, username)
        with self._lock:
            conn = self._connections.get(key)
            if conn is None:
                return False
        if not conn.is_active():
            return False
        try:
            with conn.lock:
                if not conn.shell or conn.shell.closed:
                    return False
                conn.shell.send("\n")
                start = time.time()
                while time.time() - start < 3:
                    if conn.shell.recv_ready():
                        conn.shell.recv(65535)
                        return True
                    time.sleep(0.1)
                return False
        except Exception:
            return False

    def execute_command(self, host: str, port: int, username: str, password: str, command: str) -> str:
        conn = self.get_connection(host, port, username, password)
        return conn.execute(command)

    def get_init_output(self, host: str, port: int, username: str, password: str) -> str:
        conn = self.get_connection(host, port, username, password)
        return conn.get_init_output()

    def execute_reboot(self, host: str, port: int, username: str, password: str) -> str:
        conn = self.get_connection(host, port, username, password)
        return conn.execute_reboot()


ssh_manager = SSHManager()
