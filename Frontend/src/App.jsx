import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, BarChart3, BookOpen, Bus, CheckCircle2, Clock3, IndianRupee, LayoutDashboard, LogOut, Menu, Plus, Printer, ReceiptText, ShieldCheck, Sparkles, Trash2, UserCog, Users, X } from 'lucide-react';
import { api } from './api.js';
import { AuditLog, StudentProfile, StudentSearch } from './StudentWorkspace.jsx';

const classes = ['PG', 'Nursery', 'LKG', 'UKG', '1', '2', '3', '4', '5', '6', '7', '8'];
const sections = ['A', 'B', 'C', 'D'];
const year = `${new Date().getFullYear()}-${String(new Date().getFullYear() + 1).slice(-2)}`;
const money = n => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n || 0);
const date = value => new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }).format(new Date(value));

function Logo({ light = false }) { return <div className={`brand ${light ? 'brand-light' : ''}`}><img src="/vantage-logo.jpg"/><div><strong>Vantage</strong><span>Convent School</span></div></div>; }

function Landing({ onLogin }) {
  return <div className="landing">
    <nav><Logo/><div className="nav-actions"><a href="#about">About</a><a href="#contact">Contact</a><button className="btn ghost" onClick={() => onLogin('employee')}>Employee login</button><button className="btn dark" onClick={() => onLogin('admin')}>Admin login <ArrowRight size={17}/></button></div></nav>
    <main className="hero"><div className="hero-copy"><div className="eyebrow"><Sparkles size={15}/> Simple. Secure. Accountable.</div><h1>School fees,<br/><em>beautifully managed.</em></h1><p>A thoughtful fee collection system for Vantage Convent School—built to keep every student record, receipt and rupee clear.</p><div className="hero-buttons"><button className="btn primary" onClick={() => onLogin('employee')}>Open employee portal <ArrowRight size={18}/></button><span><ShieldCheck size={20}/> Protected staff access</span></div><div className="quick-stats"><div><b>2</b><span>Fee categories</span></div><div><b>4</b><span>Quarterly cycles</span></div><div><b>100%</b><span>Audited entries</span></div></div></div>
      <div className="hero-art"><div className="sun"></div><div className="school-card"><div className="card-top"><span>Fee overview</span><span className="live">● LIVE</span></div><h3>One clear view.<br/>Nothing missed.</h3><div className="fee-bars"><div><span><BookOpen/> Academic fee</span><b>Quarterly</b></div><div><span><Bus/> Transport fee</span><b>Quarterly</b></div></div><div className="paid-pill"><CheckCircle2/><span><b>Payment recorded</b><small>Receipt #VC-2048</small></span></div></div><div className="floating-note"><Clock3/><span>Every entry includes<br/><b>staff + IST timestamp</b></span></div></div>
    </main>
    <section className="trust" id="about"><p>DESIGNED FOR EVERYDAY CLARITY</p><div><article><ReceiptText/><h3>Receipt-led collection</h3><p>Review allocations before saving a permanent payment entry.</p></article><article><Users/><h3>One student profile</h3><p>Academic and transport dues live together, neatly.</p></article><article><ShieldCheck/><h3>Role-based control</h3><p>Employees add; administrators govern and correct.</p></article></div></section>
    <footer id="contact"><Logo light/><p>Vantage Convent School · Fee Management Office</p><p>Secure internal system</p></footer>
  </div>;
}

function Login({ portal, onClose, onSuccess }) {
  const [form, setForm] = useState({ username: portal === 'admin' ? 'admin' : '', password: '' }); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  async function submit(e) { e.preventDefault(); setBusy(true); setError(''); try { const d = await api('/auth/login', { method: 'POST', body: JSON.stringify({ ...form, portal }) }); onSuccess(d.user); } catch (err) { setError(err.message); } finally { setBusy(false); } }
  return <div className="modal-backdrop"><div className="login-card"><button className="icon-close" onClick={onClose}><X/></button><Logo/><div className={`portal-icon ${portal}`}><UserCog/></div><h2>{portal === 'admin' ? 'Administrator' : 'Employee'} sign in</h2><p>Enter your secure Vantage credentials to continue.</p><form onSubmit={submit}><label>Username<input autoFocus value={form.username} onChange={e => setForm({ ...form, username: e.target.value })} required/></label><label>Password<input type="password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} required/></label>{error && <div className="error">{error}</div>}<button className="btn primary full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in securely'} <ArrowRight size={17}/></button></form><small><ShieldCheck/> Your session is protected and expires automatically.</small></div></div>;
}

