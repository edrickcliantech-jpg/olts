import sys
import os

# Add project root to path
sys.path.append(os.getcwd())

from app.core.ssh_manager import ssh_manager
from app.drivers.huawei.driver import HuaweiOLTDriver

def check_live_olt():
    print("--- Starting Live OLT Connectivity Check ---")
    try:
        driver = HuaweiOLTDriver()
        print("[1/2] Attempting SSH Login and 'display version'...")
        info = driver.get_system_info()
        
        if info:
            print(f"SUCCESS: Connected to OLT.")
            print(f"Product: {info.get('product', 'Unknown')}")
            print(f"Version: {info.get('version', 'Unknown')}")
        else:
            print("FAILED: Connected but received no data.")
            
        print("\n[2/2] Testing Health Metrics (CPU/Mem/Temp)...")
        health = driver.get_system_health()
        print(f"Health Data: {health}")
        
        print("\n--- Check Completed Successfully ---")
        
    except Exception as e:
        print(f"\nCRITICAL ERROR: Could not connect to OLT.")
        print(f"Error Details: {str(e)}")
        print("\nPlease check:")
        print("1. OLT_USERNAME and OLT_PASSWORD in .env")
        print("2. OLT SSH port (22) is open and not blocked by a firewall.")
        print("3. OLT allows SSH connections from this machine.")

if __name__ == "__main__":
    check_live_olt()
