'use strict';
const $=s=>document.querySelector(s), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])), money=n=>Number(n||0).toLocaleString('en-TZ'), now=()=>new Date().toISOString(), day=s=>s?new Date(s).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'Africa/Dar_es_Salaam'}):'Date to be announced', uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2), id=(p='')=>p+uid(), total=xs=>xs.reduce((a,x)=>a+x.amount,0), today=()=>new Date().toLocaleDateString('en-CA',{timeZone:'Africa/Dar_es_Salaam'});
const shapes={image:'M3 4h18v16H3z M3 16l5-5 4 4 3-3 6 6 M15 8h1',heart:'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l8.9 8.9 8.8-8.9a5.5 5.5 0 0 0 0-7.8Z',home:'M3 10 12 3l9 7v10h-6v-7H9v7H3z',wallet:'M3 6h16a2 2 0 0 1 2 2v11H3z M3 6l14-3v3 M16 12h5v4h-5z',calendar:'M3 5h18v16H3z M7 3v4 M17 3v4 M3 10h18',member:'M3 5h18v14H3z M7 10h4 M7 14h4 M15 10h3 M15 14h3',user:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z M4 21v-2a8 8 0 0 1 16 0v2',bell:'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9 M10 21h4',check:'M5 12l4 4L19 6',clock:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z M12 7v5l3 2',plus:'M12 5v14 M5 12h14',arrow:'M5 12h14 M13 6l6 6-6 6',left:'M19 12H5 M11 6l-6 6 6 6',download:'M12 3v12 M7 10l5 5 5-5 M4 16v5h16v-5',ticket:'M3 6h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4z M15 6v2 M15 11v2 M15 16v2',shield:'M12 3 21 7v5c0 5-9 9-9 9s-9-4-9-9V7z M8 12l3 3 5-5',award:'M12 3a6 6 0 1 0 0 12 6 6 0 0 0 0-12Z M8 14l-2 7 6-3 6 3-2-7',flame:'M12 3c2 6 8 7 8 13a8 8 0 0 1-16 0c0-4 3-7 5-9 0 4 2 4 2 4z',gift:'M3 9h18v4H3z M5 13h14v8H5z M12 9v12 M12 9C4 9 5 2 9 4l3 5c8 0 7-7 3-5z',lock:'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3',users:'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6 M2 20v-2a6 6 0 0 1 12 0v2 M16 5a3 3 0 0 1 0 6 M17 14a5 5 0 0 1 5 5',scan:'M3 8V3h5 M16 3h5v5 M21 16v5h-5 M8 21H3v-5 M3 12h18',file:'M5 3h9l5 5v13H5z M14 3v6h5 M8 13h8 M8 17h8',sun:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M12 2v3 M12 19v3 M2 12h3 M19 12h3 M5 5l2 2 M17 17l2 2 M5 19l2-2 M17 7l2-2',moon:'M20 15a9 9 0 0 1-11-11 9 9 0 1 0 11 11',chart:'M3 3v18h18 M7 16v-4 M12 16V7 M17 16v-8',close:'M6 6l12 12 M18 6 6 18',mail:'M3 5h18v14H3z M3 6l9 7 9-7',star:'m12 3 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z'};
const ico=n=>`<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${shapes[n]||shapes.star}"/></svg>`;
const brand = () => `<div class="brand">${ico('heart')}<div>AMORA<small>Foundation</small></div></div>`;
const seed=()=>{let date=new Date();let past=i=>new Date(date.getFullYear(),date.getMonth()-i,5,12).toISOString();return {version:2,people:[{id:'AMR-0001',name:'Amina Hassan',type:'member',status:'active',role:'Member',joined:'2026-07-01',email:'amina@example.invalid'},{id:'GST-0001',name:'Daniel M.',type:'guest',status:'active',role:'Guest',joined:now()},{id:'AMR-0002',name:'Demo Treasurer',type:'member',status:'active',role:'Treasurer',joined:'2026-07-01'}],events:[{id:'E1',name:'Garden Soirée',date:'',venue:'Venue to be announced',theme:'Black & White',price:25000,capacity:100,guest:true,description:'A gathering for the AMORA community.',status:'published'},{id:'E2',name:'Charity Visit',date:'',venue:'To be announced',theme:'Community outreach',price:0,capacity:50,guest:true,description:'Join our next charity activity.',status:'published'}],campaigns:[{id:'C1',name:'Community charity visit',goal:1000000,status:'active'}],payments:[...Array.from({length:5},(_,i)=>({id:'P'+i,person:'AMR-0001',purpose:'General contribution',amount:12000,date:past(i+1),reference:'DEMO'+i,status:'verified',receipt:'AMR-R00'+i})),{id:'P5',person:'AMR-0001',purpose:'Garden Soirée',event:'E1',amount:25000,date:past(0),reference:'DEMO-E1',status:'verified',receipt:'AMR-R005'},{id:'P6',person:'GST-0001',purpose:'Garden Soirée',event:'E1',amount:25000,date:now(),reference:'DEMO-GUEST',status:'pending'}],tickets:[{id:'DEMO-TICKET-AMINA-001',person:'AMR-0001',event:'E1',payment:'P5',used:false}],applications:[],suggestions:[],expenses:[],notifications:[{id:'N1',person:'AMR-0001',title:'Save your event ticket',message:'Download your QR ticket before the event.',date:now(),read:false}],audit:[],gifts:[],tasks:[],announcements:[],votes:[],certificates:[],attendance:[],settings:{consistentMonths:6,paymentAccount:'Not configured — demo only'}};};
const memoryStore={}; const store={getItem(k){try{return localStorage.getItem(k)}catch{return memoryStore[k]??null}},setItem(k,v){try{localStorage.setItem(k,v)}catch{memoryStore[k]=String(v)}}};let db;try{db=JSON.parse(store.getItem('amora-demo-v2'))||seed()}catch{db=seed()}let role='member',person='AMR-0001',page='home',adminTab='overview',theme=store.getItem('amora-theme')||'light';document.documentElement.dataset.theme=theme;
const save=()=>{store.setItem('amora-demo-v2',JSON.stringify(db))}, who=()=>db.people.find(x=>x.id===person)||db.people[0], own=()=>db.payments.filter(x=>x.person===person), verified=xs=>xs.filter(x=>x.status==='verified'), eventBy=i=>db.events.find(x=>x.id===i), personBy=i=>db.people.find(x=>x.id===i), isAdmin=()=>['admin','treasurer','staff'].includes(role), log=(action,detail)=>db.audit.unshift({date:now(),actor:role,action,detail}), notify=(p,title,message)=>db.notifications.unshift({id:id('N'),person:p,title,message,date:now(),read:false});
let toastTimer;
function toast(message, animation = '') {
  unmountToast?.();
  const host = $('#toast');
  host.classList.add('phase2-toast', 'on');
  host.innerHTML = `<div class="motion-inline">
    ${animation === 'download' ? `${riveArt('download-progress', 100)}<span data-ui-art="downloadLoader" class="universe-art"></span>` : animation ? statusArt(animation, 'check') : ''}
    <span data-ui-art="toast" data-ui-message="${esc(message)}">${esc(message)}</span>
  </div>`;
  unmountToast = enhanceStatusArt(host);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    host.classList.remove('on');
    unmountToast?.();
    unmountToast = undefined;
    host.replaceChildren();
  }, 3000);
}

