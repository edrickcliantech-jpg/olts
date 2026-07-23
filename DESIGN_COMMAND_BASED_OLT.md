# Design: Command-Based OLT System

## Overview

Replace the hardcoded driver architecture (`drivers/huawei.py`) with a database-driven command system. This allows adding new OLT vendors/models via UI configuration — no code changes required.

**Future Vision**: AI auto-configuration (Phase 2) — AI tests commands, learns output format, auto-discovers devices, auto-provisions services.

---

## Current State (What Exists)

### Database
```
OLT Model (models.py:113):
  - id, name, ip_address, port, username, password
  - driver (string: "huawei") ← just a label, not functional
  - model, vendor, protocol, status, last_seen
```

### Drivers
```
drivers/
  base.py        ← Abstract: connect(), ping(), get_info(), get_boards(), get_onus(), execute_command()
  huawei.py      ← Hardcoded: sends "display version", "display board 0", parses Huawei output
```

### Problem
- Only works with Huawei MA5800-T16
- Adding VSOL = writing new Python file
- Commands hardcoded, can't change without code deploy
- No way for admins to configure commands

---

## Target State (What We're Building)

### New Database Tables

```sql
-- Vendor definitions
CREATE TABLE olt_vendors (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,        -- "Huawei", "VSOL", "ZTE"
  description TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

-- OLT models per vendor
CREATE TABLE olt_models (
  id SERIAL PRIMARY KEY,
  vendor_id INTEGER REFERENCES olt_vendors(id),
  name VARCHAR(100) NOT NULL,               -- "MA5800-T16", "V2802G"
  firmware_version VARCHAR(50),
  description TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(vendor_id, name)
);

-- Command definitions (THE CORE)
CREATE TABLE olt_commands (
  id SERIAL PRIMARY KEY,
  model_id INTEGER REFERENCES olt_models(id),
  command_type VARCHAR(50) NOT NULL,        -- "get_version", "get_boards", "get_onus", "get_health"
  command TEXT NOT NULL,                     -- "display version", "show ont info"
  parse_method VARCHAR(50) NOT NULL,        -- "regex", "table", "json", "ai"
  parse_pattern TEXT,                        -- regex pattern or JSON schema
  description TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(model_id, command_type)
);

-- Command test results (for AI learning)
CREATE TABLE olt_command_tests (
  id SERIAL PRIMARY KEY,
  command_id INTEGER REFERENCES olt_commands(id),
  olt_id INTEGER REFERENCES olts(id),
  raw_output TEXT,                           -- actual output from OLT
  parsed_output JSONB,                       -- parsed result
  success BOOLEAN,
  error_message TEXT,
  tested_at TIMESTAMP DEFAULT NOW()
);
```

### Updated OLT Model

```sql
-- Add to olts table
ALTER TABLE olts ADD COLUMN model_id INTEGER REFERENCES olt_models(id);
-- Keep existing fields, but 'driver' becomes redundant
```

### API Endpoints

```
GET    /admin/vendors              - List all vendors
POST   /admin/vendors              - Create vendor
GET    /admin/vendors/:id/models   - List models for vendor
POST   /admin/vendors/:id/models   - Create model
GET    /admin/models/:id/commands  - List commands for model
POST   /admin/models/:id/commands  - Add command to model
PUT    /admin/commands/:id         - Update command
DELETE /admin/commands/:id         - Delete command
POST   /admin/commands/:id/test    - Test command against live OLT
```

### Generic Executor (Replaces Drivers)

```python
# services/command_executor.py

class CommandExecutor:
    """Generic OLT command executor - reads commands from database"""
    
    def __init__(self, olt: OLT):
        self.olt = olt
        self.ssh = ssh_manager.get_connection(olt)
    
    def execute(self, command_type: str) -> dict:
        # 1. Get command from database
        cmd = db.query(OLTCommand).filter_by(
            model_id=self.olt.model_id,
            command_type=command_type,
            is_active=True
        ).first()
        
        # 2. Execute via SSH
        raw_output = self.ssh.execute(cmd.command)
        
        # 3. Parse based on parse_method
        if cmd.parse_method == "regex":
            return self._parse_regex(raw_output, cmd.parse_pattern)
        elif cmd.parse_method == "table":
            return self._parse_table(raw_output, cmd.parse_pattern)
        elif cmd.parse_method == "ai":
            return self._parse_with_ai(raw_output, cmd)
        
    def _parse_regex(self, output, pattern):
        # Apply regex pattern, return structured data
        pass
    
    def _parse_table(self, output, columns):
        # Parse tabular output (common in CLI)
        pass
    
    def _parse_with_ai(self, output, cmd):
        # Phase 2: AI-based parsing
        pass
```