function Sidebar({ user, page, setPage, logout, open, setOpen }) {
  const links = [{ id: 'dashboard', label: 'Overview', icon: LayoutDashboard }, { id: 'students', label: 'Students', icon: Users }, { id: 'academic-fee', label: 'Academic fees', icon: BookOpen }, { id: 'transport-fee', label: 'Transport fees', icon: Bus }];
  if (user.role === 'admin') links.push({ id: 'bus-stops', label: 'Bus stops', icon: Bus }, { id: 'fee-report', label: 'Fee report', icon: BarChart3 }, { id: 'daily-email', label: 'Daily email', icon: ReceiptText }, { id: 'employees', label: 'Employees', icon: UserCog }, { id: 'audit', label: 'Audit log', icon: Clock3 });
  return <aside className={open ? 'sidebar open' : 'sidebar'}><div className="side-head"><Logo light/><button className="side-close" onClick={() => setOpen(false)}><X/></button></div><div className="side-label">WORKSPACE</div><nav>{links.map(({ id, label, icon: Icon }) => <button className={page === id ? 'active' : ''} onClick={() => { setPage(id); setOpen(false); }} key={id}><Icon/>{label}</button>)}</nav><div className="side-user"><div>{user.name[0]}</div><span><b>{user.name}</b><small>{user.role}</small></span><button onClick={logout}><LogOut/></button></div></aside>;
}

function Stat({ icon: Icon, label, value, tone }) { return <article className={`stat ${tone}`}><div><Icon/></div><span>{label}<b>{value}</b></span></article>; }

function Dashboard({ user, students, setPage }) {
  const [stats, setStats] = useState(null);
  useEffect(() => { api('/dashboard-stats').then(setStats).catch(() => setStats(null)); }, []);
  return <><header className="page-title"><div><span className="eyebrow">{year} ACADEMIC YEAR</span><h1>Good day, {user.name.split(' ')[0]}.</h1><p>Here’s a clear view of the fee desk today.</p></div><button className="btn primary" onClick={() => setPage('academic-fee')}><Plus/> Record payment</button></header><div className="stats"><Stat icon={Users} label="Total students" value={stats?.students ?? students.length} tone="yellow"/><Stat icon={ReceiptText} label="Payments today" value={stats?.paymentsToday ?? '0'} tone="green"/><Stat icon={IndianRupee} label="Today's collection" value={money(stats?.collection || 0)} tone="blue"/></div><section className="panel welcome-panel"><div><span className="eyebrow">QUICK START</span><h2>Choose the fee type first.</h2><p>Academic fees and transport fees are collected separately, with their own student search and ledger.</p><button className="text-btn" onClick={() => setPage('students')}>Browse student directory <ArrowRight/></button></div><div className="mini-flow"><div><span>1</span>Choose fee type</div><i></i><div><span>2</span>Select student</div><i></i><div><span>3</span>Save receipt</div></div></section></>;
}

