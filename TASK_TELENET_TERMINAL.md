# Telnet Terminal Task for Kilo

## Overview
Add a telnet terminal feature to the OLT management system. When telnet auto-detect fails, user can open a terminal popup to manually login and detect the OLT vendor/model.

## Files to Create/Modify

### 1. Create: `frontend/src/components/olt/TelnetTerminal.tsx`

Create a terminal component similar to the SSH terminal. Reuse xterm.js pattern.

```tsx
interface TelnetTerminalProps {
  host: string;
  port: number;
  username: string;
  password: string;
  open: boolean;
  onClose: () => void;
  onDetect: (output: string) => void;
}
```

**Requirements:**
- Modal popup with xterm.js terminal
- Connect to WebSocket: `ws://localhost:8001/ws/telnet?host={host}&port={port}&username={username}&password={password}&token={token}`
- Stream user input to WebSocket
- Display WebSocket output in terminal
- Capture all output in a variable
- When terminal closes (user clicks X or disconnects), call `onDetect(capturedOutput)`
- Add a "Detect" button that sends `display version` or `show version` command
- Show loading state while connecting
- Handle connection errors gracefully

**UI Layout:**
```
┌─────────────────────────────────────────┐
│ Telnet Terminal - {host}          [X]   │
├─────────────────────────────────────────┤
│                                         │
│  > telnet 10.0.1.1                      │
│  Trying 10.0.1.1...                     │
│  Connected to 10.0.1.1.                 │
│  login: admin                           │
│  Password: ****                         │
│  #                                      │
│                                         │
├─────────────────────────────────────────┤
│ [Send detect command] [Close & Detect]  │
└─────────────────────────────────────────┘
```

**Buttons:**
- "Send detect command" → sends `display version` (or `show version`)
- "Close & Detect" → closes terminal, passes captured output to parent

### 2. Modify: `frontend/src/components/olt/OltList.tsx`

Add "Open Terminal" button when telnet auto-detect fails.

**Changes:**
1. Import `TelnetTerminal` component
2. Add state: `showTelnetTerminal: boolean`
3. Add state: `telnetOutput: string | null`
4. When telnet detect fails, show "Open Terminal" button
5. When "Open Terminal" clicked → set `showTelnetTerminal = true`
6. When terminal closes → parse output → detect vendor/model
7. Auto-fill form with detected data

**UI changes in detect result section:**
```tsx
{detectResult && !detectResult.vendor && form.connection_type === "telnet" && (
  <button onClick={() => setShowTelnetTerminal(true)}>
    Open Terminal
  </button>
)}
```

**Parse function to extract vendor/model from terminal output:**
```tsx
function parseTerminalOutput(output: string) {
  const vendorPatterns = [
    { pattern: /Huawei|HUAWEI/i, vendor: "Huawei" },
    { pattern: /VSOL|Vols/i, vendor: "Vols" },
    { pattern: /ZTE|ZXA/i, vendor: "Zte" },
    { pattern: /FiberHome|FIBERHOME/i, vendor: "Fiberhome" },
  ];
  
  const modelPatterns = [
    /Product\s*:\s*(.+)/i,
    /VERSION\s*:\s*(.+)/i,
    /(MA\d+\S*)/,
    /(VSOL\d+\S*)/,
    /(ZXA\d+\S*)/,
    /(AN5\d+\S*)/,
  ];
  
  let vendor = null;
  let model = null;
  
  for (const { pattern, vendor: v } of vendorPatterns) {
    if (pattern.test(output)) {
      vendor = v;
      break;
    }
  }
  
  for (const pattern of modelPatterns) {
    const match = output.match(pattern);
    if (match) {
      model = match[1].trim();
      break;
    }
  }
  
  return { vendor, model };
}
```

### 3. Check existing SSH terminal for reference

Look at these files for the pattern:
- `frontend/src/components/terminal/` — SSH terminal component
- `frontend/src/services/terminal.ts` — WebSocket connection logic

## Backend WebSocket Format

**BACKEND IS DONE.** The WebSocket endpoint is ready at:

```
ws://localhost:8001/ws/telnet?host={host}&port={port}&username={username}&password={password}&token={token}
```

**Data format is raw bytes (not JSON):**
- User types → send raw bytes to WebSocket
- OLT responds → receive raw bytes from WebSocket

**Connection flow:**
1. Accept WebSocket
2. Connect to OLT via TCP socket
3. Receive login prompt → send to frontend
4. User types username → forwarded to OLT
5. Receive password prompt → send to frontend
6. User types password → forwarded to OLT
7. Receive CLI prompt → send to frontend
8. Bidirectional byte streaming

**Error handling:**
- Connection timeout → sends `{"type": "error", "message": "Connection timed out"}` then closes
- Connection refused → sends `{"type": "error", "message": "Connection refused"}` then closes
- Auth failed → sends `{"type": "error", "message": "Login failed"}` then closes

## Testing Checklist

- [x] Backend: TelnetTerminal class created
- [x] Backend: WebSocket endpoint `/ws/telnet` added
- [ ] Frontend: TelnetTerminal component created
- [ ] Frontend: "Open Terminal" button added to OltList
- [ ] Frontend: Parse function for vendor/model detection
- [ ] End-to-end test with real OLT

## Notes for Kilo

- Backend is DONE ✅
- Data format is **raw bytes** (not JSON) — same as SSH terminal
- Token is stored in `localStorage.getItem("auth_token")`
- Reference SSH terminal: `frontend/src/components/terminal/`
- The WebSocket path is `/ws/telnet` (NOT `/ws/terminal/{olt_id}`)