function celebration(){if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;for(let i=0;i<26;i++){let el=document.createElement('i');el.className='confetti';let a=i*2.4,r=70+i%7*18;el.style.setProperty('--x',Math.cos(a)*r+'px');el.style.setProperty('--y',Math.sin(a)*r+'px');el.style.setProperty('--rot',i*51+'deg');el.style.background=['#20b76a','#eac46a','#6ae49f'][i%3];document.body.append(el);setTimeout(()=>el.remove(),1050)}}
const button=(text,action,cls='')=>`<button class="${cls}" ${cls.includes('legacy-contribute')?'data-ui-art="primary"':''} data-act="${esc(action)}">${text}</button>`, status=s=>`<span class="status ${esc(s)}">${esc(s[0].toUpperCase()+s.slice(1))}</span>`, empty=t=>`<div class="empty">${esc(t)}</div>`, stat=(label,value,cl='')=>`<div class="card"><p class="muted">${label}</p><div class="money ${cl}" style="margin-top:9px">${value}</div></div>`, heading=(title,sub='',act='')=>`<div class="heading"><div>${sub?`<p class="eyebrow" style="margin-bottom:6px">${sub}</p>`:''}<h1>${title}</h1></div>${act}</div>`, iconbox=n=>`<div class="tagicon">${ico(n)}</div>`;
const galleryNav = ['gallery', 'Gallery', 'image'];
const navs = () => {
  if (role === 'visitor') return [galleryNav];
  if (role === 'guest') return [['home','Home','home'],['giving','Giving','wallet'],['events','Events','calendar'],galleryNav,['join','Join','member']];
  if (role === 'staff') return [['scanner','Scanner','scan']];
  if (role === 'treasurer') return [['admin','Management','shield']];
  if (role === 'admin') return [['admin','Management','shield'],['home','Events','calendar'],galleryNav,['scanner','Scanner','scan']];
  return [['home','Home','home'],['giving','Giving','wallet'],['events','Events','calendar'],galleryNav,['membership','Membership','member'],['profile','Profile','user']];
};

function navHTML() {
  return navs().map(([path, label, icon]) => {
    const current = page === path ? ' class="active" aria-current="page"' : '';
    return `<button type="button" data-act="page:${path}"${current}>${ico(icon)}<span>${label}</span></button>`;
  }).join('');
}
let mountEvents;
let mountAnimation;
let mountPhase2;
let mountRive;
let mountUi;
let unmountPhase2;
let unmountToast;
let unmountEvents;
let unmountPageAnimation;
let unmountDialogAnimation;

const statusArt = (name, icon) => `<span class="status-art" data-animation="${name}" aria-hidden="true">${ico(icon)}</span>`;

const riveArt = (name, value = '', extra = '') => `<span class="rive-art ${extra}" data-rive="${name}" data-rive-value="${value}" aria-hidden="true"></span>`;

function enhanceStatusArt(root) {
  const cleanups = [
    ...Array.from(root.querySelectorAll('[data-animation]'), host => mountAnimation?.(host)),
    ...Array.from(root.querySelectorAll('[data-rive]'), host => mountRive?.(host)),
    ...Array.from(root.querySelectorAll('[data-ui-art]'), host => mountUi?.(host)),
  ];
  return () => cleanups.forEach(cleanup => cleanup?.());
}

const portalPages = { home, giving, events, membership, profile, join, notifications, admin, scanner, gallery };

function applyTheme() {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]').content = theme === 'dark' ? '#111312' : '#f6f8f6';
}

function render() {
  unmountEvents?.();
  unmountPhase2?.();
  unmountPageAnimation?.();
  unmountEvents = undefined;
  const p = who();
  const unread = db.notifications.some(n => n.person === person && !n.read);
  const roles = ['member', 'guest', 'visitor', 'admin', 'treasurer', 'staff'];
  if (personBy('GST-0001')?.type === 'member') roles.push('converted member');

  $('#app').innerHTML = `
    <header class="app-header">
      <div class="app-navigation">
        ${brand()}
        <nav class="nav" aria-label="Main navigation">${navHTML()}</nav>
      </div>
      <div class="actions">
        <label class="switch" title="Dark mode">
          <input id="theme" type="checkbox" role="switch" aria-label="Dark mode" ${theme === 'dark' ? 'checked' : ''}>
          <span class="slider" aria-hidden="true">${ico('sun')}${ico('moon')}</span>
        </label>
        ${riveArt('toggle', theme === 'dark', 'rive-theme')}
        ${role === 'visitor' ? '' : `<button type="button" class="quiet notification-button" data-act="page:notifications"
          aria-label="${unread ? 'Notifications (unread)' : 'Notifications'}"><span class="header-bell" data-ui-art="bell" aria-hidden="true"></span>${ico('bell')}${unread ? '<span class="unread-dot" aria-hidden="true"></span>' : ''}</button>
        <button type="button" class="avatar" data-act="page:profile" aria-label="Profile">${esc(p.name.slice(0, 1))}</button>`}
      </div>
    </header>
    <main class="wrap">
      <div class="demo">
        <span><strong>Demo workspace</strong> · Fictional data stored on this device</span>
        <label>Preview as <select id="role" aria-label="Preview role">
          ${roles.map(r => `<option value="${r}" ${r === role ? 'selected' : ''}>${r[0].toUpperCase() + r.slice(1)}</option>`).join('')}
        </select></label>
      </div>
      <div id="content" tabindex="-1">${(portalPages[page] || home)()}</div>
    </main>
    <nav class="mobile" aria-label="Mobile navigation">${navHTML()}</nav>`;

  $('#theme').onchange = e => {
    theme = e.target.checked ? 'dark' : 'light';
    applyTheme();
    store.setItem('amora-theme', theme);
    $('.rive-theme').dataset.riveValue = String(theme === 'dark');
  };
  $('#role').onchange = e => {
    role = e.target.value;
    person = ['guest', 'converted member'].includes(role) ? 'GST-0001' : role === 'treasurer' ? 'AMR-0002' : 'AMR-0001';
    if (location.hash.startsWith('#gallery')) history.replaceState(null, '', location.pathname + location.search);
    page = role === 'visitor' ? 'gallery' : isAdmin() ? 'admin' : 'home';
    adminTab = 'overview';
    render();
    $('#role').focus();
  };

  unmountPageAnimation = enhanceStatusArt($('#app'));

  const phase2Host = $('#phase2');
  if (phase2Host && mountPhase2) {
    const kind = phase2Host.dataset.view;
    if (kind === 'membership') unmountPhase2 = mountPhase2(phase2Host, { kind, member: memberModel() });
    else unmountPhase2 = mountPhase2(phase2Host, {
      kind, events: db.events.filter(event => kind === 'gallery-admin' || event.status === 'published').map(({ id, name }) => ({ id, name })),
    });
  }

  const eventsHost = $('#welcomeEvents');
  if (eventsHost && mountEvents) {
    unmountEvents = mountEvents(eventsHost, upcomingEvents().map(event => ({
      id: event.id,
      name: event.name,
      theme: event.theme || 'Upcoming event',
      date: day(event.date),
      venue: event.venue,
      price: event.price ? `TZS ${money(event.price)}` : 'Free',
      registration: eventRegistration(event),
    })));
  }

  const card = $('.membership');
  if (card && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    card.onpointermove = event => {
      if (event.pointerType === 'touch') return;
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--ry', ((event.clientX - rect.left) / rect.width - 0.5) * 15 + 'deg');
      card.style.setProperty('--rx', ((event.clientY - rect.top) / rect.height - 0.5) * -12 + 'deg');
    };
    card.onpointerleave = () => {
      card.style.setProperty('--rx', '0deg');
      card.style.setProperty('--ry', '0deg');
    };
  }
}
function eventCard(e){return `<article class="event"><div class="row"><span class="eyebrow">${esc(e.theme||'Upcoming event')}</span><span class="eyebrow">${e.price?money(e.price)+' TZS':'Free'}</span></div><div><h2>${esc(e.name)}.</h2><p class="sub">${esc(day(e.date))} · ${esc(e.venue)}</p></div>${button('View event '+ico('arrow'),'event:'+e.id)}</article>`}
function eventRegistration(event) {
  const pass = db.tickets.find(ticket => ticket.person === person && ticket.event === event.id && !ticket.revoked);
  if (pass) return { action: 'ticket:' + pass.id, label: 'View pass' };
  return event.price ? { action: 'pay:event:' + event.id, label: 'Submit contribution' }
    : { action: 'free:' + event.id, label: 'Register free' };
}

const upcomingEvents = () => db.events.filter(event => event.status === 'published' && (role !== 'guest' || event.guest));