function StudentForm({ onDone, busStops }) {
  const [form, setForm] = useState({ admissionNumber: '', serialNumber: '', name: '', fatherName: '', motherName: '', penNumber: '', className: 'PG', section: '', classOfAdmission: '', dateOfAdmission: '', dateOfBirth: '', dateOfRemoval: '', address: '', aadharNumber: '', relatedDocuments: '', mobileNumber: '', alternateMobileNumber: '', busStop: '', previousAcademicBalance: 0, previousTransportBalance: 0, academicAnnualFee: 0, transportAnnualFee: 0 }); const [error, setError] = useState('');
  const field = (key, value) => setForm(current => ({ ...current, [key]: value }));
  async function submit(e) { e.preventDefault(); try { await api('/students', { method: 'POST', body: JSON.stringify(form) }); onDone(); } catch (err) { setError(err.message); } }
  return <form className="form-grid student-form" onSubmit={submit}><label>Admission number<input value={form.admissionNumber} onChange={e => field('admissionNumber', e.target.value)} required/></label><label>Sr no<input type="number" value={form.serialNumber} onChange={e => field('serialNumber', e.target.value)}/></label><label>Student name<input value={form.name} onChange={e => field('name', e.target.value)} required/></label><label>Father's name<input value={form.fatherName} onChange={e => field('fatherName', e.target.value)}/></label><label>Mother's name<input value={form.motherName} onChange={e => field('motherName', e.target.value)}/></label><label>PEN number<input value={form.penNumber} onChange={e => field('penNumber', e.target.value)}/></label><label>Class<select value={form.className} onChange={e => field('className', e.target.value)}>{classes.map(c => <option key={c}>{c}</option>)}</select></label><label>Section<select value={form.section} onChange={e => field('section', e.target.value)}><option value="">Select section</option>{sections.map(section => <option key={section}>{section}</option>)}</select></label><label>Class of admission<input value={form.classOfAdmission} onChange={e => field('classOfAdmission', e.target.value)}/></label><label>Date of admission<input type="date" value={form.dateOfAdmission} onChange={e => field('dateOfAdmission', e.target.value)}/></label><label>Date of birth<input type="date" value={form.dateOfBirth} onChange={e => field('dateOfBirth', e.target.value)}/></label><label>Date of removal<input type="date" value={form.dateOfRemoval} onChange={e => field('dateOfRemoval', e.target.value)}/></label><label>Mobile number 1 (WhatsApp)<input value={form.mobileNumber} onChange={e => field('mobileNumber', e.target.value)}/></label><label>Mobile number 2<input value={form.alternateMobileNumber} onChange={e => field('alternateMobileNumber', e.target.value)}/></label><label>Aadhaar number<input value={form.aadharNumber} onChange={e => field('aadharNumber', e.target.value)}/></label><label>Previous academic balance<input type="number" min="0" value={form.previousAcademicBalance} onChange={e => field('previousAcademicBalance', e.target.value)}/></label><label>Academic annual fee<input type="number" min="0" value={form.academicAnnualFee} onChange={e => field('academicAnnualFee', e.target.value)}/></label><label>Bus stop<select value={form.busStop} onChange={e => field('busStop', e.target.value)}><option value="">Select bus stop</option>{busStops.map(stop => <option value={stop._id} key={stop._id}>{stop.name}</option>)}</select></label><label>Previous transport balance<input type="number" min="0" value={form.previousTransportBalance} onChange={e => field('previousTransportBalance', e.target.value)}/></label><label>Transport annual fee<input type="number" min="0" value={form.transportAnnualFee} onChange={e => field('transportAnnualFee', e.target.value)}/></label><label className="wide">Address<textarea rows="3" value={form.address} onChange={e => field('address', e.target.value)}/></label><label className="wide">Related documents<textarea rows="3" value={form.relatedDocuments} onChange={e => field('relatedDocuments', e.target.value)}/></label>{error && <div className="error wide">{error}</div>}<button className="btn primary">Save student</button></form>;
}

function Students({ students, refresh, onOpen, busStops }) { const [adding, setAdding] = useState(false); return <><header className="page-title row"><div><h1>Student directory</h1><p>{students.length} student profiles · Open one profile for general student details.</p></div><button className="btn primary" onClick={() => setAdding(!adding)}><Plus/> Add student</button></header>{adding && <section className="panel"><h2>New student</h2><StudentForm busStops={busStops} onDone={() => { setAdding(false); refresh(); }}/></section>}<StudentSearch students={students} onOpen={onOpen}/></>; }

function FeeCollection({ students, feeType, onOpen }) {
  const isTransport = feeType === 'transport';
  const eligibleStudents = students;
  return <><header className="page-title"><div><span className="eyebrow">{isTransport ? 'TRANSPORT' : 'ACADEMIC'} FEE COLLECTION</span><h1>{isTransport ? 'Transport fees' : 'Academic fees'}</h1><p>Select a student here to update only their {isTransport ? 'transport' : 'academic'} fee ledger.</p></div></header><StudentSearch students={eligibleStudents} onOpen={onOpen} title={`Who is paying ${isTransport ? 'transport' : 'academic'} fees?`} description={isTransport ? 'All students are shown. The selected bus stop and transport fee decide the ledger amount.' : 'Search by name, admission number, father name, mobile number, or class.'}/></>;
}

