import { Readable } from 'node:stream';
import { ServerResponse } from 'node:http';
import { once } from 'node:events';
import User from '../src/models/User.js';
import Ticket from '../src/models/Ticket.js';

// Exercise Express and Mongoose validation without opening a socket.
export async function dispatch(app, method, path, headers, body) {
  const payload = JSON.stringify(body);
  const req = Readable.from(payload ? [Buffer.from(payload)] : []);
  Object.assign(req, {
    method, url: '/api' + path, socket: { remoteAddress: '127.0.0.1' },
    httpVersionMajor: 1, httpVersionMinor: 1,
    headers: { ...Object.fromEntries(Object.entries(headers).map(([k,v]) => [k.toLowerCase(), v])),
      'content-length': String(payload ? Buffer.byteLength(payload) : 0) },
  });
  const res = new ServerResponse(req);
  let raw = '';
  res.end = chunk => {
    if (!res.headersSent) res.writeHead(res.statusCode);
    raw = chunk?.toString() || '';
    res.emit('finish');
    return res;
  };
  const finished = once(res, 'finish');
  app(req, res);
  await finished;
  return { status: res.statusCode, text: () => raw, headers: { get: key => res.getHeader(key) } };
}

function matches(row, filter) {
  return Object.entries(filter).every(([key, value]) => {
    if (key === '$or') return value.some(clause => matches(row, clause));
    if (value instanceof RegExp) return value.test(row[key]);
    return String(row[key]) === String(value);
  });
}

// Only implement the collection operations used by this suite.
export function isolatedCollections(t) {
  for (const model of [User, Ticket]) {
    const rows = [];
    const mock = (name, fn) => t.mock.method(model.collection, name, fn);
    const lookup = query => rows.find(row => matches(row, query));
    mock('insertOne', async data => {
      if (model === User && lookup({ email: data.email })) throw Object.assign(new Error(), { code: 11000 });
      data._id ??= new model.base.Types.ObjectId();
      rows.push({ ...data });
      return { insertedId: data._id };
    });
    mock('findOne', async filter => lookup(filter) ?? null);
    mock('find', (filter, options) => ({
      toArray: async () => rows.filter(row => matches(row, filter)).sort((a,b) =>
        options.sort.createdAt * (a.createdAt - b.createdAt || String(a._id).localeCompare(String(b._id)))),
    }));
    const update = async (filter, changes) => {
      const row = lookup(filter);
      return row ? Object.assign(row, changes.$set) : null;
    };
    mock('updateOne', update);
    mock('findOneAndUpdate', update);
    mock('findOneAndDelete', async filter => {
      const row = lookup(filter);
      return row ? rows.splice(rows.indexOf(row), 1)[0] : null;
    });
    mock('aggregate', pipeline => ({
      toArray: async () => rows.filter(row => matches(row, pipeline[0].$match))
        .map(({ status, priority }) => ({ _id: { status, priority }, count: 1 })),
    }));
  }
}
