import { useState, useEffect } from 'react';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

function avatarLetters(n=''){return n.split(' ').map(x=>x[0]).join('').toUpperCase().slice(0,2);}
function avatarColor(n=''){const c=['#7c6ef7','#f06292','#4caf82','#f5c542','#58b4f7'];let h=0;for(let i=0;i<n.length;i++)h=(h*31+n.charCodeAt(i))%c.length;return c[h];}
function fmt(d){if(!d)return '';return new Date(d).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});}
function isOvd(d,s){if(!d)return false;if(['done','completed'].includes(s))return false;return new Date(d)<new Date();}

function TaskModal({ task, members, projects, onClose, onSave, onDelete, isAdmin }) {
  const [form, setForm] = useState({
    title: task?.title || '', description: task?.description || '',
    status: task?.status || 'todo', priority: task?.priority || 'medium',
    assignedTo: task?.assignedTo?._id || task?.assignedTo || '',
    dueDate: task?.dueDate ? task.dueDate.substring(0,10) : '',
    project: task?.project?._id || task?.project || ''
  });
  const [loading, setLoading] = useState(false);
  const { addToast } = useToast();

  const set = k => e => setForm(p=>({...p,[k]:e.target.value}));

  const submit = async e => {
    e.preventDefault();
    if (!form.title.trim()) return;
    setLoading(true);
    try { await onSave(form); onClose(); }
    catch (err) { addToast(err.response?.data?.message || 'Failed to save', 'error'); }
    finally { setLoading(false); }
  };

  const del = async () => {
    if (!confirm('Delete this task?')) return;
    setLoading(true);
    try { await onDelete(); onClose(); }
    catch { addToast('Failed to delete', 'error'); }
    finally { setLoading(false); }
  };

  return (
    <div className="modal-overlay" onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div className="modal" style={{maxWidth:520}}>
        <h2 className="modal-title">{task?'Edit Task':'New Task'}</h2>
        <form onSubmit={submit} style={{display:'flex',flexDirection:'column',gap:14}}>
          <div className="form-group">
            <label className="form-label">Title *</label>
            <input className="form-input" value={form.title} onChange={set('title')} placeholder="Task title" autoFocus />
          </div>
          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea className="form-input" value={form.description} onChange={set('description')} placeholder="Details…" />
          </div>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12}}>
            <div className="form-group">
              <label className="form-label">Project</label>
              <select className="form-input" value={form.project} onChange={set('project')}>
                <option value="">No Project</option>
                {projects.map(p=><option key={p._id} value={p._id}>{p.name}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Assign To</label>
              <select className="form-input" value={form.assignedTo} onChange={set('assignedTo')}>
                <option value="">Unassigned</option>
                {members.map(m=><option key={m._id} value={m._id}>{m.name}</option>)}
              </select>
            </div>
          </div>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:12}}>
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
            <div className="form-group">
              <label className="form-label">Due Date</label>
              <input className="form-input" type="date" value={form.dueDate} onChange={set('dueDate')} />
            </div>
          </div>
          <div style={{display:'flex',gap:10,justifyContent:'space-between',marginTop:4}}>
            <div>{task&&isAdmin&&<button type="button" className="btn btn-danger btn-sm" onClick={del} disabled={loading}>Delete</button>}</div>
            <div style={{display:'flex',gap:10}}>
              <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={loading||!form.title.trim()}>
                {loading?<span className="spinner" style={{width:16,height:16}}/>:(task?'Save':'Create')}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

const FILTERS = ['all','todo','in-progress','done','overdue'];
const FILTER_LABELS = { all:'All', todo:'To Do', 'in-progress':'In Progress', done:'Done', overdue:'Overdue' };