function defaultRule(className, i) {
  const academic = 2800 + i * 300;
  const transport = 900 + i * 120;
  return {
    className, academicYear: year, academicQuarterlyFee: academic, transportQuarterlyFee: transport,
    academicFees: { q1: academic + 500, q2: academic, q3: academic, q4: academic },
    transportFees: { q1: transport + 250, q2: transport, q3: transport, q4: transport }
  };
}

function normalizeRule(rule, fallback) {
  const academic = Number(rule.academicQuarterlyFee ?? fallback.academicQuarterlyFee);
  const transport = Number(rule.transportQuarterlyFee ?? fallback.transportQuarterlyFee);
  return {
    ...fallback,
    ...rule,
    academicFees: {
      q1: Number(rule.academicFees?.q1 || academic),
      q2: Number(rule.academicFees?.q2 || academic),
      q3: Number(rule.academicFees?.q3 || academic),
      q4: Number(rule.academicFees?.q4 || academic)
    },
    transportFees: {
      q1: Number(rule.transportFees?.q1 || transport),
      q2: Number(rule.transportFees?.q2 || transport),
      q3: Number(rule.transportFees?.q3 || transport),
      q4: Number(rule.transportFees?.q4 || transport)
    },
    academicQuarterlyFee: academic,
    transportQuarterlyFee: transport
  };
}

function FeeRules() {
  const [rules, setRules] = useState(classes.map(defaultRule));
  const [notice, setNotice] = useState('');
  useEffect(() => { api(`/fee-rules?year=${year}`).then(data => { if (data.length) setRules(classes.map((c, i) => normalizeRule(data.find(r => r.className === c) || {}, defaultRule(c, i)))); }); }, []);
  const changeQuarter = (i, group, quarter, val) => setRules(current => current.map((rule, index) => index === i ? { ...rule, [group]: { ...rule[group], [quarter]: Number(val) } } : rule));
  const fillTestValues = () => { setRules(classes.map(defaultRule)); setNotice('Testing values filled. Save changes to apply them.'); };
  async function save() {
    const payload = rules.map(rule => ({
      ...rule,
      academicQuarterlyFee: Number(rule.academicFees.q1 || 0),
      transportQuarterlyFee: Number(rule.transportFees.q1 || 0)
    }));
    await api('/admin/fee-rules', { method: 'PUT', body: JSON.stringify({ rules: payload }) });
    setNotice('Fee structure saved successfully.');
  }
  return <><header className="page-title row"><div><h1>Fee structure</h1><p>Set academic and transport fees separately for every quarter in {year}.</p></div><div className="title-actions"><button className="btn ghost" onClick={fillTestValues}>Fill test values</button><button className="btn primary" onClick={save}>Save changes</button></div></header>{notice && <div className="success">{notice}</div>}<section className="panel table-wrap fee-rule-table"><table><thead><tr><th>Class</th><th>Academic Q1</th><th>Academic Q2</th><th>Academic Q3</th><th>Academic Q4</th><th>Transport Q1</th><th>Transport Q2</th><th>Transport Q3</th><th>Transport Q4</th><th>Annual total</th></tr></thead><tbody>{rules.map((r, i) => <tr key={r.className}><td><b>{r.className}</b></td>{['q1','q2','q3','q4'].map(q => <td key={`a-${q}`}><div className="money-input">₹<input type="number" min="0" value={r.academicFees[q]} onChange={e => changeQuarter(i, 'academicFees', q, e.target.value)}/></div></td>)}{['q1','q2','q3','q4'].map(q => <td key={`t-${q}`}><div className="money-input">₹<input type="number" min="0" value={r.transportFees[q]} onChange={e => changeQuarter(i, 'transportFees', q, e.target.value)}/></div></td>)}<td>{money(Object.values(r.academicFees).reduce((sum, n) => sum + Number(n || 0), 0) + Object.values(r.transportFees).reduce((sum, n) => sum + Number(n || 0), 0))}</td></tr>)}</tbody></table></section></>;
}

