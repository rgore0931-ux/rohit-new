import { useEffect, useMemo, useState } from 'react';
import {
  Activity, ArrowDownToLine, ArrowRight, BadgeCheck, CalendarDays, Check,
  ChevronDown, CircleHelp, Compass, LayoutDashboard, MapPin, Plus, RefreshCw,
  Search, Ticket, Users, X,
} from 'lucide-react';
import { api, rows } from './api';

const categories = ['All', 'Tech & AI', 'Arts & Music', 'Athletics', 'Career'];
const photos = [
  'photo-1516321318423-f06f85e504b3',
  'photo-1517245386807-bb43f82c33c4',
  'photo-1506157786151-b8491531f063',
  'photo-1523580494863-6f3031224c94',
];
const label = (event) => event.title || event.name || 'Campus event';
const userId = (user) => String(user?.id ?? user?.user_id ?? user?.email ?? '');
const eventDate = (event) => event.date || event.event_date || 'Date to be announced';
const eventCategory = (event) => event.category || event.type || 'Campus life';
const registrationsFor = (registrations, event) => registrations.filter(
  (registration) => String(registration.event_id) === String(event.id),
);
const attendanceStatus = (event, count) => {
  const capacity = Number(event.capacity || 100);
  if (count >= capacity) return 'FULL';
  if (count / capacity >= 0.8) return 'FILLING FAST';
  return 'OPEN';
};

