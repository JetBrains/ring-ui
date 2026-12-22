import {execSync, spawn} from 'node:child_process';

const isWindows = process.platform === 'win32';
const server = spawn(isWindows ? 'npm.cmd' : 'npm', ['run', 'serve'], {
  detached: !isWindows,
  shell: isWindows,
  stdio: 'ignore',
});

function stopServer() {
  if (server.exitCode !== null) {
    return;
  }

  if (!isWindows && server.pid) {
    try {
      process.kill(-server.pid, 'SIGTERM');
    } catch {
      // The process group can already be gone by the time the audit finishes.
    }
  }

  server.kill();
}

let isFailure = false;
try {
  execSync('npm run a11y-audit', {
    stdio: 'inherit',
  });
} catch {
  isFailure = true;
}

stopServer();
process.exit(isFailure ? 1 : 0);