function FeeReport({ onOpenStudent, busStops }) {
  const [filters, setFilters] = useState({ search: '', className: '6', section: 'A', feeType: 'academic', busStop: '' });
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  async function load() {
    setError('');
    try {
      const cleanFilters = { ...filters };
      if (cleanFilters.feeType === 'academic') delete cleanFilters.busStop;
      const params = new URLSearchParams({ year, ...Object.fromEntries(Object.entries(cleanFilters).filter(([, value]) => value)) });
      setReport(await api(`/admin/fee-report?${params}`));
    } catch (err) { setError(err.message); }
  }
  useEffect(() => { void load(); }, [filters.feeType]);
  const feeLabel = filters.feeType === 'transport' ? 'Transport fees' : 'Academic fees';
  const quarterCell = (row, quarter) => {
    const item = row.quarters.find(q => q.quarter === quarter) || { paid: 0, netDue: 0, remaining: 0 };
    return <span className="fee-cell"><b>{money(item.paid)} / {money(item.netDue)}</b><small>Left {money(item.remaining)}</small></span>;
  };
  return <><header className="page-title row"><div><h1>Fee report</h1><p>{feeLabel} status in a proper student-wise table.</p></div><div className="title-actions"><button className="btn ghost print-hide" onClick={() => window.print()} disabled={!report}><Printer/>Print</button><button className="btn primary print-hide" onClick={load}>Apply filters</button></div></header><section className="panel report-tabs print-hide"><button className={filters.feeType === 'academic' ? 'active' : ''} onClick={() => setFilters({ ...filters, feeType: 'academic', busStop: '' })}><BookOpen size={17}/>Academic fees</button><button className={filters.feeType === 'transport' ? 'active' : ''} onClick={() => setFilters({ ...filters, feeType: 'transport' })}><Bus size={17}/>Transport fees</button></section><section className="panel report-filters print-hide"><label>Student search<input value={filters.search} onChange={e => setFilters({ ...filters, search: e.target.value })} placeholder="Name or admission no."/></label><label>Class<select value={filters.className} onChange={e => setFilters({ ...filters, className: e.target.value })}><option value="">All classes</option>{classes.map(c => <option key={c}>{c}</option>)}</select></label><label>Section<select value={filters.section} onChange={e => setFilters({ ...filters, section: e.target.value })}><option value="">All sections</option>{sections.map(section => <option key={section}>{section}</option>)}</select></label>{filters.feeType === 'transport' && <label>Bus stop<select value={filters.busStop} onChange={e => setFilters({ ...filters, busStop: e.target.value })}><option value="">All bus stops</option>{busStops.map(stop => <option key={stop._id} value={stop._id}>{stop.name}</option>)}</select></label>}</section>{error && <div className="error">{error}</div>}{report && <div className="print-area"><section className="panel report-heading"><h2>{feeLabel} report</h2><p>Academic year {report.academicYear} · Class {filters.className || 'All'} · Section {filters.section || 'All'} · Students {report.count}</p><strong>Total remaining: {money(report.totals.remaining)}</strong></section><div className="stats report-stats"><Stat icon={Users} label="Students" value={report.count} tone="yellow"/><Stat icon={IndianRupee} label="Total fee" value={money(report.totals.netDue)} tone="blue"/><Stat icon={ReceiptText} label="Remaining" value={money(report.totals.remaining)} tone="green"/></div><section className="panel table-wrap report-table"><table><thead><tr><th>Student</th><th>Class</th>{filters.feeType === 'transport' && <th>Bus stop</th>}<th>Previous due</th><th>Quarter 1</th><th>Quarter 2</th><th>Quarter 3</th><th>Quarter 4</th><th>Total fee</th><th>Total paid</th><th>Remaining</th></tr></thead><tbody>{report.rows.map(row => <tr key={row.student._id}><td><button className="student-link" onClick={() => onOpenStudent(row.student._id)}><b>{row.student.name}</b><small>{row.student.admissionNumber} · {row.student.fatherName || 'Parent not set'}</small></button></td><td>Class {row.student.className}{row.student.section ? `-${row.student.section}` : ''}</td>{filters.feeType === 'transport' && <td>{row.student.busStop?.name || '-'}</td>}<td>{quarterCell(row, 0)}</td><td>{quarterCell(row, 1)}</td><td>{quarterCell(row, 2)}</td><td>{quarterCell(row, 3)}</td><td>{quarterCell(row, 4)}</td><td>{money(row.totals.netDue)}</td><td>{money(row.totals.paid)}</td><td><b>{money(row.totals.remaining)}</b></td></tr>)}{!report.rows.length && <tr><td colSpan={filters.feeType === 'transport' ? 11 : 10}><div className="empty">No students match these filters.</div></td></tr>}</tbody></table></section></div>}</>;
}

