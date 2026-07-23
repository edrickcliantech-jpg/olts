"""Generic OLT command executor - reads commands from database"""
import re
import json
from sqlalchemy.orm import Session
from app.db.models import OLT, OLTCommand
from app.core.ssh_manager import ssh_manager
from app.core.telnet_manager import telnet_manager


COMMAND_TYPES = {
    "get_version": "Display system version/firmware info",
    "get_boards": "List all boards/slots and their status",
    "get_onus": "List all registered ONU/ONT devices",
    "get_health": "Get CPU/memory utilization",
    "get_alarm_info": "Get active alarms",
    "get_optical_info": "Get optical power levels",
    "get_traffic_stats": "Get traffic statistics",
    "execute_raw": "Execute arbitrary CLI command",
}


class TelnetExecutor:
    """Execute commands over telnet with sequence support"""

    def __init__(self, host, port, username, password):
        self.host = host
        self.port = port
        self.username = username
        self.password = password
        self.sock = None

    def _recv(self, timeout=2.0):
        if not self.sock:
            return ""
        self.sock.settimeout(timeout)
        data = b""
        try:
            ready, _, _ = select.select([self.sock], [], [], timeout)
            if ready:
                data = self.sock.recv(4096)
        except (socket.timeout, ConnectionResetError, OSError):
            pass
        return data.decode("utf-8", errors="ignore")

    def _send(self, cmd, wait=0.5):
        if self.sock:
            try:
                self.sock.sendall((cmd + "\r\n").encode())
            except (BrokenPipeError, ConnectionResetError, OSError):
                pass
        time.sleep(wait)

    def _drain(self, timeout=2.0):
        output = ""
        start = time.time()
        while time.time() - start < timeout:
            chunk = self._recv(timeout=0.3)
            if chunk:
                output += chunk
                start = time.time()
            else:
                if output:
                    break
        return output

    def connect(self):
        try:
            self.sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
            self.sock.settimeout(10)
            self.sock.connect((self.host, self.port))

            time.sleep(0.5)
            initial = self._recv(timeout=3)

            for _ in range(5):
                lower = initial.lower()
                if "login" in lower or "username" in lower:
                    self._send(self.username, wait=0.3)
                    initial = self._recv()
                    break
                elif "password" in lower:
                    break
                time.sleep(0.3)
                initial += self._recv()

            for _ in range(5):
                if "password" in initial.lower():
                    self._send(self.password, wait=0.3)
                    initial = self._recv()
                    break
                time.sleep(0.3)
                initial += self._recv()

            if "incorrect" in initial.lower() or "invalid" in initial.lower():
                self.close()
                return False

            self._send("scroll 512", wait=0.3)
            self._send("enable", wait=0.3)

            enable_out = self._drain(timeout=1)
            if "password" in enable_out.lower():
                self._send(self.password, wait=0.5)
                self._drain(timeout=1)

            return True
        except Exception:
            self.close()
            return False

    def execute_sequence(self, steps):
        """Execute a sequence of commands, return output of last step"""
        full_output = ""
        for step in steps:
            cmd = step.get("cmd", "").strip()
            if not cmd:
                continue
            self._send(cmd, wait=0.5)
            output = self._drain(timeout=3)
            full_output = output
        return full_output

    def close(self):
        if self.sock:
            try:
                self.sock.close()
            except Exception:
                pass
            self.sock = None