### Frontend: Command Management UI

```
Settings → OLT Configuration
├── Vendors tab
│   ├── List: Huawei, VSOL, ZTE, ...
│   └── Add Vendor button
├── Models tab (per vendor)
│   ├── List: MA5800-T16, V2802G, ...
│   └── Add Model button
└── Commands tab (per model)
    ├── List: get_version, get_boards, get_onus, ...
    ├── Each shows: command, parse_method, status
    ├── Test button → runs against live OLT, shows result
    └── Add Command button
```

---

## Task Delegation

### Lead AI (opencode) — Backend Tasks

| # | Task | Files to Create/Modify |
|---|------|------------------------|
| 1 | Create new database models | `backend/app/db/models.py` — Add `OLTVendor`, `OLTModel`, `OLTCommand`, `OLTCommandTest` |
| 2 | Create Alembic migration | `backend/alembic/versions/` — Migration for new tables |
| 3 | Create generic command executor | `backend/app/services/command_executor.py` — New file |
| 4 | Create admin CRUD endpoints | `backend/app/api/routes/admin.py` — Add vendor/model/command endpoints |
| 5 | Update OLT service to use executor | `backend/app/services/olt_service.py` — Replace driver calls with CommandExecutor |
| 6 | Create command test endpoint | `backend/app/api/routes/admin.py` — POST /admin/commands/:id/test |
| 7 | Update OLT model to reference model_id | `backend/app/db/models.py` — Add model_id foreign key |
| 8 | Update seed script to populate default vendors/models | `backend/app/db/seed.py` — Add Huawei defaults |

### Frontend AI (Kilo) — Frontend Tasks

| # | Task | Files to Create/Modify |
|---|------|------------------------|
| 1 | Create OLT Configuration page | `frontend/src/app/(main)/settings/olt-config/page.tsx` — New page |
| 2 | Create Vendor management component | `frontend/src/components/olt/VendorList.tsx` — New component |
| 3 | Create Model management component | `frontend/src/components/olt/ModelList.tsx` — New component |
| 4 | Create Command management component | `frontend/src/components/olt/CommandList.tsx` — New component |
| 5 | Create Command test component | `frontend/src/components/olt/CommandTest.tsx` — Test button + output display |
| 6 | Add API service functions | `frontend/src/services/olt-admin.ts` — CRUD functions |
| 7 | Add route to navigation | `frontend/src/constants/navigation.ts` — Add OLT Config link |
| 8 | Update OLT Monitoring page to use model selector | `frontend/src/app/(main)/dashboard/olt/page.tsx` — Use model-based commands |

---

## Implementation Details

### Step 1: Database Models

```python
# backend/app/db/models.py — ADD these classes

class OLTVendor(Base):
    __tablename__ = "olt_vendors"
    id = Column(Integer, primary_key=True)
    name = Column(String(100), unique=True, nullable=False)
    description = Column(Text, nullable=True)
    created_at = Column(DateTime, default=func.now())
    
    models = relationship("OLTModel", back_populates="vendor")

class OLTModel(Base):
    __tablename__ = "olt_models"
    id = Column(Integer, primary_key=True)
    vendor_id = Column(Integer, ForeignKey("olt_vendors.id"), nullable=False)
    name = Column(String(100), nullable=False)
    firmware_version = Column(String(50), nullable=True)
    description = Column(Text, nullable=True)
    created_at = Column(DateTime, default=func.now())
    
    vendor = relationship("OLTVendor", back_populates="models")
    commands = relationship("OLTCommand", back_populates="model")
    __table_args__ = (UniqueConstraint('vendor_id', 'name'),)

class OLTCommand(Base):
    __tablename__ = "olt_commands"
    id = Column(Integer, primary_key=True)
    model_id = Column(Integer, ForeignKey("olt_models.id"), nullable=False)
    command_type = Column(String(50), nullable=False)  # "get_version", "get_boards", etc.
    command = Column(Text, nullable=False)               # "display version"
    parse_method = Column(String(50), nullable=False)   # "regex", "table", "ai"
    parse_pattern = Column(Text, nullable=True)          # regex or column definitions
    description = Column(Text, nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=func.now())
    
    model = relationship("OLTModel", back_populates="commands")
    tests = relationship("OLTCommandTest", back_populates="command")
    __table_args__ = (UniqueConstraint('model_id', 'command_type'),)

class OLTCommandTest(Base):
    __tablename__ = "olt_command_tests"
    id = Column(Integer, primary_key=True)
    command_id = Column(Integer, ForeignKey("olt_commands.id"), nullable=False)
    olt_id = Column(Integer, ForeignKey("olts.id"), nullable=False)
    raw_output = Column(Text, nullable=True)
    parsed_output = Column(JSON, nullable=True)
    success = Column(Boolean, default=False)
    error_message = Column(Text, nullable=True)
    tested_at = Column(DateTime, default=func.now())
    
    command = relationship("OLTCommand", back_populates="tests")
    olt = relationship("OLT")
```