function BusStops({ onChanged }) {
  const [items, setItems] = useState([]); const [name, setName] = useState(''); const [editing, setEditing] = useState(null); const [error, setError] = useState('');
  const load = () => api('/bus-stops').then(setItems);
  useEffect(() => { void load(); }, []);
  async function reloadAll() { await load(); onChanged?.(); }
  async function add(e) { e.preventDefault(); setError(''); try { await api('/admin/bus-stops', { method: 'POST', body: JSON.stringify({ name }) }); setName(''); reloadAll(); } catch (err) { setError(err.message); } }
  async function save(item) { setError(''); try { await api(`/admin/bus-stops/${item._id}`, { method: 'PATCH', body: JSON.stringify({ name: editing.name }) }); setEditing(null); reloadAll(); } catch (err) { setError(err.message); } }
  async function remove(id) { if (!confirm('Delete this bus stop?')) return; setError(''); try { await api(`/admin/bus-stops/${id}`, { method: 'DELETE' }); reloadAll(); } catch (err) { setError(err.message); } }
  return <><header className="page-title"><h1>Bus stops</h1><p>Create fixed transport pickup points for student records and reports.</p></header><div className="two-col"><section className="panel"><h2>Create bus stop</h2><form className="stack" onSubmit={add}><label>Stop name<input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. JIROLI" required/></label>{error && <div className="error">{error}</div>}<button className="btn primary">Add bus stop</button></form></section><section className="panel"><h2>Saved bus stops</h2><div className="employee-list">{items.map(item => <div key={item._id}><div className="avatar"><Bus size={17}/></div>{editing?._id === item._id ? <input value={editing.name} onChange={e => setEditing({ ...editing, name: e.target.value })}/> : <span><b>{item.name}</b><small>Transport pickup point</small></span>}<div className="row-actions">{editing?._id === item._id ? <button className="status on" onClick={() => save(item)}>Save</button> : <button className="status" onClick={() => setEditing(item)}>Edit</button>}<button className="status danger" onClick={() => remove(item._id)}><Trash2 size={13}/></button></div></div>)}{!items.length && <div className="empty">No bus stops yet.</div>}</div></section></div></>;
}

function DailyEmailSettings() {
  const [text, setText] = useState('');
  const [lastSent, setLastSent] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  useEffect(() => { api('/admin/notification-settings').then(data => { setText((data.dailyReportRecipients || []).join(', ')); setLastSent(data.lastDailySummarySentOn); }); }, []);
  async function save(e) {
    e.preventDefault(); setError(''); setMessage('');
    try {
      const dailyReportRecipients = text.split(/[,\n]/).map(item => item.trim()).filter(Boolean);
      const data = await api('/admin/notification-settings', { method: 'PUT', body: JSON.stringify({ dailyReportRecipients }) });
      setText((data.dailyReportRecipients || []).join(', ')); setLastSent(data.lastDailySummarySentOn); setMessage('Daily email recipients saved.');
    } catch (err) { setError(err.message); }
  }
  async function sendNow() {
    setError(''); setMessage('');
    try {
      const result = await api('/admin/daily-summary/send', { method: 'POST' });
      setMessage(result.sent ? `Summary sent to ${result.recipients} recipient(s).` : `Not sent: ${result.reason}`);
    } catch (err) { setError(err.message); }
  }
  return <><header className="page-title"><h1>Daily email</h1><p>Send the 5 PM IST daily collection summary to selected recipients.</p></header><section className="panel"><form className="stack" onSubmit={save}><label>Recipient emails<textarea rows="4" value={text} onChange={e => setText(e.target.value)} placeholder="principal@example.com, accounts@example.com"/></label><div className="locked-note"><ShieldCheck/>Automatic email runs at 5:00 PM IST. SMTP must be configured in backend environment variables.</div>{lastSent && <div className="success">Last automatic summary sent on {lastSent}.</div>}{message && <div className="success">{message}</div>}{error && <div className="error">{error}</div>}<div className="title-actions"><button className="btn primary">Save recipients</button><button type="button" className="btn ghost" onClick={sendNow}>Send now</button></div></form></section></>;
}

