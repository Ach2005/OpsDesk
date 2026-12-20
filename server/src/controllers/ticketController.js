
import mongoose from 'mongoose';
import Ticket from '../models/Ticket.js';

const ALLOWED_FIELDS = [
  'title',
  'description',
  'customerName',
  'customerEmail',
  'category',
  'priority',
  'status',
];

const VALID_STATUSES = ['Open', 'In Progress', 'Resolved'];
const VALID_PRIORITIES = ['Low', 'Medium', 'High', 'Critical'];
const VALID_CATEGORIES = ['Technical', 'Billing', 'Account', 'General'];

const escapeRegex = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const validateTicketData = (data, isUpdate = false) => {
  const errors = {};

  const requiredFields = [
    'title',
    'description',
    'customerName',
    'customerEmail',
    'category',
  ];

  for (const field of requiredFields) {
    if (!isUpdate && !String(data[field] ?? '').trim()) {
      errors[field] = `${field} is required`;
    }

    if (
      isUpdate &&
      Object.hasOwn(data, field) &&
      !String(data[field] ?? '').trim()
    ) {
      errors[field] = `${field} cannot be empty`;
    }
  }

  if (
    data.customerEmail &&
    !/^\S+@\S+\.\S+$/.test(data.customerEmail)
  ) {
    errors.customerEmail = 'Please enter a valid email address';
  }

  if (data.status && !VALID_STATUSES.includes(data.status)) {
    errors.status = 'Invalid ticket status';
  }

  if (data.priority && !VALID_PRIORITIES.includes(data.priority)) {
    errors.priority = 'Invalid ticket priority';
  }

  if (data.category && !VALID_CATEGORIES.includes(data.category)) {
    errors.category = 'Invalid ticket category';
  }

  return errors;
};

const getSafeTicketData = (body) =>
  Object.fromEntries(
    Object.entries(body).filter(([key]) => ALLOWED_FIELDS.includes(key))
  );

// CREATE TICKET
export const createTicket = async (req, res) => {
  try {
    const data = getSafeTicketData(req.body);
    const errors = validateTicketData(data);

    if (Object.keys(errors).length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Please correct the submitted data',
        errors,
      });
    }

    const ticket = await Ticket.create(data);

    return res.status(201).json({
      success: true,
      message: 'Ticket created successfully',
      data: ticket,
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Failed to create ticket',
    });
  }
};

// GET ALL TICKETS
export const getTickets = async (req, res) => {
  try {
    const { status, priority, category, search, sort } = req.query;

    const filter = {};

    if (status && VALID_STATUSES.includes(status)) {
      filter.status = status;
    }

    if (priority && VALID_PRIORITIES.includes(priority)) {
      filter.priority = priority;
    }

    if (category && VALID_CATEGORIES.includes(category)) {
      filter.category = category;
    }

    if (search && search.trim()) {
      const safeSearch = escapeRegex(search.trim());

      filter.$or = [
        { title: { $regex: safeSearch, $options: 'i' } },
        { customerName: { $regex: safeSearch, $options: 'i' } },
        { customerEmail: { $regex: safeSearch, $options: 'i' } },
      ];
    }

    const sortOption =
      sort === 'oldest'
        ? { createdAt: 1 }
        : { createdAt: -1 };

    const tickets = await Ticket.find(filter).sort(sortOption);

    return res.status(200).json({
      success: true,
      count: tickets.length,
      data: tickets,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve tickets',
    });
  }
};

// GET SINGLE TICKET
export const getTicketById = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid ticket ID',
      });
    }

    const ticket = await Ticket.findById(req.params.id);

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Ticket not found',
      });
    }

    return res.status(200).json({
      success: true,
      data: ticket,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve ticket',
    });
  }
};

// UPDATE TICKET
export const updateTicket = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid ticket ID',
      });
    }

    const data = getSafeTicketData(req.body);

    if (Object.keys(data).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No valid fields provided for update',
      });
    }

    const errors = validateTicketData(data, true);

    if (Object.keys(errors).length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Please correct the submitted data',
        errors,
      });
    }

    const ticket = await Ticket.findByIdAndUpdate(
      req.params.id,
      { $set: data },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Ticket not found',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Ticket updated successfully',
      data: ticket,
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Failed to update ticket',
    });
  }
};

// DELETE TICKET
export const deleteTicket = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid ticket ID',
      });
    }

    const ticket = await Ticket.findByIdAndDelete(req.params.id);

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Ticket not found',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Ticket deleted successfully',
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to delete ticket',
    });
  }
};