function home() {
  return heading(`Hey, ${esc(who().name.split(' ')[0])}.`, 'Welcome to Amora') + `
    <div id="welcomeEvents">
      <div class="row">
        <h2 id="events-heading">Upcoming events</h2>
        <div class="coverflow-controls">
          <button type="button" class="small" data-act="carousel:-1" aria-label="Previous event">${ico('left')}</button>
          <button type="button" class="small" data-act="carousel:1" aria-label="Next event">${ico('arrow')}</button>
        </div>
      </div>
      <div class="carousel" id="eventsCarousel" tabindex="0" role="region" aria-labelledby="events-heading">
        ${upcomingEvents().map(eventCard).join('')}
        <article class="event suggest">
          ${iconbox('plus')}
          <div><h2>Suggest an event</h2><p class="sub">What should Amora organize next?</p></div>
          ${button('Share your idea ' + ico('arrow'), 'suggest', 'primary')}
        </article>
      </div>
    </div>
    <div class="grid split section"><div class="card balance home-balance"><p class="balance-label">${ico('wallet')} Your verified contributions</p><div class="money big"><small>TZS</small> ${money(total(verified(own())))}</div>${button('Contribution history '+ico('arrow'),'page:giving','small')}</div><div class="card stack"><h2>${role==='guest'?'Guest access':'Your membership'}</h2><div class="left">${iconbox(role==='guest'?'user':'shield')}<div><h3>${esc(who().name)}</h3><p class="muted">${esc(who().id)} · ${esc(who().status)}</p></div></div>${button(role==='guest'?'Request membership':'View membership card',role==='guest'?'page:join':'page:membership')}</div></div><div class="section grid split"><div class="card"><h2>Fundraising</h2>${db.campaigns.map(c=>{let sum=total(verified(db.payments).filter(p=>p.campaign===c.id));return `<div class="section"><h3>${esc(c.name)}</h3><div class="money" style="margin-top:8px">${money(sum)} <small>TZS</small></div><div class="progress"><span style="width:${Math.min(100,sum/c.goal*100)}%"></span></div><div class="row muted"><small>Goal: ${money(c.goal)} TZS</small>${button('Contribute','pay:campaign:'+c.id,'small')}</div></div>`}).join('')}</div><div class="card"><h2>Announcements</h2>${db.announcements.length?db.announcements.map(a=>`<div class="line"><div><h3>${esc(a.title)}</h3><p class="muted">${esc(a.message)}</p></div></div>`).join(''):empty('No announcements yet.')}${button('Explore gallery','page:gallery','small')}</div></div>`
}
function paymentRows(payments, admin = false) {
  if (!payments.length) return empty('No payments found.');

  return payments.slice().reverse().map(payment => {
    const { id, status: state, purpose, date, amount } = payment;
    const icon = state === 'verified' ? 'check' : state === 'pending' ? 'clock' : 'file';
    const amountClass = state === 'verified' ? 'green' : state === 'pending' ? 'amber' : '';
    return `<div class="line payment-line">
      <div class="left">
        ${state === 'rejected' ? statusArt('payment-error','close') : iconbox(icon)}
        <div class="payment-label">
          <h3>${esc(purpose)}</h3>
          <small class="muted">${admin ? esc(personBy(payment.person)?.name) + ' · ' : ''}${day(date)}</small>
        </div>
      </div>
      <div class="payment-summary">
        <div class="amount ${amountClass}">TZS ${money(amount)}</div>
        ${status(state)}
        ${state === 'verified' ? button('Receipt', 'receipt:' + id, 'small quiet') : ''}
        ${admin && state === 'pending' && role === 'treasurer' ? button('Review', 'review:' + id, 'small') : ''}
      </div>
    </div>`;
  }).join('');
}

const givingStatuses = [
  ['all', 'All statuses'], ['verified', 'Verified'], ['pending', 'Pending'], ['rejected', 'Rejected'],
];
const monthFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Africa/Dar_es_Salaam', year: 'numeric', month: '2-digit',
});

function updateGivingHistory() {
  const filter = $('#giving-status').value;
  const payments = own().filter(payment => filter === 'all' || payment.status === filter);
  $('#giving-history').innerHTML = paymentRows(payments);
  $('#giving-results').textContent = `${payments.length} ${payments.length === 1 ? 'contribution' : 'contributions'}`;
}

function givingMetric(label, amount, icon, amountClass = '', animation = '') {
  return `<div class="card left giving-metric">
    ${animation ? statusArt(animation, icon) : iconbox(icon)}
    <div><p class="muted">${label}</p><p class="money ${amountClass}"><small>TZS</small> ${money(amount)}</p></div>
  </div>`;
}
function giving() {
  const payments = own();
  const verifiedPayments = verified(payments);
  const month = monthFormat.format(new Date());
  const thisMonth = verifiedPayments.filter(payment => monthFormat.format(new Date(payment.date)) === month);
  const pending = payments.filter(payment => payment.status === 'pending');

  return heading('My contributions', 'Giving', button(ico('plus') + ' Submit contribution', 'pay', 'primary legacy-contribute')) + `
    <div class="card balance giving-balance">
      <p class="balance-label">${ico('wallet')} Lifetime verified contributions</p>
      <div class="money big"><small>TZS</small> ${money(total(verifiedPayments))}</div>
    </div>
    <div class="grid section giving-metrics">
      ${givingMetric('This month · verified', total(thisMonth), 'calendar')}
      ${givingMetric('Pending verification', total(pending), 'clock', 'amber', pending.length > 0 ? 'payment-spinner' : '')}
    </div>
    <div class="grid section giving-details">
      <section class="card" aria-labelledby="giving-heading">
        <div class="row giving-toolbar">
          <h2 id="giving-heading" class="motion-inline">${payments.length ? statusArt('transactions','wallet') : ''} Contribution history</h2>
          ${button(ico('download') + ' CSV', 'statement', 'small')}
        </div>
        <div class="row giving-filters">
          <label for="giving-status">Status</label>
          <select id="giving-status" aria-controls="giving-history">
            ${givingStatuses.map(([value, label]) => `<option value="${value}">${label}</option>`).join('')}
          </select>
          <p id="giving-results" role="status">${payments.length} ${payments.length === 1 ? 'contribution' : 'contributions'}</p>
        </div>
        <div id="giving-history">${paymentRows(payments)}</div>
      </section>
      <section class="card giving-passes">
        <h2>Your event passes</h2>
        ${ticketsHTML()}
        ${db.tickets.some(ticket => ticket.person === person) ? `<div class="notice section">${ico('download')} Save your QR ticket before the event. You’ll need it at the entrance.</div>` : ''}
      </section>
    </div>`;
}
function ticketsHTML(){let ts=db.tickets.filter(t=>t.person===person);return ts.length?ts.map(t=>`<div class="line"><div class="left">${iconbox('ticket')}<div><h3>${esc(eventBy(t.event)?.name)}</h3><small class="muted">${t.used?'Entry recorded':'Ready to download'}</small></div></div>${button('View pass','ticket:'+t.id,'small')}</div>`).join(''):empty('No event passes yet.')}
function events(){return heading('Events','What’s coming up')+`<div class="carousel">${upcomingEvents().map(eventCard).join('')}<article class="event suggest"><h2>Suggest an event.</h2>${button('Share your idea','suggest','primary')}</article></div><div class="card section"><h2>My event passes</h2>${ticketsHTML()}</div>`}
function memberModel() {
  const member = who();
  const giving = verified(own());
  const monthSet = new Set(giving.map(payment => payment.date.slice(0, 7)));
  const month = new Date();
  month.setUTCDate(1);
  let streak = 0;
  if (!monthSet.has(month.toISOString().slice(0, 7))) month.setUTCMonth(month.getUTCMonth() - 1);
  while (monthSet.has(month.toISOString().slice(0, 7)) && streak < 100) {
    streak++;
    month.setUTCMonth(month.getUTCMonth() - 1);
  }
  const goal = db.settings.consistentMonths;
  return { ...member, joined: day(member.joined), streak, goal,
    badges: [
      { label: 'First Giving', earned: giving.length > 0 },
      { label: 'Giving streak', earned: streak >= 3 },
      { label: 'Consistent Giver', earned: streak >= goal },
      { label: 'Leadership', earned: member.role !== 'Member' },
      { label: 'Volunteer', earned: false },
      { label: 'Recognition', earned: db.gifts.some(gift => gift.person === person) },
    ],
    certificates: db.certificates.filter(item => item.person === person).map(item => ({ ...item, date: day(item.date) })),
    gifts: db.gifts.filter(item => item.person === person),
  };
}

