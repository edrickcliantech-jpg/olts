import re
from typing import List, Dict, Any

class HuaweiParser:
    """
    Parser engine for converting raw Huawei CLI output into structured JSON.
    Uses Regular Expressions tailored for MA5600V800R018 firmware.
    """

    @staticmethod
    def parse_system_info(output: str) -> Dict[str, Any]:
        """
        Parses 'display version' output.
        Extracts Version, Patch, Product, and Uptime.
        """
        info = {}
        # Case-insensitive search with flexible spacing
        version_match = re.search(r"VERSION\s*:\s*(.+)", output, re.IGNORECASE)
        patch_match = re.search(r"PATCH\s*:\s*(.+)", output, re.IGNORECASE)
        product_match = re.search(r"PRODUCT\s*:\s*(.+)", output, re.IGNORECASE)
        uptime_match = re.search(r"Uptime is (.+)", output, re.IGNORECASE)

        if version_match: info["version"] = version_match.group(1).strip()
        if patch_match: info["patch"] = patch_match.group(1).strip()
        if product_match: info["product"] = product_match.group(1).strip()
        if uptime_match: info["uptime"] = uptime_match.group(1).strip()
        
        return info

    @staticmethod
    def parse_boards(output: str) -> List[Dict[str, Any]]:
        """
        Parses 'display board 0' output.
        Extracts Slot ID, Board Name, and Status (Normal/Active).
        """
        boards = []
        # Look for the table rows
        lines = output.splitlines()
        start_parsing = False
        for line in lines:
            if "SlotID" in line and "BoardName" in line:
                start_parsing = True
                continue
            if start_parsing and "----------------" in line:
                continue
            if start_parsing and line.strip():
                # Regex to match: Slot BoardName Status
                match = re.match(r"\s*(\d+)\s+([A-Z0-9]+)\s+([A-Za-z_]+)", line)
                if match:
                    boards.append({
                        "slot": int(match.group(1)),
                        "name": match.group(2),
                        "status": match.group(3)
                    })
        return boards

    @staticmethod
    def parse_onu_signal(output: str) -> Dict[str, Any]:
        """
        Parses 'display ont optical-info' output.
        Extracts Rx and Tx Optical Power as floats.
        """
        if "Unknown command" in output or "does not exist" in output or "no ONT" in output.lower():
            return {}
        signal = {}
        rx_match = re.search(r"Rx Optical Power\s+:\s+([-\d.]+)", output)
        tx_match = re.search(r"Tx Optical Power\s+:\s+([-\d.]+)", output)
        
        if rx_match: signal["rx_power"] = float(rx_match.group(1))
        if tx_match: signal["tx_power"] = float(tx_match.group(1))
        
        return signal

    @staticmethod
    def parse_onus(output: str) -> List[Dict[str, Any]]:
        """
        Parses 'display ont info' output (table with Control-flag, Run-state, Config-state).
        For autofind output use parse_autofind_onus instead.
        Extracts F/S/P, ONT-ID, Run-state, and Config-state.
        """
        onus = []
        # Pattern to match F/S/P, ONT-ID, then skip Control-flag, then capture Run-state and Config-state
        # Example: 0/0/0   0        active         online      normal         match
        # We use \S+ to match any non-whitespace character for states (e.g. online, active_normal)
        matches = re.finditer(r"(\d+/\d+/\d+)\s+(\d+)\s+\S+\s+(\S+)\s+(\S+)", output)
        for match in matches:
            onus.append({
                "fsp": match.group(1),
                "id": int(match.group(2)),
                "state": match.group(3),
                "config_state": match.group(4)
            })
        return onus

    @staticmethod
    def parse_autofind_onus(output: str) -> List[Dict[str, Any]]:
        """
        Parses 'display ont autofind all' output.
        Autofind table has columns: F/S/P, ONT-ID, SN, (optional Password), State.
        This is different from 'display ont info' which has Control-flag, Run-state, Config-state.
        """
        if "does not exist" in output or "no ONT" in output.lower():
            return []
        onus = []
        lines = output.splitlines()
        start_parsing = False
        for line in lines:
            if "F/S/P" in line and "ONT-ID" in line:
                start_parsing = True
                continue
            if start_parsing and "----" in line:
                continue
            if start_parsing and line.strip():
                parts = re.split(r"\s{2,}", line.strip())
                if len(parts) >= 3:
                    onus.append({
                        "fsp": parts[0],
                        "id": int(parts[1]),
                        "state": parts[-1].strip(),
                    })
        return onus

    @staticmethod
    def parse_cpu(output: str) -> Dict[str, Any]:
        """
        Parses CPU occupancy information.
        Supports various output formats including single-line usage and tables.
        """
        cpu_info = {}
        # Support both 'occupancy' and 'usage' and varied spacing
        usage_match = re.search(r"CPU\s+(?:usage|occupancy)\s*:\s*(\d+)%", output, re.IGNORECASE)
        m1_match = re.search(r"1-minute\s+CPU\s+(?:usage|occupancy)\s*:\s*(\d+)%", output, re.IGNORECASE)
        m5_match = re.search(r"5-minute\s+CPU\s+(?:usage|occupancy)\s*:\s*(\d+)%", output, re.IGNORECASE)
        
        try:
            if usage_match: cpu_info["current"] = int(usage_match.group(1))
            if m1_match: cpu_info["m1"] = int(m1_match.group(1))
            if m5_match: cpu_info["m5"] = int(m5_match.group(1))
        except (ValueError, IndexError):
            pass
            
        return cpu_info

    @staticmethod
    def parse_memory(output: str) -> Dict[str, Any]:
        """
        Parses memory occupancy information.
        Extracts the percentage of memory used.
        """
        # Handle 'occupancy' or 'usage'
        match = re.search(r"Memory\s+(?:occupancy|usage)\s*:\s*(\d+)%", output, re.IGNORECASE)
        if match:
            try:
                return {"usage": int(match.group(1))}
            except ValueError:
                pass
        return {}

    @staticmethod
    def parse_temperature(output: str) -> Dict[str, Any]:
        """
        Parses board temperature.
        Extracts the value in Celsius.
        """
        match = re.search(r"temperature\s+.*?:\s*(\d+)C", output, re.IGNORECASE)
        if match:
            try:
                return {"celsius": int(match.group(1))}
            except ValueError:
                pass
        return {}

    @staticmethod
    def parse_onu_traffic(output: str) -> Dict[str, Any]:
        if "does not exist" in output or "no ONT" in output.lower():
            return {}
        traffic = {}
        rx_pkt = re.search(r"Receive packet total\s*:\s*(\d+)", output, re.IGNORECASE)
        rx_byte = re.search(r"Receive byte total\s*:\s*(\d+)", output, re.IGNORECASE)
        tx_pkt = re.search(r"Transmit packet total\s*:\s*(\d+)", output, re.IGNORECASE)
        tx_byte = re.search(r"Transmit byte total\s*:\s*(\d+)", output, re.IGNORECASE)
        if rx_pkt: traffic["rx_packets"] = int(rx_pkt.group(1))
        if rx_byte: traffic["rx_bytes"] = int(rx_byte.group(1))
        if tx_pkt: traffic["tx_packets"] = int(tx_pkt.group(1))
        if tx_byte: traffic["tx_bytes"] = int(tx_byte.group(1))
        return traffic

    @staticmethod
    def parse_onu_ports(output: str) -> List[Dict[str, Any]]:
        if "does not exist" in output or "no ONT" in output.lower() or "Unknown command" in output:
            return []
        ports = []
        lines = output.splitlines()
        start = False
        for line in lines:
            if "PortID" in line and "PortType" in line:
                start = True
                continue
            if start and "----" in line:
                continue
            if start and line.strip():
                parts = re.split(r"\s{2,}", line.strip())
                if len(parts) >= 3:
                    ports.append({
                        "port_id": parts[0],
                        "port_type": parts[1],
                        "admin_state": parts[2],
                        "oper_state": parts[3] if len(parts) > 3 else None,
                        "speed": parts[4] if len(parts) > 4 else None,
                    })
        return ports

    @staticmethod
    def parse_onu_detail(output: str) -> Dict[str, Any]:
        if "does not exist" in output or "no ONT" in output.lower():
            return {}
        detail = {}
        sn_match = re.search(r"(?:Ont|ONT)\s*SN\s*:\s*(\S+)", output, re.IGNORECASE)
        desc_match = re.search(r"Description\s*:\s*(.*)", output, re.IGNORECASE)
        sw_match = re.search(r"Software\s+Version\s*:\s*(.+)", output, re.IGNORECASE)
        state_match = re.search(r"Run\s+state\s*:\s*(\S+)", output, re.IGNORECASE)
        if sn_match: detail["sn"] = sn_match.group(1).strip()
        if desc_match: detail["description"] = desc_match.group(1).strip()
        if sw_match: detail["software_version"] = sw_match.group(1).strip()
        if state_match: detail["state"] = state_match.group(1).strip()
        return detail

    @staticmethod
    def parse_alarms(output: str) -> List[Dict[str, Any]]:
        """
        Parses active alarm tables.
        Extracts AlarmID, Name, Level, and EventTime.
        """
        alarms = []
        # Huawei alarm tables often have columns like: AlarmID, AlarmName, AlarmLevel, EventTime
        # Example pattern: 0x00000001  Communication Failure  Critical  2023-01-01 10:00:00
        # This is a guestimate parser
        lines = output.splitlines()
        start_parsing = False
        for line in lines:
            if "AlarmID" in line or "Alarm ID" in line:
                start_parsing = True
                continue
            if start_parsing and "----" in line:
                continue
            if start_parsing and line.strip():
                # Try to capture ID, Name (might contain spaces), Level, and Time
                # We use regex with optional groups or just split by multiple spaces
                parts = re.split(r"\s{2,}", line.strip())
                if len(parts) >= 3:
                    alarms.append({
                        "alarm_id": parts[0],
                        "alarm_name": parts[1],
                        "alarm_level": parts[2],
                        "event_time": parts[3] if len(parts) > 3 else "Unknown"
                    })
        return alarms
