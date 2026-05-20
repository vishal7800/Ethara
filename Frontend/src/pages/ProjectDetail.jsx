import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

function avatarLetters(n = '') { return n.split(' ').map(x => x[0]).join('').toUpperCase().slice(0, 2); }
function avatarColor(n = '') { const c=['#7c6ef7','#f06292','#4caf82','#f5c542','#58b4f7']; let h=0; for(let i=0;i<n.length;i++) h=(h*31+n.charCodeAt(i))%c.length; return c[h]; }
function fmt(d) { if(!d) return ''; return new Date(d).toLocaleDateString('en-US',{month:'short',day:'numeric'}); }
function isOvd(d,s) { if(!d) return false; if(['done','completed'].includes(s)) return false; return new Date(d)<new Date(); }

const COLS = [
  { key: 'todo', label: 'To Do', color: 'var(--text-3)' },
  { key: 'in-progress', label: 'In Progress', color: 'var(--accent)' },
  { key: 'done', label: 'Done', color: 'var(--green)' }
];

function TaskModal({ task, members, onClose, onSave, onDelete, isAdmin }) {
  const [form, setForm] = useState({
    title: task?.title || '',
    description: task?.description || '',
    status: task?.status || 'todo',
    priority: task?.priority || 'medium',
    assignedTo: task?.assignedTo?._id || task?.assignedTo || '',
    dueDate: task?.dueDate ? task.dueDate.substring(0, 10) : ''
  });
  const [loading, setLoading] = useState(false);
  const { addToast } = useToast();

  const set = k => e => setForm(p => ({ ...p, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    setLoading(true);
    try { await onSave(form); onClose(); }
    catch (err) { addToast(err.response?.data?.message || 'Failed to save', 'error'); }
    finally { setLoading(false); }
  };

  const handleDelete = async () => {
    if (!confirm('Delete this task?')) return;
    setLoading(true);
    try { await onDelete(); onClose(); }
    catch (err) { addToast('Failed to delete', 'error'); }
    finally { setLoading(false); }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: 520 }}>
        <h2 className="modal-title">{task ? 'Edit Task' : 'New Task'}</h2>
        <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="form-group">
            <label className="form-label">Title *</label>
            <input className="form-input" value={form.title} onChange={set('title')} placeholder="Task title" autoFocus />
          </div>
          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea className="form-input" value={form.description} onChange={set('description')} placeholder="Details…" />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="form-group">
              <label className="form-label">Status</label>
              <select className="form-input" value={form.status} onChange={set('status')}>
                <option value="todo">To Do</option>
                <option value="in-progress">In Progress</option>
                <option value="done">Done</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Priority</label>
              <select className="form-input" value={form.priority} onChange={set('priority')}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="form-group">
              <label className="form-label">Assign To</label>
              <select className="form-input" value={form.assignedTo} onChange={set('assignedTo')}>
                <option value="">Unassigned</option>
                {members.map(m => <option key={m._id} value={m._id}>{m.name}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Due Date</label>
              <input className="form-input" type="date" value={form.dueDate} onChange={set('dueDate')} />
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'space-between', marginTop: 4 }}>
            <div>
              {task && isAdmin && (
                <button type="button" className="btn btn-danger btn-sm" onClick={handleDelete} disabled={loading}>Delete</button>
              )}
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={loading || !form.title.trim()}>
                {loading ? <span className="spinner" style={{ width: 16, height: 16 }} /> : (task ? 'Save' : 'Create Task')}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function ProjectDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAdmin, user } = useAuth();
  const { addToast } = useToast();
  const [project, setProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState('kanban');
  const [modal, setModal] = useState(null); // null | 'create' | task object

  useEffect(() => {
    (async () => {
      try {
        const [pRes, mRes] = await Promise.all([
          api.get(`/projects/${id}`),
          api.get('/users').catch(() => ({ data: [] }))
        ]);
        const p = pRes.data?.project || pRes.data;
        setProject(p);
        setTasks(p?.tasks || []);
        setMembers(mRes.data?.users || mRes.data || []);
      } catch { navigate('/projects'); }
      finally { setLoading(false); }
    })();
  }, [id]);

  const createTask = async (form) => {
    const res = await api.post('/tasks', { ...form, project: id });
    const t = res.data?.task || res.data;
    setTasks(p => [t, ...p]);
    addToast('Task created!', 'success');
  };

  const updateTask = async (taskId, form) => {
    const res = await api.put(`/tasks/${taskId}`, form);
    const t = res.data?.task || res.data;
    setTasks(p => p.map(x => x._id === taskId ? t : x));
    addToast('Task updated!', 'success');
  };

  const deleteTask = async (taskId) => {
    await api.delete(`/tasks/${taskId}`);
    setTasks(p => p.filter(x => x._id !== taskId));
    addToast('Task deleted', 'info');
  };

  const priorityDot = p => {
    const cls = { high: 'priority-high', medium: 'priority-medium', low: 'priority-low' };
    return <span className={`priority-dot ${cls[p] || 'priority-medium'}`} />;
  };

  if (loading) return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 40 }}>
      <div className="spinner" style={{ width: 24, height: 24 }} /> <span style={{ color: 'var(--text-2)' }}>Loading…</span>
    </div>
  );

  const colTasks = key => tasks.filter(t => {
    if (key === 'todo') return t.status === 'todo';
    if (key === 'in-progress') return ['in-progress','inprogress'].includes(t.status);
    return ['done','completed'].includes(t.status);
  });

  return (
    <div className="animate-in">
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <button className="btn-icon" onClick={() => navigate('/projects')}>←</button>
          <div>
            <h1 className="page-title">{project?.name}</h1>
            {project?.description && <p className="page-subtitle">{project.description}</p>}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <div className="tabs" style={{ marginBottom: 0 }}>
            {['kanban', 'list'].map(v => (
              <div key={v} className={`tab ${view === v ? 'active' : ''}`} onClick={() => setView(v)}>
                {v === 'kanban' ? '⬡ Kanban' : '≡ List'}
              </div>
            ))}
          </div>
          <button className="btn btn-primary" onClick={() => setModal('create')}>+ Task</button>
        </div>
      </div>

      {/* Members strip */}
      {(project?.members || []).length > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20 }}>
          <span style={{ fontSize: 12, color: 'var(--text-3)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Team</span>
          <div style={{ display: 'flex' }}>
            {(project.members || []).map((m, i) => (
              <div key={m._id || i} title={m.name} className="avatar avatar-sm"
                style={{ background: avatarColor(m.name||''), border: '2px solid var(--bg)', marginLeft: i ? -6 : 0 }}>
                {avatarLetters(m.name||'')}
              </div>
            ))}
          </div>
          <span style={{ fontSize: 12, color: 'var(--text-3)' }}>{project.members?.length} member{project.members?.length !== 1 ? 's' : ''}</span>
          <div style={{ marginLeft: 'auto', fontSize: 12, color: 'var(--text-3)' }}>{tasks.length} tasks total</div>
        </div>
      )}

      {view === 'kanban' ? (
        <div className="kanban-board">
          {COLS.map(col => {
            const colT = colTasks(col.key);
            return (
              <div key={col.key} className="kanban-col">
                <div className="kanban-col-title">
                  <span style={{ color: col.color }}>{col.label}</span>
                  <span style={{ background: 'var(--bg-4)', borderRadius: 10, padding: '1px 8px', fontSize: 11, color: 'var(--text-3)' }}>{colT.length}</span>
                </div>
                {colT.length === 0 && (
                  <div style={{ padding: '20px 0', textAlign: 'center', color: 'var(--text-3)', fontSize: 12 }}>No tasks</div>
                )}
                {colT.map(t => {
                  const assignee = members.find(m => m._id === (t.assignedTo?._id || t.assignedTo));
                  const ovd = isOvd(t.dueDate, t.status);
                  return (
                    <div key={t._id} className="kanban-task" onClick={() => setModal(t)}>
                      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
                        <div className="task-title" style={{ marginBottom: 0 }}>{t.title}</div>
                        {priorityDot(t.priority)}
                      </div>
                      {t.description && <div style={{ fontSize: 12, color: 'var(--text-2)', marginTop: 6, lineHeight: 1.4, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>{t.description}</div>}
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 }}>
                        {assignee ? (
                          <div className="avatar avatar-sm" title={assignee.name} style={{ background: avatarColor(assignee.name) }}>{avatarLetters(assignee.name)}</div>
                        ) : <div />}
                        {t.dueDate && <span style={{ fontSize: 11, color: ovd ? 'var(--red)' : 'var(--text-3)' }}>{fmt(t.dueDate)}</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="table-wrap">
          {tasks.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">◻</div>
              <div className="empty-state-title">No tasks yet</div>
              <div className="empty-state-desc">Create your first task for this project</div>
            </div>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Task</th><th>Assignee</th><th>Status</th><th>Priority</th><th>Due Date</th>
                </tr>
              </thead>
              <tbody>
                {tasks.map(t => {
                  const assignee = members.find(m => m._id === (t.assignedTo?._id || t.assignedTo));
                  const ovd = isOvd(t.dueDate, t.status);
                  const statusMap = { todo: 'badge-todo', 'in-progress': 'badge-inprogress', inprogress: 'badge-inprogress', done: 'badge-done', completed: 'badge-done' };
                  const statusLabel = { todo: 'To Do', 'in-progress': 'In Progress', inprogress: 'In Progress', done: 'Done', completed: 'Done' };
                  return (
                    <tr key={t._id} style={{ cursor: 'pointer' }} onClick={() => setModal(t)}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          {priorityDot(t.priority)}
                          <span style={{ fontWeight: 500 }}>{t.title}</span>
                        </div>
                      </td>
                      <td>
                        {assignee ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <div className="avatar avatar-sm" style={{ background: avatarColor(assignee.name) }}>{avatarLetters(assignee.name)}</div>
                            <span style={{ fontSize: 13 }}>{assignee.name}</span>
                          </div>
                        ) : <span style={{ color: 'var(--text-3)', fontSize: 13 }}>Unassigned</span>}
                      </td>
                      <td><span className={`badge ${ovd ? 'badge-overdue' : (statusMap[t.status] || 'badge-todo')}`}>{ovd ? 'Overdue' : (statusLabel[t.status] || t.status)}</span></td>
                      <td><span style={{ fontSize: 12, textTransform: 'capitalize', color: 'var(--text-2)' }}>{t.priority || '—'}</span></td>
                      <td><span style={{ fontSize: 13, color: ovd ? 'var(--red)' : 'var(--text-2)' }}>{fmt(t.dueDate)}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {modal === 'create' && (
        <TaskModal members={members} isAdmin={isAdmin}
          onClose={() => setModal(null)}
          onSave={createTask} onDelete={null} />
      )}
      {modal && modal !== 'create' && (
        <TaskModal task={modal} members={members} isAdmin={isAdmin}
          onClose={() => setModal(null)}
          onSave={(form) => updateTask(modal._id, form)}
          onDelete={() => deleteTask(modal._id)} />
      )}
    </div>
  );
}