function membership(){if(who().type==='guest')return join();let p=who(),v=verified(own()),monthSet=new Set(v.map(x=>x.date.slice(0,7))), streak=0;let d=new Date();d.setDate(1);if(!monthSet.has(d.toISOString().slice(0,7)))d.setMonth(d.getMonth()-1);while(monthSet.has(d.toISOString().slice(0,7))&&streak<100){streak++;d.setMonth(d.getMonth()-1)}let goal=db.settings.consistentMonths, achieved=streak>=goal;let badges=[['heart','First Giving',v.length>0],['flame','Giving streak',streak>=3],['award','Consistent Giver',achieved],['shield','Leadership',p.role!=='Member'],['star','Volunteer',false],['gift','Recognition',db.gifts.some(g=>g.person===person)]];return heading('My membership','Member identity')+'<div id="phase2" data-view="membership">'+`<div class="membership"> <div class="row">${brand()}${ico('shield')}</div><div class="member-name">${esc(p.name)}</div><p class="muted">${esc(p.role)} · ${esc(p.status)}</p><div class="row" style="margin-top:25px"><div><div class="eyebrow" style="color:#afcbb9">Member ID</div><strong>${esc(p.id)}</strong></div>${button(ico('download')+' Save','membercard','small')}</div></div><div class="row"><h2>Rewards & achievements</h2><small class="green">${badges.filter(b=>b[2]).length} unlocked</small></div><div class="grid three" style="margin-top:12px">${badges.map(([i,n,ok])=>`<div class="card reward ${ok?'':'locked'}">${iconbox(i)}<h3>${n}</h3><small class="muted">${ok?'Unlocked':'Locked'}</small></div>`).join('')}</div><div class="card section"><div class="row"><div class="left">${iconbox('award')}<div><h3>Consistent Giver Certificate</h3><small class="muted">${Math.min(goal,streak)} of ${goal} consecutive months</small></div></div><strong class="green">${Math.min(100,Math.floor(streak/goal*100))}%</strong></div><div class="progress"><span style="width:${Math.min(100,streak/goal*100)}%"></span></div><small class="muted">${achieved?'You qualify for a certificate.':`${goal-streak} qualifying month(s) remaining.`+'</div>'}</small>${achieved?button('Download demo certificate','certificate','small'):''}</div><div class="grid split section"><div class="card"><h2>My certificates</h2>${db.certificates.filter(c=>c.person===person).map(c=>`<div class="line"><div>${esc(c.title)}</div>${button('Download','cert:'+c.id,'small')}</div>`).join('')||empty('No issued certificates yet.')}</div><div class="card"><h2>My gifts</h2>${db.gifts.filter(g=>g.person===person).map(g=>`<div class="line">${esc(g.title)} ${status(g.status)}</div>`).join('')||empty('No gifts yet.')}</div></div>`+'</div>'}
function join(){let a=db.applications.find(x=>x.person===person);return heading('Join AMORA','Membership request')+`<div class="card" style="max-width:640px">${a?`<h2>Your application</h2><p class="section">${status(a.status)}</p><p class="muted" style="margin-top:10px">${a.status==='approved'?'Approved in this demo. Your guest records remain attached.':'Our administrators review membership requests.'}</p>`:`<h2>Tell us a little about yourself.</h2><form data-form="join"><label>Full name</label><input name="name" required value="${esc(who().name)}"><label>Why do you want to join AMORA?</label><textarea name="reason" required></textarea><label>What can you contribute apart from money?</label><textarea name="skills" required></textarea><button class="primary legacy-member" data-ui-art="member"><span>Submit membership request</span>${riveArt('kellia-button', false)}</button></form>`}</div>`}
function notifications(){let ns=db.notifications.filter(n=>n.person===person);return heading('Notifications','Your updates',button('Mark all read','readall','small'))+`<div class="card">${ns.length ? `<p class="motion-inline">${statusArt('notification-bell','bell')} Recent updates</p>` : ''}${ns.map(n=>`<div class="line"><div class="left">${iconbox(n.title.includes('ticket')?'ticket':'bell')}<div><h3>${esc(n.title)}</h3><p class="muted">${esc(n.message)}</p><small class="muted">${day(n.date)}</small></div></div>${n.read?'':status('new')}</div>`).join('')||`<div class="empty notification-empty">${statusArt('empty-notifications', 'bell')}<p>You’re all caught up.</p></div>`}</div>`}
function profile(){let p=who();return heading('Profile','Your details')+`<div class="grid split"><div class="card"><h2>Personal information</h2><form data-form="profile"><label>Full name</label><input name="name" value="${esc(p.name)}" required><label>Email (demo)</label><input type="email" name="email" value="${esc(p.email||'')}"><label>Phone (demo)</label><input name="phone" value="${esc(p.phone||'')}"><button class="primary">Save changes</button></form></div><div class="card stack"><h2>Preferences</h2><p>${esc(p.id)} · ${esc(p.type)}</p>${button('Reset sample workspace','reset','danger')}<p class="muted">Do not enter real personal or financial information. This prototype is not authenticated.</p>${button('Open-source credits','credits','small')}</div></div>`}
function gallery() {
  return heading('Gallery') + `<div id="phase2" data-view="gallery"><p class="empty" role="status">Loading gallery…</p></div>`;
}