class CommandExecutor:
    """Execute OLT commands from database configuration"""

    def __init__(self, db, olt):
        self.db = db
        self.olt = olt
        self.connection = None
        self._connected_username = None

    def _get_credentials(self, cmd):
        import json
        username = ""
        password = ""
        if cmd.command_sequence:
            try:
                seq = json.loads(cmd.command_sequence) if isinstance(cmd.command_sequence, str) else cmd.command_sequence
                steps_with_cmd = [s for s in seq if s.get("cmd")]
                if len(steps_with_cmd) >= 1:
                    username = steps_with_cmd[0].get("cmd", "")
                if len(steps_with_cmd) >= 2:
                    password = steps_with_cmd[1].get("cmd", "")
            except (json.JSONDecodeError, AttributeError):
                pass
        if not username and hasattr(self.olt, 'username'):
            username = self.olt.username or ""
        if not password and hasattr(self.olt, 'password'):
            password = self.olt.password or ""
        return username, password

    def _get_execution_sequence(self, cmd):
        seq = self._get_sequence(cmd)
        if not seq or len(seq) == 0:
            return seq
        username, password = self._get_credentials(cmd)
        if username or password:
            filtered = []
            for idx, step in enumerate(seq):
                if idx == 0 and username and step.get("cmd") == username:
                    continue
                if idx == 1 and password and step.get("cmd") == password:
                    continue
                filtered.append(step)
            return filtered if filtered else seq
        return seq

    def connect(self, cmd=None):
        """Establish SSH connection using credentials from command config"""
        if cmd:
            username, password = self._get_credentials(cmd)
        else:
            username = getattr(self.olt, 'username', "") or ""
            password = getattr(self.olt, 'password', "") or ""
        
        self._connected_username = username
        self.connection = ssh_manager.get_connection(
            self.olt.host, self.olt.port, username, password
        )
        return self.connection is not None

    def disconnect(self):
        """Release the SSH connection back to the pool"""
        if self.connection and self._connected_username:
            ssh_manager.release(self.olt.host, self.olt.port, self._connected_username)
            self.connection = None
            self._connected_username = None

    def _execute_ssh_direct(self, sequence: list) -> str:
        """Execute a command sequence directly on SSH connection"""
        if not self.connection:
            raise Exception("Not connected")

        outputs = []
        for step in sequence:
            cmd = step.get("cmd", "").strip()
            if not cmd:
                continue
            output = self.connection.execute(cmd)
            outputs.append(f"$ {cmd}\n{output}")

        return "\n\n".join(outputs)

    def _get_sequence(self, cmd):
        if cmd.command_sequence:
            try:
                seq = json.loads(cmd.command_sequence) if isinstance(cmd.command_sequence, str) else cmd.command_sequence
                if isinstance(seq, list) and len(seq) > 0:
                    return seq
            except (json.JSONDecodeError, AttributeError):
                pass
        return [{"cmd": "", "desc": ""}]

    def execute(self, command_type, **kwargs):
        cmd = self.db.query(OLTCommand).filter(
            OLTCommand.olt_id == self.olt.id,
            OLTCommand.command_type == command_type,
            OLTCommand.is_active == True
        ).first()

        if not cmd:
            return {"success": False, "data": None, "error": f"Command '{command_type}' not configured for this OLT"}

        conn_type = cmd.connection_type or "ssh"

        if conn_type == "telnet":
            return self._execute_telnet(cmd, **kwargs)
        else:
            return self._execute_ssh(cmd, **kwargs)

    def _execute_ssh(self, cmd, **kwargs):
        if not self.connection:
            if not self.connect(cmd):
                return {"success": False, "data": None, "error": "Failed to connect to OLT via SSH"}

        sequence = self._get_execution_sequence(cmd)

        if cmd.command_type == "execute_raw" and "command" in kwargs:
            sequence = [{"cmd": kwargs["command"], "desc": "raw"}]

        commands_str = " -> ".join([s.get("cmd", "") for s in sequence])

        try:
            if len(sequence) == 1:
                raw_output = self.connection.execute(sequence[0]["cmd"])
            else:
                parts = []
                for step in sequence:
                    step_cmd = step.get("cmd", "").strip()
                    if step_cmd:
                        raw_output = self.connection.execute(step_cmd)
                        parts.append(raw_output)
                raw_output = "\n".join(parts)
        except Exception as e:
            return {"success": False, "data": None, "error": f"SSH execution failed: {str(e)}"}
        finally:
            self.disconnect()

        parsed = self._parse_output(raw_output, cmd)

        return {
            "success": True,
            "data": parsed,
            "raw_output": raw_output,
            "command_used": commands_str,
        }

    def _execute_telnet(self, cmd, **kwargs):
        username, password = self._get_credentials(cmd)
        telnet = TelnetExecutor(
            self.olt.host,
            self.olt.port if self.olt.port else 23,
            username,
            password,
        )

        try:
            if not telnet.connect():
                return {"success": False, "data": None, "error": "Failed to connect to OLT via Telnet"}

            sequence = self._get_execution_sequence(cmd)

            if cmd.command_type == "execute_raw" and "command" in kwargs:
                sequence = [{"cmd": kwargs["command"], "desc": "raw"}]

            commands_str = " -> ".join([s.get("cmd", "") for s in sequence])
            raw_output = telnet.execute_sequence(sequence)

            parsed = self._parse_output(raw_output, cmd)

            return {
                "success": True,
                "data": parsed,
                "raw_output": raw_output,
                "command_used": commands_str,
            }
        except Exception as e:
            return {"success": False, "data": None, "error": f"Telnet execution failed: {str(e)}"}
        finally:
            telnet.close()

    def _parse_output(self, raw_output, cmd):
        return {"raw": raw_output}

    def _parse_regex(self, output, pattern):
        try:
            match = re.search(pattern, output, re.MULTILINE)
            if match:
                if match.groups():
                    return {"value": match.group(1)}
                return {"value": match.group(0)}
            return {"value": None}
        except Exception as e:
            return {"error": f"Regex error: {str(e)}"}

    def _parse_table(self, output, pattern):
        try:
            config = json.loads(pattern)
            columns = config.get("columns", [])
            separator = config.get("separator", r"\s{2,}")

            lines = output.strip().split("\n")
            results = []

            for line in lines:
                if line.strip().startswith("---") or line.strip().startswith("="):
                    continue
                if not line.strip():
                    continue

                parts = re.split(separator, line.strip())
                if len(parts) >= len(columns):
                    row = {}
                    for i, col in enumerate(columns):
                        row[col] = parts[i].strip()
                    results.append(row)

            return results
        except Exception as e:
            return [{"error": f"Table parse error: {str(e)}", "raw": output}]


def execute_olt_command(db, olt_id, command_type, **kwargs):
    """Execute command on OLT by ID"""
    olt = db.query(OLT).filter(OLT.id == olt_id).first()
    if not olt:
        return {"success": False, "data": None, "error": "OLT not found"}

    executor = CommandExecutor(db, olt)
    try:
        return executor.execute(command_type, **kwargs)
    finally:
        executor.disconnect()