### Step 2: Command Types

Standard command types to support:

```python
COMMAND_TYPES = {
    # System info
    "get_version": "Display system version/firmware info",
    "get_hostname": "Display device hostname",
    "get_uptime": "Display system uptime",
    
    # Board/slot info
    "get_boards": "List all boards/slots and their status",
    "get_board_detail": "Detailed info for specific board",
    
    # ONU/ONT management
    "get_onus": "List all registered ONU/ONT devices",
    "get_onu_detail": "Detailed info for specific ONU",
    "get_onu_status": "ONU online/offline status",
    
    # Signal/traffic
    "get_optical_info": "Optical power levels (Rx/Tx)",
    "get_traffic_stats": "Traffic statistics per port/ONU",
    "get_alarm_info": "Current active alarms",
    
    # Health
    "get_health": "System health status",
    "get_cpu_memory": "CPU and memory utilization",
    
    # Raw command
    "execute_raw": "Execute any arbitrary CLI command"
}
```

### Step 3: Parse Methods

```python
# Parse method examples

# REGEX: Extract specific values
parse_pattern = r"V\d{2}R\d{2}C\d{2}SPC\d{3}"
# Output: {"version": "V300R017C10SPC100"}

# TABLE: Parse tabular CLI output
parse_pattern = {
    "columns": ["Slot", "Board Type", "Status", "Temperature"],
    "separator": "\\s{2,}",  # 2+ spaces = column separator
    "types": ["int", "str", "str", "float"]
}
# Output: [{"Slot": 0, "Board Type": "GPFD", "Status": "Normal", "Temperature": 45.2}]

# JSON: Direct JSON output (some OLTs support this)
parse_pattern = null
# Output: parsed JSON directly

# AI: Phase 2 - let AI figure out the parsing
parse_pattern = null
# Output: AI-determined structure
```

### Step 4: Seed Data (Huawei MA5800-T16)

```python
# backend/app/db/seed.py — Add to seed_olt_data()

def seed_huawei_defaults(db):
    # Vendor
    vendor = OLTVendor(name="Huawei", description="Huawei Technologies")
    db.add(vendor)
    db.flush()
    
    # Model
    model = OLTModel(
        vendor_id=vendor.id,
        name="MA5800-T16",
        firmware_version="V300R017C10",
        description="Huawei MA5800-T16 OLT"
    )
    db.add(model)
    db.flush()
    
    # Commands
    commands = [
        OLTCommand(
            model_id=model.id,
            command_type="get_version",
            command="display version",
            parse_method="regex",
            parse_pattern=r"Product\s+version\s*:\s*(\S+)",
            description="Get firmware version"
        ),
        OLTCommand(
            model_id=model.id,
            command_type="get_boards",
            command="display board 0",
            parse_method="table",
            parse_pattern='{"columns": ["Slot", "Board Type", "Status"], "separator": "\\s{2,}"}',
            description="List all boards"
        ),
        OLTCommand(
            model_id=model.id,
            command_type="get_onus",
            command="display ont info 0 all",
            parse_method="table",
            parse_pattern='{"columns": ["ONT ID", "SN", "Name", "State", "Run Status"], "separator": "\\s{2,}"}',
            description="List all ONUs"
        ),
        OLTCommand(
            model_id=model.id,
            command_type="get_health",
            command="display cpu-usage; display memory-usage",
            parse_method="regex",
            parse_pattern='CPU Usage\\s*:\\s*(\\d+)%; Memory Usage\\s*:\\s*(\\d+)%',
            description="Get CPU and memory usage"
        ),
        OLTCommand(
            model_id=model.id,
            command_type="execute_raw",
            command="{command}",  # Placeholder - replaced with user input
            parse_method="raw",
            parse_pattern=None,
            description="Execute arbitrary CLI command"
        ),
    ]
    
    for cmd in commands:
        db.add(cmd)
    
    db.commit()
```

