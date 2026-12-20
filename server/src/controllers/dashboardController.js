
import Ticket from '../models/Ticket.js';

export const getDashboardStats = async (req, res) => {
  try {
    const [
      total,
      open,
      inProgress,
      resolved,
      critical,
    ] = await Promise.all([
      Ticket.countDocuments(),
      Ticket.countDocuments({ status: 'Open' }),
      Ticket.countDocuments({ status: 'In Progress' }),
      Ticket.countDocuments({ status: 'Resolved' }),
      Ticket.countDocuments({ priority: 'Critical' }),
    ]);

    res.status(200).json({
      success: true,
      data: {
        total,
        open,
        inProgress,
        resolved,
        critical,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch dashboard statistics',
    });
  }
};