const tabs={overview:'Overview',payments:'Payments',people:'Members & guests',applications:'Applications',events:'Events',finance:'Finance',suggestions:'Suggestions',rewards:'Rewards',campaigns:'Campaigns',announcements:'Announcements',gallery:'Gallery Management',audit:'Audit log'};
function table(head,rows){return `<div class="tablewrap"><table><thead><tr>${head.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`}
function admin(){if(!isAdmin())return home();if(role==='staff')return scanner();let allowed=role==='treasurer'?['overview','payments','finance','audit']:Object.keys(tabs);if(!allowed.includes(adminTab))adminTab='overview';let body='', v=verified(db.payments), spent=total(db.expenses.filter(e=>e.status==='approved'));switch(adminTab){case'overview':body=`<div class="card balance"><p class="muted">Total verified contributions</p><div class="money big">${money(total(v))} <small>TZS</small></div></div><div class="grid four section">${stat('Official members',db.people.filter(p=>p.type==='member').length)}${stat('Outside guests',db.people.filter(p=>p.type==='guest').length)}${stat('Pending payments',db.payments.filter(p=>p.status==='pending').length)}${stat('Membership requests',db.applications.filter(a=>a.status==='pending').length)}</div><div class="grid split section"><div class="card"><h2>Contribution activity</h2><div class="bars">${Array.from({length:6},(_,i)=>{let d=new Date();d.setDate(1);d.setMonth(d.getMonth()-5+i);let val=total(v.filter(p=>p.date.slice(0,7)===d.toISOString().slice(0,7)));return `<div class="barcol"><span>${money(val)}</span><div class="bar" style="height:${Math.max(1,Math.min(100,val/Math.max(...v.map(x=>x.amount),1)*75))}%"></div>${d.toLocaleDateString('en',{month:'short'})}</div>`}).join('')}</div></div><div class="card"><h2>Pending payment queue</h2>${paymentRows(db.payments.filter(p=>p.status==='pending'),true)}</div></div>`;break;
case'payments':body=`<div class="card"><div class="row"><h2>All payment records</h2>${role==='treasurer'?button('Record payment','manualpay','primary'):''}</div>${role==='admin'?'<p class="notice" style="margin-top:12px">Only the treasurer can verify or reverse payments.</p>':''}${paymentRows(db.payments,true)}</div>`;break;
case'people':body=`<div class="card"><div class="row"><h2>People directory</h2>${button(ico('plus')+' Add person','addperson','primary')}</div>${table(['Name','Type','Status','Contributions','Manage'],db.people.map(p=>[esc(p.name),esc(p.type),status(p.status),`<span class="green">${money(total(v.filter(x=>x.person===p.id)))} TZS</span>`,button(p.status==='active'?'Suspend':'Activate','toggleperson:'+p.id,'small')]))}</div>`;break;
case'applications':body=`<div class="card"><h2>Membership applications</h2>${db.applications.map(a=>`<div class="line"><div><h3>${esc(a.name)} ${status(a.status)}</h3><p>${esc(a.reason)}</p><p class="muted">${esc(a.skills)}</p></div>${a.status==='pending'?`<div class="stack">${button('Approve','approveapp:'+a.id,'primary small')}${button('Reject','rejectapp:'+a.id,'small danger')}</div>`:''}</div>`).join('')||empty('No applications yet.')}</div>`;break;
case'events':body=`<div class="card"><div class="row"><h2>Manage events</h2>${button('Create event','addevent','primary')}</div>${table(['Event','Price','Status','Capacity','Action'],db.events.map(e=>[esc(e.name),money(e.price),status(e.status),e.capacity,button('Edit','editevent:'+e.id,'small')+button(e.status==='published'?'Unpublish':'Publish','toggleevent:'+e.id,'small')]))}</div>`;break;
case'finance':body=`<div class="grid three">${stat('Income',money(total(v))+' <small>TZS</small>')}${stat('Approved expenses',money(spent)+' <small>TZS</small>')}${stat('Recorded balance',money(total(v)-spent)+' <small>TZS</small>')}</div><div class="card section"><div class="row"><h2>Expenses</h2>${role==='treasurer'?button('Record expense','expense','primary'):''}</div>${db.expenses.map(e=>`<div class="line"><div><h3>${esc(e.title)}</h3>${status(e.status)}</div><div class="amount">${money(e.amount)} TZS</div>${e.status==='pending'&&role==='admin'?button('Approve','approveexpense:'+e.id,'small'):''}</div>`).join('')||empty('No expenses recorded.')}${button('Export ledger CSV','ledger','small')}</div>`;break;
case'suggestions':body=`<div class="card"><h2>Event suggestions</h2>${db.suggestions.map(s=>`<div class="line"><div><h3>${esc(s.title)}</h3><p>${esc(s.description)}</p><small class="muted">${esc(personBy(s.person)?.name)} · ${status(s.status)}</small></div>${s.status==='pending'?button('Mark reviewed','reviewsuggestion:'+s.id,'small'):''}</div>`).join('')||empty('No suggestions yet.')}</div>`;break;
case'rewards':body=`<div class="card stack"><h2>Rewards & recognition</h2><form data-form="criteria"><label>Consecutive giving months required</label><input type="number" min="1" max="36" name="months" value="${db.settings.consistentMonths}" required><button class="primary">Save criteria</button></form><div class="row">${button('Award certificate','award')}${button('Allocate gift','gift')}</div>${db.certificates.map(c=>`<div class="line">${esc(c.title)} · ${esc(personBy(c.person)?.name)}</div>`).join('')}${db.gifts.map(g=>`<div class="line">${esc(g.title)} · ${esc(personBy(g.person)?.name)} ${status(g.status)}</div>`).join('')}</div>`;break;
case'campaigns':body=`<div class="card"><div class="row"><h2>Fundraising campaigns</h2>${button('New campaign','campaign','primary')}</div>${db.campaigns.map(c=>`<div class="line"><div><h3>${esc(c.name)}</h3><p class="muted">Goal: ${money(c.goal)} TZS</p></div><div class="amount">${money(total(v.filter(p=>p.campaign===c.id)))}</div></div>`).join('')}</div>`;break;
case'announcements':body=`<div class="card"><div class="row"><h2>Announcements</h2>${button('Publish update','announce','primary')}</div>${db.announcements.map(a=>`<div class="line"><div><h3>${esc(a.title)}</h3><p>${esc(a.message)}</p></div></div>`).join('')||empty('No announcements yet.')}</div>`;break;
case'gallery':body = '<div id="phase2" data-view="gallery-admin"><p class="empty" role="status">Loading gallery management…</p></div>';break;
case'audit':body=`<div class="card"><h2>Activity log (demo)</h2>${table(['Date','Role','Action','Details'],db.audit.map(a=>[day(a.date),esc(a.actor),esc(a.action),esc(a.detail)]))}</div>`;break;}
return heading(role==='treasurer'?'Treasurer workspace':'Administration','AMORA management')+`<div class="adminnav">${allowed.map(t=>button(tabs[t],'tab:'+t,t===adminTab?'active':'')).join('')}</div>${body}`}
function scanner(){if(!['admin','staff'].includes(role))return home();return heading('Entry scanner','Event staff')+`<div class="grid split"><div class="card stack"><div style="background:#11271b;border-radius:16px;padding:48px;text-align:center;color:#67e89e">${ico('scan').replace('class="icon"','class="icon" style="width:92px;height:92px"')}</div><h2>Verify ticket</h2><form data-form="scan"><label>Event</label><select name="event">${db.events.map(e=>`<option value="${esc(e.id)}">${esc(e.name)}</option>`).join('')}</select><label>Ticket code</label><input name="code" required placeholder="Enter or paste QR contents"><button class="primary">Check ticket</button></form>${button('Start camera scanner','camera')}<div id="camera"></div><p class="muted">Camera scanning requires HTTPS or localhost and a browser supporting BarcodeDetector. Manual lookup is always available.</p></div><div class="card"><h2>Attendance</h2>${db.tickets.filter(t=>t.used).map(t=>`<div class="line"><div>${esc(personBy(t.person)?.name)}<br><small class="muted">${esc(eventBy(t.event)?.name)}</small></div>${status('checked in')}</div>`).join('')||empty('No check-ins recorded.')}</div></div>`}
let stream=null, scanTimer=null;function stopCamera(){if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;clearTimeout(scanTimer);scanTimer=null}const dlg=$('#dialog');
function releaseDialogArt() {
  unmountDialogAnimation?.();
  unmountDialogAnimation = undefined;
  dlg.querySelector('.formerror')?.cleanupMotion?.();
}
function modal(title,body){releaseDialogArt();dlg.innerHTML=`<div class="row no-print" style="margin-bottom:16px"><h2 id="dialog-title">${title}</h2><button type="button" class="quiet small" data-act="close" aria-label="Close dialog">${ico('close')}</button></div>${body}`;if(!dlg.open)dlg.showModal();unmountDialogAnimation=enhanceStatusArt(dlg)}function close(){releaseDialogArt();dlg.close();stopCamera()}
dlg.addEventListener('close',()=>{
  if (!dlg.open) { releaseDialogArt(); stopCamera(); }
});const field=(label,name,type='text',value='',extra='')=>`<label for="modal-${name}">${label}</label><input id="modal-${name}" name="${name}" type="${type}" value="${esc(value)}" required ${extra}>`, area=(label,name,val='')=>`<label for="modal-${name}">${label}</label><textarea id="modal-${name}" name="${name}" required>${esc(val)}</textarea>`, select=(label,name,options,selected='')=>`<label for="modal-${name}">${label}</label><select id="modal-${name}" name="${name}" required>${options.map(([v,l])=>`<option value="${esc(v)}" ${v===selected?'selected':''}>${esc(l)}</option>`).join('')}</select>`, form=(name,body,submit='Save',extra='')=>`<form data-form="${name}" ${extra}>${body}<p class="formerror" role="alert"></p><button class="primary">${submit}</button></form>`, peopleOptions=()=>db.people.filter(p=>p.status==='active').map(p=>[p.id,p.name+' · '+p.type]);
function paymentForm(kind='',key='',manual=false){let options=[['general','General contribution'],...db.events.filter(e=>e.status==='published'&&(role!=='guest'||e.guest)).map(e=>['event:'+e.id,e.name]),...db.campaigns.filter(c=>c.status==='active').map(c=>['campaign:'+c.id,c.name])];let e=eventBy(key);modal(manual?'Record historical payment':'Submit contribution',`<p class="notice">Demo only. Do not send money or upload real evidence. Payment destination: ${esc(db.settings.paymentAccount)}</p>${kind==='campaign' ? `<p class="motion-inline">${statusArt('charity','heart')} Support this campaign</p>` : ''}`+form(manual?'manualpay':'pay', (manual?select('Contributor','person',peopleOptions()):'')+select('Purpose','purpose',options,kind?kind+':'+key:'general')+field('Amount (TZS)','amount','number',e?.price||'','min="1" max="1000000000" step="1"')+field('Transaction reference','reference','text','','maxlength="100"')+field('Payment date','date','date',today())+`<label>Sample payment proof (optional in demo)</label><input type="file" name="proof" accept="image/png,image/jpeg,application/pdf"><small class="muted">The demo stores only the filename, not the document.</small>`,'Submit for review'))}
function eventForm(e){modal(e?'Edit event':'Create event',form('event',field('Event name','name','text',e?.name||'')+`<label>Date</label><input type="date" name="date" value="${esc(e?.date?.slice(0,10)||'')}">`+field('Venue','venue','text',e?.venue||'')+field('Theme','theme','text',e?.theme||'Community')+field('Admission (TZS)','price','number',e?.price??0,'min="0" step="1"')+field('Capacity','capacity','number',e?.capacity??100,'min="1" step="1"')+select('Audience','guest',[['yes','Members and guests'],['no','Members only']],e?.guest===false?'no':'yes')+area('Description','description',e?.description||''),'Save event',`data-id="${esc(e?.id||'')}"`))}
function issueTicket(p,e){if(!e||e.status!=='published')return null;const old=db.tickets.find(t=>t.person===p.person&&t.event===e.id&&!t.revoked);if(old)return old;if(db.tickets.filter(t=>t.event===e.id&&!t.revoked).length>=e.capacity)return null;let t={id:id('DEMO-'),person:p.person,event:e.id,payment:p.id||null,used:false};db.tickets.push(t);notify(p.person,'Download your QR ticket','Save your ticket now. You will need it at the event entrance.');return t}
function approvePayment(p){if(role!=='treasurer'||p.status!=='pending')throw Error('Only the treasurer may verify a pending payment.');p.status='verified';p.receipt='AMR-'+uid().slice(0,12).toUpperCase();p.verifiedAt=now();let e=eventBy(p.event), evSum=total(verified(db.payments).filter(x=>x.person===p.person&&x.event===p.event));if(e&&evSum>=e.price)issueTicket(p,e);notify(p.person,'Contribution verified',money(p.amount)+' TZS has been added to your verified contributions.');log('Payment verified',p.reference);save()}
function qrCanvas(canvas,text){let qr=new QRCode(-1,1);qr.addData(text);qr.make();let ctx=canvas.getContext('2d'), n=qr.getModuleCount(), u=Math.floor(canvas.width/(n+8)), margin=Math.floor((canvas.width-n*u)/2);ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#10291c';for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(qr.isDark(y,x))ctx.fillRect(margin+x*u,margin+y*u,u,u)}
function receipt(p,t){let ev=t?eventBy(t.event):null,owner=personBy(t?.person||p?.person), title=ev?.name||p?.purpose||'Contribution', value=t?total(verified(db.payments).filter(x=>x.person===t.person&&x.event===t.event)):p.amount, serial=t?.id||p.receipt;modal(t?'Your event pass':'Contribution receipt',`<div class="ticket celebrate"><div class="ticket-top"><div class="row">${brand()}${ico('shield')}</div><p class="eyebrow" style="color:#a5c8b3;margin-top:18px">${t?'EVENT PASS · ADMIT ONE':'VERIFIED CONTRIBUTION'} / DEMO</p><h2 style="font-size:30px;margin-top:8px">${esc(title)}</h2></div><div class="ticket-body"><p class="muted">Amount verified</p><div class="money">${money(value)} <small>TZS</small></div><p class="receipt-verification">${t?ico('check'):statusArt('verified-payment','check')} ${t&&!p?'Admission authorized':'Payment verified'}</p>${!t ? `<p class="motion-inline muted">${statusArt('giving-heart','heart')} Thank you for supporting Amora.</p>` : ''}<div class="ticket-sep"></div><div class="row"><div><small class="muted">${t?'Attendee':'Contributor'}</small><h3>${esc(owner?.name)}</h3></div><div style="text-align:right"><small class="muted">${t?'Event date':'Payment date'}</small><h3>${esc(day(t?ev?.date:p?.date))}</h3></div></div><div class="ticket-sep"></div>${t?'<canvas class="qr" id="passqr" width="320" height="320" aria-label="Ticket QR code"></canvas>':''}<p style="font-size:11px;overflow-wrap:anywhere;text-align:center" class="muted">${esc(serial)}</p><p style="font-size:11px;text-align:center;margin-top:8px" class="muted">DEMONSTRATION ONLY · NOT VALID FOR REAL ADMISSION</p></div></div>${t?'<div class="notice section no-print">Download and save your QR ticket now. You will need to present it at the event entrance. Keep it private.</div>':''}<div class="grid section no-print">${button(ico('download')+' PNG','dl:png:'+ (t?'ticket:':'receipt:')+(t?.id||p.id),'primary')}${button(ico('download')+' PDF','dl:pdf:'+(t?'ticket:':'receipt:')+(t?.id||p.id))}</div>`);if(t)qrCanvas($('#passqr'),t.id)}
function docCanvas(data){let c=document.createElement('canvas');c.width=1000;c.height=data.kind==='certificate'?720:1320;let g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.fillStyle='#123b29';g.fillRect(0,0,c.width,260);g.fillStyle='#fff';g.font='bold 68px system-ui';g.fillText('amora.',60,93);g.font='24px system-ui';g.fillText('FOUNDATION  /  DEMO',64,137);g.font='bold 46px system-ui';g.fillText(data.kind==='certificate'?'CERTIFICATE OF RECOGNITION':data.kind==='member'?'MEMBERSHIP CARD':data.kind==='ticket'?'OFFICIAL EVENT PASS':'CONTRIBUTION RECEIPT',60,219,880);g.fillStyle='#17271c';g.font='bold 53px system-ui';g.fillText(data.title,60,350,880);g.font='30px system-ui';g.fillText(data.name,60,407,880);g.fillStyle='#147a42';g.font='bold 65px system-ui';if(data.amount!==undefined)g.fillText(money(data.amount)+' TZS',60,505,880);else{g.font='30px system-ui';g.fillText(data.detail||'',60,480,880)}g.fillStyle='#637269';g.font='25px system-ui';g.fillText(data.date||'',60,560,880);g.fillStyle='#dce5de';g.fillRect(60,585,880,2);if(data.kind==='ticket'){let qr=document.createElement('canvas');qr.width=qr.height=440;qrCanvas(qr,data.serial);g.drawImage(qr,280,615);g.fillStyle='#17271c';g.font='28px system-ui';g.textAlign='center';g.fillText('Save this QR code for event entry.',500,1090);g.textAlign='left'}g.fillStyle='#53695b';g.font='22px system-ui';g.fillText(data.serial||'',60,c.height-95,880);g.fillStyle='#9c3232';g.font='bold 20px system-ui';g.fillText('DEMO ONLY · NOT AN OFFICIAL FOUNDATION DOCUMENT',60,c.height-42,880);return c}
function download(blob,name){let url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500)}
function pdfBlob(c){const jpg=Uint8Array.from(atob(c.toDataURL('image/jpeg',.93).split(',')[1]),s=>s.charCodeAt(0)), enc=new TextEncoder(), parts=[],offsets=[0];let len=0;const add=s=>{let b=typeof s==='string'?enc.encode(s):s;parts.push(b);len+=b.length};add('%PDF-1.4\n');let w=595,h=Math.round(w*c.height/c.width);const content=`q ${w} 0 0 ${h} 0 0 cm /Im0 Do Q\n`;let objs=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>',`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`,null,`<< /Length ${content.length} >>\nstream\n${content}endstream`];objs.forEach((o,i)=>{offsets.push(len);add(`${i+1} 0 obj\n`);if(i===3){add(`<< /Type /XObject /Subtype /Image /Width ${c.width} /Height ${c.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`);add(jpg);add('\nendstream')}else add(o);add('\nendobj\n')});let x=len;add('xref\n0 6\n0000000000 65535 f \n'+offsets.slice(1).map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`);return new Blob(parts,{type:'application/pdf'})}
function downloadDoc(data, format = 'pdf') {
  const file = 'amora-' + data.kind + '-' + (data.serial || 'demo').replace(/[^a-z0-9-]/gi, '');
  toast('Preparing document…', 'download');
  const progress = $('#toast [data-rive]');
  const message = $('#toast [data-ui-art="toast"]');
  if (progress) progress.dataset.riveValue = '10';
  function ready(blob) {
    if (!blob) { toast('The document could not be prepared', 'generic-error'); return; }
    download(blob, file + '.' + format);
    if (progress?.isConnected) progress.dataset.riveValue = '100';
    if (message?.isConnected) {
      message.textContent = 'Download prepared';
      const text = message.shadowRoot?.querySelector('.message');
      if (text) text.textContent = 'Download prepared';
    }
  }
  requestAnimationFrame(() => {
    try {
      const canvas = docCanvas(data);
      if (progress?.isConnected) progress.dataset.riveValue = '45';
      if (format === 'png') canvas.toBlob(ready);
      else ready(pdfBlob(canvas));
    } catch { toast('The document could not be prepared', 'generic-error'); }
  });
}
function exportCSV(name,rows){let cell=x=>'"'+String(x??'').replace(/^[=+\-@\t\r]/,"'$&").replace(/"/g,'""')+'"';download(new Blob([rows.map(r=>r.map(cell).join(',')).join('\r\n')],{type:'text/csv'}),name+'.csv')}
function checkTicket(code,event){stopCamera();let t=db.tickets.find(x=>x.id===code.trim());let reason=!t?'Unrecognized ticket':t.revoked?'Ticket revoked':t.event!==event?'Wrong event':eventBy(t.event)?.status!=='published'?'Event unavailable':t.used?'Ticket already used':t.payment&&db.payments.find(p=>p.id===t.payment)?.status!=='verified'?'Payment not verified':null;modal(reason?'Entry denied':'Valid ticket',reason?`<div class="notice" style="color:var(--red)">${esc(reason)}</div>${button('Try again','close','section')}`:`<div class="card balance celebrate"><p class="green">${ico('check')} Valid for this event</p><h2>${esc(personBy(t.person)?.name)}</h2><p>${esc(eventBy(t.event)?.name)}</p></div><div class="section">${button('Confirm entry','checkin:'+t.id,'primary')}</div>`)}
async function camera(){if(!('BarcodeDetector'in window)||!navigator.mediaDevices?.getUserMedia){toast('Camera decoder unavailable. Enter the ticket code manually.');return}try{stopCamera();stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}}});let el=$('#camera');if(!el){stopCamera();return}el.innerHTML='<video autoplay playsinline muted style="width:100%;border-radius:12px"></video>';let v=el.querySelector('video');v.srcObject=stream;let detector=new BarcodeDetector({formats:['qr_code']});async function tick(){if(!stream)return;try{let r=await detector.detect(v);if(r.length){checkTicket(r[0].rawValue,$('select[name=event]').value);return}}catch{}scanTimer=setTimeout(tick,200)}tick()}catch(e){stopCamera();toast('Camera not available. Use manual lookup.')}}
function handle(act){let [a,b,c,d]=act.split(':');if(a==='page'){stopCamera();if(location.hash.startsWith('#gallery'))history.replaceState(null,'',location.pathname+location.search);page=role==='visitor'?'gallery':b;render();$('#content').focus({preventScroll:true});window.scrollTo(0,0);return}if(a==='tab'){adminTab=b;render();return}if(a==='close'){close();return}if(a==='carousel'){$('#eventsCarousel')?.scrollBy({left:Number(b)*Math.max(250,$('#eventsCarousel').clientWidth*.66),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});return}if(a==='pay'){paymentForm(b,c);return}if(a==='manualpay'&&role==='treasurer'){paymentForm('','',true);return}if(a==='event'){let e=eventBy(b);if(!e)return;let t=db.tickets.find(t=>t.person===person&&t.event===e.id&&!t.revoked);modal(esc(e.name),`<div class="card balance"><p>${esc(e.theme)}</p><div class="money">${e.price?money(e.price)+' <small>TZS</small>':'Free'}</div><p>${day(e.date)} · ${esc(e.venue)}</p></div><p class="section">${esc(e.description)}</p><div class="section">${t?button('View your pass','ticket:'+t.id,'primary'):e.price?button('Submit event payment','pay:event:'+e.id,'primary'):button('Register for free','free:'+e.id,'primary')}</div>`);return}if(a==='free'){let e=eventBy(b);if(!e||e.price!==0||(!e.guest&&role==='guest')||who().status!=='active')return;let t=issueTicket({person},e);if(!t){toast('No seats available');return}save();receipt(null,t);return}if(a==='suggest'){modal('Suggest an event',form('suggest',field('Event name','title')+area('Your idea','description'),'Submit idea'));return}if(a==='receipt'){let p=db.payments.find(x=>x.id===b);if(p?.status==='verified'&&(isAdmin()||p.person===person))receipt(p,null);return}if(a==='ticket'){let t=db.tickets.find(x=>x.id===b);if(t&&(isAdmin()||t.person===person))receipt(db.payments.find(p=>p.id===t.payment),t);return}if(a==='dl'){let t=d&&c==='ticket'?db.tickets.find(x=>x.id===d):null,p=t?db.payments.find(p=>p.id===t.payment):db.payments.find(x=>x.id===d);if(!t&&!p)return;if(!isAdmin()&&(t?.person||p.person)!==person)return;if(!t&&p.status!=='verified')return;downloadDoc({kind:t?'ticket':'receipt',title:t?eventBy(t.event).name:p.purpose,name:personBy(t?.person||p.person).name,amount:t?total(verified(db.payments).filter(x=>x.person===t.person&&x.event===t.event)):p.amount,date:day(t?eventBy(t.event).date:p.date),serial:t?.id||p.receipt},b);return}if(a==='statement'){exportCSV('amora-demo-statement',[['Date','Purpose','Amount TZS','Status','Reference'],...own().map(p=>[p.date,p.purpose,p.amount,p.status,p.reference])]);return}if(a==='ledger'&&isAdmin()){exportCSV('amora-demo-ledger',[['Type','Date','Description','Amount TZS'],...verified(db.payments).map(p=>['Income',p.date,p.purpose,p.amount]),...db.expenses.filter(e=>e.status==='approved').map(e=>['Expense',e.date,e.title,-e.amount])]);return}if(a==='review'&&role==='treasurer'){let p=db.payments.find(x=>x.id===b);if(!p||p.status!=='pending')return;modal('Review payment',`<h3>${esc(personBy(p.person)?.name)}</h3><div class="money section">${money(p.amount)} <small>TZS</small></div><p class="section">${esc(p.purpose)} · ${esc(p.reference)}</p><p class="muted">Evidence: ${esc(p.proof||'No sample file')}</p><p class="notice section">Demo verification only. In production, compare with the treasurer’s actual statement.</p><div class="grid section">${button('Reject','reject:'+b,'danger')}${button('Verify payment','approve:'+b,'primary')}</div>`);return}if(a==='approve'&&role==='treasurer'){let p=db.payments.find(x=>x.id===b);approvePayment(p);close();render();celebration();toast('Payment verified · receipt available','payment-success-alternate');return}if(a==='reject'&&role==='treasurer'){modal('Reject payment',form('reject',area('Reason','reason'),'Reject payment',`data-id="${esc(b)}"`));return}if(a==='addperson'&&role==='admin'){modal('Add person',form('person',field('Full name','name')+select('Type','type',[['guest','Guest'],['member','Member']])+`<label>Email (optional)</label><input type="email" name="email">`,'Add person'));return}if(a==='toggleperson'&&role==='admin'){let p=personBy(b);if(p){p.status=p.status==='active'?'suspended':'active';log('Account status changed',p.id+' '+p.status);save();render()}return}if(['approveapp','rejectapp'].includes(a)&&role==='admin'){let x=db.applications.find(i=>i.id===b);if(x?.status==='pending'){x.status=a==='approveapp'?'approved':'rejected';let p=personBy(x.person);if(x.status==='approved'){p.type='member';p.name=x.name;p.role='Member';p.status='active'}notify(p.id,'Membership '+x.status,'Your application was reviewed by an administrator.');log('Membership '+x.status,p.id);save();render();toast('Application '+x.status)}return}if(a==='addevent'&&role==='admin'){eventForm();return}if(a==='editevent'&&role==='admin'){eventForm(eventBy(b));return}if(a==='toggleevent'&&role==='admin'){let e=eventBy(b);e.status=e.status==='published'?'draft':'published';save();render();return}if(a==='expense'&&role==='treasurer'){modal('Record expense',form('expense',field('Expense description','title')+field('Amount (TZS)','amount','number','','min="1" step="1"'),'Submit for approval'));return}if(a==='approveexpense'&&role==='admin'){let e=db.expenses.find(x=>x.id===b);if(e?.status==='pending'){e.status='approved';log('Expense approved',e.title);save();render()}return}if(a==='reviewsuggestion'&&role==='admin'){let s=db.suggestions.find(x=>x.id===b);s.status='reviewed';save();render();return}if(a==='award'&&role==='admin'){modal('Award certificate',form('award',select('Member','person',peopleOptions().filter(([id])=>personBy(id).type==='member'))+field('Award title','title'),'Issue demo certificate'));return}if(a==='gift'&&role==='admin'){modal('Allocate gift',form('gift',select('Member','person',peopleOptions().filter(([id])=>personBy(id).type==='member'))+field('Gift description','title'),'Allocate gift'));return}if(a==='campaign'&&role==='admin'){modal('New campaign',form('campaign',field('Campaign name','name')+field('Goal (TZS)','goal','number','','min="1" step="1"'),'Create campaign'));return}if(a==='announce'&&role==='admin'){modal('Publish update',form('announce',field('Title','title')+area('Message','message'),'Publish announcement'));return}if(a==='membercard'){downloadDoc({kind:'member',title:who().role,name:who().name,detail:'Membership (demo)',serial:who().id},b==='pdf'?'pdf':'png');return}if(a==='certificate'||a==='cert'){let x=a==='cert'?db.certificates.find(q=>q.id===b&&q.person===person):{title:'Consistent Giver',id:'DEMO-CONSISTENT'};if(x)downloadDoc({kind:'certificate',title:x.title,name:who().name,detail:'Certificate of recognition',date:day(x.date||now()),serial:x.id},a==='cert'?(c==='png'?'png':'pdf'):(b==='png'?'png':'pdf'));return}if(a==='camera'&&['admin','staff'].includes(role)){camera();return}if(a==='checkin'&&['admin','staff'].includes(role)){let t=db.tickets.find(x=>x.id===b);if(!t||t.used||t.revoked){toast('Ticket already used or invalid');return}t.used=true;t.checkedAt=now();log('Event check-in',t.id);save();close();render();celebration();toast('Entry recorded');return}if(a==='readall'){db.notifications.filter(n=>n.person===person).forEach(n=>n.read=true);save();render();return}if(a==='credits'){modal('Open-source credits',`<div class="stack"><p>SmoothUI Coverflow by Eduardo Calvo · MIT</p><p>Appearance switch by AbanoubMagdy1, Uiverse · MIT</p><p>Verified Payment by Muhammad Sheraz and Empty Notification by Anh Nguyen · Lottie Simple License</p><p>Plus Jakarta Sans by Tokotype · SIL Open Font License</p></div>`);return}if(a==='reset'){modal('Reset demonstration?',`<p>This removes local sample changes only.</p><div class="section">${button('Reset sample data','resetconfirm','danger')}</div>`);return}if(a==='resetconfirm'){db=seed();save();role='member';person='AMR-0001';page='home';close();render();return}}
document.addEventListener('click',e=>{let b=e.target.closest('[data-act]');if(b){try{handle(b.dataset.act)}catch(err){toast(err.message||'Action failed')}}});
document.addEventListener('submit',e=>{let f=e.target;if(!f.matches('[data-form]'))return;e.preventDefault();let a=f.dataset.form,x=Object.fromEntries(new FormData(f));try{if(a==='pay'||a==='manualpay'){if(a==='manualpay'&&role!=='treasurer')throw Error('Permission denied');let personId=a==='manualpay'?x.person:person;if(personBy(personId)?.status!=='active')throw Error('Account is inactive');let ref=x.reference.trim().toUpperCase();if(!ref||db.payments.some(p=>p.reference.toUpperCase()===ref))throw Error('Transaction reference already exists or is missing.');let amount=Number(x.amount);if(!Number.isSafeInteger(amount)||amount<=0||amount>1e9)throw Error('Enter a valid whole-shilling amount.');let [k,i]=x.purpose.split(':'),ev=eventBy(i),cam=db.campaigns.find(c=>c.id===i);if(k==='event'&&(!ev||ev.status!=='published'||(!ev.guest&&personBy(personId).type==='guest')))throw Error('Event unavailable');db.payments.push({id:id('P'),person:personId,amount,reference:ref,date:new Date(x.date+'T12:00:00+03:00').toISOString(),purpose:ev?.name||cam?.name||'General contribution',event:ev?.id,campaign:cam?.id,status:'pending',proof:x.proof?.name||''});notify(personId,'Payment submitted','Awaiting treasurer verification.');log('Payment submitted',ref);if(!isAdmin())page='giving'}else if(a==='join'){if(db.applications.some(z=>z.person===person))throw Error('An application already exists');db.applications.push({id:id('A'),person,name:x.name.trim(),reason:x.reason.trim(),skills:x.skills.trim(),status:'pending'});log('Membership request',person)}else if(a==='suggest'){db.suggestions.push({id:id('S'),person,title:x.title,description:x.description,status:'pending'})}else if(a==='profile'){Object.assign(who(),{name:x.name,email:x.email,phone:x.phone})}else if(a==='person'&&role==='admin'){db.people.push({id:id(x.type==='member'?'AMR-':'GST-'),name:x.name,type:x.type,status:'active',role:x.type==='member'?'Member':'Guest',email:x.email,joined:now()});log('Person added',x.name)}else if(a==='event'&&role==='admin'){let ev={id:f.dataset.id||id('E'),name:x.name,date:x.date,venue:x.venue,theme:x.theme,price:Number(x.price),capacity:Number(x.capacity),guest:x.guest==='yes',description:x.description,status:'published'};let old=eventBy(ev.id);if(old)Object.assign(old,ev);else db.events.push(ev);log('Event saved',ev.name)}else if(a==='reject'&&role==='treasurer'){let p=db.payments.find(p=>p.id===f.dataset.id);if(p?.status!=='pending')throw Error('Payment is no longer pending');p.status='rejected';p.reason=x.reason;notify(p.person,'Payment needs attention',x.reason);log('Payment rejected',p.reference)}else if(a==='expense'&&role==='treasurer'){db.expenses.push({id:id('X'),title:x.title,amount:Number(x.amount),date:now(),status:'pending'});log('Expense submitted',x.title)}else if(a==='criteria'&&role==='admin'){db.settings.consistentMonths=Number(x.months)}else if(a==='award'&&role==='admin'){if(db.certificates.some(c=>c.person===x.person&&c.title.toLowerCase()===x.title.toLowerCase()))throw Error('Certificate already issued');db.certificates.push({id:id('CERT-'),person:x.person,title:x.title,date:now()});notify(x.person,'Certificate unlocked',x.title);log('Certificate issued',x.title)}else if(a==='gift'&&role==='admin'){db.gifts.push({id:id('G'),person:x.person,title:x.title,status:'allocated'});notify(x.person,'A gift from AMORA',x.title)}else if(a==='campaign'&&role==='admin'){db.campaigns.push({id:id('C'),name:x.name,goal:Number(x.goal),status:'active'})}else if(a==='announce'&&role==='admin'){db.announcements.unshift({id:id('N'),title:x.title,message:x.message,date:now()})}else if(a==='scan'&&['admin','staff'].includes(role)){checkTicket(x.code,x.event);return}else throw Error('Action unavailable');save();if(dlg.open)close();render();toast(a==='pay'?'Submitted · awaiting verification':a==='join'?'Membership request submitted':'Saved successfully',a==='pay'?'payment-spinner':'completion-check')}catch(err){let el=f.querySelector('.formerror');if(el){
    el.replaceChildren();
    const art = document.createElement('span');
    art.className = 'status-art status-art--small';
    art.dataset.animation = a === 'pay' || a === 'manualpay' ? 'payment-error' : 'generic-error';
    art.innerHTML = ico('close');
    el.append(art, document.createTextNode(err.message));
    if(el.cleanupMotion)el.cleanupMotion();
    el.cleanupMotion=mountAnimation?.(art);
  }else toast(err.message,'generic-error')}});
document.addEventListener('change', event => {
  if (event.target.id === 'giving-status') updateGivingHistory();
});

export function startDemo(enhancements) {
  ({ mountEvents, mountAnimation, mountPhase2, mountRive, mountUi } = enhancements);
  if (location.hash.startsWith('#gallery')) page = 'gallery';
  window.addEventListener('hashchange', () => {
    if (location.hash.startsWith('#gallery') && page !== 'gallery') {
      page = 'gallery';
      render();
    }
  });
  document.addEventListener('focusin', markMemberMotion);
  document.addEventListener('focusout', markMemberMotion);
  document.addEventListener('pointerover', markMemberMotion);
  document.addEventListener('pointerout', markMemberMotion);
  applyTheme();
  render();
}

function markMemberMotion(event) {
  const button = event.target.closest('.legacy-member');
  const art = button?.querySelector('[data-rive]');
  if (art && !button.contains(event.relatedTarget)) {
    art.dataset.riveValue = String(event.type === 'focusin' || event.type === 'pointerover');
  }
}
