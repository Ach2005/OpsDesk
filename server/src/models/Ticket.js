
import mongoose from 'mongoose';

const ticketSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
    title: {
      type: String,
      required: [true, 'Ticket title is required'],
      trim: true,
      maxlength: 120,
    },

    description: {
      type: String,
      required: [true, 'Ticket description is required'],
      trim: true,
      maxlength: 2000,
    },

    customerName: {
      type: String,
      required: [true, 'Customer name is required'],
      trim: true,
      maxlength: 100,
    },

    customerEmail: {
      type: String,
      required: [true, 'Customer email is required'],
      trim: true,
      lowercase: true,
      maxlength: 254,
      match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email'],
    },

    category: {
      type: String,
      required: true,
      enum: ['Technical', 'Billing', 'Account', 'General'],
    },

    priority: {
      type: String,
      enum: ['Low', 'Medium', 'High', 'Critical'],
      default: 'Medium',
    },

    status: {
      type: String,
      enum: ['Open', 'In Progress', 'Resolved'],
      default: 'Open',
    },
  },
  {
    timestamps: true,
  }
);

ticketSchema.index({ owner: 1, createdAt: -1, _id: -1 });
ticketSchema.index({ status: 1, createdAt: -1 });
ticketSchema.index({ priority: 1 });
ticketSchema.index({ category: 1 });

const Ticket = mongoose.model('Ticket', ticketSchema);

export const scope = user => user.role === 'admin' ? {} : { owner: user._id };

export default Ticket;
