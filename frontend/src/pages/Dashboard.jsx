import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  Clock3,
  Filter,
  Info,
  ListFilter,
  PlusCircle,
  Search,
  ShieldAlert,
  Ticket,
  Trash2,
  AlertCircle,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { API_BASE_URL } from '../api_config';

const STATUS_CONFIG = {
  open: {
    label: 'Abierto',
    badge: 'open',
    color: 'var(--warning)',
    hint: 'Requiere primera atención',
  },
  in_progress: {
    label: 'En Progreso',
    badge: 'in-progress',
    color: '#3b82f6',
    hint: 'Ya está siendo atendido',
  },
  resolved: {
    label: 'Resuelto',
    badge: 'resolved',
    color: 'var(--success)',
    hint: 'Atención finalizada',
  },
  closed: {
    label: 'Cerrado',
    badge: 'closed',
    color: 'var(--text-muted)',
    hint: 'Ciclo terminado',
  },
  other: {
    label: 'Otro',
    badge: 'closed',
    color: 'var(--border)',
    hint: 'Estado no normalizado',
  },
};

const PRIORITY_CONFIG = {
  Critical: { label: 'Crítica', color: 'var(--danger)' },
  High: { label: 'Alta', color: '#f97316' },
  Medium: { label: 'Media', color: 'var(--warning)' },
  Low: { label: 'Baja', color: 'var(--success)' },
};

const STATUS_FILTERS = ['all', 'open', 'in_progress', 'resolved', 'closed'];
const PRIORITY_FILTERS = ['all', 'Critical', 'High', 'Medium', 'Low'];

function normalizeStatus(status) {
  const raw = (status || '').toString().trim().toLowerCase();
  if (['open', 'abierto', 'nuevo', 'pending', 'pendiente'].includes(raw)) return 'open';
  if (['in progress', 'en progreso', 'progreso', 'working'].includes(raw)) return 'in_progress';
  if (['resolved', 'resuelto', 'solved', 'done'].includes(raw)) return 'resolved';
  if (['closed', 'cerrado', 'cierre'].includes(raw)) return 'closed';
  return 'other';
}

function normalizePriority(priority) {
  const raw = (priority || '').toString().trim().toLowerCase();
  if (['critical', 'critica', 'crítica'].includes(raw)) return 'Critical';
  if (['high', 'alta'].includes(raw)) return 'High';
  if (['medium', 'media'].includes(raw)) return 'Medium';
  if (['low', 'baja'].includes(raw)) return 'Low';
  return priority || 'Medium';
}

function formatStatusLabel(status) {
  return STATUS_CONFIG[status]?.label || 'Otro';
}

function formatPriorityLabel(priority) {
  return PRIORITY_CONFIG[priority]?.label || priority || 'Media';
}

