import re
from app.db.models import OLT
from app.services.command_executor import CommandExecutor

import logging

logger = logging.getLogger(__name__)


def _execute_with_fallback(db, olt: OLT, command_type: str, driver_method: str, **kwargs):
    """Try CommandExecutor to execute command on OLT"""
    if olt:
        try:
            executor = CommandExecutor(db, olt)
            result = executor.execute(command_type, **kwargs)
            if result.get("success"):
                return result.get("data")
            logger.warning(f"CommandExecutor failed: {result.get('error')}")
        except Exception as e:
            logger.warning(f"CommandExecutor error: {str(e)}")
    return None

class OLTService:
    def get_info(self, db=None, olt: OLT | None = None):
        try:
            return _execute_with_fallback(db, olt, "get_version", "get_system_info")
        except Exception as e:
            logger.error(f"Error fetching OLT Info: {str(e)}")
            raise e

    def get_boards(self, db=None, olt: OLT | None = None):
        try:
            return _execute_with_fallback(db, olt, "get_boards", "get_boards")
        except Exception as e:
            logger.error(f"Error fetching OLT Boards: {str(e)}")
            raise e

    def get_health(self, db=None, olt: OLT | None = None):
        try:
            return _execute_with_fallback(db, olt, "get_health", "get_system_health")
        except Exception as e:
            logger.error(f"Error fetching OLT Health: {str(e)}")
            raise e

    def execute_custom(self, command: str, olt: OLT | None = None, user_role: str = "viewer", db=None):
        forbidden = [
            "reboot", "save", "reset", "undo", "shutdown",
            "delete", "erase", "format", "sysname"
        ]
        cmd_lower = command.lower()
        privileged_roles = {"admin", "operator"}
        if user_role not in privileged_roles:
            pattern = r'(?:^|\s)(' + '|'.join(re.escape(f) for f in forbidden) + r')(?=\s|$)'
            if re.search(pattern, cmd_lower):
                return {"error": "Forbidden command", "details": f"Command contains blacklisted keyword."}

        try:
            if olt and db:
                executor = CommandExecutor(db, olt)
                result = executor.execute("execute_raw", command=command)
                if result.get("success"):
                    return {"output": result.get("data", {}).get("raw", "")}
                logger.warning(f"CommandExecutor failed: {result.get('error')}")
            return {"output": "No command config found for this OLT"}
        except Exception as e:
            logger.error(f"Error executing custom command: {str(e)}")
            return {"error": "Execution failed", "details": str(e)}

    def reboot(self, confirm: bool, olt: OLT | None = None):
        if not confirm:
            return {"error": "Confirmation required", "details": "Pass confirm=true to reboot the OLT."}
        try:
            if olt and db:
                executor = CommandExecutor(db, olt)
                result = executor.execute("reboot")
                return result
            return {"error": "No OLT or command config found"}
        except Exception as e:
            logger.error(f"Error rebooting OLT: {str(e)}")
            return {"error": "Reboot failed", "details": str(e)}

class ONUService:
    def get_onus(self, frame, slot, port, olt: OLT | None = None, db=None):
        return _execute_with_fallback(db, olt, "get_onus", "get_onus_on_port", frame=frame, slot=slot, port=port)

    def get_signal(self, frame, slot, port, onu_id, olt: OLT | None = None, db=None):
        return _execute_with_fallback(db, olt, "get_signal", "get_onu_signal", frame=frame, slot=slot, port=port, onu_id=onu_id)

    def get_autofind(self, olt: OLT | None = None, db=None):
        return _execute_with_fallback(db, olt, "get_autofind", "get_autofind_onus")

    def get_traffic(self, frame, slot, port, onu_id, olt: OLT | None = None, db=None):
        return _execute_with_fallback(db, olt, "get_traffic", "get_onu_traffic", frame=frame, slot=slot, port=port, onu_id=onu_id)

    def get_ports(self, frame, slot, port, onu_id, olt: OLT | None = None, db=None):
        return _execute_with_fallback(db, olt, "get_ports", "get_onu_ports", frame=frame, slot=slot, port=port, onu_id=onu_id)

    def get_detail(self, frame, slot, port, onu_id, olt: OLT | None = None, db=None):
        return _execute_with_fallback(db, olt, "get_detail", "get_onu_detail", frame=frame, slot=slot, port=port, onu_id=onu_id)

class AlarmService:
    def get_active_alarms(self, olt: OLT | None = None, db=None):
        return _execute_with_fallback(db, olt, "get_alarms", "get_active_alarms")

olt_service = OLTService()
onu_service = ONUService()
alarm_service = AlarmService()
