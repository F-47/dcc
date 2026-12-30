import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';

const startTimes = new Map<number, number>();

// Windows ends a server's shell together with the agent, so taskkill can't follow it to the processes it started.
// A process ID can be reused: only a process created after its parent counts as its child.
const STOP_TREES = `
$all = Get-CimInstance Win32_Process
function Stop-Tree($id, $since) {
  foreach ($child in $all | Where-Object { $_.ParentProcessId -eq $id -and $_.CreationDate -ge $since }) {
    Stop-Tree $child.ProcessId $child.CreationDate
    Stop-Process -Id $child.ProcessId -Force -ErrorAction SilentlyContinue
  }
}
foreach ($server in $env:DEVEYE_ORPHANS -split ',') {
  $id, $startedAt = $server -split ':'
  Stop-Tree ([int]$id) ([DateTimeOffset]::FromUnixTimeMilliseconds([long]$startedAt).LocalDateTime)
}`;

function stopServers(): void {
  if (startTimes.size === 0) return;

  if (process.platform === 'win32') {
    const orphans = [...startTimes].map((entry) => entry.join(':')).join(',');
    spawn('powershell.exe', ['-NoProfile', '-Command', STOP_TREES], {
      env: { ...process.env, DEVEYE_ORPHANS: orphans },
      windowsHide: true,
      stdio: 'ignore',
    });
    return;
  }

  for (const pid of startTimes.keys()) {
    try {
      process.kill(-pid, 'SIGKILL');
    } catch {
      continue;
    }
  }
}

// The input closes when the agent is gone, however it died.
createInterface({ input: process.stdin })
  .on('line', (line) => {
    const { pid, startedAt } = JSON.parse(line) as {
      pid: number;
      startedAt: number | null;
    };
    if (startedAt) startTimes.set(pid, startedAt);
    else startTimes.delete(pid);
  })
  .on('close', stopServers);
