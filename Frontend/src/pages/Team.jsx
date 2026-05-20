import { useState, useEffect } from 'react';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

function avatarLetters(n=''){return n.split(' ').map(x=>x[0]).join('').toUpperCase().slice(0,2);}
function avatarColor(n=''){const c=['#7c6ef7','#f06292','#4caf82','#f5c542','#58b4f7'];let h=0;for(let i=0;i<n.length;i++)h=(h*31+n.charCodeAt(i))%c.length;return c[h];}

function EditMemberModal({ member, onClose, onSave }) {
  const [form, setForm] = useState({ role: member.role || 'member' });
  const [loading, setLoading] = useState(false);
  const { addToast } = useToast();

  const submit = async e => {
    e.preventDefault();
    setLoading(true);
    try { await onSave(form); onClose(); }
    catch (err) { addToast(err.response?.data?.message || 'Failed to update', 'error'); }
    finally { setLoading(false); }
  };

  return (
    <div className="modal-overlay" onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div className="modal" style={{maxWidth:380}}>
        <h2 className="modal-title">Edit Member</h2>
        <div style={{display:'flex',alignItems:'center',gap:12,marginBottom:20,padding:'12px 16px',background:'var(--bg-3)',borderRadius:10}}>
          <div className="avatar avatar-lg" style={{background:avatarColor(member.name)}}>{avatarLetters(member.name)}</div>
          <div>
            <div style={{fontWeight:600,fontSize:15}}>{member.name}</div>
            <div style={{fontSize:13,color:'var(--text-3)'}}>{member.email}</div>
          </div>
        </div>
        <form onSubmit={submit} style={{display:'flex',flexDirection:'column',gap:16}}>
          <div className="form-group">
            <label className="form-label">Role</label>
            <select className="form-input" value={form.role} onChange={e=>setForm({role:e.target.value})}>
              <option value="member">Member</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <div style={{display:'flex',gap:10,justifyContent:'flex-end'}}>
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading?<span className="spinner" style={{width:16,height:16}}/>:'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function Team() {
  const { user, isAdmin } = useAuth();
  const { addToast } = useToast();
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get('/users');
        setMembers(res.data?.users || res.data || []);
      } catch (err) {
        addToast('Failed to load team members', 'error');
      } finally { setLoading(false); }
    })();
  }, []);

  const updateMember = async (id, form) => {
    const res = await api.put(`/users/${id}`, form);
    const u = res.data?.user || res.data;
    setMembers(p => p.map(m => m._id === id ? { ...m, ...u } : m));
    addToast('Member updated!', 'success');
  };

  const filtered = members.filter(m =>
    m.name?.toLowerCase().includes(search.toLowerCase()) ||
    m.email?.toLowerCase().includes(search.toLowerCase())
  );

  const admins = filtered.filter(m => m.role === 'admin');
  const regularMembers = filtered.filter(m => m.role !== 'admin');

  if (!isAdmin) {
    return (
      <div className="animate-in">
        <div className="page-header">
          <h1 className="page-title">Team</h1>
        </div>
        <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(240px,1fr))',gap:16}}>
          {members.map((m,i) => (
            <div key={m._id} className="card animate-up" style={{animationDelay:`${i*0.04}s`,display:'flex',alignItems:'center',gap:14}}>
              <div className="avatar avatar-lg" style={{background:avatarColor(m.name)}}>{avatarLetters(m.name)}</div>
              <div style={{minWidth:0}}>
                <div style={{fontWeight:600,fontSize:15,fontFamily:'var(--font-display)'}}>{m.name}</div>
                <div style={{fontSize:12,color:'var(--text-3)'}} className="truncate">{m.email}</div>
                <div style={{marginTop:6}}><span className={`badge ${m.role==='admin'?'badge-admin':'badge-member'}`}>{m.role}</span></div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="animate-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Team Management</h1>
          <p className="page-subtitle">{members.length} member{members.length!==1?'s':''} in your workspace</p>
        </div>
      </div>

      {/* Stats */}
      <div style={{display:'flex',gap:16,marginBottom:24,flexWrap:'wrap'}}>
        {[
          {label:'Total Members',value:members.length,color:'var(--text)'},
          {label:'Admins',value:members.filter(m=>m.role==='admin').length,color:'var(--accent-2)'},
          {label:'Members',value:members.filter(m=>m.role==='member').length,color:'var(--accent)'}
        ].map(s=>(
          <div key={s.label} style={{background:'var(--bg-2)',border:'1px solid var(--border)',borderRadius:'var(--radius)',padding:'16px 20px',minWidth:140}}>
            <div style={{fontSize:11,fontWeight:700,color:'var(--text-3)',textTransform:'uppercase',letterSpacing:'0.08em',marginBottom:4}}>{s.label}</div>
            <div style={{fontFamily:'var(--font-display)',fontSize:28,fontWeight:800,color:s.color}}>{s.value}</div>
          </div>
        ))}
      </div>

      <div style={{marginBottom:20}}>
        <div className="search-input-wrap" style={{maxWidth:320}}>
          <span className="search-icon">⌕</span>
          <input className="form-input" placeholder="Search members…" value={search} onChange={e=>setSearch(e.target.value)} style={{paddingLeft:36}} />
        </div>
      </div>

      {loading ? (
        <div style={{display:'flex',alignItems:'center',gap:12,padding:40}}>
          <div className="spinner" style={{width:24,height:24}}/><span style={{color:'var(--text-2)'}}>Loading…</span>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>Member</th><th>Email</th><th>Role</th><th style={{width:100}}>Actions</th></tr>
            </thead>
            <tbody>
              {filtered.map(m => (
                <tr key={m._id}>
                  <td>
                    <div style={{display:'flex',alignItems:'center',gap:12}}>
                      <div className="avatar" style={{background:avatarColor(m.name)}}>{avatarLetters(m.name)}</div>
                      <div>
                        <div style={{fontWeight:600,fontSize:14}}>{m.name}</div>
                        {m._id===user?._id&&<div style={{fontSize:11,color:'var(--accent)'}}>You</div>}
                      </div>
                    </div>
                  </td>
                  <td style={{color:'var(--text-2)',fontSize:13}}>{m.email}</td>
                  <td><span className={`badge ${m.role==='admin'?'badge-admin':'badge-member'}`}>{m.role}</span></td>
                  <td>
                    {m._id!==user?._id&&(
                      <button className="btn btn-ghost btn-sm" onClick={()=>setEditing(m)}>Edit Role</button>
                    )}
                  </td>
                </tr>
              ))}
              {filtered.length===0&&(
                <tr><td colSpan={4}>
                  <div className="empty-state" style={{padding:'24px 16px'}}>
                    <div className="empty-state-title">No members found</div>
                  </div>
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {editing&&(
        <EditMemberModal member={editing}
          onClose={()=>setEditing(null)}
          onSave={form=>updateMember(editing._id,form)} />
      )}
    </div>
  );
}
