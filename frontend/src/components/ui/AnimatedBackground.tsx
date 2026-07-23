"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { useTheme } from "next-themes";

function generateTermSession(): string[] {
  const r = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;
  const dbm = () => (Math.random() * 14 + 15).toFixed(1);
  const slot = () => r(1, 8);
  const ont = () => r(1, 16);
  const ip = () => `${r(1, 223)}.${r(0, 255)}.${r(0, 255)}.${r(1, 254)}`;
  const ms = () => (Math.random() * 38 + 3).toFixed(1);
  const f = () => (Math.random() * 4 + 0.5).toFixed(1);

  const cmds: (() => string[])[] = [
    () => {
      const s = slot();
      const c = r(1, 3);
      return [`> show interface gpon 0/1/${s}`, ...Array.from({ length: c }, () => {
        const o = ont();
        return `ONT[${o}]: Optical Power: -${dbm()} dBm    Status: ${Math.random() > 0.25 ? "Online" : "Offline"}`;
      })];
    },
    () => Math.random() > 0.4
      ? ["> show alarm history", "No active alarms found"]
      : ["> show alarm history", `Alarm: LOS on PON 0/1/${slot()} — ONT[${ont()}]`, `Alarm: Low power — ONT[${ont()}] (-${dbm()} dBm)`],
    () => {
      const addr = ip();
      const c = r(1, 2);
      return [`> ping ${addr}`, ...Array.from({ length: c }, (_, i) =>
        `64 bytes from ${addr}: icmp_seq=${i + 1} ttl=${r(64, 128)} time=${ms()}ms`)];
    },
    () => {
      const s = slot();
      const o = ont();
      const ok = Math.random() > 0.3;
      return ["> config terminal", `(config)# interface gpon 0/1/${s}`, `(config-if)# ont ${o} activate`,
        ok ? `Success: ONT[${o}] activated — Rx Power: -${dbm()} dBm` : `Error: ONT[${o}] not responding — check fiber`];
    },
    () => {
      const o = ont();
      return [`> show ont status ${o}`, `ONT[${o}]: State: ${["Online", "Offline", "Standby"][r(0, 2)]} | Uptime: ${r(0, 30)}d ${r(0, 23)}h`];
    },
    () => [`> show system uptime`, `System uptime: ${r(10, 200)} days, ${r(0, 23)} hours, ${r(0, 59)} minutes`],
    () => {
      const o = ont();
      return [`> show ont optical-info ${o}`,
        `ONT[${o}]: Rx: -${dbm()} dBm | Tx: ${f()} dBm | Temp: ${r(38, 55)}°C | Voltage: ${(3 + Math.random()).toFixed(2)}V`];
    },
    () => {
      const s = slot();
      const o = ont();
      return [`> show ont signal-strength ${o}`, `ONT[${o}] on GPON 0/1/${s}: Signal: -${dbm()} dBm (threshold: -28 dBm)`];
    },
    () => [`> show version`, `OLT-${r(3, 8)}.${r(0, 9)}.${r(0, 99)} — Hardware Rev ${String.fromCharCode(65 + r(0, 4))}  Serial: OLT-${r(100000, 999999)}`],
    () => [`> show temperature`, `Chassis temp: ${r(42, 60)}°C (normal range: -5 to 65°C) | Fan ${r(1, 4)}: ${r(3000, 7000)} RPM`],
    () => [`> clear alarm all`, `Alarms cleared: ${r(0, 5)} active, ${r(1, 20)} historical`],
    () => {
      const o = ont();
      return [`> reboot ont ${o}`, `Initiating reboot of ONT[${o}]...`, `Success: ONT[${o}] reboot initiated — estimated downtime: ~${r(30, 90)}s`];
    },
    () => {
      const addr = ip();
      return [`> traceroute ${addr}`,
        `  1  10.0.1.1        1.2 ms`,
        `  2  10.0.0.1        3.5 ms`,
        `  3  ${addr}          ${ms()} ms`];
    },
    () => {
      const s = slot();
      const o = ont();
      return [`> show running-config interface gpon 0/1/${s}`,
        `interface GPON 0/1/${s}`,
        `  ont ${o} description "Subscriber-${String.fromCharCode(65 + r(0, 25))}${r(100, 999)}"`,
        `  ont ${o} vlan ${r(100, 500)}`,
        `  ont ${o} bandwidth ${r(50, 1000)} Mbps`];
    },
  ];

  const lines: string[] = [];
  const count = r(3, 5);
  const picked = new Set<number>();
  for (let i = 0; i < count; i++) {
    let idx = r(0, cmds.length - 1);
    while (picked.has(idx)) idx = r(0, cmds.length - 1);
    picked.add(idx);
    lines.push(...cmds[idx]());
    if (Math.random() > 0.5) lines.push("");
  }
  return lines;
}

