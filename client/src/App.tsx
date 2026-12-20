import type { Ticket, TicketForm, Stats } from './types';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import api, { errorMessage } from './services/api';

const emptyForm: TicketForm = {
  title: '',
  description: '',
  customerName: '',
  customerEmail: '',
  category: 'Technical',
  priority: 'Medium',
  status: 'Open',
};

const statusColors = {
  Open: 'bg-blue-100 text-blue-700',
  'In Progress': 'bg-amber-100 text-amber-700',
  Resolved: 'bg-emerald-100 text-emerald-700',
};

const priorityColors = {
  Low: 'text-slate-500',
  Medium: 'text-blue-600',
  High: 'text-orange-600',
  Critical: 'text-red-600',
};

const chartColors = ['#3B82F6', '#F59E0B', '#10B981'];
const priorityChartColors = ['#94A3B8', '#3B82F6', '#F97316', '#EF4444'];

function DashboardPage() {
  const { logout } = useAuth();
  const [apiStatus, setApiStatus] = useState('checking');
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [revision, refresh] = useState(0);
  const [statsError, setStatsError] = useState('');
  const [statsLoading, setStatsLoading] = useState(true);

  const [stats, setStats] = useState<Stats>({
    statuses: { Open: 0, 'In Progress': 0, Resolved: 0 },
    priorities: { Low: 0, Medium: 0, High: 0, Critical: 0 },
    total: 0,
    open: 0,
    inProgress: 0,
    resolved: 0,
    critical: 0,
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [category, setCategory] = useState('');
  const [sort, setSort] = useState('newest');

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [viewingTicket, setViewingTicket] = useState<Ticket | null>(null);

  const loadData = () => refresh(value => value + 1);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setLoading(true);
    setError('');
    const params = {
      sort, category: category || undefined, search: search.trim() || undefined,
      status: statusFilter || undefined, priority: priorityFilter || undefined,
    };
    const timer = setTimeout(() => {
      api.get<{ data: Ticket[] }>('/tickets', { params, signal }).then(response => {
        if (signal.aborted) return;
        setTickets(response.data.data);
        setApiStatus('connected');
      }).catch(() => {
        if (signal.aborted) return;
        setTickets([]);
        setApiStatus('error');
        setError('Unable to load tickets.');
      }).finally(() => { if (!signal.aborted) setLoading(false); });
    }, 200);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [search, statusFilter, priorityFilter, category, sort, revision]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setStatsLoading(true);
    setStatsError('');
    api.get<{ data: Stats }>('/dashboard/stats', { signal }).then(response => {
      if (!signal.aborted) setStats(response.data.data);
    }).catch(() => {
      if (!signal.aborted) setStatsError('Unable to load statistics.');
    }).finally(() => { if (!signal.aborted) setStatsLoading(false); });
    return () => controller.abort();
  }, [revision]);

  const openCreateForm = () => {
    setEditingId(null);
    setForm(emptyForm);
    setShowForm(true);
  };

  const openEditForm = (ticket: Ticket) => {
    setEditingId(ticket._id);
    setForm({
      title: ticket.title,
      description: ticket.description,
      customerName: ticket.customerName,
      customerEmail: ticket.customerEmail,
      category: ticket.category,
      priority: ticket.priority,
      status: ticket.status,
    });
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    try {
      setSaving(true);
      setError('');

      if (editingId) {
        await api.put(`/tickets/${editingId}`, form);
      } else {
        await api.post('/tickets', form);
      }

      setShowForm(false);
      setEditingId(null);
      setForm(emptyForm);
      loadData();
    } catch (err) {
      setError(
        errorMessage(err) || 'Unable to save ticket.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    const confirmed = window.confirm(
      'Are you sure you want to delete this ticket?'
    );

    if (!confirmed) return;

    try {
      setError('');
      await api.delete(`/tickets/${id}`);
      loadData();
    } catch (err) {
      setError(
        errorMessage(err) || 'Unable to delete ticket.'
      );
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  };

  const formatDate = (date: string) => {
    if (!date) return 'Not available';
    const parsedDate = new Date(date);

    return Number.isNaN(parsedDate.getTime())
      ? 'Not available'
      : parsedDate.toLocaleString();
  };

  const statusData = Object.entries(stats.statuses).map(([name, value]) => ({ name, value }));
  const priorityData = Object.entries(stats.priorities).map(([name, count]) => ({ name, count }));

  const statCards = [
    {
      label: 'Total Tickets',
      value: stats.total,
      color: 'text-slate-900',
      icon: '▤',
    },
    {
      label: 'Open',
      value: stats.open,
      color: 'text-blue-600',
      icon: '◷',
    },
    {
      label: 'In Progress',
      value: stats.inProgress,
      color: 'text-amber-600',
      icon: '↻',
    },
    {
      label: 'Resolved',
      value: stats.resolved,
      color: 'text-emerald-600',
      icon: '✓',
    },
    {
      label: 'Critical',
      value: stats.critical,
      color: 'text-red-600',
      icon: '!',
    },
  ];

  const inputClass =
    'w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              OpsDesk<span className="text-blue-600">.</span>
            </h1>
            <p className="text-xs text-slate-500">
              Support operations workspace
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                apiStatus === 'connected'
                  ? 'bg-emerald-500'
                  : apiStatus === 'checking'
                    ? 'bg-amber-500'
                    : 'bg-red-500'
              }`}
            />
            <span className="text-sm text-slate-600">
              {apiStatus === 'connected'
                ? 'API Connected'
                : apiStatus === 'checking'
                  ? 'Connecting...'
                  : 'API Disconnected'}
            </span>
            <button className="ml-3 text-blue-700" onClick={() => logout().catch(() => setError('Logout failed. Try again.'))}>Sign out</button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-blue-600">
              Overview
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight">
              Dashboard
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Monitor and manage customer support tickets.
            </p>
          </div>

          <button
            onClick={openCreateForm}
            className="rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
          >
            + Create Ticket
          </button>
        </div>

        {(error || statsError) && (
          <div className="mt-6 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <span>{error || statsError}</span>
            <button
              onClick={loadData}
              className="font-semibold underline"
            >
              Retry
            </button>
          </div>
        )}

        {statsLoading ? <p role="status">Loading statistics...</p> : statsError ? null : <>
        <section className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {statCards.map((card) => (
            <div
              key={card.label}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500">
                  {card.label}
                </p>
                <span className={`text-xl ${card.color}`}>
                  {card.icon}
                </span>
              </div>
              <p className={`mt-4 text-3xl font-bold ${card.color}`}>
                {card.value}
              </p>
            </div>
          ))}
        </section>

        {/* Analytics charts */}
        <section className="mt-8">
          <div className="mb-5">
            <h3 className="text-xl font-bold">Ticket Analytics</h3>
            <p className="mt-1 text-sm text-slate-500">
              Overview of ticket distribution by status and priority.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* Status chart */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h4 className="font-bold">Tickets by Status</h4>
              <p className="mt-1 text-xs text-slate-500">
                Distribution across ticket statuses
              </p>

              {stats.total === 0 ? (
                <div className="flex h-72 items-center justify-center text-sm text-slate-400">
                  No ticket data available yet.
                </div>
              ) : (
                <div className="mt-4 h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={statusData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="45%"
                        innerRadius={65}
                        outerRadius={100}
                        paddingAngle={4}
                        label={({ name, value }) => `${name}: ${value}`}
                      >
                        {statusData.map((entry, index) => (
                          <Cell
                            key={entry.name}
                            fill={chartColors[index]}
                          />
                        ))}
                      </Pie>
                      <Tooltip />
                      <Legend verticalAlign="bottom" />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Priority chart */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h4 className="font-bold">Tickets by Priority</h4>
              <p className="mt-1 text-xs text-slate-500">
                Number of tickets in each priority level
              </p>

              {stats.total === 0 ? (
                <div className="flex h-72 items-center justify-center text-sm text-slate-400">
                  No ticket data available yet.
                </div>
              ) : (
                <div className="mt-4 h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={priorityData}
                      margin={{ top: 15, right: 15, left: -15, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="name" />
                      <YAxis allowDecimals={false} />
                      <Tooltip />
                      <Bar dataKey="count" name="Tickets" radius={[6, 6, 0, 0]}>
                        {priorityData.map((entry, index) => (
                          <Cell
                            key={entry.name}
                            fill={priorityChartColors[index]}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>
        </section>

        </>}

        {/* Ticket management */}
        <section className="mt-8 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 p-5 sm:p-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h3 className="text-lg font-bold">Support Tickets</h3>
                <p className="mt-1 text-sm text-slate-500">
                  View, create and manage customer requests.
                </p>
              </div>

              <button
                onClick={loadData}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium hover:bg-slate-50"
              >
                ↻ Refresh
              </button>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-3">
              <input
                type="search"
                placeholder="Search title or customer..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className={inputClass}
              />

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className={inputClass}
              >
                <option value="">All statuses</option>
                <option value="Open">Open</option>
                <option value="In Progress">In Progress</option>
                <option value="Resolved">Resolved</option>
              </select>

              <select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                className={inputClass}
              >
                <option value="">All priorities</option>
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Critical">Critical</option>
              </select>
              <select aria-label="Category filter" className={inputClass} value={category} onChange={e => setCategory(e.target.value)}>
                <option value="">All categories</option>
                <option>Technical</option><option>Billing</option><option>Account</option><option>General</option>
              </select>
              <select aria-label="Sort by creation date" className={inputClass} value={sort} onChange={e => setSort(e.target.value)}>
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="p-12 text-center text-sm text-slate-500">
              Loading tickets...
            </div>
          ) : apiStatus === 'error' ? null : tickets.length === 0 ? (
            <div className="p-12 text-center">
              <p className="text-lg font-semibold text-slate-700">
                No tickets found
              </p>
              <p className="mt-2 text-sm text-slate-500">
                Create a ticket or change your search filters.
              </p>
              <button
                onClick={openCreateForm}
                className="mt-5 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
              >
                Create your first ticket
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-6 py-4">Ticket</th>
                    <th className="px-6 py-4">Customer</th>
                    <th className="px-6 py-4">Category</th>
                    <th className="px-6 py-4">Priority</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {tickets.map((ticket) => (
                    <tr
                      key={ticket._id}
                      className="transition hover:bg-slate-50"
                    >
                      <td className="px-6 py-4">
                        <p className="font-semibold text-slate-800">
                          {ticket.title}
                        </p>
                        <p className="mt-1 max-w-xs truncate text-xs text-slate-500">
                          {ticket.description}
                        </p>
                      </td>

                      <td className="px-6 py-4">
                        <p className="font-medium">{ticket.customerName}</p>
                        <p className="mt-1 text-xs text-slate-500">
                          {ticket.customerEmail}
                        </p>
                      </td>

                      <td className="px-6 py-4 text-slate-600">
                        {ticket.category}
                      </td>

                      <td className={`px-6 py-4 font-semibold ${priorityColors[ticket.priority]}`}>
                        {ticket.priority}
                      </td>

                      <td className="px-6 py-4">
                        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusColors[ticket.status]}`}>
                          {ticket.status}
                        </span>
                      </td>

                      <td className="px-6 py-4">
                        <div className="flex gap-3">
                          <button
                            onClick={() => setViewingTicket(ticket)}
                            className="font-medium text-emerald-600 hover:text-emerald-800"
                          >
                            View
                          </button>

                          <button
                            onClick={() => openEditForm(ticket)}
                            className="font-medium text-blue-600 hover:text-blue-800"
                          >
                            Edit
                          </button>

                          <button
                            onClick={() => handleDelete(ticket._id)}
                            className="font-medium text-red-600 hover:text-red-800"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="border-t border-slate-100 px-6 py-4 text-xs text-slate-500">
            Showing {tickets.length} matching ticket(s)
          </div>
        </section>
      </main>

      {/* Create / Edit Ticket Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4">
          <div className="my-auto w-full max-w-2xl rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 p-6">
              <div>
                <h3 className="text-xl font-bold">
                  {editingId ? 'Edit Ticket' : 'Create New Ticket'}
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  Enter the customer issue details below.
                </p>
              </div>
              <button
                onClick={() => setShowForm(false)}
                className="rounded-lg px-3 py-2 text-slate-500 hover:bg-slate-100"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-6">
              {error && <p role="alert" className="text-red-700">{error}</p>}
              <div>
                <label className="mb-1.5 block text-sm font-medium">
                  Ticket Title
                </label>
                <input
                  name="title"
                  value={form.title}
                  onChange={handleChange}
                  required
                  maxLength={120}
                  className={inputClass}
                  placeholder="e.g. Unable to access account"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium">
                  Description
                </label>
                <textarea
                  name="description"
                  value={form.description}
                  onChange={handleChange}
                  required
                  maxLength={2000}
                  rows={3}
                  className={inputClass}
                  placeholder="Describe the customer issue..."
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium">
                    Customer Name
                  </label>
                  <input
                    name="customerName"
                    value={form.customerName}
                    onChange={handleChange}
                    required
                    maxLength={100}
                    className={inputClass}
                    placeholder="Customer name"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium">
                    Customer Email
                  </label>
                  <input
                    type="email"
                    name="customerEmail"
                    value={form.customerEmail}
                    onChange={handleChange}
                    required
                    className={inputClass}
                    placeholder="customer@example.com"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium">
                    Category
                  </label>
                  <select
                    name="category"
                    value={form.category}
                    onChange={handleChange}
                    className={inputClass}
                  >
                    <option>Technical</option>
                    <option>Billing</option>
                    <option>Account</option>
                    <option>General</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium">
                    Priority
                  </label>
                  <select
                    name="priority"
                    value={form.priority}
                    onChange={handleChange}
                    className={inputClass}
                  >
                    <option>Low</option>
                    <option>Medium</option>
                    <option>High</option>
                    <option>Critical</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-sm font-medium">
                    Status
                  </label>
                  <select
                    name="status"
                    value={form.status}
                    onChange={handleChange}
                    className={inputClass}
                  >
                    <option>Open</option>
                    <option>In Progress</option>
                    <option>Resolved</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-100 pt-5">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="rounded-lg border border-slate-200 px-5 py-2.5 text-sm font-semibold hover:bg-slate-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {saving
                    ? 'Saving...'
                    : editingId
                      ? 'Save Changes'
                      : 'Create Ticket'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Ticket Details Modal */}
      {viewingTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4">
          <div className="my-auto w-full max-w-2xl rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 p-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-blue-600">
                  Ticket Details
                </p>
                <h3 className="mt-1 text-xl font-bold">
                  {viewingTicket.title}
                </h3>
              </div>

              <button
                onClick={() => setViewingTicket(null)}
                className="rounded-lg px-3 py-2 text-slate-500 hover:bg-slate-100"
              >
                ✕
              </button>
            </div>

            <div className="space-y-6 p-6">
              <div>
                <p className="text-sm font-semibold text-slate-500">
                  Description
                </p>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                  {viewingTicket.description}
                </p>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-semibold uppercase text-slate-400">
                    Customer Name
                  </p>
                  <p className="mt-1 font-medium">
                    {viewingTicket.customerName}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase text-slate-400">
                    Customer Email
                  </p>
                  <p className="mt-1 break-all font-medium">
                    {viewingTicket.customerEmail}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase text-slate-400">
                    Category
                  </p>
                  <p className="mt-1 font-medium">
                    {viewingTicket.category}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase text-slate-400">
                    Priority
                  </p>
                  <p className={`mt-1 font-semibold ${priorityColors[viewingTicket.priority]}`}>
                    {viewingTicket.priority}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase text-slate-400">
                    Status
                  </p>
                  <span className={`mt-2 inline-block rounded-full px-3 py-1 text-xs font-semibold ${statusColors[viewingTicket.status]}`}>
                    {viewingTicket.status}
                  </span>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase text-slate-400">
                    Ticket ID
                  </p>
                  <p className="mt-1 break-all text-xs text-slate-600">
                    {viewingTicket._id}
                  </p>
                </div>
              </div>

              <div className="grid gap-5 border-t border-slate-100 pt-5 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-semibold uppercase text-slate-400">
                    Created At
                  </p>
                  <p className="mt-1 text-sm text-slate-700">
                    {formatDate(viewingTicket.createdAt)}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase text-slate-400">
                    Last Updated
                  </p>
                  <p className="mt-1 text-sm text-slate-700">
                    {formatDate(viewingTicket.updatedAt)}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t border-slate-100 p-6">
              <button
                onClick={() => {
                  openEditForm(viewingTicket);
                  setViewingTicket(null);
                }}
                className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
              >
                Edit Ticket
              </button>

              <button
                onClick={() => setViewingTicket(null)}
                className="rounded-lg border border-slate-200 px-5 py-2.5 text-sm font-semibold hover:bg-slate-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ProtectedRoute({ children }: React.PropsWithChildren) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-slate-600">
        Checking authentication...
      </div>
    );
  }

  return user ? children : <Navigate to="/login" replace />;
}

function App() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-slate-600">
        Loading OpsDesk...
      </div>
    );
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/login"
          element={user ? <Navigate to="/" replace /> : <LoginPage />}
        />

        <Route
          path="/register"
          element={user ? <Navigate to="/" replace /> : <RegisterPage />}
        />

        <Route
          path="/"
          element={
            <ProtectedRoute>
              <DashboardPage />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