export default function App() {
  const [events, setEvents] = useState([]);
  const [users, setUsers] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [myRegistrations, setMyRegistrations] = useState([]);
  const [role, setRole] = useState('student');
  const [activeUser, setActiveUser] = useState('');
  const [view, setView] = useState('discover');
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modal, setModal] = useState(null);
  const [toast, setToast] = useState('');
  const [busy, setBusy] = useState(false);

  async function loadData() {
    setLoading(true);
    setError('');
    const results = await Promise.allSettled([
      api.events(), api.users(), api.registrations(),
    ]);
    if (results[0].status === 'fulfilled') setEvents(rows(results[0].value));
    if (results[1].status === 'fulfilled') setUsers(rows(results[1].value));
    if (results[2].status === 'fulfilled') setRegistrations(rows(results[2].value));
    const failures = results.filter((result) => result.status === 'rejected');
    if (failures.length) {
      setError(failures.map((result) => result.reason?.message || 'Request failed').join(' · '));
    }
    setLoading(false);
  }

  useEffect(() => { loadData(); }, []);

  useEffect(() => {
    if (!activeUser && users.length) setActiveUser(userId(users[0]));
  }, [users, activeUser]);

  useEffect(() => {
    if (!activeUser) {
      setMyRegistrations([]);
      return;
    }
    let mounted = true;
    api.mine(activeUser)
      .then((response) => { if (mounted) setMyRegistrations(rows(response)); })
      .catch(() => {
        if (mounted) setMyRegistrations(registrations.filter((item) => String(item.user_id) === activeUser));
      });
    return () => { mounted = false; };
  }, [activeUser, registrations]);

  const currentUser = users.find((user) => userId(user) === activeUser);
  const firstName = currentUser?.name?.split(' ')[0] || 'there';
  const hostedEvents = events.filter((event) => String(event.organizer_id) === activeUser);
  const filteredEvents = useMemo(() => events.filter((event) => {
    const matchesCategory = category === 'All' || eventCategory(event) === category;
    const query = search.trim().toLowerCase();
    const matchesSearch = !query || `${label(event)} ${event.location || ''} ${eventCategory(event)}`.toLowerCase().includes(query);
    const matchesView = view !== 'hosted' || String(event.organizer_id) === activeUser;
    return matchesCategory && matchesSearch && matchesView;
  }), [events, category, search, view, activeUser]);

  function switchRole(nextRole) {
    setRole(nextRole);
    setView(nextRole === 'admin' ? 'reports' : 'discover');
  }

  function notify(message) {
    setToast(message);
    window.setTimeout(() => setToast(''), 3400);
  }

  async function reserveSpot(event) {
    if (!activeUser) {
      notify('Choose a user from the menu before reserving a spot.');
      return;
    }
    setBusy(true);
    try {
      await api.register({ user_id: activeUser, event_id: event.id });
      notify('Your spot is reserved.');
      await loadData();
    } catch (requestError) {
      notify(requestError.message || 'Could not reserve this spot.');
    } finally {
      setBusy(false);
    }
  }

  async function showDetails(event) {
    try {
      const response = await api.event(event.id);
      setModal({ kind: 'details', event: response?.event || response || event });
    } catch {
      setModal({ kind: 'details', event });
    }
  }

  async function showAttendees(event) {
    try {
      const response = await api.attendees(event.id);
      setModal({ kind: 'attendees', event, attendees: rows(response) });
    } catch (requestError) {
      notify(requestError.message || 'Could not load attendees.');
    }
  }

  async function publishEvent(formEvent) {
    formEvent.preventDefault();
    if (!activeUser) {
      notify('Choose an organizer from the user menu first.');
      return;
    }
    const form = new FormData(formEvent.currentTarget);
    const event = {
      title: form.get('title'),
      description: form.get('description'),
      category: form.get('category'),
      date: form.get('date'),
      location: form.get('location'),
      capacity: Number(form.get('capacity')),
      organizer_id: activeUser,
    };
    setBusy(true);
    try {
      await api.createEvent(event);
      setModal(null);
      notify('Your event is published.');
      await loadData();
    } catch (requestError) {
      notify(requestError.message || 'Could not publish this event.');
    } finally {
      setBusy(false);
    }
  }

  const studentTabs = [
    { id: 'discover', text: 'Discover Events', icon: Compass },
    { id: 'passes', text: 'My Passes', icon: Ticket },
  ];
  const roleTabs = role === 'organizer'
    ? [...studentTabs, { id: 'hosted', text: 'Organizer Studio', icon: CalendarDays }]
    : role === 'admin'
      ? [{ id: 'reports', text: 'Platform Reports', icon: LayoutDashboard }, studentTabs[0]]
      : studentTabs;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <a className="brand" href="#top" onClick={() => setView('discover')} aria-label="StudentHub home">
            <span className="brand-icon"><Activity size={23} strokeWidth={2.4} /></span>
            <span className="brand-copy"><strong>StudentHub</strong><small>Northgate State</small></span>
          </a>
          <nav className="main-nav" aria-label="Main navigation">
            {roleTabs.map(({ id, text, icon: Icon }) => (
              <button className={`nav-link ${view === id ? 'selected' : ''}`} key={id} onClick={() => setView(id)}>
                <Icon size={16} />{text}
              </button>
            ))}
          </nav>
          <div className="account-controls">
            <label className="select-control"><span>Role</span>
              <select aria-label="Select role" value={role} onChange={(event) => switchRole(event.target.value)}>
                <option value="student">Student</option><option value="organizer">Organizer</option><option value="admin">Admin</option>
              </select><ChevronDown className="select-chevron" size={14} />
            </label>
            <label className="select-control user-select"><span className="connection-dot" />
              <span className="control-caption">DB ID</span>
              <select aria-label="Select database user" value={activeUser} onChange={(event) => setActiveUser(event.target.value)}>
                {!users.length && <option value="">No users found</option>}
                {users.map((user) => <option key={userId(user)} value={userId(user)}>{user.name || user.email || userId(user)}</option>)}
              </select><ChevronDown className="select-chevron" size={14} />
            </label>
            <button className="icon-button refresh-button" onClick={loadData} aria-label="Refresh data" title="Refresh data"><RefreshCw size={17} /></button>
          </div>
        </div>
      </header>

      <main className="workspace" id="top">
        {error && <div className="error-banner" role="alert"><CircleHelp size={19} /><span><strong>Some live data could not load.</strong> {error}</span><button onClick={loadData}>Retry</button></div>}

        {view === 'reports' || role === 'admin' ? (
          <Reports events={events} users={users} registrations={registrations} loading={loading} onRefresh={loadData} />
        ) : view === 'passes' ? (
          <Passes registrations={myRegistrations} events={events} allRegistrations={registrations} onDetails={showDetails} onBrowse={() => setView('discover')} />
        ) : (
          <>
            <RoleBanner role={role} firstName={firstName} email={currentUser?.email} passCount={myRegistrations.length} hostedCount={hostedEvents.length} onPasses={() => setView('passes')} onCreate={() => setModal({ kind: 'create' })} />
            <section className="event-section">
              <div className="section-heading">
                <div><span className="eyebrow">CAMPUS CALENDAR</span><h2>{view === 'hosted' ? 'Your hosted events' : 'Find your next campus moment'}</h2><p>Good plans start with people. Find something happening on campus.</p></div>
                {role === 'organizer' && <button className="button button-secondary" onClick={() => setModal({ kind: 'create' })}><Plus size={17} /> Create Event</button>}
              </div>
              <div className="filter-row">
                <div className="category-list" role="group" aria-label="Filter events by category">
                  {categories.map((item) => <button key={item} className={`category-pill ${category === item ? 'active' : ''}`} onClick={() => setCategory(item)}>{item}</button>)}
                </div>
                <label className="search-box"><Search size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search campus events" /></label>
              </div>
              {loading ? <LoadingState /> : filteredEvents.length ? (
                <div className="event-grid">
                  {filteredEvents.map((event, index) => {
                    const count = registrationsFor(registrations, event).length;
                    const registered = myRegistrations.some((item) => String(item.event_id) === String(event.id));
                    const isOwner = role === 'organizer' && String(event.organizer_id) === activeUser;
                    return <EventCard key={event.id ?? index} event={event} count={count} registered={registered} isOwner={isOwner} role={role} busy={busy} onDetails={() => showDetails(event)} onReserve={() => reserveSpot(event)} onAttendees={() => showAttendees(event)} />;
                  })}
                </div>
              ) : <EmptyState title={events.length ? 'No matching events found' : 'No events to show yet'} text={events.length ? 'Try another category or search term.' : 'When campus events are added, they will appear here.'} />}
            </section>
          </>
        )}
      </main>

      <footer className="site-footer"><span>StudentHub Campus Network · Northgate State</span><span>Connected tables: users · events · registrations</span></footer>

      {toast && <div className="toast" role="status"><BadgeCheck size={18} /><span>{toast}</span><button onClick={() => setToast('')} aria-label="Dismiss message"><X size={15} /></button></div>}
      {modal && <Dialog modal={modal} events={events} registrations={registrations} busy={busy} onClose={() => setModal(null)} onCreate={publishEvent} onReserve={reserveSpot} />}
    </div>
  );
}

