import { once } from 'node:events';
import connectDB from './config/db.js';
import { createApp } from './app.js';

export async function start(env) {
  const app = createApp(env);
  const port = Number(env.PORT ?? 5000);
  if (!env.MONGO_URI || !Number.isInteger(port) || port < 0 || port > 65535)
    throw new Error('Invalid MongoDB or port configuration');
  await connectDB(env.MONGO_URI);
  const server = app.listen(port, env.NODE_ENV === 'test' ? '127.0.0.1' : undefined);
  await once(server, 'listening');
  console.log('OpsDesk listening on port', server.address().port);
  return server;
}
