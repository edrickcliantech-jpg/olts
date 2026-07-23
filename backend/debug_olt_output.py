import sys
import os
sys.path.append(os.getcwd())
from app.core.ssh_manager import ssh_manager

def debug_raw_outputs():
    commands = [
        "display version",
        "display cpu-usage",
        "display mem 0/6",
        "display temperature 0/6"
    ]
    print("--- RAW OUTPUT DEBUGGING ---")
    for cmd in commands:
        print(f"\nCOMMAND: {cmd}")
        output = ssh_manager.execute_command(cmd)
        print(f"RAW RESULT:\n{repr(output)}")
        print("-" * 30)

if __name__ == "__main__":
    debug_raw_outputs()
