import Ticket, { scope } from '../models/Ticket.js';

const fields = ['title', 'description', 'customerName', 'customerEmail', 'category', 'priority', 'status'];
const filters = ['status', 'priority', 'category'];

function endpoint(handler) {
  return async (req, res, next) => {
    try {
      const query = scope(req.user);
      if (req.params.id) {
        if (!/^[a-f0-9]{24}$/i.test(req.params.id))
          return res.status(400).json({ message: 'Invalid ticket ID' });
        query._id = req.params.id;
      }
      const data = await handler(req, res, query);
      if (res.headersSent) return;
      if (!data) return res.status(404).json({ message: 'Ticket not found' });
      if (req.method === 'DELETE') return res.status(204).end();
      res.status(req.method === 'POST' ? 201 : 200).json({
        success: true, data, count: Array.isArray(data) ? data.length : undefined,
      });
    } catch (error) { next(error); }
  };
}

function invalid(res, key) {
  const message = 'Invalid field: ' + key;
  res.status(400).json({ message, errors: { [key]: message } });
}

function save(req, res, query) {
  const data = {};
  for (const [key, value] of Object.entries(req.body ?? {})) {
    if (key === 'owner' || key === 'role') continue;
    if (!fields.includes(key) || typeof value !== 'string' || !value.trim()) return invalid(res, key);
    data[key] = value.trim();
  }
  if (!Object.keys(data).length) return invalid(res, 'body');
  if (req.method === 'POST') return Ticket.create({ ...data, owner: req.user._id });
  return Ticket.findOneAndUpdate(query, { $set: data }, { new: true, runValidators: true });
}

export const createTicket = endpoint(save);
export const updateTicket = endpoint(save);
export const getTicketById = endpoint((req, res, query) => Ticket.findOne(query));
export const deleteTicket = endpoint((req, res, query) => Ticket.findOneAndDelete(query));

export const getTickets = endpoint((req, res, query) => {
  for (const [key, value] of Object.entries(req.query)) {
    if (typeof value !== 'string' || ![...filters, 'search', 'sort'].includes(key)) return invalid(res, key);
    if (filters.includes(key)) {
      if (!Ticket.schema.path(key).enumValues.includes(value)) return invalid(res, key);
      query[key] = value;
    }
  }
  const { search = '', sort = 'newest' } = req.query;
  if (!['newest', 'oldest'].includes(sort)) return invalid(res, 'sort');
  if (search.length > 120) return invalid(res, 'search');
  if (search.trim()) {
    const literal = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    query.$or = ['title', 'description', 'customerName', 'customerEmail'].map(key => ({ [key]: literal }));
  }
  const direction = sort === 'oldest' ? 1 : -1;
  return Ticket.find(query).sort({ createdAt: direction, _id: direction });
});