### Step 5: Command Executor

```python
# backend/app/services/command_executor.py

import re
from sqlalchemy.orm import Session
from app.db.models import OLT, OLTCommand
from app.core.ssh_manager import ssh_manager

class CommandExecutor:
    """Execute OLT commands from database configuration"""
    
    def __init__(self, db: Session, olt: OLT):
        self.db = db
        self.olt = olt
        self.connection = None
    
    def connect(self):
        """Establish SSH connection to OLT"""
        self.connection = ssh_manager.get_connection(self.olt)
        return self.connection is not None
    
    def execute(self, command_type: str, **kwargs) -> dict:
        """
        Execute a command by type.
        
        Args:
            command_type: e.g., "get_version", "get_boards", "execute_raw"
            **kwargs: Additional params (e.g., command="display vlan 100" for execute_raw)
        
        Returns:
            dict: {"success": bool, "data": any, "error": str|None}
        """
        if not self.connection:
            if not self.connect():
                return {"success": False, "data": None, "error": "Failed to connect to OLT"}
        
        # Get command from database
        cmd = self.db.query(OLTCommand).filter(
            OLTCommand.model_id == self.olt.model_id,
            OLTCommand.command_type == command_type,
            OLTCommand.is_active == True
        ).first()
        
        if not cmd:
            return {"success": False, "data": None, "error": f"Command '{command_type}' not configured for this model"}
        
        # Build actual command
        actual_command = cmd.command
        if command_type == "execute_raw" and "command" in kwargs:
            actual_command = kwargs["command"]
        elif "{command}" in actual_command:
            actual_command = actual_command.replace("{command}", kwargs.get("command", ""))
        
        # Execute via SSH
        try:
            raw_output = self.connection.execute(actual_command)
        except Exception as e:
            return {"success": False, "data": None, "error": f"SSH execution failed: {str(e)}"}
        
        # Parse output
        parsed = self._parse_output(raw_output, cmd)
        
        return {
            "success": True,
            "data": parsed,
            "raw_output": raw_output,
            "command_used": actual_command
        }
    
    def _parse_output(self, raw_output: str, cmd: OLTCommand) -> any:
        """Parse raw output based on parse_method"""
        
        if cmd.parse_method == "regex":
            return self._parse_regex(raw_output, cmd.parse_pattern)
        elif cmd.parse_method == "table":
            return self._parse_table(raw_output, cmd.parse_pattern)
        elif cmd.parse_method == "json":
            try:
                import json
                return json.loads(raw_output)
            except:
                return {"raw": raw_output}
        elif cmd.parse_method == "raw":
            return {"raw": raw_output}
        else:
            return {"raw": raw_output}
    
    def _parse_regex(self, output: str, pattern: str) -> dict:
        """Parse with regex"""
        try:
            match = re.search(pattern, output, re.MULTILINE)
            if match:
                if match.groups():
                    return {"value": match.group(1)}
                return {"value": match.group(0)}
            return {"value": None}
        except Exception as e:
            return {"error": f"Regex error: {str(e)}"}
    
    def _parse_table(self, output: str, pattern: str) -> list:
        """Parse tabular CLI output"""
        try:
            import json
            config = json.loads(pattern)
            columns = config.get("columns", [])
            separator = config.get("separator", r"\s{2,}")
            
            lines = output.strip().split("\n")
            results = []
            
            for line in lines:
                # Skip header/separator lines
                if line.strip().startswith("---") or line.strip().startswith("="):
                    continue
                if not line.strip():
                    continue
                
                # Split by separator
                parts = re.split(separator, line.strip())
                if len(parts) >= len(columns):
                    row = {}
                    for i, col in enumerate(columns):
                        row[col] = parts[i].strip()
                    results.append(row)
            
            return results
        except Exception as e:
            return [{"error": f"Table parse error: {str(e)}", "raw": output}]

# Convenience function
def execute_olt_command(db: Session, olt_id: int, command_type: str, **kwargs) -> dict:
    """Execute command on OLT by ID"""
    olt = db.query(OLT).filter(OLT.id == olt_id).first()
    if not olt:
        return {"success": False, "data": None, "error": "OLT not found"}
    
    executor = CommandExecutor(db, olt)
    return executor.execute(command_type, **kwargs)
```

