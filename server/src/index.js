import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { start } from './startup.js';

dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)) });
start(process.env).catch((error) => {
  console.error("Startup failed:", error);
  process.exit(1);
});
