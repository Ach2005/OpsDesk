export interface User {
  id: string;
  name: string;
  email: string;
  role: 'user' | 'admin';
}

export interface Auth {
  user: User | null;
  loading: boolean;
  login(email: string, password: string): Promise<User>;
  register(name: string, email: string, password: string): Promise<User>;
  logout(): Promise<void>;
}

export interface TicketForm {
  title: string;
  description: string;
  customerName: string;
  customerEmail: string;
  category: 'Technical' | 'Billing' | 'Account' | 'General';
  priority: 'Low' | 'Medium' | 'High' | 'Critical';
  status: 'Open' | 'In Progress' | 'Resolved';
}

export interface Ticket extends TicketForm {
  _id: string;
  owner?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Stats {
  total: number;
  open: number;
  inProgress: number;
  resolved: number;
  critical: number;
  statuses: Record<Ticket['status'], number>;
  priorities: Record<Ticket['priority'], number>;
}
