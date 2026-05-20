import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

function avatarLetters(name = '') { return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2); }
function avatarColor(name = '') {
  const c = ['#7c6ef7','#f06292','#4caf82','#f5c542','#58b4f7'];
  let h = 0; for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % c.length; return c[h];
}

function CreateProjectModal({ onClose, onCreated, members }) {
  const [form, setForm] = useState({ name: '', description: '', members: [] });
  const [loading, setLoading] = useState(false);
  const { addToast } = useToast();

  const toggle = (id) => setForm(p => ({
    ...p, members: p.members.includes(id) ? p.members.filter(m => m !== id) : [...p.members, id]
  }));

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setLoading(true);
    try {
      const res = await api.post('/projects', form);
      onCreated(res.data?.project || res.data);
      addToast('Project created!', 'success');
      onClose();
    } catch (err) {
      addToast(err.response?.data?.message || 'Failed to create project', 'error');
    } finally { setLoading(false); }
  };

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <h2 className="modal-title">New Project</h2>
        <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="form-group">
            <label className="form-label">Project Name *</label>
            <input className="form-input" placeholder="e.g. Website Redesign" value={form.name}
              onChange={e => setForm(p => ({ ...p, name: e.target.value }))} autoFocus />
          </div>
          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea className="form-input" placeholder="What is this project about?" value={form.description}
              onChange={e => setForm(p => ({ ...p, description: e.target.value }))} />
          </div>
          {members.length > 0 && (
            <div className="form-group">
              <label className="form-label">Add Members</label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 180, overflowY: 'auto' }}>
                {members.map(m => (
                  <label key={m._id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px', background: 'var(--bg-3)', borderRadius: 8, cursor: 'pointer' }}>
                    <input type="checkbox" checked={form.members.includes(m._id)} onChange={() => toggle(m._id)} />
                    <div className="avatar avatar-sm" style={{ background: avatarColor(m.name) }}>{avatarLetters(m.name)}</div>
                    <span style={{ fontSize: 13, fontWeight: 500 }}>{m.name}</span>
                    <span className={`badge ${m.role === 'admin' ? 'badge-admin' : 'badge-member'}`} style={{ marginLeft: 'auto' }}>{m.role}</span>
                  </label>
                ))}
              </div>
            </div>
          )}
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 4 }}>
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading || !form.name.trim()}>
              {loading ? <span className="spinner" style={{ width: 16, height: 16 }} /> : 'Create Project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function Projects() {
  const navigate = useNavigate();
  const { isAdmin } = useAuth();
  const [projects, setProjects] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [search, setSearch] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const [pRes, mRes] = await Promise.all([api.get('/projects'), api.get('/users').catch(() => ({ data: [] }))]);
        setProjects(pRes.data?.projects || pRes.data || []);
        setMembers(mRes.data?.users || mRes.data || []);
      } finally { setLoading(false); }
    })();
  }, []);

  const filtered = projects.filter(p => p.name?.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="animate-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Projects</h1>
          <p className="page-subtitle">{projects.length} project{projects.length !== 1 ? 's' : ''} total</p>
        </div>
        {isAdmin && <button className="btn btn-primary" onClick={() => setShowCreate(true)}>+ New Project</button>}
      </div>

      <div style={{ marginBottom: 20 }}>
        <div className="search-input-wrap" style={{ maxWidth: 320 }}>
          <span className="search-icon">⌕</span>
          <input className="form-input" placeholder="Search projects…" value={search} onChange={e => setSearch(e.target.value)} style={{ paddingLeft: 36 }} />
        </div>
      </div>

      {loading ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 40 }}>
          <div className="spinner" style={{ width: 24, height: 24 }} />
          <span style={{ color: 'var(--text-2)' }}>Loading projects…</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">◈</div>
          <div className="empty-state-title">{search ? 'No matches found' : 'No projects yet'}</div>
          <div className="empty-state-desc">{isAdmin ? 'Create your first project to start organizing work' : "You have not been added to any projects yet"}</div>
          {isAdmin && !search && <button className="btn btn-primary" style={{ marginTop: 8 }} onClick={() => setShowCreate(true)}>+ Create Project</button>}
        </div>
      ) : (
        <div className="projects-grid">
          {filtered.map((p, i) => {
            const done = p.tasks?.filter(t => ['done','completed'].includes(t.status)).length || 0;
            const total = p.tasks?.length || 0;
            const pct = total ? Math.round((done / total) * 100) : 0;
            return (
              <div key={p._id} className="project-card animate-up" style={{ animationDelay: `${i * 0.05}s` }} onClick={() => navigate(`/projects/${p._id}`)}>
                <div className="project-card-top">
                  <div>
                    <div className="project-name">{p.name}</div>
                    {p.description && <div className="project-desc">{p.description}</div>}
                  </div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)', flexShrink: 0, marginLeft: 10 }}>{pct}%</div>
                </div>

                <div className="progress-bar">
                  <div className="progress-fill" style={{ width: `${pct}%` }} />
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center' }}>
                    {(p.members || []).slice(0, 4).map((m, idx) => (
                      <div key={m._id || idx} className="avatar avatar-sm" title={m.name}
                        style={{ background: avatarColor(m.name || ''), border: '2px solid var(--bg-2)', marginLeft: idx ? -6 : 0 }}>
                        {avatarLetters(m.name || '')}
                      </div>
                    ))}
                    {(p.members?.length || 0) > 4 && (
                      <div className="avatar avatar-sm" style={{ background: 'var(--bg-4)', color: 'var(--text-2)', marginLeft: -6, border: '2px solid var(--bg-2)' }}>
                        +{p.members.length - 4}
                      </div>
                    )}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-3)' }}>{total} task{total !== 1 ? 's' : ''}</div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showCreate && <CreateProjectModal onClose={() => setShowCreate(false)} onCreated={p => setProjects(prev => [p, ...prev])} members={members} />}
    </div>
  );
}