### Step 6: Admin Endpoints

```python
# backend/app/api/routes/admin.py — Add these endpoints

@router.get("/vendors")
def list_vendors(db: Session = Depends(get_db), user = Depends(require_permission("manage_olt"))):
    return db.query(OLTVendor).all()

@router.post("/vendors")
def create_vendor(name: str, description: str = None, db = Depends(get_db), user = Depends(require_permission("manage_olt"))):
    vendor = OLTVendor(name=name, description=description)
    db.add(vendor)
    db.commit()
    return vendor

@router.get("/vendors/{vendor_id}/models")
def list_models(vendor_id: int, db = Depends(get_db), user = Depends(require_permission("manage_olt"))):
    return db.query(OLTModel).filter(OLTModel.vendor_id == vendor_id).all()

@router.post("/vendors/{vendor_id}/models")
def create_model(vendor_id: int, name: str, firmware_version: str = None, db = Depends(get_db), user = Depends(require_permission("manage_olt"))):
    model = OLTModel(vendor_id=vendor_id, name=name, firmware_version=firmware_version)
    db.add(model)
    db.commit()
    return model

@router.get("/models/{model_id}/commands")
def list_commands(model_id: int, db = Depends(get_db), user = Depends(require_permission("manage_olt"))):
    return db.query(OLTCommand).filter(OLTCommand.model_id == model_id).all()

@router.post("/models/{model_id}/commands")
def create_command(model_id: int, command_type: str, command: str, parse_method: str, parse_pattern: str = None, db = Depends(get_db), user = Depends(require_permission("manage_olt"))):
    cmd = OLTCommand(
        model_id=model_id,
        command_type=command_type,
        command=command,
        parse_method=parse_method,
        parse_pattern=parse_pattern
    )
    db.add(cmd)
    db.commit()
    return cmd

@router.post("/commands/{command_id}/test")
def test_command(command_id: int, olt_id: int, db = Depends(get_db), user = Depends(require_permission("manage_olt"))):
    """Test a command against a live OLT"""
    cmd = db.query(OLTCommand).filter(OLTCommand.id == command_id).first()
    olt = db.query(OLT).filter(OLT.id == olt_id).first()
    
    if not cmd or not olt:
        raise HTTPException(404, "Command or OLT not found")
    
    executor = CommandExecutor(db, olt)
    result = executor.execute(cmd.command_type)
    
    # Save test result
    test = OLTCommandTest(
        command_id=command_id,
        olt_id=olt_id,
        raw_output=result.get("raw_output"),
        parsed_output=result.get("data"),
        success=result.get("success", False),
        error_message=result.get("error")
    )
    db.add(test)
    db.commit()
    
    return result
```

---

## Migration Strategy

### Phase 1: Coexistence (Implement Now)
- Keep existing `huawei.py` driver as fallback
- New `CommandExecutor` reads from database
- If no command found in DB, fall back to driver
- Gradually populate DB with commands

### Phase 2: Complete Migration (Future)
- Remove `drivers/huawei.py`
- All commands come from database
- Driver field in OLT model becomes redundant

### Phase 3: AI Integration (Future)
- AI tests commands against live OLTs
- AI learns output format from raw responses
- AI auto-generates parse patterns
- AI suggests optimal commands for new models

---

## Why Database-Driven Is Better

| Aspect | Driver (Old) | Database (New) |
|--------|--------------|----------------|
| Add new OLT vendor | Write Python code | Add rows in database |
| Change command | Modify code + restart | Edit in UI, no restart |
| Admin control | Requires developer | Self-service via UI |
| Firmware differences | New driver version | New command variant |
| AI integration | Hard to automate | Natural fit — AI reads/writes DB |
| Multi-vendor support | 1 file per vendor | Unlimited vendors, zero code |
| Testing | Manual | AI can auto-test commands |

**Bottom line**: Database-driven = flexible, maintainable, AI-ready.

## AI Verification (How to Test the System)

After implementation, you can use AI to verify everything works:

