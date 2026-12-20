import Ticket, { scope } from '../models/Ticket.js';

export async function getDashboardStats(req, res, next) {
  try {
    const groups = await Ticket.aggregate([
      { $match: scope(req.user) },
      { $group: { _id: { status: '$status', priority: '$priority' }, count: { $sum: 1 } } },
    ]);
    const statuses = { Open: 0, 'In Progress': 0, Resolved: 0 };
    const priorities = { Low: 0, Medium: 0, High: 0, Critical: 0 };
    let total = 0;
    for (const { _id, count } of groups) {
      total += count;
      if (Object.hasOwn(statuses, _id.status)) statuses[_id.status] += count;
      if (Object.hasOwn(priorities, _id.priority)) priorities[_id.priority] += count;
    }
    res.json({ success: true, data: {
      total, open: statuses.Open, inProgress: statuses['In Progress'],
      resolved: statuses.Resolved, critical: priorities.Critical, statuses, priorities,
    } });
  } catch (error) { next(error); }
}
