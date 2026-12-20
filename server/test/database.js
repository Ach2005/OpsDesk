import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { once } from 'node:events';
import { randomInt } from 'node:crypto';
import { createInterface } from 'node:readline';
import { resolve } from 'node:path';

export async function temporaryDatabase(t) {
  const binary = 'C:/Program Files/MongoDB/Server/9.0/bin/mongod.exe';
  const directory = await mkdtemp(resolve('tmp-opsdesk-'));
  const port = randomInt(30000, 49000);
  const child = spawn(process.env.MONGOD_BINARY || (existsSync(binary) ? binary : 'mongod'),
    ['--dbpath', directory, '--bind_ip', '127.0.0.1', '--port', String(port)],
    { windowsHide: true, stdio: ['ignore', 'pipe', 'inherit'] });
  t.after(async () => {
    if (child.pid && child.exitCode === null && child.signalCode === null) {
      const closed = once(child, 'close');
      child.kill();
      await closed;
    }
    await rm(directory, { recursive: true, force: true, maxRetries: 5 });
  });
  // Only connect once this child confirms it has bound its own port.
  await new Promise((resolveReady, reject) => {
    const timer = setTimeout(() => reject(new Error('MongoDB startup timeout')), 30000);
    const lines = createInterface({ input: child.stdout });
    lines.on('line', line => {
      if (/Waiting for connections/i.test(line)) {
        clearTimeout(timer);
        resolveReady();
      }
    });
    child.once('error', reject);
    child.once('close', code => {
      clearTimeout(timer);
      reject(new Error('Isolated mongod exited with code ' + code));
    });
  });
  return 'mongodb://127.0.0.1:' + port + '/opsdesk_test';
}