### Step 1: Check Database Seeding
```sql
-- AI can run this to verify Huawei commands were seeded
SELECT v.name as vendor, m.name as model, c.command_type, c.command 
FROM olt_vendors v
JOIN olt_models m ON m.vendor_id = v.id
JOIN olt_commands c ON c.model_id = m.id;
```

### Step 2: Test Commands via API
```bash
# AI can call these endpoints to verify
GET /admin/vendors          # Should return Huawei
GET /admin/vendors/1/models # Should return MA5800-T16
GET /admin/models/1/commands # Should return 6 commands
POST /admin/commands/1/test # Test get_version against live OLT
```

### Step 3: AI Auto-Test Flow
```
AI reads olt_commands table
  → For each command:
    → Calls POST /admin/commands/:id/test with olt_id
    → Checks if success=true
    → Logs results to olt_command_tests table
  → Reports: "All commands working" or "3 commands failed"
```

### Step 4: AI Can Auto-Configure New OLTs
```
AI discovers new OLT vendor (e.g., VSOL)
  → Creates OLTVendor record
  → Creates OLTModel record
  → Tests common commands via SSH
  → Learns output format
  → Creates OLTCommand records
  → Verifies all commands work
  → Result: VSOL fully configured, zero manual work
```

### Verification Checklist for AI
- [ ] `olt_vendors` table has Huawei
- [ ] `olt_models` table has MA5800-T16
- [ ] `olt_commands` table has 6 commands
- [ ] Each command has correct `parse_method`
- [ ] Test endpoint returns success for each command
- [ ] `olt_command_tests` table has test results

---

## Success Criteria

1. ✅ Can add new OLT vendor via UI (no code changes)
2. ✅ Can add new commands via UI
3. ✅ Can test commands against live OLT
4. ✅ Commands are stored in database
5. ✅ Generic executor works for all vendors
6. ✅ Existing Huawei OLT continues to work
7. ✅ Ready for AI integration (Phase 2)

## After Verification: Remove Legacy Drivers

Once AI confirms all commands work via database:

1. Delete `backend/app/drivers/` folder
2. Simplify `olt_service.py` — remove driver fallback
3. Remove `vendor` field from OLT model (replaced by `model_id`)
4. System is now 100% database-driven

**Do not remove drivers until AI verifies database commands work correctly.**

---

## Files to Create/Modify

### Backend (Lead AI)
| File | Action | Description |
|------|--------|-------------|
| `backend/app/db/models.py` | Modify | Add OLTVendor, OLTModel, OLTCommand, OLTCommandTest |
| `backend/alembic/versions/XXXX_add_olt_command_tables.py` | Create | Migration for new tables |
| `backend/app/services/command_executor.py` | Create | Generic command executor |
| `backend/app/api/routes/admin.py` | Modify | Add vendor/model/command CRUD endpoints |
| `backend/app/services/olt_service.py` | Modify | Use CommandExecutor as primary, driver as fallback |
| `backend/app/db/seed.py` | Modify | Seed default Huawei commands |

### Frontend (Kilo)
| File | Action | Description |
|------|--------|-------------|
| `frontend/src/app/(main)/settings/olt-config/page.tsx` | Create | OLT Configuration page |
| `frontend/src/components/olt/VendorList.tsx` | Create | Vendor management |
| `frontend/src/components/olt/ModelList.tsx` | Create | Model management |
| `frontend/src/components/olt/CommandList.tsx` | Create | Command management |
| `frontend/src/components/olt/CommandTest.tsx` | Create | Test command UI |
| `frontend/src/services/olt-admin.ts` | Create | API service functions |
| `frontend/src/constants/navigation.ts` | Modify | Add OLT Config to settings |

---

## Notes for AI Agents

### Lead AI (opencode)
- Focus on backend: models, migration, executor, endpoints
- Ensure backward compatibility with existing Huawei driver
- Use existing `require_permission("manage_olt")` for new endpoints
- Follow existing code patterns in `admin.py` and `models.py`

### Frontend AI (Kilo)
- Focus on UI: settings page, CRUD components
- Use existing UI components (Card, Button, Modal, etc.)
- Follow existing patterns in `settings/authorization/page.tsx`
- Add proper loading/error states
- Use Tailwind for styling

### Communication
- Use `coordinate.txt` for task updates
- Check for file conflicts before editing
- Both should verify changes work together
