import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { start } from './startup.js';

dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)) });
start(process.env).catch(() => {
  console.error('Startup failed. Check configuration, port and MongoDB connectivity.');
  process.exit(1);
});
