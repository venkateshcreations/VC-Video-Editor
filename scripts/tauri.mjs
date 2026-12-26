// Project build helper.
// The Rust GNU toolchain's windres breaks when the build output path contains
// spaces ("VC-Video Editor"), so we always build into a space-free target dir.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const home = homedir();

function pickTargetDir() {
  const candidates = [
    process.env.VCVE_CARGO_TARGET_DIR,
    path.join(home, '.vcve-cargo-target'),
    path.join(tmpdir(), 'vcve-cargo-target'),
  ].filter(Boolean);
  for (const dir of candidates) {
    if (!/\s/.test(dir)) return dir;
  }
  return candidates[0];
}

const targetDir = pickTargetDir();
const env = { ...process.env, CARGO_TARGET_DIR: targetDir };

const pathKey = Object.keys(env).find((k) => k.toLowerCase() === 'path') || 'PATH';
const extra = [
  path.join(home, '.cargo', 'bin'),
  path.join(home, '.tools', 'mingw64', 'bin'),
  path.join(home, '.tools', 'ffmpeg', 'bin'),
].filter((p) => existsSync(p));
env[pathKey] = [...extra, env[pathKey] || ''].join(path.delimiter);

const cli = path.join(root, 'node_modules', '@tauri-apps', 'cli', 'tauri.js');
const args = [cli, ...process.argv.slice(2)];

console.log(`[vcve] target dir: ${targetDir}`);

const child = spawn(process.execPath, args, { cwd: root, env, stdio: 'inherit' });
child.on('exit', (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exit(code ?? 1);
});
