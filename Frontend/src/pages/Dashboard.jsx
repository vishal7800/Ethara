import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';

function StatCard({ label, value, sub, color }) {
  return (
    <div className="stat-card animate-up">
      <div className="stat-label">{label}</div>
      <div className="stat-value" style={color ? { color } : {}}>{value ?? '—'}</div>
      {sub && <div className="stat-sub">{sub}</div>}
    </div>
  );
}

function statusBadge(s) {
  const map = { todo: 'badge-todo', 'in-progress': 'badge-inprogress', inprogress: 'badge-inprogress', done: 'badge-done', completed: 'badge-done', overdue: 'badge-overdue' };
  const label = { todo: 'To Do', 'in-progress': 'In Progress', inprogress: 'In Progress', done: 'Done', completed: 'Done', overdue: 'Overdue' };
  return <span className={`badge ${map[s] || 'badge-todo'}`}>{label[s] || s}</span>;
}

function priorityDot(p) {
  const cls = { high: 'priority-high', medium: 'priority-medium', low: 'priority-low' };
  return <span className={`priority-dot ${cls[p] || 'priority-medium'}`} />;
}

function formatDate(d) {
  if (!d) return '';
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function isOverdue(dueDate, status) {
  if (!dueDate) return false;
  if (status === 'done' || status === 'completed') return false;
  return new Date(dueDate) < new Date();
}

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const [tRes, pRes] = await Promise.all([
          api.get('/tasks'),
          api.get('/projects')
        ]);
        const allTasks = tRes.data?.tasks || tRes.data || [];
        const allProjects = pRes.data?.projects || pRes.data || [];
        setTasks(allTasks.slice(0, 8));
        setProjects(allProjects);

        const myTasks = allTasks.filter(t => t.assignedTo?._id === user?._id || t.assignedTo === user?._id);
        setStats({
          total: allTasks.length,
          todo: allTasks.filter(t => t.status === 'todo').length,
          inprogress: allTasks.filter(t => ['in-progress', 'inprogress'].includes(t.status)).length,
          done: allTasks.filter(t => ['done', 'completed'].includes(t.status)).length,
          overdue: allTasks.filter(t => isOverdue(t.dueDate, t.status)).length,
          myTasks: myTasks.length,
          projects: allProjects.length
        });
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    })();
  }, [user]);

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 300, gap: 12 }}>
        <div className="spinner" style={{ width: 24, height: 24 }} />
        <span style={{ color: 'var(--text-2)' }}>Loading dashboard…</span>
      </div>
    );
  }

  const greet = () => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  };

  return (
    <div className="animate-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">{greet()}, {user?.name?.split(' ')[0]} 👋</h1>
          <p className="page-subtitle">Here's what's happening across your workspace</p>
        </div>
        <button className="btn btn-primary" onClick={() => navigate('/tasks')}>
          + New Task
        </button>
      </div>

      <div className="stats-grid">
        <StatCard label="Total Tasks" value={stats?.total} sub="across all projects" />
        <StatCard label="In Progress" value={stats?.inprogress} color="var(--accent)" sub="active right now" />
        <StatCard label="Completed" value={stats?.done} color="var(--green)" sub="tasks done" />
        <StatCard label="Overdue" value={stats?.overdue} color="var(--red)" sub="need attention" />
        <StatCard label="Projects" value={stats?.projects} sub="active projects" />
        <StatCard label="My Tasks" value={stats?.myTasks} sub="assigned to me" />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: 20 }}>
        {/* Recent tasks */}
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
            <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 16, fontWeight: 700 }}>Recent Tasks</h2>
            <button className="btn btn-ghost btn-sm" onClick={() => navigate('/tasks')}>View all</button>
          </div>
          {tasks.length === 0 ? (
            <div className="table-wrap">
              <div className="empty-state">
                <div className="empty-state-icon">◻</div>
                <div className="empty-state-title">No tasks yet</div>
                <div className="empty-state-desc">Create your first task to get started</div>
              </div>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Task</th>
                    <th>Project</th>
                    <th>Status</th>
                    <th>Due</th>
                    <th>Priority</th>
                  </tr>
                </thead>
                <tbody>
                  {tasks.map(t => {
                    const overdue = isOverdue(t.dueDate, t.status);
                    return (
                      <tr key={t._id} style={{ cursor: 'pointer' }} onClick={() => navigate('/tasks')}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            {priorityDot(t.priority)}
                            <span style={{ fontWeight: 500 }}>{t.title}</span>
                          </div>
                        </td>
                        <td><span className="tag">{t.project?.name || '—'}</span></td>
                        <td>{statusBadge(overdue ? 'overdue' : t.status)}</td>
                        <td><span className={`task-due ${overdue ? 'overdue' : ''}`}>{formatDate(t.dueDate)}</span></td>
                        <td><span style={{ fontSize: 12, color: 'var(--text-3)', textTransform: 'capitalize' }}>{t.priority || '—'}</span></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Projects sidebar */}
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
            <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 16, fontWeight: 700 }}>Projects</h2>
            <button className="btn btn-ghost btn-sm" onClick={() => navigate('/projects')}>View all</button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {projects.length === 0 ? (
              <div className="card">
                <div className="empty-state" style={{ padding: '24px 16px' }}>
                  <div className="empty-state-icon">◈</div>
                  <div className="empty-state-title">No projects</div>
                </div>
              </div>
            ) : projects.slice(0, 5).map(p => {
              const done = p.tasks?.filter(t => ['done','completed'].includes(t.status)).length || 0;
              const total = p.tasks?.length || 0;
              const pct = total ? Math.round((done / total) * 100) : 0;
              return (
                <div key={p._id} className="card card-hover" style={{ cursor: 'pointer', padding: 16 }} onClick={() => navigate(`/projects/${p._id}`)}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 10 }}>
                    <div>
                      <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 14, marginBottom: 2 }}>{p.name}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-3)' }}>{total} tasks</div>
                    </div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)' }}>{pct}%</div>
                  </div>
                  <div className="progress-bar">
                    <div className="progress-fill" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
