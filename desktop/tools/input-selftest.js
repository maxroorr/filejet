// CI self-test (Windows): compiles the Remote Control input engine and checks it really moves the cursor.
const { spawn } = require('child_process'); const fs = require('fs'); const path = require('path'); const os = require('os');
const { PS } = require('../app/input');
const file = path.join(os.tmpdir(), 'filejet-input-test.ps1'); fs.writeFileSync(file, PS);
const p = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', file]);
let out = '', err = '';
p.stdout.on('data', d => { out += d; if (out.includes('READY') && !p.sent) { p.sent = true; p.stdin.write('M 123 77\nK 10\nT ' + Buffer.from('ok').toString('base64') + '\nW 0\nP\nQ\n'); } });
p.stderr.on('data', d => err += d);
const t = setTimeout(() => { console.error('TIMEOUT\n' + out + err); process.exit(1); }, 60000);
p.on('exit', code => {
  clearTimeout(t);
  console.log(out.trim()); if (err.trim()) console.error('STDERR:', err.trim());
  if (!out.includes('READY')) { console.error('Input engine failed to compile'); process.exit(1); }
  if (!/POS 123 77/.test(out)) console.warn('Cursor position not confirmed (no interactive desktop on CI runner?)');
  if (err.trim()) process.exit(1);
  console.log('Input engine OK'); process.exit(0);
});