export default function Tasks() {
  const { user, isAdmin } = useAuth();
  const { addToast } = useToast();
  const [tasks, setTasks] = useState([]);
  const [members, setMembers] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [myOnly, setMyOnly] = useState(false);
  const [modal, setModal] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const [tRes, mRes, pRes] = await Promise.all([
          api.get('/tasks'),
          api.get('/users').catch(()=>({data:[]})),
          api.get('/projects').catch(()=>({data:[]}))
        ]);
        setTasks(tRes.data?.tasks || tRes.data || []);
        setMembers(mRes.data?.users || mRes.data || []);
        setProjects(pRes.data?.projects || pRes.data || []);
      } finally { setLoading(false); }
    })();
  }, []);

  const createTask = async form => {
    const res = await api.post('/tasks', form);
    const t = res.data?.task || res.data;
    setTasks(p => [t, ...p]);
    addToast('Task created!', 'success');
  };

  const updateTask = async (id, form) => {
    const res = await api.put(`/tasks/${id}`, form);
    const t = res.data?.task || res.data;
    setTasks(p => p.map(x => x._id === id ? t : x));
    addToast('Task updated!', 'success');
  };

  const deleteTask = async id => {
    await api.delete(`/tasks/${id}`);
    setTasks(p => p.filter(x => x._id !== id));
    addToast('Task deleted', 'info');
  };

  const filtered = tasks.filter(t => {
    if (myOnly && t.assignedTo?._id !== user?._id && t.assignedTo !== user?._id) return false;
    if (search && !t.title?.toLowerCase().includes(search.toLowerCase())) return false;
    if (filter === 'all') return true;
    if (filter === 'overdue') return isOvd(t.dueDate, t.status);
    if (filter === 'in-progress') return ['in-progress','inprogress'].includes(t.status);
    if (filter === 'done') return ['done','completed'].includes(t.status);
    return t.status === filter;
  });

  const priorityDot = p => {
    const cls = { high:'priority-high', medium:'priority-medium', low:'priority-low' };
    return <span className={`priority-dot ${cls[p]||'priority-medium'}`} />;
  };

  const statusBadge = (s, ovd) => {
    if (ovd) return <span className="badge badge-overdue">Overdue</span>;
    const map = { todo:'badge-todo','in-progress':'badge-inprogress',inprogress:'badge-inprogress',done:'badge-done',completed:'badge-done' };
    const lbl = { todo:'To Do','in-progress':'In Progress',inprogress:'In Progress',done:'Done',completed:'Done' };
    return <span className={`badge ${map[s]||'badge-todo'}`}>{lbl[s]||s}</span>;
  };

  if (loading) return (
    <div style={{display:'flex',alignItems:'center',gap:12,padding:40}}>
      <div className="spinner" style={{width:24,height:24}}/><span style={{color:'var(--text-2)'}}>Loading tasks…</span>
    </div>
  );

  const counts = {
    all: tasks.length,
    todo: tasks.filter(t=>t.status==='todo').length,
    'in-progress': tasks.filter(t=>['in-progress','inprogress'].includes(t.status)).length,
    done: tasks.filter(t=>['done','completed'].includes(t.status)).length,
    overdue: tasks.filter(t=>isOvd(t.dueDate,t.status)).length
  };

  return (
    <div className="animate-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Tasks</h1>
          <p className="page-subtitle">{filtered.length} task{filtered.length!==1?'s':''} shown</p>
        </div>
        <div style={{display:'flex',gap:10,alignItems:'center'}}>
          <label style={{display:'flex',alignItems:'center',gap:8,fontSize:13,color:'var(--text-2)',cursor:'pointer'}}>
            <input type="checkbox" checked={myOnly} onChange={e=>setMyOnly(e.target.checked)} />
            My tasks only
          </label>
          <button className="btn btn-primary" onClick={()=>setModal('create')}>+ New Task</button>
        </div>
      </div>

      <div style={{display:'flex',alignItems:'center',gap:16,marginBottom:20,flexWrap:'wrap'}}>
        <div className="tabs" style={{marginBottom:0}}>
          {FILTERS.map(f=>(
            <div key={f} className={`tab ${filter===f?'active':''}`} onClick={()=>setFilter(f)}>
              {FILTER_LABELS[f]} {counts[f]!==undefined&&<span style={{marginLeft:4,opacity:0.6,fontSize:11}}>({counts[f]})</span>}
            </div>
          ))}
        </div>
        <div className="search-input-wrap" style={{maxWidth:280}}>
          <span className="search-icon">⌕</span>
          <input className="form-input" placeholder="Search tasks…" value={search} onChange={e=>setSearch(e.target.value)} style={{paddingLeft:36}} />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">◻</div>
          <div className="empty-state-title">{search||filter!=='all'?'No matching tasks':'No tasks yet'}</div>
          <div className="empty-state-desc">Create your first task to get started</div>
          {!search&&filter==='all'&&<button className="btn btn-primary" style={{marginTop:8}} onClick={()=>setModal('create')}>+ Create Task</button>}
        </div>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>Task</th><th>Project</th><th>Assignee</th><th>Status</th><th>Priority</th><th>Due</th></tr>
            </thead>
            <tbody>
              {filtered.map(t => {
                const assignee = members.find(m=>m._id===(t.assignedTo?._id||t.assignedTo));
                const proj = projects.find(p=>p._id===(t.project?._id||t.project));
                const ovd = isOvd(t.dueDate,t.status);
                return (
                  <tr key={t._id} style={{cursor:'pointer'}} onClick={()=>setModal(t)}>
                    <td>
                      <div style={{display:'flex',alignItems:'center',gap:8}}>
                        {priorityDot(t.priority)}
                        <span style={{fontWeight:500}}>{t.title}</span>
                      </div>
                      {t.description&&<div style={{fontSize:12,color:'var(--text-3)',marginTop:2,marginLeft:16}}>{t.description.length>60?t.description.slice(0,60)+'…':t.description}</div>}
                    </td>
                    <td>{(proj||t.project)&&<span className="tag">{proj?.name||t.project?.name||'—'}</span>}</td>
                    <td>
                      {assignee?(
                        <div style={{display:'flex',alignItems:'center',gap:8}}>
                          <div className="avatar avatar-sm" style={{background:avatarColor(assignee.name)}}>{avatarLetters(assignee.name)}</div>
                          <span style={{fontSize:13}}>{assignee.name}</span>
                        </div>
                      ):<span style={{color:'var(--text-3)',fontSize:13}}>Unassigned</span>}
                    </td>
                    <td>{statusBadge(t.status,ovd)}</td>
                    <td><span style={{fontSize:12,textTransform:'capitalize',color:{high:'var(--red)',medium:'var(--yellow)',low:'var(--green)'}[t.priority]||'var(--text-2)'}}>{t.priority||'—'}</span></td>
                    <td><span style={{fontSize:13,color:ovd?'var(--red)':'var(--text-2)'}}>{fmt(t.dueDate)||'—'}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {modal==='create'&&(
        <TaskModal members={members} projects={projects} isAdmin={isAdmin}
          onClose={()=>setModal(null)} onSave={createTask} />
      )}
      {modal&&modal!=='create'&&(
        <TaskModal task={modal} members={members} projects={projects} isAdmin={isAdmin}
          onClose={()=>setModal(null)}
          onSave={form=>updateTask(modal._id,form)}
          onDelete={()=>deleteTask(modal._id)} />
      )}
    </div>
  );
}