function Employees() { const [items, setItems] = useState([]); const [form, setForm] = useState({ name: '', username: '', password: '' }); const [error, setError] = useState(''); const load = () => api('/admin/employees').then(setItems); useEffect(() => { void load(); }, []); async function add(e) { e.preventDefault(); setError(''); try { await api('/admin/employees', { method: 'POST', body: JSON.stringify(form) }); setForm({ name: '', username: '', password: '' }); load(); } catch (err) { setError(err.message); } } async function toggle(id) { await api(`/admin/employees/${id}/toggle`, { method: 'PATCH' }); load(); } return <><header className="page-title"><h1>Employee access</h1><p>Create unique credentials and control active accounts.</p></header><div className="two-col"><section className="panel"><h2>Create employee</h2><form className="stack" onSubmit={add}><label>Full name<input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required/></label><label>Username<input value={form.username} onChange={e => setForm({ ...form, username: e.target.value })} required/></label><label>Temporary password<input type="password" minLength="8" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} required/></label>{error && <div className="error">{error}</div>}<button className="btn primary">Create account</button></form></section><section className="panel"><h2>Staff accounts</h2><div className="employee-list">{items.map(e => <div key={e._id}><div className="avatar">{e.name[0]}</div><span><b>{e.name}</b><small>@{e.username}</small></span><button className={e.active ? 'status on' : 'status'} onClick={() => toggle(e._id)}>{e.active ? 'Active' : 'Disabled'}</button></div>)}</div></section></div></>; }

function Payment({ students }) { const today = new Date().toISOString().slice(0, 10); const [studentId, setStudentId] = useState(''); const [fee, setFee] = useState(null); const [form, setForm] = useState({ receiptNumber: '', amount: '', paymentDate: today, feeType: 'academic', quarter: 1, paymentMode: 'cash' }); const [message, setMessage] = useState(''); useEffect(() => { if (studentId) api(`/students/${studentId}/fees?year=${year}`).then(setFee); }, [studentId]); const student = students.find(s => s._id === studentId); const suggested = fee?.rule ? (form.feeType === 'academic' ? fee.rule.academicQuarterlyFee : fee.rule.transportQuarterlyFee) : 0; async function submit(e) { e.preventDefault(); const amount = Number(form.amount); await api('/payments', { method: 'POST', body: JSON.stringify({ studentId, receiptNumber: form.receiptNumber, amount, paymentDate: form.paymentDate, paymentMode: form.paymentMode, feeType: form.feeType, academicYear: year }) }); setMessage(`Payment saved permanently. Receipt ${form.receiptNumber.toUpperCase()}.`); setForm({ ...form, receiptNumber: '', amount: '', paymentDate: today }); api(`/students/${studentId}/fees?year=${year}`).then(setFee); } return <><header className="page-title"><h1>Collect fee</h1><p>Review the student balance and save a permanent receipt entry.</p></header>{message && <div className="success"><CheckCircle2/>{message}</div>}<div className="two-col payment-layout"><section className="panel"><h2>1. Choose student</h2><label>Student<select value={studentId} onChange={e => { setStudentId(e.target.value); setMessage(''); }}><option value="">Select by name or admission no.</option>{students.map(s => <option value={s._id} key={s._id}>{s.name} · {s.admissionNumber}</option>)}</select></label>{student && <div className="student-snapshot"><div>{student.name[0]}</div><span><b>{student.name}</b><small>Class {student.className}{student.section && `-${student.section}`} · {student.busStop?.name || 'Bus stop not set'}</small></span></div>}{fee && <div className="balance-card"><span>Annual balance</span><b>{money(fee.balance)}</b><small>{money(fee.paid)} paid of {money(fee.annualDue)}</small></div>}</section><section className="panel"><h2>2. Receipt details</h2><form className="stack" onSubmit={submit}><label>Receipt number<input value={form.receiptNumber} onChange={e => setForm({ ...form, receiptNumber: e.target.value })} disabled={!studentId} required/></label><div className="split"><label>Fee category<select value={form.feeType} onChange={e => setForm({ ...form, feeType: e.target.value })}><option value="academic">Academic fee</option><option value="transport">Transport fee</option></select></label><label>Quarter<select value={form.quarter} onChange={e => setForm({ ...form, quarter: e.target.value })}>{[1,2,3,4].map(q => <option key={q} value={q}>Quarter {q}</option>)}</select></label></div><label>Payment date<input type="date" value={form.paymentDate} onChange={e => setForm({ ...form, paymentDate: e.target.value })} required/></label><label>Amount <small>Suggested: {money(suggested)}</small><input type="number" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} placeholder={suggested || '0'} required/></label><label>Payment mode<select value={form.paymentMode} onChange={e => setForm({ ...form, paymentMode: e.target.value })}><option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option><option value="bank">Bank transfer</option></select></label><div className="locked-note"><ShieldCheck/>Once saved, employees cannot edit this entry.</div><button className="btn primary" disabled={!studentId}>Review & save payment</button></form></section></div></>; }

