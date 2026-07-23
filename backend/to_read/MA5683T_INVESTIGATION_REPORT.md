# THE ULTIMATE MASTER BLUEPRINT: Smart ISP Fiber Management Platform
## Hardware Focus: Huawei MA5683T OLT (Investigation & Implementation Guide)

---

# 1. EXECUTIVE SUMMARY
Kini nga dokumento mao ang "Single Source of Truth" alang sa pag-develop sa Smart ISP Platform. Kini naglangkob sa tanang diskubre gikan sa actual hardware investigation sa host `192.168.80.88`, ang tanang CLI commands nga gi-test, ang ilang mga actual outputs, ug ang kompleto nga architectural design para sa AI-driven development.

---

# 2. FULL DEVICE AUDIT (INVESTIGATION FINDINGS)

### 2.1 Hardware Inventory (Slot Mapping)
*Investigation conducted on June 17, 2026.*

| Slot | Board Name | Status | Type | Platform Role |
| :--- | :--- | :--- | :--- | :--- |
| 0 | H805GPFD | Normal | GPON (16 Ports) | Subscriber Access |
| 1 | H805GPFD | Normal | GPON (16 Ports) | Subscriber Access |
| 6 | H802SCUN | Active | Control/Switching | System Brain |
| 8 | H801X2CS | Normal | 10GE Uplink | Backbone Connectivity |

### 2.2 Software & Firmware
- **Model:** Huawei MA5683T
- **Firmware Version:** `MA5600V800R018C00`
- **Patch:** `SPH209` (State: Running/Hot-patch)
- **Uptime:** Verified stable during investigation.

### 2.3 Network Environment (Discovered via Logs)
- **Management System:** Active integration with **SmartOLT** detected.
- **Service VLAN:** **VLAN 200** is the primary transport for internet traffic.
- **Profiles:** Standardized use of the name `smartolt` for Line and Service profiles.
- **Customer Authentication:** Primarily uses **PPPoE** (Sample account: `User-103`).

---

# 3. COMMAND & OUTPUT REFERENCE (The "Brain" for AI Parsing)
*Kini nga section nagpakita sa actual commands ug unsaon pag-parse sa ilang outputs para sa API.*

### 3.1 System Health Monitoring
**Command:** `display mem 0/6`
- **Actual Output:** `Memory occupancy: 75%`
- **AI Logic:** Capture the integer before the `%` sign.

**Command:** `display temperature 0/6`
- **Actual Output:** `The temperature of the board: 30C( 86F)`
- **AI Logic:** Extract the value before `C` for metric tracking.

**Command:** `display cpu-usage`
- **Purpose:** Monitor Control Board load.
- **AI Logic:** Map the 1min, 5min, and 15min usage into a line chart.

### 3.2 Fiber Quality (Optical)
**Command:** `display ont optical-info <frame>/<slot> <port> <ont_id>`
- **Sample Data:** `Rx Optical Power: -19.45dBm`, `Tx Optical Power: 2.12dBm`
- **AI Logic:** Store as Float. Alerts triggered if `Rx < -27dBm`.

### 3.3 Traffic Statistics (Mbps Graphs)
**Command:** `display statistics port 0/8/0`
- **Sample Data:** `Inbound octets: 12567890`, `Outbound octets: 98765432`
- **AI Logic:** 
    1. Polling Interval (T) = 60s.
    2. Formula: `((Current_Octets - Previous_Octets) * 8) / T / 1024 / 1024` = **Mbps**.

---

# 4. ADVANCED CAPABILITY CATALOG (All-In Commands)

### A. GPON Management
- `display ont info 0 0 all` - Complete inventory of connected ONUs.
- `display ont autofind all` - Detect new ONUs waiting for authorization.
- `display ont version 0/0 1` - Identify ONU brand and firmware.

### B. Service Configuration
- `display service-port all` - Maps SN -> VLAN -> GEM Port.
- `display vlan all` - List all configured virtual networks.
- `display dba-profile all` - View bandwidth limit templates.

### C. Diagnostics & Alarms
- `display alarm active all` - Real-time hardware/fiber faults.
- `display log all` - Audit trail of all user actions.

---

# 5. ARCHITECTURAL DESIGN (AI-READY BLUEPRINT)

### 5.1 Backend Driver Layer (Python/Go)
*Instruction for AI Builder:*
- Create an `AbstractOLT` class.
- Implement `HuaweiDriver(AbstractOLT)` using **Paramiko** for SSH.
- Use the **Command Reference** (Section 3) to build Regex parsers.

### 5.2 Database Schema (PostgreSQL)
- **`olt_nodes`:** `id, ip, credentials, model, firmware_version`.
- **`subscribers`:** `id, sn, name, service_vlan, pppoe_user, last_signal`.
- **`performance_metrics`:** (Timeseries) `target_id, metric_name, value, timestamp`.

### 5.3 Real-Time Monitoring Flow
1. **Background Task (Celery):** Runs every 5 mins.
2. **Action:** Loops through all OLTs -> SSH Login -> Execute Stats Commands.
3. **Data:** Parsed and saved to **InfluxDB**.
4. **WebSocket:** Pushes live Mbps updates to the Frontend.

---

# 6. PLATFORM MODULES (Functionality)

1. **Inventory Module:** Auto-syncs hardware changes (new boards, new ONUs).
2. **Signal Module:** Automated daily signal audits; generates "Dirty Fiber" reports.
3. **Provisioning Module (Zero Touch):**
    - UI: User clicks "Authorize".
    - Backend: Executes `ont add` + `service-port add` automatically.
4. **Billing Module:** API hook to disable `service-port` if payment is overdue.

---

# 7. MULTI-VENDOR STRATEGY (Scaling the ISP)
Para masabtan sa AI unsaon pag-handle sa ubang vendors:

| Vendor | Signal Command | Traffic Command |
| :--- | :--- | :--- |
| **Huawei** | `display ont optical-info` | `display statistics port` |
| **ZTE** | `show pon power` | `show interface gpon-olt` |
| **FiberHome** | `show ont optical` | `show interface uplink` |

---

# 8. ROADMAP & DEVELOPMENT PHASES

- **Phase 1 (Discovery):** SSH/SNMP Drivers and Inventory Mapping.
- **Phase 2 (Monitoring):** Dashboard with Mbps Graphs and Signal Heatmaps.
- **Phase 3 (Provisioning):** Automated ONU Authorization and VLAN Management.
- **Phase 4 (Automation):** Alarm correlation and Billing Integration.

---

# 9. PROMPT FOR AI CODE GENERATION
*Copy and paste this into an AI Chat to start coding:*

> "I am building a Fiber Management Platform for a Huawei MA5683T OLT. 
> 1. Use the **ULTIMATE MASTER BLUEPRINT** as the technical specification.
> 2. Build a Python backend using **FastAPI**.
> 3. Implement an SSH Driver using **Paramiko** to parse `display statistics` for Mbps graphing.
> 4. Design a PostgreSQL database to store ONU SN and Signal history.
> 5. Create a monitoring loop that polls CPU and Memory every 5 minutes."

---

# 10. CRITICAL LIMITATIONS & RISKS
- **SSH Concurrency:** Maximum 2-3 concurrent sessions per OLT to avoid CPU spikes.
- **Legacy Support:** Must enable `ssh-rsa` in the SSH client config.
- **Production Safety:** Always test "Write" commands on a single ONU before batching.

---
**End of Master Documentation**