export function AnimatedBackground() {
  const { theme, resolvedTheme } = useTheme();
  const [mounted] = useState(() => typeof window !== "undefined");
  const isSystem = mounted && theme === "system";

  const bgColor = !mounted
    ? "transparent"
    : isSystem
      ? "#f0f2f5"
      : resolvedTheme === "dark"
        ? "#0f1115"
        : "#f0f2f5";

  const [termLines, setTermLines] = useState(() => generateTermSession());
  const [termCount, setTermCount] = useState(0);
  const [termCycle, setTermCycle] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setTermCount((prev) => {
        if (prev >= termLines.length) {
          setTermLines(generateTermSession());
          setTermCycle((c) => c + 1);
          return 0;
        }
        return prev + 1;
      });
    }, 320);
    return () => clearInterval(interval);
  }, [termLines.length]);

  return (
    <>
      <div
        suppressHydrationWarning
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          animation: "fadeIn 1.2s ease-out forwards",
          background: bgColor,
          transition: "background 1.5s ease",
        }}>
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: isSystem ? 1 : 0 }}
          transition={{ duration: 1.5, ease: "easeInOut" }}
          className="pointer-events-none absolute inset-0"
          style={{
            clipPath: "polygon(0 0, 100% 0, 0 100%)",
            background: "#0f1115",
          }}
        >
          <div
            className="absolute inset-0 opacity-[0.06]"
            style={{
              backgroundImage: "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.6) 1px, transparent 0)",
              backgroundSize: "24px 24px",
            }}
          />
        </motion.div>
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[var(--primary)]/2 to-transparent" />

        <motion.div
          animate={{ scale: [1, 1.12, 1], opacity: [0.35, 0.55, 0.35] }}
          transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
          className="absolute left-1/2 top-1/4 -translate-x-1/2 -translate-y-1/2 h-[500px] w-[500px] rounded-full bg-[var(--primary)]/10 blur-3xl"
        />
        <motion.div
          animate={{ scale: [1, 1.08, 1], opacity: [0.2, 0.4, 0.2] }}
          transition={{ duration: 10, repeat: Infinity, ease: "easeInOut", delay: 1.5 }}
          className="absolute left-1/3 top-2/3 -translate-x-1/2 -translate-y-1/2 h-[350px] w-[350px] rounded-full bg-[var(--primary)]/8 blur-3xl"
        />
        <motion.div
          animate={{ scale: [1, 1.15, 1], opacity: [0.15, 0.3, 0.15] }}
          transition={{ duration: 12, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
          className="absolute right-1/4 top-1/3 h-[400px] w-[400px] rounded-full bg-purple-500/5 blur-3xl"
        />

        <div className="absolute inset-0 pointer-events-none flex items-center justify-center overflow-hidden">
          <motion.div
            animate={{ opacity: [0.04, 0.25, 0.08, 0.2, 0.04] }}
            transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
            className="absolute w-[200vw] h-[1.5px]"
            style={{
              background: "linear-gradient(90deg, transparent 30%, var(--primary) 50%, transparent 70%)",
              filter: "blur(2px)",
              boxShadow: "0 0 12px var(--primary), 0 0 40px var(--primary)",
              rotate: "42deg",
            }}
          />
          <motion.div
            animate={{ opacity: [0.03, 0.18, 0.06, 0.22, 0.03] }}
            transition={{ duration: 5, repeat: Infinity, ease: "easeInOut", delay: 0.8 }}
            className="absolute w-[200vw] h-[1.5px]"
            style={{
              background: "linear-gradient(90deg, transparent 30%, var(--primary) 50%, transparent 70%)",
              filter: "blur(2px)",
              boxShadow: "0 0 12px var(--primary), 0 0 40px var(--primary)",
              rotate: "-42deg",
            }}
          />
          <motion.div
            animate={{ scale: [0.8, 1.4, 0.8], opacity: [0.1, 0.5, 0.1] }}
            transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut" }}
            className="absolute w-2 h-2 rounded-full"
            style={{
              background: "var(--primary)",
              boxShadow: "0 0 15px var(--primary), 0 0 50px var(--primary)",
            }}
          />
        </div>

        <div className="absolute inset-0 pointer-events-none font-mono text-[11px] leading-relaxed opacity-25 dark:opacity-35" style={{ width: "340px", top: "144px", left: "auto", right: "15%" }}>
          <div key={termCycle}>
            {termLines.slice(0, termCount).map((line, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.3, ease: "easeOut" }}
                className={line.startsWith(">") || line.startsWith("(")
                  ? "text-emerald-400/80"
                  : line.startsWith("Success")
                  ? "text-emerald-400/60"
                  : "text-[var(--foreground)]/45"
                }
              >
                {line.startsWith(">") ? <span className="text-emerald-400/90">$ </span> : null}
                {line}
              </motion.div>
            ))}
            <motion.span
              key={`cursor-${termCycle}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: [0, 1, 0] }}
              transition={{ duration: 1, repeat: Infinity }}
              className="inline-block w-[5px] h-3.5 bg-emerald-400/70 ml-[1px] align-middle"
            />
          </div>
        </div>

        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <svg className="w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none" fill="none">
            {(() => {
              const gx = 20, gy = 50, gr = 17, fg = "var(--foreground)", pr = "var(--primary)";
              const dots: [number, number][] = [[20,50],[10,42],[28,45],[15,55],[25,52],[8,50],[32,50],[18,38],[22,58],[12,48],[28,55],[7,44],[33,54],[20,36],[14,60]];
              const arcs: [number, number][] = [[0,1],[0,2],[0,3],[0,4],[1,5],[2,6],[3,7],[4,8],[1,9],[2,10],[5,11],[6,12],[7,13],[8,14],[9,3],[10,4],[11,0],[12,0],[13,1],[14,2]];
              return (
                <>
                  <circle cx={gx} cy={gy} r={gr} stroke={fg} strokeWidth="0.12" opacity="0.15" />
                  {[0,8,16].map(i=><ellipse key={`lat${i}`} cx={gx} cy={gy-8+i} rx={Math.max(0, gr*Math.cos(i*0.17))} ry="2.5" stroke={fg} strokeWidth="0.06" opacity="0.08" />)}
                  {[-8,0,8].map(i=><ellipse key={`lon${i}`} cx={gx+i} cy={gy} rx="2.5" ry={Math.max(0, gr*Math.cos(i*0.1))} stroke={fg} strokeWidth="0.06" opacity="0.08" />)}
                  {arcs.map(([a,b],i)=>{
                    const p1=dots[a],p2=dots[b],mx=(p1[0]+p2[0])/2,my=(p1[1]+p2[1])/2,dx=mx-gx,dy=my-gy,cx=gx+dx*1.4,cy=gy+dy*1.4;
                    return <motion.path key={`a${i}`} d={`M${p1[0]} ${p1[1]} Q${cx} ${cy} ${p2[0]} ${p2[1]}`} stroke={pr} strokeWidth="0.07" fill="none"
                      initial={{ opacity: 0 }} animate={{ opacity: [0.04, 0.2, 0.04] }}
                      transition={{ duration: 3.5, repeat: Infinity, ease: "easeInOut", delay: i * 0.25 }}
                    />;
                  })}
                  {dots.map(([x,y],i)=>(
                    <motion.circle key={`gd${i}`} cx={x} cy={y} r={i===0?0.6:0.4} fill={fg}
                      initial={{ opacity: 0.1, r: i===0?0.6:0.4 }}
                      animate={{ opacity: [0.1, 0.5, 0.1], r: i===0?[0.6,0.9,0.6]:[0.4,0.6,0.4] }}
                      transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut", delay: i * 0.3 }}
                    />
                  ))}
                  {dots.map(([x,y],i)=>(
                    <motion.circle key={`gg${i}`} cx={x} cy={y} r={i===0?1.8:1.2} stroke={pr} strokeWidth="0.04" fill="none"
                      initial={{ opacity: 0, r: i===0?1.8:1.2 }}
                      animate={{ opacity: [0, 0.35, 0], r: i===0?[1.8,2.8,1.8]:[1.2,2,1.2] }}
                      transition={{ duration: 3, repeat: Infinity, ease: "easeInOut", delay: i * 0.3 }}
                    />
                  ))}
                </>
              );
            })()}
          </svg>
        </div>

        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <svg className="w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none" fill="none">
            {[[70,75,55,60],[70,75,85,65],[70,75,75,85],[70,75,60,80],[70,75,92,78],[70,75,68,65],[70,75,82,90],[55,60,68,65],[85,65,92,78],[75,85,82,90],[60,80,68,65],[68,65,85,65]].map(([x1,y1,x2,y2],i)=>(
              <motion.line key={`l${i}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--foreground)" strokeWidth="0.18"
                initial={{ opacity: 0 }} animate={{ opacity: [0.12, 0.45, 0.12] }}
                transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut", delay: i * 0.2 }}
              />
            ))}
            {[[70,75,1.4],[55,60,0.9],[85,65,0.9],[75,85,0.9],[60,80,0.8],[92,78,0.8],[68,65,0.7],[82,90,0.7]].map(([x,y,r],i)=>(
              <motion.g key={`n${i}`}
                animate={{ y: [0, -1.5, 0, 1, 0] }}
                transition={{ duration: 5, repeat: Infinity, ease: "easeInOut", delay: i * 0.4 }}
              >
                <motion.circle cx={x} cy={y} r={r} fill="var(--foreground)"
                  initial={{ opacity: 0.15, r }}
                  animate={{ opacity: [0.15, 0.7, 0.15], r: [r, r*1.3, r] }}
                  transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut", delay: i * 0.35 }}
                />
                <motion.circle cx={x} cy={y} r={r*2.5} stroke="var(--primary)" strokeWidth="0.08"
                  initial={{ opacity: 0, r: r*2.5 }}
                  animate={{ opacity: [0, 0.5, 0], r: [r*2.5, r*3.5, r*2.5] }}
                  transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut", delay: i * 0.35 }}
                />
              </motion.g>
            ))}
          </svg>
        </div>

        <div
          className="absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage: `radial-gradient(circle at 1px 1px, var(--foreground) 1px, transparent 0)`,
            backgroundSize: "24px 24px",
          }}
        />
      </div>
    </>
  );
}