function RoleBanner({ role, firstName, email, passCount, hostedCount, onPasses, onCreate }) {
  const content = role === 'organizer'
    ? { badge: 'ORGANIZER MODE', title: `Launch campus events, ${firstName}.`, text: `Publish events, meet your attendees, and browse the campus calendar. You have ${hostedCount} hosted ${hostedCount === 1 ? 'event' : 'events'}.` }
    : { badge: 'STUDENT MODE', title: `Find your next campus moment, ${firstName}.`, text: `Browse live events across Northgate State and reserve your spot in one click. You have ${passCount} active ${passCount === 1 ? 'pass' : 'passes'}.` };
  return (
    <section className="role-banner">
      <div className="role-message"><div className="role-meta"><span className={`mode-badge ${role}`}>{content.badge}</span>{email && <span className="user-email">{email}</span>}</div><h1>{content.title}</h1><p>{content.text}</p></div>
      {role === 'organizer' ? <button className="button button-secondary" onClick={onCreate}><Plus size={18} /> Create Event</button> : <button className="button button-outline" onClick={onPasses}><Ticket size={17} /> My Passes <span className="button-count">{passCount}</span></button>}
    </section>
  );
}

function EventCard({ event, count, registered, isOwner, role, busy, onDetails, onReserve, onAttendees }) {
  const capacity = Number(event.capacity || 100);
  const percent = Math.min(100, Math.round((count / capacity) * 100));
  const status = attendanceStatus(event, count);
  const image = event.image_url || event.image || `https://images.unsplash.com/${photos[(String(event.id || 'a').length) % photos.length]}?auto=format&fit=crop&w=1000&q=82`;
  return (
    <article className="event-card">
      <div className="card-cover" style={{ backgroundImage: `linear-gradient(180deg, rgba(15,26,56,.02), rgba(15,26,56,.2)), url("${image}")` }}>
        <span className={`status-badge ${status.toLowerCase().replace(' ', '-')}`}>{status}</span>
        {isOwner && <span className="owner-badge">YOUR EVENT</span>}
        <span className="cover-spark">✳</span>
      </div>
      <div className="event-card-body">
        <div className="card-kicker"><span>{eventCategory(event)}</span><span>{count} / {event.capacity || '∞'} spots</span></div>
        <h3>{label(event)}</h3>
        <p className="event-description">{event.description || 'A chance to connect, learn, and enjoy campus life.'}</p>
        <div className="event-details"><span><CalendarDays size={16} />{eventDate(event)}</span><span><MapPin size={16} />{event.location || 'Campus'}</span></div>
        <div className="capacity-track" aria-label={`${percent}% capacity`}><span className={status.toLowerCase().replace(' ', '-')} style={{ width: `${percent}%` }} /></div>
      </div>
      <div className="event-card-footer">
        <button className="button button-outline button-small" onClick={onDetails}>Details <ArrowRight size={14} /></button>
        {isOwner && <button className="button button-secondary button-small" onClick={onAttendees}><Users size={15} /> Attendees</button>}
        {role !== 'admin' && <button className={`button button-small ${registered ? 'button-success' : 'button-primary'}`} onClick={onReserve} disabled={registered || status === 'FULL' || busy}>
          {registered ? <><Check size={15} /> Registered</> : status === 'FULL' ? 'Event Full' : 'Reserve Spot'}
        </button>}
      </div>
    </article>
  );
}