function formatDate(value) {
  if (!value) return 'Sin fecha';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Sin fecha';
  return date.toLocaleDateString('es-CL', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function buildMetrics(tickets) {
  const statusCounts = { open: 0, in_progress: 0, resolved: 0, closed: 0, other: 0 };
  const priorityCounts = { Critical: 0, High: 0, Medium: 0, Low: 0 };

  tickets.forEach((ticket) => {
    const status = normalizeStatus(ticket.status);
    const priority = normalizePriority(ticket.priority);
    statusCounts[status] += 1;
    if (priorityCounts[priority] !== undefined) {
      priorityCounts[priority] += 1;
    }
  });

  const total = tickets.length;
  const attention = statusCounts.open + statusCounts.in_progress;
  const completionRate = total ? Math.round(((statusCounts.resolved + statusCounts.closed) / total) * 100) : 0;
  const criticalCount = priorityCounts.Critical;

  return {
    total,
    statusCounts,
    priorityCounts,
    attention,
    completionRate,
    criticalCount,
  };
}

function StatusPill({ status, onClick, active }) {
  const meta = STATUS_CONFIG[status] || STATUS_CONFIG.other;
  return (
    <button
      type="button"
      onClick={onClick}
      className={`dashboard-pill ${active ? 'active' : ''}`}
      style={{
        borderColor: active ? meta.color : 'var(--border)',
        background: active ? `${meta.color}1a` : 'var(--surface-elevated)',
      }}
    >
      <span className="dashboard-pill-dot" style={{ background: meta.color }} />
      {meta.label}
    </button>
  );
}

export default function Dashboard() {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [search, setSearch] = useState('');
  const user = JSON.parse(localStorage.getItem('user'));

  useEffect(() => {
    fetchTickets();
  }, []);

  const fetchTickets = async () => {
    setLoading(true);
    setError('');
    try {
      const endpoint =
        user?.role === 'admin'
          ? `${API_BASE_URL}/tickets/`
          : `${API_BASE_URL}/tickets/my-tickets`;
      const res = await axios.get(endpoint, { withCredentials: true });
      setTickets(res.data || []);
    } catch (err) {
      console.error(err);
      setError('No fue posible cargar los tickets.');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('¿Seguro de eliminar este ticket?')) return;
    try {
      await axios.delete(`${API_BASE_URL}/tickets/${id}`, { withCredentials: true });
      fetchTickets();
    } catch (err) {
      alert('Error al eliminar ticket: ' + (err.response?.data?.message || err.message));
    }
  };

  const metrics = useMemo(() => buildMetrics(tickets), [tickets]);

  const filteredTickets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tickets.filter((ticket) => {
      const normalizedStatus = normalizeStatus(ticket.status);
      const normalizedPriority = normalizePriority(ticket.priority);
      const matchesStatus = statusFilter === 'all' || normalizedStatus === statusFilter;
      const matchesPriority = priorityFilter === 'all' || normalizedPriority === priorityFilter;
      const matchesSearch =
        !q ||
        String(ticket.id).includes(q) ||
        (ticket.subject || '').toLowerCase().includes(q);
      return matchesStatus && matchesPriority && matchesSearch;
    });
  }, [tickets, search, statusFilter, priorityFilter]);

  const statusChart = [
    'open',
    'in_progress',
    'resolved',
    'closed',
    'other',
  ].map((status) => ({
    key: status,
    count: metrics.statusCounts[status],
    label: STATUS_CONFIG[status]?.label || 'Otro',
    color: STATUS_CONFIG[status]?.color || 'var(--border)',
  }));

  const totalStatusCount = statusChart.reduce((sum, item) => sum + item.count, 0) || 1;
  let cumulative = 0;
  const donutGradient = statusChart
    .filter((item) => item.count > 0)
    .map((item) => {
      const start = (cumulative / totalStatusCount) * 100;
      cumulative += item.count;
      const end = (cumulative / totalStatusCount) * 100;
      return `${item.color} ${start}% ${end}%`;
    })
    .join(', ');
  const donutBackground = donutGradient
    ? `conic-gradient(${donutGradient})`
    : 'conic-gradient(var(--border) 0% 100%)';

  const topPriority =
    Object.entries(metrics.priorityCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Medium';

  return (
    <div className="container dashboard-shell animate-fade-in">
      <div className="dashboard-hero card">
        <div className="dashboard-hero__top">
          <div className="dashboard-hero__title">
            <Link to="/" className="btn btn-secondary dashboard-back" title="Volver al Inicio">
              <ArrowLeft size={18} />
            </Link>
            <div>
              <p className="dashboard-kicker">Ticket intelligence</p>
              <h1>{user?.role === 'admin' ? 'Dashboard operativo' : 'Mis tickets'}</h1>
              <p className="dashboard-subtitle">
                Vista gráfica de estado, prioridad y avance. Usa los filtros para aislar tickets
                abiertos, en progreso, resueltos o cerrados.
              </p>
            </div>
          </div>
          <div className="dashboard-actions">
            <Link to="/new-ticket" className="btn btn-primary">
              <PlusCircle size={18} /> Nuevo Ticket
            </Link>
            <div className="dashboard-live-card">
              <span className="dashboard-live-dot" />
              <span>Fuente activa</span>
            </div>
          </div>
        </div>

        <div className="dashboard-metrics">
          <div className="metric-card">
            <Ticket size={22} />
            <span>Total</span>
            <strong>{metrics.total}</strong>
            <small>Tickets visibles en el panel</small>
          </div>
          <div className="metric-card">
            <AlertCircle size={22} />
            <span>Abiertos</span>
            <strong>{metrics.statusCounts.open}</strong>
            <small>Requieren atención inicial</small>
          </div>
          <div className="metric-card">
            <Clock3 size={22} />
            <span>En progreso</span>
            <strong>{metrics.statusCounts.in_progress}</strong>
            <small>Ya están siendo trabajados</small>
          </div>
          <div className="metric-card">
            <CheckCircle2 size={22} />
            <span>Resueltos + cerrados</span>
            <strong>{metrics.statusCounts.resolved + metrics.statusCounts.closed}</strong>
            <small>Tasa de cierre: {metrics.completionRate}%</small>
          </div>
        </div>
      </div>

      <div className="dashboard-grid">
        <section className="card dashboard-chart-card">
          <div className="section-head">
            <div>
              <p className="dashboard-kicker">Distribución</p>
              <h2>Estado de tickets</h2>
            </div>
            <div className="section-badge">
              <BarChart3 size={16} /> {metrics.total} tickets
            </div>
          </div>

          <div className="dashboard-donut-wrap">
            <div className="dashboard-donut" style={{ background: donutBackground }}>
              <div className="dashboard-donut__inner">
                <strong>{metrics.total}</strong>
                <span>tickets</span>
              </div>
            </div>
            <div className="dashboard-legend">
              {statusChart.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setStatusFilter(item.key === 'other' ? 'all' : item.key)}
                  className={`dashboard-legend-item ${statusFilter === item.key ? 'active' : ''}`}
                >
                  <span className="dashboard-legend-dot" style={{ background: item.color }} />
                  <span>{item.label}</span>
                  <strong>{item.count}</strong>
                </button>
              ))}
            </div>
          </div>

          <div className="status-bars">
            {statusChart.map((item) => {
              const width = `${(item.count / totalStatusCount) * 100}%`;
              return (
                <div key={item.key} className="status-bar-row">
                  <div className="status-bar-row__head">
                    <span>{item.label}</span>
                    <strong>{item.count}</strong>
                  </div>
                  <div className="status-bar">
                    <div
                      className="status-bar__fill"
                      style={{ width, background: item.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <aside className="card dashboard-guide-card">
          <div className="section-head">
            <div>
              <p className="dashboard-kicker">Guía rápida</p>
              <h2>Cómo usar el panel</h2>
            </div>
            <Info size={18} />
          </div>
          <ol className="dashboard-steps">
            <li>Haz clic en un estado para filtrar los tickets por ciclo de vida.</li>
            <li>Usa la búsqueda para localizar un ticket por ID o asunto.</li>
            <li>Filtra por prioridad para detectar primero los casos críticos.</li>
            <li>Abre el detalle con <strong>Ver</strong> para revisar conversación y contenido.</li>
          </ol>

          <div className="dashboard-insight">
            <ShieldAlert size={18} />
            <div>
              <strong>Prioridad dominante</strong>
              <p>{formatPriorityLabel(topPriority)} es la prioridad más frecuente actualmente.</p>
            </div>
          </div>

          <div className="dashboard-filter-stack">
            <div className="filter-title">
              <Filter size={16} /> Estado
            </div>
            <div className="filter-pills">
              <button
                type="button"
                className={`dashboard-pill ${statusFilter === 'all' ? 'active' : ''}`}
                onClick={() => setStatusFilter('all')}
              >
                Todos
              </button>
              {STATUS_FILTERS.filter((value) => value !== 'all').map((status) => (
                <StatusPill
                  key={status}
                  status={status}
                  active={statusFilter === status}
                  onClick={() => setStatusFilter(status)}
                />
              ))}
            </div>
          </div>

          <div className="dashboard-filter-stack">
            <div className="filter-title">
              <ListFilter size={16} /> Prioridad
            </div>
            <div className="filter-pills">
              <button
                type="button"
                className={`dashboard-pill ${priorityFilter === 'all' ? 'active' : ''}`}
                onClick={() => setPriorityFilter('all')}
              >
                Todas
              </button>
              {PRIORITY_FILTERS.filter((value) => value !== 'all').map((priority) => (
                <button
                  key={priority}
                  type="button"
                  onClick={() => setPriorityFilter(priority)}
                  className={`dashboard-pill ${priorityFilter === priority ? 'active' : ''}`}
                >
                  <span className="dashboard-pill-dot" style={{ background: PRIORITY_CONFIG[priority]?.color || 'var(--border)' }} />
                  {formatPriorityLabel(priority)}
                </button>
              ))}
            </div>
          </div>
        </aside>
      </div>

      <section className="card dashboard-list-card">
        <div className="section-head dashboard-list-head">
          <div>
            <p className="dashboard-kicker">Exploración</p>
            <h2>Tickets filtrados</h2>
          </div>
          <div className="dashboard-search">
            <Search size={16} />
            <input
              type="text"
              placeholder="Buscar por ID o asunto"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="dashboard-result-meta">
          <span>
            Mostrando <strong>{filteredTickets.length}</strong> de <strong>{tickets.length}</strong>
          </span>
          <button
            type="button"
            className="dashboard-reset"
            onClick={() => {
              setSearch('');
              setStatusFilter('all');
              setPriorityFilter('all');
            }}
          >
            Reiniciar filtros
          </button>
        </div>

        <div className="ticket-grid">
          {loading && <p className="dashboard-empty">Cargando tickets...</p>}
          {!loading && error && <p className="dashboard-empty">{error}</p>}
          {!loading &&
            !error &&
            filteredTickets.map((ticket) => {
              const normalizedStatus = normalizeStatus(ticket.status);
              const normalizedPriority = normalizePriority(ticket.priority);
              const statusMeta = STATUS_CONFIG[normalizedStatus] || STATUS_CONFIG.other;
              const priorityMeta = PRIORITY_CONFIG[normalizedPriority] || PRIORITY_CONFIG.Medium;

              return (
                <article key={ticket.id} className="ticket-card">
                  <div className="ticket-card__head">
                    <div>
                      <p className="ticket-card__id">Ticket #{ticket.id}</p>
                      <h3>{ticket.subject}</h3>
                    </div>
                    <span className={`status-badge ${statusMeta.badge}`}>{statusMeta.label}</span>
                  </div>

                  <div className="ticket-card__meta">
                    <span className="ticket-chip" style={{ borderColor: priorityMeta.color }}>
                      {priorityMeta.label}
                    </span>
                    <span className="ticket-chip">
                      <Clock3 size={14} /> {formatDate(ticket.created_at)}
                    </span>
                    <span className="ticket-chip ticket-chip--hint">{statusMeta.hint}</span>
                  </div>

                  <div className="ticket-card__actions">
                    <Link to={`/ticket/${ticket.id}`} className="btn btn-secondary">
                      Ver
                    </Link>
                    {(user?.role === 'admin' || ticket.user_id === user?.id) && (
                      <button
                        onClick={() => handleDelete(ticket.id)}
                        className="btn btn-secondary"
                        style={{ color: 'var(--danger)', borderColor: 'var(--danger)' }}
                        title="Eliminar"
                        type="button"
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                </article>
              );
            })}

          {!loading && !error && filteredTickets.length === 0 && (
            <div className="dashboard-empty">
              <p>No se encontraron tickets con esos filtros.</p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
