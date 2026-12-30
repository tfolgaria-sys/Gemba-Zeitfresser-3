import {STATUS,CATEGORIES,TODAY,uid,esc as h,defaults,normalize,calculate,stats,formatTime,formatDate,mergeImport,csv,samples,DECISIONS,FEEDBACK_STATUS,validPerson,pursued,PUBLIC_URL,recordChanges,decisionPatch,weekRange,normalizeParticipant} from './core.js?v=3.1.2';
import {connectTeam,teamConfigured,TEAM_EMAIL} from './sync.js?v=3.1.2';
import {helpView,decisionForm,historyView,feedbackView,feedbackEdit,moderationView,weeklyText,decisionPill,qrView} from './extras.js?v=3.1.2';
import {launchpad,participantPicker,quickForm,quickEntry,rosterView,participantForm} from './central.js?v=3.1.2';
const $=s=>document.querySelector(s),view=$('#view'),dialog=$('#dialog'),body=$('#dialog-body');
const KEY='gemba-zf3-local',VOTER='gemba-zf3-voter';
const titles={dashboard:'GEMBA-Zentrale',board:'Zeitfresser',meeting:'GEMBA-Runde',bingo:'KI-Bingo',library:'Schatzkiste',tools:'Vorlagen & Daten',help:'Anleitung',moderation:'Moderation',feedback:'Feedback',people:'Unser Team'};
let storageWarning='',brokenLocal=null,state=defaults(),mode='local',team=null,dirtyTeam=false,teamMessage='',teamKind='warn',conflict=false;
let teamRoster=[],personOriginal=null,personFilter='',loginBusy=false;
const roster=()=>mode==='team'?teamRoster:state.participants;
const canManage=()=>mode!=='team'||team?.admin===true;
let reportDate=TODAY(),decisionOriginal='',decisionFilter='alle';
let tab='dashboard',search='',statusFilter='alle',categoryFilter='alle',siteFilter='alle',sort='neu',boardMode='board',archive=false,libSearch='',libCategory='alle',meetingIndex=0,meetingId='',timer=180,timerRunning=false,timerUntil=0,toastTimer,imported=null,editorId=null,editMode=null,editOriginal='',installPrompt=null;
let voter=uid();
try{voter=localStorage.getItem(VOTER)||voter;localStorage.setItem(VOTER,voter);const raw=localStorage.getItem(KEY);if(raw){try{state=normalize(JSON.parse(raw))}catch(err){brokenLocal=raw;throw err}}}catch(e){storageWarning='Der lokale Speicher konnte nicht gelesen werden. Bitte vorhandene Sicherung exportieren, bevor du Daten änderst.'}
let local=state;
const displayTitle=()=>titles[tab]||titles.dashboard;
const cat=l=>CATEGORIES[l.category-1]||['⏳','Ohne Kategorie','Zeitfresser'];
const active=()=>state.logs.filter(l=>!l.archived);
const byId=id=>state.logs.find(l=>l.id===id);
const option=(value,label,selected)=>`<option value="${h(value)}" ${String(value)===String(selected)?'selected':''}>${h(label)}</option>`;
const statusOptions=s=>Object.entries(STATUS).map(([v,l])=>option(v,l,s)).join('');
const categoryOptions=(s,all=false)=>option(all?'alle':0,all?'Alle Kategorien':'Noch nicht zugeordnet',s)+CATEGORIES.map((c,i)=>option(i+1,c[1],s)).join('');
const siteOptions=(s,all=false)=>option(all?'alle':'',all?'Alle Standorte':'Ohne Zuordnung',s)+['Ludwigshafen','Mannheim','Beide Standorte','Sonstiges'].map(v=>option(v,v,s)).join('');
const moneyless=n=>Number(n||0).toLocaleString('de-DE');
function toast(msg){$('#toast').textContent=msg;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').textContent='',4500)}
function storeLocal(next){try{if(brokenLocal!==null){localStorage.setItem(KEY+'-recovery',brokenLocal);brokenLocal=null;}localStorage.setItem(KEY,JSON.stringify(next));storageWarning='';return true}catch{storageWarning='Lokales Speichern fehlgeschlagen. Bitte jetzt JSON-Backup sichern.';return false}}
function save(next,{quiet=false,kind='bearbeitet'}={}){
 const safe=normalize(recordChanges(state,normalize(next),kind));if(mode==='team'&&safe.logs.some(l=>!validPerson(l.colleague)))throw Error('Vor dem Team-Sync bitte fehlende Team-/Personenangaben ergänzen.');state=safe;
 if(mode==='local'){local=safe;const ok=storeLocal(safe);if(!quiet)toast(ok?'Gespeichert ✓':'Nur im Arbeitsspeicher – bitte Backup sichern.')}
 else if(mode==='team'){team.update(safe);if(!quiet)toast('Änderung für Team-Sync vorgemerkt.')}
 else if(!quiet)toast('Demo geändert – keine echten Daten betroffen.');
 render();
}
function update(fn,opts){const next=structuredClone(state);fn(next);save(next,opts)}
function go(next){if(!Object.hasOwn(titles,next))next='dashboard';if(location.hash!=='#'+next)location.hash=next;else changeView(next)}
function changeView(next){if(!Object.hasOwn(titles,next))next='dashboard';tab=next;$('#page-title').textContent=displayTitle();document.querySelectorAll('[data-view]').forEach(a=>a.dataset.view===tab?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));render();window.scrollTo(0,0)}
window.addEventListener('hashchange',()=>changeView(location.hash.slice(1)));
function syncUI(){const el=$('#sync-pill');el.textContent=mode==='demo'?'● Demo':mode==='local'?'● Lokal':teamMessage||'● Team';el.className='sync-pill '+(mode==='team'?teamKind==='ok'?'':teamKind:mode==='demo'?'warn':'');}
function renderNotice(){
 const messages=[];
 if(mode==='demo')messages.push('<div class="notice"><p><b>Demo-Modus</b> · Alle Inhalte sind fiktiv und bleiben vom echten Arbeitsbereich getrennt.</p><button data-action="exit-demo">Demo verlassen</button></div>');
 if(storageWarning)messages.push('<div class="notice"><p>'+h(storageWarning)+'</p><button data-action="export">Backup</button>'+(brokenLocal!==null?'<button data-action="recovery">Original-Rohdaten sichern</button>':'')+'</div>');
 if(mode==='local')messages.push('<div class="notice local-notice"><p><b>Öffentliche Testversion · lokal</b> – Fiktive / freigegebene anonymisierte Daten. Keine gemeinsame Speicherung.</p><button data-action="help">Anleitung</button></div>');
 if(mode==='team'&&dirtyTeam)messages.push('<div class="notice"><p>Team-Änderungen sind noch nicht bestätigt. Bitte Tab nicht schließen; bei Bedarf Backup sichern.</p><button data-action="export">Backup</button><button data-action="sync-now">Sync versuchen</button></div>');
 if(mode==='team'&&conflict)messages.push('<div class="notice"><p><b>Bearbeitungskonflikt:</b> Ein Datensatz wurde gleichzeitig geändert. Deine Version ist noch im Speicher. Bitte Backup sichern, Serverstand laden und Änderungen vergleichen.</p><button data-action="reload-team">Serverstand laden</button></div>');
 $('#notice').innerHTML=messages.join('');syncUI();
}
function render(){renderNotice();const focused=document.activeElement;const id=focused?.id;const position=focused?.tagName==='INPUT'&&focused.type==='search'?[focused.selectionStart,focused.selectionEnd]:null;const html=({dashboard,board,meeting,bingo,library,tools,help:helpView,feedback:()=>feedbackView(state),people:()=>rosterView(roster(),state.logs,canManage(),mode),moderation:()=>moderationView(state,reportDate)})[tab]();if(tab==='meeting'&&document.fullscreenElement?.id==='present'){const tmp=document.createElement('div');tmp.innerHTML=html;const next=tmp.querySelector('#present');if(next){const current=$('#present');current.innerHTML=next.innerHTML;const oldAgenda=view.querySelector('.agenda');if(oldAgenda)oldAgenda.innerHTML=tmp.querySelector('.agenda')?.innerHTML||'';}else{document.exitFullscreen().catch(()=>{});view.innerHTML=html}}else view.innerHTML=html;if(id&&document.getElementById(id)&&view.contains(document.getElementById(id))){const el=document.getElementById(id);el.focus({preventScroll:true});if(position)el.setSelectionRange(...position)}updateTimerDisplay()}
function metric(label,value,color,hint){return `<div class="metric" style="background:${color}"><span>${label}</span><b>${value}</b><small>${hint}</small></div>`}
function dashboard(){
 const s=stats(state),pct=Math.min(100,Math.round(s.confirmed/state.settings.goal*100)),monthNames=['Jan','Feb','Mär','Apr','Mai','Jun','Jul','Aug','Sep','Okt','Nov','Dez'];
 const per=Array(12).fill(0);
 for(const l of active())if(pursued(l)&&l.confirmed&&l.solvedAt.startsWith('2027-'))per[Number(l.solvedAt.slice(5,7))-1]+=l.actualMins;
 const max=Math.max(1,...per),latest=active().slice().sort((a,b)=>(b.updatedAt||b.date).localeCompare(a.updatedAt||a.date)).slice(0,3);
 const champion=active().filter(l=>pursued(l)&&l.confirmed).sort((a,b)=>b.actualMins-a.actualMins)[0];
 const w=weekRange();
 const recent=active().filter(l=>pursued(l)&&(l.updatedAt||l.date).slice(0,10)>=w.start&&(l.updatedAt||l.date).slice(0,10)<=w.end);
 const weekly=recent.filter(l=>l.status!=='geloest').sort((a,b)=>b.skulls.length-a.skulls.length||b.savedMins-a.savedMins)[0];
 const prompt=recent.find(l=>l.status==='geloest'&&l.prompt);
 const quickWin=recent.find(l=>l.confirmed&&l.actualMins>0&&l.difficulty==='Einfach');
 return `<div class="stack">
 ${launchpad({mode,configured:teamConfigured(),admin:canManage(),stats:s})}
 <section class="hero"><div><h2>Gemeinsam zurückeroberte Zeit · pro Monat</h2><div class="big">${formatTime(s.confirmed)}</div><p>${formatTime(s.confirmed*12)} aufs Jahr hochgerechnet · bestätigte Lösungen</p><div class="bar" role="progressbar" aria-label="Monatsziel" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><span style="width:${pct}%"></span></div><div class="row"><small>${pct}% vom Monatsziel (${formatTime(state.settings.goal)})</small><button class="secondary" data-action="goal">Ziel ändern</button></div></div><div class="hero-art" aria-hidden="true">⏱️</div></section>
 <div class="metrics">${metric('Zeitfresser entdeckt',s.active,'var(--blue)',s.open+' offen')}${metric('In Arbeit',s.work,'var(--peach)','Lösungen testen')}${metric('Gelöst',s.solved,'var(--mint)','davon '+active().filter(l=>pursued(l)&&l.confirmed).length+' bestätigt')}</div>
 <section class="card"><div class="row"><div><h2>Gemeinsam entscheiden</h2><p class="muted">${s.later} vertagt · ${s.left} bewusst bleiben lassen.</p></div><div class="actions"><button data-action="help">So geht GEMBA</button><button data-action="moderation">Moderation</button></div></div></section><div class="grid"><section class="card stack"><div class="row"><h2>Unsere Mission</h2><span class="pill review">${s.bingo.filter(Boolean).length}/12 KI-Disziplinen</span></div><div class="metric" style="background:var(--yellow)"><span>Noch unbestätigtes Einsparpotenzial / Monat</span><b>${formatTime(s.potential)}</b><small>Schätzungen zählen nicht zum Erfolgskonto.</small></div><div class="quick"><button data-action="new"><span>＋</span> Zeitfresser melden<small>In wenigen Schritten</small></button><button data-action="meeting"><span>◉</span> Runde starten<small>Agenda &amp; Timer</small></button><button data-action="library"><span>◇</span> Wissen teilen<small>Bewährte Lösungen</small></button></div></section>
 <section class="card"><div class="row"><h2>Neu bestätigte Ersparnis 2027</h2><span class="pill solved">Min./Monat</span></div><div class="chart" role="img" aria-label="${h(monthNames.map((m,i)=>m+' '+per[i]+' Minuten').join(', '))}">${per.map((n,i)=>`<div class="chart-col" title="${monthNames[i]}: ${n} Min."><span>${n||''}</span><div class="stick" style="height:${Math.max(1,n/max*110)}px"></div><span>${monthNames[i]}</span></div>`).join('')}</div><small>Bestätigte monatliche Einsparrate nach Bestätigungsmonat, keine vergangene Ist-Stundensumme.</small></section></div>
 <div class="grid"><section class="card stack"><div class="row"><h2>Bewährte Prozessverbesserung</h2></div>${champion?item(champion,true):'<div class="empty">Sobald eine Lösung mit gemessener Ersparnis bestätigt ist, erscheint sie hier.</div>'}</section><section class="card stack"><div class="row"><h2>Zuletzt aktualisiert</h2><button data-action="board">Alle ansehen</button></div>${latest.length?latest.map(l=>item(l,true)).join(''):'<div class="empty">Noch keine Zeitfresser. Starte mit einer kleinen Routineaufgabe.</div>'}</section></div>
 <section class="card stack"><h2>Diese Woche · gemeinsame Erfolge</h2><div class="grid"><div class="metric" style="background:var(--peach)"><span>💀 Endgegner der Woche</span><p><strong>${weekly?h(weekly.taskDesc):'Noch offen'}</strong></p><small>${weekly?formatTime(weekly.savedMins)+' Potenzial':'Nächsten nervigen Ablauf entdecken'}</small></div><div class="metric" style="background:var(--mint)"><span>⚡ Quick Win</span><p><strong>${quickWin?h(quickWin.taskDesc):'Noch offen'}</strong></p><small>${quickWin?formatTime(quickWin.actualMins)+' bestätigt':'Eine einfache Lösung messen'}</small></div><div class="metric" style="background:var(--lav)"><span>💡 Prompt der Woche</span><p><strong>${prompt?h(prompt.taskDesc):'Noch offen'}</strong></p><small>${prompt?'In der Schatzkiste verfügbar':'Wiederverwendbaren Prompt teilen'}</small></div><div class="metric" style="background:var(--yellow)"><span>🤯 KI-Fail als Lernmoment</span><p><strong>${s.bingo[11]?'Mission geschafft':'Noch offen'}</strong></p><small>Erkenntnisse teilen – ohne Schuldzuweisung</small></div></div></section>
 </div>`;
}
function item(l,compact=false){
 const c=cat(l),id=h(l.id),badge=l.status==='geloest'?'solved':l.status==='arbeit'?'work':'open';
 return `<article class="item"><div class="item-title"><div class="monster" aria-hidden="true" title="${h(c[2])}">${c[0]}</div><div><h3>${h(l.taskDesc)}</h3><small>${h(l.colleague||'Team / Person fehlt')+' · '+h(l.site||'Ohne Standort')} · ${h(l.skulls)}${l.source==='nachtrag'?' · Extern nachgetragen':''}</small></div></div><div class="actions"><span class="pill ${badge}">${STATUS[l.status]}</span>${decisionPill(l)}${l.archived?'<span class="pill review">Archiviert</span>':''}<span class="value">${moneyless(l.confirmed?l.actualMins:l.savedMins)} Min./Monat</span><small>${!pursued(l)?'zurückgestellt':l.confirmed?'bestätigt':'Potenzial'}</small></div>${!compact&&l.details?`<p class="truncate">${h(l.details)}</p>`:''}${!compact&&l.nextStep?`<small>Nächster Schritt: ${h(l.nextStep)}${l.due?' · '+formatDate(l.due):''}</small>`:''}<div class="actions"><button data-action="detail" data-id="${id}">Ansehen</button><button data-action="edit" data-id="${id}">Bearbeiten</button><button data-action="decision" data-id="${id}">Entscheiden</button>${!compact?(l.archived?`<button data-action="restore" data-id="${id}">Wiederherstellen</button>`:`<label class="sr-label"><span class="hint">Status</span><select data-status-id="${id}" aria-label="Status für ${h(l.taskDesc)}">${statusOptions(l.status)}</select></label>`):''}</div></article>`;
}
function filtered(){
 const q=search.toLocaleLowerCase('de-DE').trim();let list=state.logs.filter(l=>l.archived===archive&&(!personFilter||l.participantId===personFilter)&&(statusFilter==='alle'||l.status===statusFilter)&&(categoryFilter==='alle'||String(l.category)===categoryFilter)&&(siteFilter==='alle'||l.site===siteFilter)&&(decisionFilter==='alle'||l.decision===decisionFilter)&&(!q||[l.taskDesc,l.details,l.kiSolution,l.colleague,l.owner,l.site,l.prompt,l.nextStep,cat(l)[1]].join(' ').toLocaleLowerCase('de-DE').includes(q)));
 return list.sort((a,b)=>sort==='potenzial'?b.savedMins-a.savedMins:sort==='nerv'?b.skulls.length-a.skulls.length:sort==='faellig'?(a.due||'9999').localeCompare(b.due||'9999'):(b.updatedAt||b.date).localeCompare(a.updatedAt||a.date));
}
function board(){
 const list=filtered();
 return `<div class="stack"><div class="card stack"><div class="row"><div><h2>${archive?'Papierkorb / Archiv':'Zeitfresser-Board'}</h2><small>${list.length} Treffer · Status direkt auswählen${personFilter?' · Person: '+h(roster().find(p=>p.id===personFilter)?.name||'Zuordnung'):''}</small></div><div class="actions"><button data-action="toggle-archive">${archive?'Aktive Einträge':'Archiv öffnen'}</button><button data-action="toggle-board">${boardMode==='board'?'Listenansicht':'Kanban-Ansicht'}</button><button class="primary" data-action="new">＋ Neu</button></div></div><div class="searchbar"><label>Suche<input type="search" id="search" placeholder="Titel, Lösung, Stichwort…" value="${h(search)}"></label><label>Status<select id="status-filter">${option('alle','Alle',statusFilter)}${statusOptions(statusFilter)}</select></label><label>Kategorie<select id="category-filter">${categoryOptions(categoryFilter,true)}</select></label><label>Standort<select id="site-filter">${siteOptions(siteFilter,true)}</select></label><label>Entscheidung<select id="decision-filter">${option("alle","Alle",decisionFilter)}${Object.entries(DECISIONS).map(([v,t])=>option(v,t,decisionFilter)).join("")}</select></label><label>Sortierung<select id="sort">${[['neu','Zuletzt geändert'],['potenzial','Größtes Potenzial'],['nerv','Nerv-Faktor'],['faellig','Fälligkeit']].map(([v,t])=>option(v,t,sort)).join('')}</select></label><button data-action="reset-filters">Filter zurücksetzen</button></div></div>
 ${boardMode==='board'&&!archive?`<div class="board">${Object.entries(STATUS).filter(([k])=>statusFilter==='alle'||statusFilter===k).map(([k,t])=>{const entries=list.filter(l=>l.status===k);return `<section class="lane" data-status="${k}"><div class="lane-title"><h3>${t}</h3><span class="pill">${entries.length}</span></div><div class="lane-items">${entries.length?entries.map(l=>item(l)).join(''):'<p class="empty">Keine Einträge</p>'}</div></section>`}).join('')}</div>`:`<div class="stack">${list.length?list.map(l=>item(l)).join(''):'<div class="empty">Keine passenden Einträge gefunden.</div>'}</div>`}</div>`;
}
function bingo(){
 const b=stats(state).bingo,n=b.filter(Boolean).length;
 return `<section class="card stack"><div class="row"><div><h2>KI-Missionen 2027</h2><p class="muted">12 Disziplinen · erkunden, ausprobieren, gemeinsam abhaken</p></div><span class="version">${n} / 12 geschafft</span></div><div class="bar" role="progressbar" aria-label="Bingo-Fortschritt" aria-valuenow="${n}" aria-valuemin="0" aria-valuemax="12"><span style="width:${n/12*100}%"></span></div><div class="bingo-grid">${CATEGORIES.map((c,i)=>{const auto=active().some(l=>pursued(l)&&l.status==='geloest'&&l.category===i+1),manual=state.bingo[i].done;return `<button class="bingo-cell ${b[i]?'complete':''}" data-action="bingo-toggle" data-id="${i+1}" aria-pressed="${manual}" title="${auto?'Automatisch durch gelösten Zeitfresser':'Manuell abhaken'}"><b aria-hidden="true">${b[i]?'✓':c[0]}</b><span>${h(c[1])}</span><small>${auto?'Automatisch erledigt':manual?'Manuell erledigt':'Noch offen'}</small></button>`}).join('')}</div><p class="muted">Eine gelöste Aufgabe zählt automatisch zu ihrer Kategorie. Manuelle Erfolge lassen sich zusätzlich markieren. Die 12. Mission feiert Erkenntnisse aus KI-Fehlern.</p></section>`;
}
function library(){
 const q=libSearch.toLowerCase(),list=active().filter(l=>pursued(l)&&l.status==='geloest'&&(libCategory==='alle'||String(l.category)===libCategory)&&[l.taskDesc,l.kiSolution,l.steps,l.prompt,cat(l)[1]].join(' ').toLowerCase().includes(q));
 return `<div class="stack"><section class="card stack"><div class="row"><h2>Unsere KI-Schatzkiste</h2><span class="pill solved">${list.length} Lösungen</span></div><p class="muted">Lösungen aus Ludwigshafen und Mannheim zum Nachmachen. Nur freigegebene, fiktive oder anonymisierte Beispiele verwenden.</p><div class="form-grid"><label>Wissen suchen<input id="lib-search" type="search" value="${h(libSearch)}" placeholder="Power Query, Prompt, Bericht…"></label><label>Kategorie<select id="lib-category">${categoryOptions(libCategory,true)}</select></label></div></section><div class="grid">${list.map(l=>`<article class="card stack"><div class="row"><span class="pill review">${h(cat(l)[0]+' '+cat(l)[1])}</span><span class="pill solved">${l.confirmed?formatTime(l.actualMins)+' bestätigt':'Noch nicht gemessen'}</span></div><h3>${h(l.taskDesc)}</h3><small>Schwierigkeit: ${h(l.difficulty||'Nicht angegeben')}</small><p class="details-text">${h(l.kiSolution||'Lösung noch nicht beschrieben.')}</p>${l.steps?`<details><summary>Schritt-für-Schritt-Anleitung</summary><p class="details-text">${h(l.steps)}</p></details>`:''}${l.prompt?`<details><summary>Prompt anzeigen</summary><p class="details-text">${h(l.prompt)}</p><button data-action="copy" data-id="${h(l.id)}">Prompt kopieren</button></details>`:''}<div class="actions"><button data-action="detail" data-id="${h(l.id)}">Details</button><button data-action="edit" data-id="${h(l.id)}">Wissen ergänzen</button></div></article>`).join('')||'<div class="empty">Gelöste Zeitfresser werden hier automatisch gesammelt.</div>'}</div></div>`;
}
function agenda(){return active().filter(l=>l.decision==='spaeter'?l.reviewDate&&l.reviewDate<=state.settings.meetingDate:pursued(l)&&(l.meeting===state.settings.meetingDate||(!l.meeting&&l.status!=='geloest'))).sort((a,b)=>(a.status==='geloest')-(b.status==='geloest')||b.savedMins-a.savedMins)}
function currentVote(){const v=voter;return (mode==='demo'?'demo-':'')+state.settings.meetingDate+'-'+v}
function meeting(){
 const list=agenda();if(meetingId&&list.some(l=>l.id===meetingId))meetingIndex=list.findIndex(l=>l.id===meetingId);meetingIndex=Math.max(0,Math.min(list.length-1,meetingIndex));const l=list[meetingIndex];meetingId=l?.id||'';
 const vote=state.votes.find(v=>v.id===currentVote());
 return `<div class="stack"><div class="card"><div class="row"><div><h2>GEMBA-Tagesordnung</h2><small>Offene Einträge ohne Termin und alle zur Runde eingeladenen Zeitfresser.</small></div><div class="actions"><label>Meeting-Datum<input type="date" id="meeting-date" value="${h(state.settings.meetingDate)}"></label><button data-action="protocol">Ergebnisprotokoll</button></div></div></div>
 ${l?`<section id="present" class="meeting-board"><div class="row"><span class="pill review">${meetingIndex+1} / ${list.length} · ${formatDate(state.settings.meetingDate)}</span><div class="actions"><button data-action="fullscreen">⛶ Vollbild</button><span class="timer" id="timer" aria-label="Restzeit">03:00</span><button data-action="timer-toggle" id="timer-toggle">${timerRunning?'Pause':'Start'}</button><button data-action="timer-reset">Reset</button></div></div><div class="row"><h2>${h(cat(l)[0]+' '+l.taskDesc)}</h2><span class="pill ${l.status==='geloest'?'solved':'work'}">${STATUS[l.status]}</span></div><div class="grid"><div class="problem"><strong>Das Problem</strong><p>${h(l.details||'Gemeinsam konkretisieren.')}</p></div><div class="solution"><strong>Die Lösung</strong><p>${h(l.kiSolution||'Gemeinsam erarbeiten.')}</p></div></div><div class="grid"><div>${decisionPill(l)}<small>${!pursued(l)?'Zurückgestellte':l.confirmed?'Bestätigte':'Geschätzte'} monatliche Ersparnis</small><h2>${formatTime(l.confirmed?l.actualMins:l.savedMins)}</h2></div><div><small>Nächster Schritt · Verantwortlichkeit</small><p>${h(l.nextStep||'Noch offen')}${l.owner?' · '+h(l.owner):''}${l.due?' · '+formatDate(l.due):''}</p></div></div><div class="row"><button data-action="meeting-prev" ${meetingIndex===0?'disabled':''}>‹ Zurück</button><div class="actions"><button data-action="edit" data-id="${h(l.id)}">Ergebnis bearbeiten</button><button data-action="decision" data-id="${h(l.id)}">Teamentscheidung</button><button class="primary" data-action="vote" data-id="${h(l.id)}">${vote?.logId===l.id?'✓ Stimme zurücknehmen':'★ Meine Stimme'}</button></div><button data-action="meeting-next" ${meetingIndex===list.length-1?'disabled':''}>Weiter ›</button></div></section>`:'<div class="empty">Keine Punkte auf der Agenda. Melde einen Zeitfresser oder plane einen bestehenden Eintrag für diesen Termin.</div>'}
 <section class="card stack"><h2>Agenda &amp; Team-Abstimmung</h2><div class="agenda">${list.map((x,i)=>`<button data-action="agenda" data-id="${h(x.id)}" aria-current="${i===meetingIndex}"><span class="row"><span>${i+1}. ${h(x.taskDesc)}</span><small>${state.votes.filter(v=>v.logId===x.id&&v.date===state.settings.meetingDate).length} Stimme(n)</small></span></button>`).join('')||'<p class="muted">Noch nichts geplant.</p>'}</div><small>Eine Stimme pro angemeldetem Teamkonto und Runde (lokal pro Browser). Keine individuelle Leistungswertung.</small></section></div>`;
}
function tools(){
 return `<div class="stack"><div class="grid"><section class="card stack"><h2>🖨️ Vorlagen &amp; Ausdrucke</h2><div class="actions"><button data-action="print" data-id="steckbrief">Steckbrief</button><button data-action="print" data-id="regeln">KI-Spielregeln</button><button data-action="print" data-id="board">Team-Board</button><button data-action="print" data-id="prompts">4 Muster-Prompts</button></div><form id="print-form" class="actions"><label style="flex:1">Druckliste ergänzen<input name="text" maxlength="300" required placeholder="z. B. 5 Steckbriefe"></label><button type="submit">＋ Hinzufügen</button></form><div>${state.prints.map(p=>`<div class="checkrow"><label><input type="checkbox" data-print-id="${h(p.id)}" ${p.checked?'checked':''}><span>${h(p.text)}</span></label><button class="danger" data-action="remove-print" data-id="${h(p.id)}" aria-label="Ausdruck entfernen">×</button></div>`).join('')||'<p class="muted">Keine Ausdrucke geplant.</p>'}</div></section>
 <section class="card stack"><h2>💾 Daten &amp; Backup</h2><p class="muted">Sichere deine Daten regelmäßig. Import fügt neue Einträge hinzu, ohne bestehende zu überschreiben.</p><div class="actions"><button data-action="export">JSON sichern</button><button data-action="csv">Excel / CSV</button><button data-action="import">JSON importieren</button></div><h3>Testen, ohne Daten zu verändern</h3><button data-action="${mode==='demo'?'exit-demo':'demo'}" ${mode==='team'?'disabled':''}>${mode==='demo'?'Demo verlassen':'Demo mit Beispieldaten starten'}</button><h3>App auf Smartphone installieren</h3><p class="muted">Im unterstützten Browser über „Zum Home-Bildschirm“ / „App installieren“. Nach dem ersten Laden funktioniert der lokale Arbeitsbereich offline.</p><button data-action="install" ${installPrompt?'':'hidden'}>App installieren</button></section></div>
 <section class="card stack"><div class="row"><h2>☁️ Team-Arbeitsbereich</h2><span class="pill ${mode==='team'?'solved':'review'}">${mode==='team'?(team?.admin?'Admin':'Team'):'Lokal / getrennt'}</span></div><p>Gemeinsame Daten nach Freigabe und Anmeldung. Lokale Daten werden nicht automatisch hochgeladen. Keine echten Mitarbeiterdaten ohne betriebliche Freigabe.</p>${mode==='team'?'<div class="actions"><button data-action="sync-now">Jetzt synchronisieren</button><button data-action="leave-team">Abmelden</button></div><p class="muted">Offline-Änderungen im Team bleiben bis zur Bestätigung nur in diesem Tab. Vor Schließen sichern.</p>':teamConfigured()?`<div class="actions"><button class="primary" data-action="team-login" ${mode==='demo'?'disabled':''}>Mit Team-Passwort anmelden</button><button data-action="admin-login" ${mode==='demo'?'disabled':''}>Admin-Anmeldung</button></div>`:'<div class="notice"><p>Team-Sync noch nicht freigeschaltet. Diese Version speichert ausschließlich lokal. Ein separates freigegebenes Firebase-Projekt ist erforderlich.</p></div>'}</section>
 ${qrView()}<section class="card stack"><h2>🛡️ Regeln für die gemeinsame Zeitrettung</h2><ul class="rule-list"><li>Keine personenbezogenen, vertraulichen oder betrieblich sensiblen Daten in öffentliche oder nicht freigegebene Dienste eingeben.</li><li>KI-Ergebnisse immer fachlich prüfen und nur genehmigte Werkzeuge verwenden.</li><li>Probleme verbessern, nicht Personen bewerten. Gemeinsam von Fehlern lernen.</li><li>Zeitgewinne erst nach Vorher-/Nachher-Messung bestätigen.</li></ul></section></div>`;
}
function showLogin(admin=false){
 if(mode!=='local'||!teamConfigured()){toast('Team-Sync noch nicht freigeschaltet.');return}
 openDialog(admin?'Admin-Anmeldung':'Team anmelden',`<form id="login-form" class="stack"><p class="muted">${admin?'Mit deinem separat freigegebenen Administratorkonto anmelden.':'Das Team-Passwort genügt – keine persönliche E-Mail-Adresse nötig.'}</p><input type="hidden" name="admin" value="${admin?'1':'0'}">${admin?'<label>E-Mail<input type="email" name="email" required autocomplete="username"></label>':''}<label>${admin?'Passwort':'Team-Passwort'}<input type="password" name="password" required autocomplete="current-password"></label><label class="checkrow"><input type="checkbox" name="remember"> Auf diesem privaten Gerät angemeldet bleiben</label><label class="checkrow"><input type="checkbox" name="consent" required> Der Teameinsatz ist betrieblich freigegeben.</label><p class="error-text" id="login-error" role="alert"></p><button class="primary" type="submit">Anmelden</button></form>`);
}
function openQuick(done=false,person=null){openDialog(done?'Erledigtes GEMBA nachtragen':'Zeitfresser melden',quickForm(roster(),{done,person}))}
function openPerson(person=null){if(!canManage())throw Error('Nur der Administrator kann die Namensliste bearbeiten.');personOriginal=person?structuredClone(person):null;openDialog(person?'Person bearbeiten':'Person hinzufügen',participantForm(person))}
function openDialog(title,html){$('#dialog-title').textContent=title;body.innerHTML=html;body.querySelectorAll('form').forEach(f=>f.setAttribute('method','dialog'));if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});if(!dialog.open)dialog.showModal()}
function closeDialog(){if(dialog.open)dialog.close();editorId=null;editMode=null}
dialog.addEventListener('close',()=>{editorId=null;editMode=null});
const field=(label,name,value='',type='text',extra='')=>`<label>${label}<input type="${type}" name="${name}" value="${h(value??'')}" ${extra}></label>`;
const textField=(label,name,value='',extra='')=>`<label class="wide">${label}<textarea name="${name}" maxlength="4000" ${extra}>${h(value??'')}</textarea></label>`;
function editor(log=null){
 editorId=log?.id||null;editMode=log?'edit':'new';editOriginal=log?JSON.stringify(log):'';
 const l=log||{taskDesc:'',colleague:'',site:'',category:0,status:'offen',frequency:'Wöchentlich',skulls:'💀💀💀',savedMins:'',actualMins:null,confirmed:false};
 openDialog(log?'Zeitfresser bearbeiten':'Zeitfresser melden',`<form id="edit-form" class="stack"><p class="muted">Titel und Team / Person sind Pflicht. Ergänze weitere Informationen später – nur betrieblich freigegebene Angaben verwenden.</p><div class="form-grid">${field('Was frisst deine Zeit? *','taskDesc',l.taskDesc,'text','required maxlength="180" placeholder="z. B. Excel-Listen zusammenführen"')}${participantPicker(roster(),l.participantId||'',l.colleague)}<label>Standort<select name="site">${siteOptions(l.site)}</select></label><label>Kategorie<select name="category">${categoryOptions(l.category)}</select></label>${textField('Was ist das Problem?','details',l.details,'placeholder="Beschreibe kurz deinen Arbeitsablauf"')}<label>Nerv-Faktor<select name="skulls">${[1,2,3,4,5].map(n=>option('💀'.repeat(n),['Leicht','Spürbar','Mittel','Hoch','Endgegner'][n-1]+' '+ '💀'.repeat(n),l.skulls)).join('')}</select></label><label>Status<select name="status">${statusOptions(l.status)}</select></label>${field('Erledigt am (optional)','completedOn',l.completedOn,'date','max="'+TODAY()+'"')}</div>
 <details ${log?'open':''}><summary>Zeitersparnis berechnen &amp; bestätigen</summary><div class="stack"><div class="form-grid"><label>Häufigkeit<select name="frequency" id="calc-freq">${['Täglich','Wöchentlich','Monatlich','Bei Bedarf'].map(v=>option(v,v,l.frequency)).join('')}</select></label>${field('Vorgänge im Monat (pro Person)','occurrences',l.occurrences??(l.frequency==='Täglich'?20:l.frequency==='Monatlich'?1:l.frequency==='Bei Bedarf'?0:4),'number','min="0" max="1000" step="1"')}${field('Vorher · Minuten pro Vorgang','before',l.before,'number','min="0" max="1000000" step="1"')}${field('Nachher · Minuten pro Vorgang','after',l.after,'number','min="0" max="1000000" step="1"')}${field('Betroffene Personen (ohne Doppelzählung)','people',l.people??1,'number','min="1" max="1000" step="1"')}${field('Monatliches Potenzial (Min.)','savedMins',l.savedMins,'number','min="0" max="1000000" step="1"')}</div><div class="calc"><small>Geschätzte monatliche Einsparrate</small><br><b id="calc-result">0 Min.</b><div class="actions"><button type="button" data-action="use-calc">Berechnung übernehmen</button></div><small>(Vorher − Nachher) × Vorgänge × Personen. Richtwerte: 20 Arbeitstage bzw. 4 Wochen. Bei Bedarf anpassen.</small></div><div class="form-grid">${field('Tatsächlich gemessene Ersparnis (Min./Monat)','actualMins',l.actualMins,'number','min="0" max="1000000" step="1"')}<label style="display:flex;align-items:center"><input type="checkbox" name="confirmed" ${l.confirmed?'checked':''}><span>Messung bestätigt (nur bei Status „Gelöst“)</span></label></div></div></details>
 <details ${log?'open':''}><summary>Lösung &amp; Wissensbibliothek</summary><div class="form-grid">${textField('KI-Idee / Lösung','kiSolution',l.kiSolution)}${textField('Schritt-für-Schritt-Anleitung','steps',l.steps)}<label>Schwierigkeitsgrad<select name="difficulty">${['','Einfach','Mittel','Fortgeschritten'].map(v=>option(v,v||'Nicht angegeben',l.difficulty||'')).join('')}</select></label>${textField('Wiederverwendbarer Prompt','prompt',l.prompt)}</div></details>
 <details ${log?'open':''}><summary>Nächste Schritte &amp; GEMBA-Termin</summary><div class="form-grid">${field('Nächster Schritt','nextStep',l.nextStep,'text','maxlength="800"')}${field('Verantwortliches Team / Kürzel','owner',l.owner,'text','maxlength="100"')}${field('Fällig am','due',l.due,'date')}${field('In GEMBA-Runde vorstellen','meeting',l.meeting,'date')}</div></details>
 <p class="error-text" id="edit-error" role="alert"></p><div class="dialog-foot">${log&&!log.archived?'<button type="button" class="danger" data-action="archive" data-id="'+h(log.id)+'">Archivieren</button>':''}<button type="button" data-action="close">Abbrechen</button><button type="submit" class="primary">Speichern</button></div></form>`);
 calcDisplay();
}
function calcValue(){const f=$('#edit-form');if(!f)return null;const el=f.elements;if(el.before.value===''||el.after.value===''||el.occurrences.value===''||el.people.value==='')return null;return calculate(el.before.value,el.after.value,el.occurrences.value,el.people.value)}
function calcDisplay(){if($('#calc-result')){$('#calc-result').textContent=calcValue()===null?'Vorher / Nachher eingeben':formatTime(calcValue())}}
function detail(l){const c=cat(l);openDialog(l.taskDesc,`<div class="stack"><div class="row"><span class="pill review">${h(c[0]+' '+c[1])}</span><span class="pill ${l.status==='geloest'?'solved':'work'}">${STATUS[l.status]}</span></div><div class="grid"><div class="metric" style="background:var(--yellow)"><span>Potenzial pro Monat</span><b>${formatTime(l.savedMins)}</b></div><div class="metric" style="background:var(--mint)"><span>Bestätigt pro Monat</span><b>${l.confirmed?formatTime(l.actualMins):'—'}</b></div></div><small>${h(l.colleague||'Team / Person fehlt')} · ${h(l.site||'Ohne Standort')} · ${formatDate(l.date)} · ${h(l.frequency)} · ${h(l.skulls)}</small>${[['Erfassung',l.source==='nachtrag'?'Außerhalb der App nachgetragen':'In der App'],['Erledigt am',formatDate(l.completedOn)],['Teamentscheidung',DECISIONS[l.decision]],['Begründung',l.decisionReason],['Wiedervorlage',formatDate(l.reviewDate)],['Problem',l.details],['Lösung',l.kiSolution],['Anleitung',l.steps],['Prompt',l.prompt],['Nächster Schritt',l.nextStep],['Verantwortlich',l.owner],['Fällig',formatDate(l.due)],['GEMBA-Termin',formatDate(l.meeting)]].filter(([,v])=>v&&v!=='—').map(([k,v])=>`<div><h3>${k}</h3><p class="details-text">${h(v)}</p></div>`).join('')}<div class="dialog-foot">${l.prompt?`<button data-action="copy" data-id="${h(l.id)}">Prompt kopieren</button>`:''}<button data-action="decision" data-id="${h(l.id)}">Teamentscheidung</button><button data-action="history" data-id="${h(l.id)}">Verlauf</button><button data-action="edit" data-id="${h(l.id)}" class="primary">Bearbeiten</button>${l.archived?`<button data-action="restore" data-id="${h(l.id)}">Wiederherstellen</button>`:''}</div></div>`)}
function celebrate(){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const el=$('#celebration');el.replaceChildren();for(let i=0;i<34;i++){const c=document.createElement('i');c.style.left=Math.random()*100+'%';c.style.background=['#8ac7a0','#f4be59','#8fb6e3','#bcabd9'][i%4];c.style.animationDelay=Math.random()*.5+'s';el.append(c)}setTimeout(()=>el.replaceChildren(),2100)
}
function saveEditor(form){
 const fd=new FormData(form),g=k=>String(fd.get(k)||'').trim(),n=k=>g(k)===''?null:Number(g(k));
 const existing=editorId?byId(editorId):null;
 if(editorId&&(!existing||JSON.stringify(existing)!==editOriginal)){$('#edit-error').textContent='Der Eintrag wurde zwischenzeitlich geändert. Sichere deinen Entwurf und öffne den aktuellen Eintrag neu.';return}
 const picked=roster().find(p=>p.id===g('participantId')&&(p.active||p.id===existing?.participantId));
 if(g('participantId')&&!picked){$('#edit-error').textContent='Person ist nicht mehr verfügbar. Bitte neu auswählen.';return}
 if(!validPerson(picked?.name||g('colleague'))){$('#edit-error').textContent='Bitte Team / Person ausfüllen.';return}
 if(existing&&!pursued(existing)&&!existing.archived&&(fd.has('confirmed')||g('status')!==existing.status)){$('#edit-error').textContent='Bitte zuerst die Teamentscheidung ändern.';return}
 if(!g('taskDesc')){$('#edit-error').textContent='Bitte einen Titel eingeben.';return}
 if(fd.has('confirmed')&&(g('status')!=='geloest'||n('actualMins')===null)){$('#edit-error').textContent='Bestätigung erfordert den Status „Gelöst“ und eine gemessene Ersparnis.';return}
 const confirmed=fd.has('confirmed'),now=new Date().toISOString();
 const entry={...existing,id:existing?.id||uid(),date:existing?.date||TODAY(),updatedAt:now,taskDesc:g('taskDesc'),colleague:picked?.name||g('colleague'),participantId:picked?.id||'',completedOn:g('status')==='geloest'?(g('completedOn')||existing?.completedOn||TODAY()):'',site:g('site'),category:Number(g('category')),details:g('details'),skulls:g('skulls'),status:g('status'),frequency:g('frequency'),occurrences:n('occurrences'),before:n('before'),after:n('after'),people:n('people'),savedMins:n('savedMins')??0,actualMins:n('actualMins'),confirmed,solvedAt:confirmed?(existing?.confirmed&&existing.solvedAt?existing.solvedAt:TODAY()):'',kiSolution:g('kiSolution'),steps:g('steps'),difficulty:g('difficulty'),prompt:g('prompt'),nextStep:g('nextStep'),owner:g('owner'),due:g('due'),meeting:g('meeting'),archived:existing?.archived||false};
 closeDialog();update(s=>{const i=s.logs.findIndex(l=>l.id===entry.id);if(i>=0)s.logs[i]=entry;else s.logs.unshift(entry)});if(entry.status==='geloest'&&existing?.status!=='geloest'||entry.confirmed&&!existing?.confirmed){celebrate();toast('Zeitfresser besiegt! 🎉')}
}
function changeStatus(id,status){const old=byId(id);if(!old||!Object.hasOwn(STATUS,status))return;if(!validPerson(old.colleague)){render();editor(old);toast('Bitte zuerst Team / Person ergänzen.');return}if(!pursued(old)){render();toast('Bitte zuerst die Teamentscheidung ändern.');return}update(s=>{const l=s.logs.find(x=>x.id===id);l.status=status;l.completedOn=status==='geloest'?(l.completedOn||TODAY()):'';if(status!=='geloest'){l.confirmed=false;l.solvedAt=''}l.updatedAt=new Date().toISOString()});if(status==='geloest'&&old.status!=='geloest'){celebrate();toast('Gelöst! Gemessene Ersparnis unter „Bearbeiten“ bestätigen.')}}
function timerReset(){timerRunning=false;timer=180;updateTimerDisplay()}
function updateTimerDisplay(){const el=$('#timer');if(el)el.textContent=String(Math.floor(timer/60)).padStart(2,'0')+':'+String(timer%60).padStart(2,'0');if($('#timer-toggle'))$('#timer-toggle').textContent=timerRunning?'Pause':'Start'}
setInterval(()=>{if(timerRunning){timer=Math.max(0,Math.ceil((timerUntil-Date.now())/1000));if(timer===0){timerRunning=false;toast('Präsentationszeit abgelaufen.')}updateTimerDisplay()}},250)
function selectAgenda(id){meetingId=id;timerReset();render()}
function download(name,data,type){const url=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)}
function backup(){download('GEMBA_3_'+mode+'_'+TODAY()+'.json',JSON.stringify(mode==='team'?{...state,participants:teamRoster}:state,null,2),'application/json');toast('Backup heruntergeladen.')}
function previewImport(raw,source){

 try{const parsed=normalize(raw),p=mergeImport(state,mode==='team'?{...parsed,participants:[]}:parsed);imported=parsed;openDialog('Datenübernahme prüfen',`<div class="stack"><p>Quelle: ${h(source)}</p><p><b>${parsed.logs.length}</b> Zeitfresser und <b>${parsed.prints.length}</b> Drucklisteneinträge gefunden.</p><p>${p.added} neue Datensätze werden hinzugefügt. ${p.skipped} abweichende Einträge mit gleicher ID bleiben unverändert. Feedback und Verlauf werden ebenfalls zusammengeführt. ${mode==='team'?'Die zentrale Namensliste wird beim Import nicht geändert (Admin verwaltet sie separat).':'Lokale Namensliste wird ergänzt.'} ${parsed.logs.filter(l=>!validPerson(l.colleague)).length} Einträge ohne Team / Person müssen nachbearbeitet werden. Bingo-Markierungen und vorhandene Druck-Checkmarks werden ergänzt; Ziel und Meeting-Datum bleiben erhalten.</p><p class="muted">Alte Ersparnisse gelten zunächst als geschätzt. Erst durch eine Messbestätigung werden sie auf dem Erfolgskonto sichtbar.</p><p class="muted">Ziel: ${mode==='team'?'Team-Datenbank (wird synchronisiert)':mode==='demo'?'isolierter Demo-Bereich':'lokaler Arbeitsbereich'}. Die Originaldatei bzw. alte Version bleiben unverändert.</p><div class="dialog-foot"><button data-action="export">Aktuellen Stand sichern</button><button data-action="close">Abbrechen</button><button class="primary" data-action="confirm-import">Zusammenführen</button></div></div>`)}
 catch(e){toast('Import nicht möglich: '+e.message)}
}
const rules='<ol><li>Keine vertraulichen oder personenbezogenen Daten in nicht freigegebene Werkzeuge eingeben. Nur fiktive oder anonymisierte Beispieldaten verwenden.</li><li>KI-Ergebnisse prüfen und freigegebene Werkzeuge verwenden.</li><li>Fehler sind eine Chance – keine individuelle Leistungskontrolle.</li><li>Gemessene Zeitgewinne gemeinsam bestätigen und Wissen teilen.</li></ol>';
function print(type){
 let content='';
 if(type==='help')content=helpView();
 if(type==='qr')content='<h1>GEMBA 3.0 · QR-Code</h1><img src="./qr.svg" width="240" height="240" alt="QR-Code"><p>'+PUBLIC_URL+'</p><p>Erst nach Freigabe verteilen.</p>';
 if(type==='weekly')content='<h1>GEMBA · Wochenbericht</h1><pre style="white-space:pre-wrap">'+h(weeklyText(state,reportDate))+'</pre>';
 if(type==='steckbrief')content='<h1>GEMBA 2027 · Mein Zeitfresser</h1><p>Team / Kürzel und Standort</p><div class="fill"></div><p>Was muss ich tun? Was nervt daran?</p><div class="fill"></div><div class="fill"></div><p>Wie oft? Aufwand vorher / nachher?</p><div class="fill"></div><p>KI-Idee / nächste Schritte</p><div class="fill"></div><div class="fill"></div><p>Nerv-Faktor (1–5): ____</p><p class="print-note">Bitte nur fiktive oder anonymisierte Beispiele verwenden.</p>';
 if(type==='regeln')content='<h1>GEMBA 2027 · Goldene KI-Spielregeln</h1>'+rules;
 if(type==='prompts')content='<h1>GEMBA 2027 · Vier Muster-Prompts</h1>'+['Erkläre mir mit fiktiven Tabellen eine Excel-Formel, die doppelte Werte erkennt.','Formuliere eine freundliche E-Mail anhand dieser erfundenen Stichpunkte.','Erstelle aus fiktiven Besprechungsnotizen ein Protokoll mit Beschlüssen und nächsten Schritten.','Erstelle eine übersichtliche Checkliste für einen erfundenen Arbeitsablauf.'].map((p,i)=>'<h2>'+ (i+1)+'. Muster-Prompt</h2><p>'+h(p)+'</p>').join('')+'<p class="print-note">Ergebnisse prüfen. Nur genehmigte Werkzeuge verwenden.</p>';
 if(type==='board'||type==='protocol'){
   const protocol=type==='protocol',s=stats(state),list=protocol?agenda():active();
   content=`<h1>GEMBA 2027 · ${protocol?'Ergebnisprotokoll '+formatDate(state.settings.meetingDate):'Team-Board'}</h1><p>Bestätigte Einsparrate / Monat: <strong>${formatTime(s.confirmed)}</strong> · Potenzial: ${formatTime(s.potential)}</p><p>${s.solved} gelöst · Bingo: ${s.bingo.filter(Boolean).length}/12</p><table class="print-table"><thead><tr><th>Zeitfresser</th><th>Status / Ersparnis</th><th>Lösung</th><th>Nächster Schritt / Fällig</th>${protocol?'<th>Stimmen</th>':''}</tr></thead><tbody>${list.map(l=>`<tr><td><strong>${h(l.taskDesc)}</strong><br>${h(l.details)}</td><td>${STATUS[l.status]} · ${h(DECISIONS[l.decision])}<br>${h(l.decisionReason)}<br>${formatTime(l.confirmed?l.actualMins:l.savedMins)} ${l.confirmed?'bestätigt':'Potenzial'}</td><td>${h(l.kiSolution||'—')}</td><td>${h(l.nextStep||'—')}<br>${h(l.owner)}<br>${formatDate(l.due)}</td>${protocol?`<td>${state.votes.filter(v=>v.logId===l.id&&v.date===state.settings.meetingDate).length}</td>`:''}</tr>`).join('')||'<tr><td colspan="5">Keine Einträge</td></tr>'}</tbody></table>`;
 }
 if(content){$('#printSheet').innerHTML=content;window.print()}
}
const RESUME_KEY='gemba-zf3-remember';
function forgetLogin(){try{localStorage.removeItem(RESUME_KEY)}catch{}}
async function leaveTeam(){if(!team)return;if(team.isDirty()&&!confirm('Es gibt unbestätigte Änderungen. Ohne Backup gehen sie beim Verlassen verloren. Trotzdem verlassen?'))return;await team.close();forgetLogin();team=null;teamRoster=[];personFilter='';conflict=false;dirtyTeam=false;mode='local';state=local;closeDialog();go('dashboard');toast('Abgemeldet. Lokale Daten sind unverändert.')}
const teamCallbacks={
 status(msg,kind,dirty){teamMessage=msg;teamKind=kind;dirtyTeam=dirty;if(mode==='team')renderNotice()},
 receive(next){if(mode==='team'){state=next;render()}},
 roster(next){teamRoster=next;if(mode==='team')render()},
 conflict(){conflict=true;renderNotice()},
 lost(dirty){forgetLogin();team=null;teamRoster=[];personFilter='';conflict=false;dirtyTeam=false;mode='local';state=local;closeDialog();go('dashboard');toast(dirty?'Anmeldung beendet – unbestätigte Änderungen konnten nicht gespeichert werden.':'Anmeldung beendet. Bitte erneut anmelden.')},
 error(){toast('Team-Sync nicht verfügbar. Einstellungen / Verbindung prüfen.')}
};
async function enterTeam(conn){
 if(!conn)return;
 if(mode!=='local'){await conn.close();return}
 local=state;team=conn;mode='team';state=team.state();teamRoster=team.roster();conflict=false;personFilter='';closeDialog();go('dashboard');
 toast('Team-Arbeitsbereich geöffnet. Lokale Einträge wurden nicht hochgeladen.');
}
async function login(form){
 if(loginBusy)return;loginBusy=true;
 const btn=form.querySelector('button[type=submit]')||form.querySelector('button');btn.disabled=true;const data=new FormData(form);const err=$('#login-error');err.textContent='Anmeldung läuft …';
 try{
   const conn=await connectTeam(data.get('admin')==='1'?String(data.get('email')):TEAM_EMAIL,String(data.get('password')),teamCallbacks,{remember:data.has('remember')});
   if(data.get('admin')==='1'&&!conn.admin){await conn.close();throw Error('Keine Administratorfreigabe.')}
   if(data.has('remember')){try{localStorage.setItem(RESUME_KEY,'1')}catch{}}else forgetLogin();
   await enterTeam(conn);
 }catch(e){if(err.isConnected)err.textContent='Anmeldung nicht möglich. Passwort und Kontofreigabe prüfen.';toast('Team-Anmeldung fehlgeschlagen.');}
 finally{loginBusy=false;btn.disabled=false;data.delete('password');form.elements.password.value=''}
}
async function resumeTeam(){try{if(!teamConfigured()||localStorage.getItem(RESUME_KEY)!=='1'||loginBusy)return;loginBusy=true;const conn=await connectTeam('','',teamCallbacks,{resume:true});if(conn)await enterTeam(conn);else forgetLogin()}catch{forgetLogin();toast('Team-Anmeldung erneut erforderlich.')}finally{loginBusy=false}}
async function savePerson(form){
 if(!canManage())throw Error('Nur der Administrator kann die Namensliste bearbeiten.');
 const fd=new FormData(form),original=personOriginal;
 const person=normalizeParticipant({id:fd.get('id')||uid(),name:fd.get('name'),site:fd.get('site'),active:fd.has('active')});
 if(roster().some(p=>p.id!==person.id&&p.name.toLocaleLowerCase('de-DE')===person.name.toLocaleLowerCase('de-DE')&&p.site===person.site))throw Error('Diese Person ist bereits in der Liste.');
 if(mode==='team'){await team.saveParticipant(person,original);closeDialog();toast('Person gespeichert.');}
 else {update(s=>{const i=s.participants.findIndex(p=>p.id===person.id);if(i>=0)s.participants[i]=person;else s.participants.push(person)});closeDialog();}
}
document.addEventListener('submit',async e=>{
 const f=e.target,formId=f.getAttribute('id');e.preventDefault();if(!['edit-form','print-form','login-form','goal-form','decision-form','feedback-form','feedback-edit-form','quick-form','person-form'].includes(formId))return;
 try{
 if(formId==='edit-form')saveEditor(f);
 if(formId==='quick-form'){const entry=quickEntry(new FormData(f),roster());update(s=>s.logs.unshift(entry));closeDialog();if(entry.status==='geloest'){celebrate();toast('GEMBA nachgetragen! 🎉')}}
 if(formId==='person-form'){const btn=f.querySelector('button[type=submit]');btn.disabled=true;try{await savePerson(f)}finally{btn.disabled=false}}

 if(formId==='decision-form'){const fd=new FormData(f),l=byId(String(fd.get('logId')));if(!l||JSON.stringify(l)!==decisionOriginal)throw Error('Inzwischen geändert, bitte neu öffnen.');const next=decisionPatch(l,String(fd.get('decision')),String(fd.get('reason')||''),String(fd.get('reviewDate')||''));update(s=>{s.logs[s.logs.findIndex(v=>v.id===l.id)]=next});closeDialog();}
 if(formId==='feedback-form'){const fd=new FormData(f);update(s=>s.feedback.push({id:uid(),date:TODAY(),kind:String(fd.get('kind')),title:String(fd.get('title')).trim(),text:String(fd.get('text')).trim(),status:'offen',response:''}));}
 if(formId==='feedback-edit-form'){const fd=new FormData(f);update(s=>{const x=s.feedback.find(v=>v.id===fd.get('id'));if(x){x.status=String(fd.get('status'));x.response=String(fd.get('response')).trim()}});closeDialog();}
 if(formId==='print-form'){const text=new FormData(f).get('text').trim();if(text)update(s=>s.prints.push({id:uid(),text,checked:false}))}
 if(formId==='login-form'&&mode==='local')await login(f);
 if(formId==='goal-form'){const n=Number(new FormData(f).get('goal'));if(n>0){closeDialog();update(s=>s.settings.goal=Math.round(n*60))}}
 }catch(err){const el=$('#decision-error')||$('#edit-error')||$('#quick-error')||$('#person-error');if(el)el.textContent=err.message;else toast('Aktion nicht möglich: '+err.message)}
});
document.addEventListener('input',e=>{
 const id=e.target.id;if(id==='search'){search=e.target.value;render()}if(id==='lib-search'){libSearch=e.target.value;render()}
 if(e.target.closest('#edit-form'))calcDisplay()
});
document.addEventListener('change',e=>{
 const el=e.target,id=el.id,v=el.value;
 if(id==='participant-select'){const form=el.closest('form'),p=roster().find(x=>x.id===v);if(p){form.elements.colleague.value=p.name;if(p.site)form.elements.site.value=p.site}}

 if(id==='decision-filter'){decisionFilter=v;render()}if(id==='report-date'&&v){reportDate=v;render()}if(id==='status-filter'){statusFilter=v;render()}if(id==='category-filter'){categoryFilter=v;render()}if(id==='site-filter'){siteFilter=v;render()}if(id==='sort'){sort=v;render()}if(id==='lib-category'){libCategory=v;render()}
 if(id==='meeting-date'&&v){meetingId='';meetingIndex=0;timerReset();update(s=>s.settings.meetingDate=v)}
 if(id==='calc-freq'){const f=$('#edit-form');f.elements.occurrences.value={'Täglich':20,'Wöchentlich':4,'Monatlich':1,'Bei Bedarf':0}[v];calcDisplay()}
 if(el.dataset.statusId)changeStatus(el.dataset.statusId,v);
 if(el.dataset.printId)update(s=>{const p=s.prints.find(x=>x.id===el.dataset.printId);if(p)p.checked=el.checked});
});
$('#import-file').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;if(f.size>8*1024*1024){toast('Datei ist zu groß (maximal 8 MB).');return}try{previewImport(JSON.parse(await f.text()),f.name)}catch{toast('Ungültige JSON-Datei.')}});
window.addEventListener('beforeunload',e=>{if(mode==='team'&&team?.isDirty()||storageWarning){e.preventDefault();e.returnValue=''}});
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;if(tab==='tools')render()});
document.addEventListener('click',async e=>{
 const btn=e.target.closest('button[data-action]');if(!btn||btn.disabled)return;const a=btn.dataset.action,id=btn.dataset.id,l=id?byId(id):null;
 try{
 if(Object.hasOwn(titles,a)){go(a);return}
 switch(a){
 case 'quick-new':openQuick();break;case 'quick-done':openQuick(true);break;
 case 'team-login':showLogin();break;case 'admin-login':showLogin(true);break;
 case 'person-add':openPerson();break;
 case 'person-edit':{const p=roster().find(x=>x.id===id);if(p)openPerson(p);break}
 case 'person-done':{const p=roster().find(x=>x.id===id&&x.active);if(p)openQuick(true,p);break}
 case 'person-logs':personFilter=id;search='';statusFilter=categoryFilter=siteFilter=decisionFilter='alle';archive=false;go('board');break;
 case 'new':editor();break;case 'edit':if(l)editor(l);break;case 'detail':if(l)detail(l);break;case 'close':closeDialog();break;
 case 'decision':if(l){if(!validPerson(l.colleague)){editor(l);toast('Bitte Team / Person ergänzen.');break}decisionOriginal=JSON.stringify(l);openDialog('Teamentscheidung · '+l.taskDesc,decisionForm(l))}break;
 case 'history':if(l)openDialog('Änderungsverlauf · '+l.taskDesc,historyView(l,state.history));break;
 case 'restore-version':{const x=state.history.find(v=>v.id===id),current=x&&byId(x.logId);if(x?.before&&current&&confirm('Frühere Version wiederherstellen? Der aktuelle Stand bleibt im Verlauf.')){const restored={...x.before,colleague:x.before.colleague||current.colleague,updatedAt:new Date().toISOString()};if(!validPerson(restored.colleague))throw Error('Bitte zuerst Team / Person ergänzen.');update(s=>{s.logs[s.logs.findIndex(v=>v.id===x.logId)]=restored},{kind:'wiederhergestellt'});closeDialog();}break}
 case 'feedback-edit':{const f=state.feedback.find(v=>v.id===id);if(f)openDialog('Feedback · '+f.title,feedbackEdit(f));break}
 case 'feedback-export':download('GEMBA_Feedback_'+TODAY()+'.json',JSON.stringify(state.feedback,null,2),'application/json');break;
 case 'report-export':download('GEMBA_Wochenbericht_'+weekRange(reportDate).start+'.txt',weeklyText(state,reportDate),'text/plain;charset=utf-8');break;
 case 'report-print':print('weekly');break;
 case 'copy-url':if(navigator.clipboard){await navigator.clipboard.writeText(PUBLIC_URL);toast('Adresse kopiert.')}else toast('Bitte die angezeigte Adresse markieren und kopieren.');break;
 case 'archive':if(l&&confirm('Zeitfresser ins wiederherstellbare Archiv verschieben?')){closeDialog();update(s=>{const x=s.logs.find(v=>v.id===id);x.archived=true;x.updatedAt=new Date().toISOString()})}break;
 case 'restore':if(l){closeDialog();update(s=>{const x=s.logs.find(v=>v.id===id);x.archived=false;x.updatedAt=new Date().toISOString()})}break;
 case 'goal':openDialog('Gemeinsames Monatsziel',`<form id="goal-form" class="stack">${field('Ziel in Stunden pro Monat','goal',state.settings.goal/60,'number','required min="0.1" max="16666" step="any"')}<div class="dialog-foot"><button class="primary" type="submit">Ziel speichern</button></div></form>`);break;
 case 'use-calc':{const v=calcValue();if(v!==null)$('#edit-form').elements.savedMins.value=v;else toast('Bitte Vorher, Nachher, Häufigkeit und Personen eingeben.');break}
 case 'toggle-board':boardMode=boardMode==='board'?'list':'board';render();break;
 case 'toggle-archive':archive=!archive;render();break;
 case 'reset-filters':personFilter='';search='';statusFilter=categoryFilter=siteFilter=decisionFilter='alle';sort='neu';render();break;
 case 'bingo-toggle':{const was=stats(state).bingo.filter(Boolean).length;update(s=>{const b=s.bingo.find(v=>v.id===id);if(b)b.done=!b.done});if(stats(state).bingo.filter(Boolean).length===12&&was<12){celebrate();toast('BINGO! Alle 12 Missionen geschafft!')}break}
 case 'remove-print':if(confirm('Drucklisteneintrag entfernen?'))update(s=>s.prints=s.prints.filter(p=>p.id!==id));break;
 case 'timer-toggle':if(timerRunning){timer=Math.max(0,Math.ceil((timerUntil-Date.now())/1000));timerRunning=false}else {if(timer===0)timer=180;timerRunning=true;timerUntil=Date.now()+timer*1000}updateTimerDisplay();break;
 case 'timer-reset':timerReset();break;
 case 'agenda':selectAgenda(id);break;
 case 'meeting-prev':{const a=agenda();if(meetingIndex>0)selectAgenda(a[meetingIndex-1].id);break}
 case 'meeting-next':{const a=agenda();if(meetingIndex<a.length-1)selectAgenda(a[meetingIndex+1].id);break}
 case 'fullscreen':if(document.fullscreenElement)await document.exitFullscreen();else if($('#present')?.requestFullscreen)await $('#present').requestFullscreen();else toast('Vollbild wird vom Browser nicht unterstützt.');break;
 case 'vote':if(l){const voteId=currentVote();update(s=>{const prev=s.votes.find(v=>v.id===voteId);s.votes=s.votes.filter(v=>v.id!==voteId);if(prev?.logId!==id)s.votes.push({id:voteId,logId:id,date:s.settings.meetingDate})});}break;
 case 'copy':if(l?.prompt){if(navigator.clipboard)await navigator.clipboard.writeText(l.prompt);else {const ta=document.createElement('textarea');ta.value=l.prompt;(dialog.open?body:document.body).append(ta);ta.select();const ok=document.execCommand('copy');ta.remove();if(!ok)throw Error('Kopieren nicht möglich.')}toast('Prompt kopiert.')}break;
 case 'print':print(id);break;case 'protocol':print('protocol');break;
 case 'recovery':if(brokenLocal!==null)download('GEMBA_Recovery_'+TODAY()+'.json',brokenLocal,'application/json');break;case 'export':backup();break;case 'csv':download('GEMBA_3_'+mode+'_'+TODAY()+'.csv',csv(state),'text/csv;charset=utf-8');break;
 case 'import':$('#import-file').click();break;
 case 'confirm-import':if(imported){const p=mergeImport(state,mode==='team'?{...imported,participants:[]}:imported);save(p.state,{kind:'importiert'});imported=null;closeDialog();toast(p.added+' neue Datensätze übernommen; '+p.skipped+' Konflikte unverändert.')}break;
 case 'demo':if(mode==='local'){local=state;personFilter='';mode='demo';state=samples();go('dashboard');celebrate();}break;
 case 'exit-demo':if(mode==='demo'){personFilter='';mode='local';state=local;go('dashboard')}break;
 case 'sync-now':if(team)await team.flush();break;
 case 'reload-team':if(team&&confirm('Hast du ein JSON-Backup deiner lokalen Änderungen gespeichert? Der aktuelle Teamstand ersetzt danach den Arbeitsspeicher.')){await team.reload();conflict=false;render()}break;
 case 'leave-team':await leaveTeam();break;
 case 'install':if(installPrompt){await installPrompt.prompt();installPrompt=null;render()}break;
 }
 }catch(err){toast('Aktion nicht möglich: '+(err?.message||'Unbekannter Fehler'))}
});
changeView(location.hash.slice(1)||'dashboard');
void resumeTeam();
if('serviceWorker'in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').catch(()=>{});