function Passes({ registrations, events, allRegistrations, onDetails, onBrowse }) {
  const passes = registrations.map((registration) => ({ registration, event: events.find((event) => String(event.id) === String(registration.event_id)) })).filter((item) => item.event);
  return (
    <>
      <section className="role-banner passes-banner"><div className="role-message"><div className="role-meta"><span className="mode-badge student">YOUR CAMPUS CALENDAR</span></div><h1>My registered passes</h1><p>All the campus events you have saved your spot for.</p></div><button className="button button-primary" onClick={onBrowse}><Compass size={17} /> Browse events</button></section>
      {passes.length ? <div className="passes-list">{passes.map(({ registration, event }) => <article className="pass-row" key={registration.id || `${event.id}-${registration.user_id}`}><div className="pass-icon"><Ticket size={22} /></div><div className="pass-copy"><span className="eyebrow">{eventCategory(event)}</span><h3>{label(event)}</h3><p><CalendarDays size={15} /> {eventDate(event)} <MapPin size={15} /> {event.location || 'Campus'}</p></div><span className="pass-attendance">{registrationsFor(allRegistrations, event).length} / {event.capacity || '∞'}</span><button className="button button-outline button-small" onClick={() => onDetails(event)}>View pass</button></article>)}</div> : <EmptyState title="No passes yet" text="Browse campus events and reserve your first spot." action={<button className="button button-primary" onClick={onBrowse}>Explore events</button>} />}
    </>
  );
}

function Reports({ events, users, registrations, loading, onRefresh }) {
  const totals = events.reduce((sum, event) => sum + Number(event.capacity || 0), 0);
  const averageFill = events.length ? Math.round(events.reduce((sum, event) => sum + registrationsFor(registrations, event).length / Number(event.capacity || 100), 0) / events.length * 100) : 0;
  const stats = [
    { label: 'TOTAL EVENTS', value: events.length, note: 'Across campus categories', icon: CalendarDays, color: 'blue' },
    { label: 'REGISTRATIONS', value: registrations.length, note: 'Live campus signups', icon: Ticket, color: 'green' },
    { label: 'AVG CAPACITY FILL', value: `${averageFill}%`, note: `${totals} total campus seats`, icon: Activity, color: 'orange' },
    { label: 'DATABASE USERS', value: users.length, note: 'Connected campus accounts', icon: Users, color: 'violet' },
  ];
  return (
    <>
      <section className="role-banner report-banner"><div className="role-message"><div className="role-meta"><span className="mode-badge admin">ADMIN REPORTS</span></div><h1>Campus engagement &amp; capacity reports</h1><p>Live overview across {events.length} campus events and {users.length} database accounts.</p></div><button className="button button-primary" onClick={onRefresh}><RefreshCw size={16} /> Refresh report</button></section>
      <section className="stats-grid">{stats.map(({ label: statLabel, value, note, icon: Icon, color }) => <article className="stat-card" key={statLabel}><div className={`stat-icon ${color}`}><Icon size={20} /></div><span className="eyebrow">{statLabel}</span><strong>{value}</strong><p>{note}</p></article>)}</section>
      <section className="report-layout">
        <div className="panel report-table-panel"><div className="panel-heading"><div><span className="eyebrow">LIVE DATABASE</span><h2>Event registration report</h2></div><span className="table-hint">events · registrations</span></div>
          {loading ? <LoadingState /> : events.length ? <div className="table-scroll"><table><thead><tr><th>Event title</th><th>Organizer</th><th>Fill</th><th>Status</th></tr></thead><tbody>{events.map((event) => {
            const count = registrationsFor(registrations, event).length;
            const percent = Math.min(100, Math.round(count / Number(event.capacity || 100) * 100));
            const status = attendanceStatus(event, count);
            return <tr key={event.id}><td><strong>{label(event)}</strong><small>{eventCategory(event)}</small></td><td className="mono-cell">{String(event.organizer_id || '—').slice(0, 14)}</td><td className="mono-cell">{count}/{event.capacity || '—'} <span className="fill-percent">({percent}%)</span></td><td><span className={`status-badge table-status ${status.toLowerCase().replace(' ', '-')}`}>{status}</span></td></tr>;
          })}</tbody></table></div> : <p className="panel-empty">No event data is available yet.</p>}
        </div>
        <aside className="panel utilization-panel"><div className="panel-heading"><div><span className="eyebrow">SEAT AVAILABILITY</span><h2>Capacity utilization</h2></div></div>
          <div className="utilization-list">{events.slice(0, 8).map((event) => {
            const count = registrationsFor(registrations, event).length;
            const percent = Math.min(100, Math.round(count / Number(event.capacity || 100) * 100));
            return <div className="utilization-item" key={event.id}><div className="utilization-label"><span>{label(event)}</span><strong>{percent}%</strong></div><div className="capacity-track"><span style={{ width: `${percent}%` }} /></div><small>{count} of {event.capacity || '—'} seats reserved</small></div>;
          })}{!events.length && <p className="panel-empty">Capacity data will appear when events are added.</p>}</div>
        </aside>
      </section>
      <div className="report-footnote"><ArrowDownToLine size={15} /> Metrics update when you refresh the report.</div>
    </>
  );
}