function Audit() { const [logs, setLogs] = useState([]); useEffect(() => { api('/admin/audit').then(setLogs); }, []); return <><header className="page-title"><h1>Audit trail</h1><p>The latest 100 system actions, shown in Indian Standard Time.</p></header><section className="panel timeline">{logs.map(l => <div key={l._id}><span className="timeline-dot"></span><div><b>{l.action.replaceAll('_', ' ')}</b><p>{l.actor?.name || 'System'} · @{l.actor?.username || 'system'}</p></div><time>{date(l.createdAt)}</time></div>)}{!logs.length && <p className="empty">No activity yet.</p>}</section></>; }

function Shell({ user, setUser }) { const [page, setPage] = useState('dashboard'); const [students, setStudents] = useState([]); const [busStops, setBusStops] = useState([]); const [menu, setMenu] = useState(false); const [selectedStudent, setSelectedStudent] = useState(null); const refresh = () => api('/students').then(setStudents); const refreshBusStops = () => api('/bus-stops').then(setBusStops); useEffect(() => { void refresh(); void refreshBusStops(); }, []); async function logout() { await api('/auth/logout', { method: 'POST' }); setUser(null); } const openStudent = id => setSelectedStudent(id); const closeStudent = () => { setSelectedStudent(null); void refresh(); void refreshBusStops(); }; const currentFeeType = page === 'academic-fee' ? 'academic' : page === 'transport-fee' ? 'transport' : null; const profile = selectedStudent ? <StudentProfile studentId={selectedStudent} user={user} onBack={closeStudent} feeType={currentFeeType} busStops={busStops}/> : null; const content = { dashboard: <Dashboard user={user} students={students} setPage={target => { setSelectedStudent(null); setPage(target); }}/>, students: profile || <Students students={students} busStops={busStops} refresh={refresh} onOpen={openStudent}/>, 'academic-fee': profile || <FeeCollection students={students} feeType="academic" onOpen={openStudent}/>, 'transport-fee': profile || <FeeCollection students={students} feeType="transport" onOpen={openStudent}/>, 'bus-stops': <BusStops onChanged={refreshBusStops}/>, 'fee-report': profile || <FeeReport busStops={busStops} onOpenStudent={id => setSelectedStudent(id)}/>, 'daily-email': <DailyEmailSettings/>, employees: <Employees/>, audit: <AuditLog onOpenStudent={id => { setSelectedStudent(id); setPage('students'); }}/>}[page]; const navigate = target => { setSelectedStudent(null); setPage(target); }; return <div className="app-shell"><Sidebar user={user} page={page} setPage={navigate} logout={logout} open={menu} setOpen={setMenu}/><main className="workspace"><div className="mobile-top"><button onClick={() => setMenu(true)}><Menu/></button><Logo/></div>{content}</main></div>; }

export default function App() { const [user, setUser] = useState(undefined); const [portal, setPortal] = useState(null); useEffect(() => { api('/auth/me').then(d => setUser(d.user)).catch(() => setUser(null)); }, []); if (user === undefined) return <div className="splash"><Logo/><span></span></div>; return user ? <Shell user={user} setUser={setUser}/> : <><Landing onLogin={setPortal}/>{portal && <Login portal={portal} onClose={() => setPortal(null)} onSuccess={setUser}/>}</>; }
