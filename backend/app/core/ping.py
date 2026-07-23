import subprocess
import platform
import logging

logger = logging.getLogger(__name__)


def icmp_ping(host: str, timeout_ms: int = 1000) -> bool:
    """Send a single ICMP ping to host. Returns True if reply received."""
    system = platform.system().lower()
    try:
        if system == "windows":
            result = subprocess.run(
                ["ping", "-n", "1", "-w", str(timeout_ms), host],
                capture_output=True,
                timeout=(timeout_ms / 1000) + 2,
            )
        else:
            timeout_s = max(1, timeout_ms // 1000)
            result = subprocess.run(
                ["ping", "-c", "1", "-W", str(timeout_s), host],
                capture_output=True,
                timeout=timeout_s + 2,
            )
        return result.returncode == 0
    except Exception as e:
        logger.error(f"Ping to {host} failed: {e}")
        return False