function Dialog({ modal, events, registrations, busy, onClose, onCreate, onReserve }) {
  const event = modal.event;
  const closeOnBackdrop = (click) => { if (click.target === click.currentTarget) onClose(); };
  return (
    <div className="modal-backdrop" onMouseDown={closeOnBackdrop}>
      <section className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-heading">
        <button className="icon-button modal-close" onClick={onClose} aria-label="Close dialog"><X size={19} /></button>
        {modal.kind === 'create' ? <>
          <span className="eyebrow">ORGANIZER STUDIO</span><h2 id="modal-heading">Create campus event</h2><p className="modal-intro">Share something great with your campus community.</p>
          <form className="event-form" onSubmit={onCreate}>
            <label>Event title<input name="title" required placeholder="e.g. Midnight Robotics Build-Off" /></label>
            <div className="form-grid"><label>Capacity<input name="capacity" type="number" min="1" max="5000" defaultValue="40" required /></label><label>Category<select name="category">{categories.slice(1).map((item) => <option key={item}>{item}</option>)}</select></label></div>
            <div className="form-grid"><label>Location<input name="location" required placeholder="Innovation Lab 204" /></label><label>Date<input name="date" type="date" required /></label></div>
            <label>Description<textarea name="description" rows="3" placeholder="What should students expect?" /></label>
            <div className="modal-actions"><button type="button" className="button button-outline" onClick={onClose}>Cancel</button><button className="button button-primary" disabled={busy}>{busy ? 'Publishing…' : 'Publish event'}</button></div>
          </form>
        </> : modal.kind === 'attendees' ? <>
          <span className="eyebrow">EVENT ROSTER</span><h2 id="modal-heading">{label(event)} attendees</h2><p className="modal-intro">{modal.attendees.length} {modal.attendees.length === 1 ? 'person has' : 'people have'} reserved a spot.</p>
          <div className="attendee-list">{modal.attendees.length ? modal.attendees.map((person, index) => <div className="attendee-row" key={person.id || index}><span className="avatar-dot">{(person.name || person.email || person.user_id || 'S').slice(0, 1).toUpperCase()}</span><span>{person.name || person.email || person.user_id || 'Student'}</span><Check size={16} /></div>) : <p className="panel-empty">No registrations yet.</p>}</div>
          <div className="modal-actions"><button className="button button-primary" onClick={onClose}>Done</button></div>
        </> : <>
          <span className="eyebrow">EVENT DETAILS</span><h2 id="modal-heading">{label(event)}</h2><p className="modal-intro">{event.description || 'Join your campus community for this event.'}</p>
          <div className="detail-list"><p><CalendarDays size={17} />{eventDate(event)}</p><p><MapPin size={17} />{event.location || 'Campus'}</p><p><Users size={17} />{registrationsFor(registrations, event).length} / {event.capacity || '∞'} spots reserved</p></div>
          <div className="modal-actions"><button className="button button-outline" onClick={onClose}>Close</button><button className="button button-primary" disabled={busy || attendanceStatus(event, registrationsFor(registrations, event).length) === 'FULL'} onClick={() => { onReserve(event); onClose(); }}>{busy ? 'Please wait…' : 'Reserve a spot'}</button></div>
        </>}
      </section>
    </div>
  );
}

function LoadingState() {
  return <div className="loading-state"><span className="loading-spinner" /><span>Loading live campus data…</span></div>;
}

function EmptyState({ title, text, action }) {
  return <div className="empty-state"><span className="empty-icon"><CalendarDays size={22} /></span><h3>{title}</h3><p>{text}</p>{action}</div>;
}
