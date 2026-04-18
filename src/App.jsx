import { useState, useMemo, useRef } from "react";

// ─── Default Data ─────────────────────────────────────────────────────────────
const DEFAULT_THEMES = [
  { id:"work",     label:"Work",     color:"#3B82F6", bg:"#EFF6FF" },
  { id:"personal", label:"Personal", color:"#8B5CF6", bg:"#F5F3FF" },
  { id:"health",   label:"Health",   color:"#10B981", bg:"#ECFDF5" },
  { id:"learning", label:"Learning", color:"#F59E0B", bg:"#FFFBEB" },
  { id:"creative", label:"Creative", color:"#EC4899", bg:"#FDF2F8" },
  { id:"finance",  label:"Finance",  color:"#14B8A6", bg:"#F0FDFA" },
];
const DEFAULT_PRIORITIES = [
  { id:"critical", label:"Critical", color:"#EF4444", dot:"🔴" },
  { id:"high",     label:"High",     color:"#F97316", dot:"🟠" },
  { id:"medium",   label:"Medium",   color:"#EAB308", dot:"🟡" },
  { id:"low",      label:"Low",      color:"#22C55E", dot:"🟢" },
];
const DEFAULT_EFFORTS = [
  { id:"xsmall", label:"XS", desc:"< 15 min" },
  { id:"small",  label:"S",  desc:"15–30 min" },
  { id:"medium", label:"M",  desc:"30–60 min" },
  { id:"large",  label:"L",  desc:"1–3 hrs" },
  { id:"xlarge", label:"XL", desc:"3+ hrs" },
];
const DEFAULT_ROUTINE = [
  { id:"r1", label:"School run",       start:"08:30", end:"09:30", type:"fixed", color:"#F59E0B" },
  { id:"r2", label:"Work meetings",    start:"09:30", end:"12:30", type:"fixed", color:"#3B82F6" },
  { id:"r3", label:"Lunch & recharge", start:"12:30", end:"13:30", type:"fixed", color:"#10B981" },
  { id:"r4", label:"Free time",        start:"13:30", end:"15:30", type:"free",  color:"#8B5CF6" },
  { id:"r5", label:"School pickup",    start:"15:30", end:"16:30", type:"fixed", color:"#F59E0B" },
  { id:"r6", label:"Family time",      start:"16:30", end:"20:00", type:"fixed", color:"#EC4899" },
  { id:"r7", label:"Wind down",        start:"20:00", end:"22:00", type:"free",  color:"#64748B" },
];
const DEFAULT_PREFS = {
  peakHours:"morning", avoidScreensAfter:"21:00",
  notes:"I focus better before noon. After 8pm I can only do light tasks.",
};
const DEFAULT_PEOPLE = [
  { id:"me",      name:"Me",      avatar:"🙋", color:"#6366F1" },
  { id:"husband", name:"Husband", avatar:"👨", color:"#10B981" },
];
const PRIORITY_DOTS = ["🔴","🟠","🟡","🟢","🔵","🟣","⚫","⚪","🟤","⭐","🔥","❗"];
const AVATARS = ["🙋","👨","👩","🧑","👦","👧","🧓","👴","👵","🐶","🐱","🦊"];

function td() { return new Date().toISOString().slice(0,10); }
let _id = 20;
function uid() { return ++_id; }

const SAMPLE_TASKS = [
  { id:1,  title:"Drive kids to school",      theme:"personal", priority:"critical", effort:"small",  duration:60,  done:false, notes:"", dueDate:td(), scheduled:true,  scheduledStart:"08:30", scheduledEnd:"09:30", assignee:"me",      dependsOn:[] },
  { id:2,  title:"Write project proposal",    theme:"work",     priority:"critical", effort:"xlarge", duration:120, done:false, notes:"Needs deep focus", dueDate:td(), scheduled:false, scheduledStart:"", scheduledEnd:"", assignee:"me",      dependsOn:[] },
  { id:3,  title:"Reply to emails",           theme:"work",     priority:"medium",   effort:"small",  duration:20,  done:false, notes:"", dueDate:td(), scheduled:false, scheduledStart:"", scheduledEnd:"", assignee:"me",      dependsOn:[2] },
  { id:4,  title:"Read 20 pages",             theme:"learning", priority:"low",      effort:"small",  duration:30,  done:false, notes:"Light reading ok at night", dueDate:td(), scheduled:false, scheduledStart:"", scheduledEnd:"", assignee:"me",      dependsOn:[] },
  { id:5,  title:"Review budget spreadsheet", theme:"finance",  priority:"high",     effort:"medium", duration:45,  done:false, notes:"Needs concentration", dueDate:td(), scheduled:false, scheduledStart:"", scheduledEnd:"", assignee:"husband", dependsOn:[] },
  { id:6,  title:"Sketch new logo concepts",  theme:"creative", priority:"medium",   effort:"large",  duration:90,  done:false, notes:"Creative energy needed", dueDate:td(), scheduled:false, scheduledStart:"", scheduledEnd:"", assignee:"me",      dependsOn:[] },
  { id:7,  title:"Call accountant",           theme:"finance",  priority:"critical", effort:"xsmall", duration:15,  done:false, notes:"Quick call", dueDate:td(), scheduled:true, scheduledStart:"11:00", scheduledEnd:"11:15", assignee:"me", dependsOn:[5] },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────
function timeToMins(t) { if(!t)return 0; const [h,m]=t.split(":").map(Number); return h*60+m; }
function minsToDisplay(m) {
  const h=Math.floor(m/60), mn=m%60, ampm=h<12?"am":"pm", hh=h===0?12:h>12?h-12:h;
  return `${hh}${mn?":"+String(mn).padStart(2,"0"):""}${ampm}`;
}
function slotDur(s) { return timeToMins(s.end)-timeToMins(s.start); }
function fmtDur(m) { return m>=60?`${Math.floor(m/60)}h${m%60?m%60+"m":""}`:m+"m"; }

function computeFreeWindows(routine, tasks) {
  const freeSlots = routine.filter(r=>r.type==="free");
  const scheduled = tasks.filter(t=>t.scheduled&&t.scheduledStart&&t.scheduledEnd);
  const windows = [];
  freeSlots.forEach(slot=>{
    let cursor=timeToMins(slot.start); const end=timeToMins(slot.end);
    const blocking=scheduled.filter(t=>timeToMins(t.scheduledStart)<end&&timeToMins(t.scheduledEnd)>cursor).sort((a,b)=>timeToMins(a.scheduledStart)-timeToMins(b.scheduledStart));
    blocking.forEach(t=>{
      const ts=timeToMins(t.scheduledStart),te=timeToMins(t.scheduledEnd);
      if(ts>cursor) windows.push({label:slot.label,start:minsToDisplay(cursor),end:minsToDisplay(ts),mins:ts-cursor});
      cursor=Math.max(cursor,te);
    });
    if(cursor<end) windows.push({label:slot.label,start:minsToDisplay(cursor),end:minsToDisplay(end),mins:end-cursor});
  });
  return windows.filter(w=>w.mins>=10);
}

// Is this task blocked by an incomplete dependency?
function isBlocked(task, allTasks) {
  if(!task.dependsOn||task.dependsOn.length===0) return false;
  return task.dependsOn.some(depId=>{
    const dep=allTasks.find(t=>t.id===depId);
    return dep && !dep.done;
  });
}

const lbl={display:"block",fontSize:11,fontWeight:700,letterSpacing:"0.8px",color:"#94A3B8",marginBottom:8,textTransform:"uppercase"};
const inp={display:"block",width:"100%",padding:"10px 14px",borderRadius:10,border:"1.5px solid #334155",fontSize:14,marginBottom:20,outline:"none",background:"#1E293B",color:"#F1F5F9",fontFamily:"inherit"};
const sel={display:"block",width:"100%",padding:"10px 14px",borderRadius:10,border:"1.5px solid #334155",fontSize:14,background:"#1E293B",color:"#F1F5F9",outline:"none",fontFamily:"inherit"};

// ─── PDF Export ───────────────────────────────────────────────────────────────
function exportToPDF(tasks, people, themes, priorities, mode) {
  const today = new Date();
  const dateStr = today.toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long",year:"numeric"});

  // Filter tasks for the period
  const periodTasks = mode === "daily"
    ? tasks.filter(t=>t.dueDate===td())
    : tasks.filter(t=>{
        if(!t.dueDate) return false;
        const d=new Date(t.dueDate), now=new Date();
        const start=new Date(now); start.setDate(now.getDate()-now.getDay());
        const end=new Date(start); end.setDate(start.getDate()+6);
        return d>=start && d<=end;
      });

  const grouped = {};
  periodTasks.forEach(t=>{
    const key=t.dueDate||"No date";
    if(!grouped[key]) grouped[key]=[];
    grouped[key].push(t);
  });

  const rows = Object.entries(grouped).sort(([a],[b])=>a.localeCompare(b)).map(([date,dayTasks])=>{
    const dateLabel = date==="No date" ? "No Date" : new Date(date+"T12:00:00").toLocaleDateString("en-GB",{weekday:"short",day:"numeric",month:"short"});
    const taskRows = dayTasks.map(t=>{
      const theme=themes.find(x=>x.id===t.theme)||themes[0];
      const priority=priorities.find(x=>x.id===t.priority)||priorities[0];
      const person=people.find(x=>x.id===t.assignee)||people[0];
      const blocked=isBlocked(t,tasks);
      return `
        <tr style="border-bottom:1px solid #e2e8f0;">
          <td style="padding:10px 12px;vertical-align:top;">
            <div style="display:flex;align-items:center;gap:8px;">
              <span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${theme.color};flex-shrink:0;"></span>
              <span style="font-weight:600;color:${t.done?"#94a3b8":"#1e293b"};text-decoration:${t.done?"line-through":"none"};">${t.title}</span>
              ${blocked?'<span style="font-size:10px;background:#FEF3C7;color:#92400E;border-radius:4px;padding:1px 5px;">Blocked</span>':""}
              ${t.done?'<span style="font-size:10px;background:#DCFCE7;color:#166534;border-radius:4px;padding:1px 5px;">Done ✓</span>':""}
            </div>
            ${t.notes?`<div style="font-size:11px;color:#64748b;margin-top:4px;padding-left:20px;font-style:italic;">${t.notes}</div>`:""}
            ${t.dependsOn&&t.dependsOn.length>0?`<div style="font-size:10px;color:#94a3b8;margin-top:3px;padding-left:20px;">Depends on: ${t.dependsOn.map(id=>{const dep=tasks.find(x=>x.id===id);return dep?dep.title:"?"}).join(", ")}</div>`:""}
          </td>
          <td style="padding:10px 12px;white-space:nowrap;text-align:center;">
            <span style="background:${theme.bg};color:${theme.color};border-radius:6px;padding:2px 8px;font-size:11px;font-weight:700;">${theme.label}</span>
          </td>
          <td style="padding:10px 12px;white-space:nowrap;text-align:center;color:${priority.color};font-weight:700;font-size:12px;">${priority.dot} ${priority.label}</td>
          <td style="padding:10px 12px;white-space:nowrap;text-align:center;font-size:12px;color:#475569;">${t.scheduled?`${t.scheduledStart}–${t.scheduledEnd}`:fmtDur(t.duration)}</td>
          <td style="padding:10px 12px;white-space:nowrap;text-align:center;font-size:13px;">${person.avatar} ${person.name}</td>
        </tr>`;
    }).join("");
    return `
      <tr><td colspan="5" style="padding:14px 12px 6px;background:#f8fafc;">
        <strong style="font-size:13px;color:#475569;">${dateLabel}</strong>
      </td></tr>
      ${taskRows}`;
  }).join("");

  const done=periodTasks.filter(t=>t.done).length;
  const html=`<!DOCTYPE html><html><head><meta charset="utf-8">
  <title>TaskFlow — ${mode==="daily"?"Daily":"Weekly"} Export</title>
  <style>
    body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;margin:0;padding:32px;color:#1e293b;background:#fff;}
    h1{font-size:24px;font-weight:800;margin:0 0 4px;color:#0f172a;}
    .meta{font-size:13px;color:#64748b;margin-bottom:24px;}
    .stats{display:flex;gap:16px;margin-bottom:28px;}
    .stat{background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:12px 20px;text-align:center;}
    .stat-num{font-size:22px;font-weight:800;color:#1e293b;}
    .stat-label{font-size:11px;color:#94a3b8;margin-top:2px;}
    table{width:100%;border-collapse:collapse;font-size:13px;}
    th{background:#f1f5f9;padding:10px 12px;text-align:left;font-size:11px;font-weight:700;color:#64748b;letter-spacing:0.5px;text-transform:uppercase;}
    tr:hover td{background:#fafafa;}
    @media print{body{padding:16px;} .no-print{display:none;}}
  </style></head><body>
  <div class="no-print" style="margin-bottom:20px;">
    <button onclick="window.print()" style="background:#6366F1;color:#fff;border:none;padding:10px 24px;border-radius:8px;font-size:14px;font-weight:700;cursor:pointer;">🖨️ Print / Save as PDF</button>
  </div>
  <h1>TaskFlow — ${mode==="daily"?"Daily":"Weekly"} Report</h1>
  <div class="meta">${dateStr}</div>
  <div class="stats">
    <div class="stat"><div class="stat-num">${periodTasks.length}</div><div class="stat-label">Total Tasks</div></div>
    <div class="stat"><div class="stat-num">${done}</div><div class="stat-label">Completed</div></div>
    <div class="stat"><div class="stat-num">${periodTasks.length-done}</div><div class="stat-label">Remaining</div></div>
    <div class="stat"><div class="stat-num">${periodTasks.filter(t=>isBlocked(t,tasks)).length}</div><div class="stat-label">Blocked</div></div>
  </div>
  <table>
    <thead><tr>
      <th>Task</th><th>Theme</th><th>Priority</th><th>Time / Duration</th><th>Assignee</th>
    </tr></thead>
    <tbody>${rows||'<tr><td colspan="5" style="text-align:center;padding:32px;color:#94a3b8;">No tasks for this period</td></tr>'}</tbody>
  </table>
  </body></html>`;

  const win=window.open("","_blank");
  win.document.write(html);
  win.document.close();
}

// ─── Task Form ────────────────────────────────────────────────────────────────
function TaskForm({ form, setForm, onSave, onClose, editingTask, themes, priorities, efforts, people, allTasks }) {
  const isScheduled=form.scheduled;

  function handleTimeChange(field,val) {
    const u={...form,[field]:val};
    if(u.scheduledStart&&u.scheduledEnd){const d=timeToMins(u.scheduledEnd)-timeToMins(u.scheduledStart);if(d>0)u.duration=d;}
    setForm(u);
  }
  function toggleDep(id) {
    const deps=form.dependsOn||[];
    setForm(f=>({...f,dependsOn:deps.includes(id)?deps.filter(x=>x!==id):[...deps,id]}));
  }

  const otherTasks=allTasks.filter(t=>t.id!==editingTask);

  return (
    <div className="overlay" onClick={onClose} style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.7)",zIndex:200,display:"flex",alignItems:"center",justifyContent:"center"}}>
      <div className="modal" onClick={e=>e.stopPropagation()} style={{background:"#0F172A",borderRadius:20,padding:28,width:560,maxWidth:"95vw",maxHeight:"92vh",overflowY:"auto",boxShadow:"0 32px 80px rgba(0,0,0,0.6)",border:"1.5px solid #1E293B"}}>
        <div style={{fontFamily:"'Fraunces',serif",fontSize:22,fontWeight:800,marginBottom:4,color:"#F1F5F9"}}>{editingTask?"Edit Task":"New Task"}</div>
        <div style={{fontSize:13,color:"#64748B",marginBottom:20}}>Fill in the details below</div>

        {/* Type toggle */}
        <div style={{display:"flex",gap:8,marginBottom:20}}>
          <button onClick={()=>setForm(f=>({...f,scheduled:false}))} style={{flex:1,padding:"9px 0",borderRadius:12,fontSize:12,fontWeight:700,background:!isScheduled?"#6366F1":"#1E293B",color:!isScheduled?"#fff":"#64748B",border:"2px solid",borderColor:!isScheduled?"#6366F1":"#334155",transition:"all 0.15s"}}>
            🗂 Flexible<div style={{fontSize:10,fontWeight:400,opacity:0.75,marginTop:1}}>AI suggests when</div>
          </button>
          <button onClick={()=>setForm(f=>({...f,scheduled:true}))} style={{flex:1,padding:"9px 0",borderRadius:12,fontSize:12,fontWeight:700,background:isScheduled?"#EC4899":"#1E293B",color:isScheduled?"#fff":"#64748B",border:"2px solid",borderColor:isScheduled?"#EC4899":"#334155",transition:"all 0.15s"}}>
            📅 Scheduled<div style={{fontSize:10,fontWeight:400,opacity:0.75,marginTop:1}}>Fixed time slot</div>
          </button>
        </div>

        <label style={lbl}>Title</label>
        <input value={form.title} onChange={e=>setForm(f=>({...f,title:e.target.value}))} placeholder={isScheduled?"e.g. Drive kids to school":"What needs to be done?"} style={inp} autoFocus/>

        {/* Scheduled times */}
        {isScheduled && (
          <div style={{background:"#0A1628",borderRadius:12,padding:14,marginBottom:20,border:"1.5px solid #EC489933"}}>
            <div style={{fontSize:11,color:"#EC4899",fontWeight:700,marginBottom:12,letterSpacing:"0.5px"}}>📅 TIME SLOT</div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
              <div><label style={{...lbl,color:"#94A3B8"}}>Start</label><input type="time" value={form.scheduledStart} onChange={e=>handleTimeChange("scheduledStart",e.target.value)} style={{...sel,marginBottom:0}}/></div>
              <div><label style={{...lbl,color:"#94A3B8"}}>End</label><input type="time" value={form.scheduledEnd} onChange={e=>handleTimeChange("scheduledEnd",e.target.value)} style={{...sel,marginBottom:0}}/></div>
            </div>
            {form.scheduledStart&&form.scheduledEnd&&timeToMins(form.scheduledEnd)>timeToMins(form.scheduledStart)&&(
              <div style={{marginTop:8,fontSize:11,color:"#64748B"}}>⏱ {fmtDur(timeToMins(form.scheduledEnd)-timeToMins(form.scheduledStart))}</div>
            )}
          </div>
        )}

        {/* Assignee */}
        <label style={lbl}>Assigned to</label>
        <div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:20}}>
          {people.map(p=>(
            <button key={p.id} onClick={()=>setForm(f=>({...f,assignee:p.id}))}
              style={{padding:"7px 14px",borderRadius:12,fontSize:13,fontWeight:600,background:form.assignee===p.id?p.color:"#1E293B",color:form.assignee===p.id?"#fff":"#64748B",border:"2px solid",borderColor:form.assignee===p.id?p.color:"#334155",transition:"all 0.15s",display:"flex",alignItems:"center",gap:6}}>
              <span>{p.avatar}</span> {p.name}
            </button>
          ))}
        </div>

        <label style={lbl}>Theme</label>
        <div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:20}}>
          {themes.map(th=>(
            <button key={th.id} onClick={()=>setForm(f=>({...f,theme:th.id}))}
              style={{padding:"6px 14px",borderRadius:16,fontSize:12,fontWeight:600,background:form.theme===th.id?th.color:th.color+"18",color:form.theme===th.id?"#fff":th.color,border:"2px solid",borderColor:form.theme===th.id?th.color:"transparent",transition:"all 0.15s"}}>
              {th.label}
            </button>
          ))}
        </div>

        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14,marginBottom:20}}>
          <div>
            <label style={lbl}>Priority</label>
            <select value={form.priority} onChange={e=>setForm(f=>({...f,priority:e.target.value}))} style={sel}>
              {priorities.map(p=><option key={p.id} value={p.id}>{p.dot} {p.label}</option>)}
            </select>
          </div>
          <div>
            <label style={lbl}>Due date</label>
            <input type="date" value={form.dueDate} onChange={e=>setForm(f=>({...f,dueDate:e.target.value}))} style={sel}/>
          </div>
        </div>

        {!isScheduled && (
          <>
            <label style={lbl}>Effort</label>
            <div style={{display:"flex",gap:8,marginBottom:20,flexWrap:"wrap"}}>
              {efforts.map(ef=>(
                <button key={ef.id} onClick={()=>setForm(f=>({...f,effort:ef.id}))}
                  style={{flex:1,minWidth:52,padding:"7px 4px",borderRadius:10,fontSize:12,fontWeight:700,background:form.effort===ef.id?"#6366F1":"#1E293B",color:form.effort===ef.id?"#fff":"#64748B",border:"2px solid",borderColor:form.effort===ef.id?"#6366F1":"#334155",transition:"all 0.15s"}}>
                  <div>{ef.label}</div><div style={{fontSize:9,fontWeight:400,marginTop:1,opacity:0.7}}>{ef.desc}</div>
                </button>
              ))}
            </div>
            <label style={lbl}>Duration: {fmtDur(form.duration)}</label>
            <div style={{marginBottom:20}}>
              <input type="range" min={5} max={480} step={5} value={form.duration} onChange={e=>setForm(f=>({...f,duration:+e.target.value}))} style={{width:"100%",accentColor:"#6366F1"}}/>
            </div>
          </>
        )}

        {/* Dependencies */}
        {otherTasks.length>0 && (
          <>
            <label style={lbl}>Depends on (must be done first)</label>
            <div style={{background:"#0A1628",borderRadius:12,padding:12,marginBottom:20,border:"1px solid #1E293B",maxHeight:160,overflowY:"auto"}}>
              {otherTasks.map(t=>{
                const checked=(form.dependsOn||[]).includes(t.id);
                const th=themes.find(x=>x.id===t.theme)||themes[0];
                return (
                  <div key={t.id} onClick={()=>toggleDep(t.id)} style={{display:"flex",alignItems:"center",gap:10,padding:"7px 8px",borderRadius:8,cursor:"pointer",background:checked?"#6366F122":"transparent",marginBottom:3,transition:"background 0.15s"}}>
                    <div style={{width:16,height:16,borderRadius:4,border:`2px solid ${checked?"#6366F1":"#334155"}`,background:checked?"#6366F1":"transparent",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,transition:"all 0.15s"}}>
                      {checked&&<span style={{color:"#fff",fontSize:10}}>✓</span>}
                    </div>
                    <div style={{width:8,height:8,borderRadius:"50%",background:th.color,flexShrink:0}}/>
                    <span style={{fontSize:12,color:checked?"#818CF8":"#94A3B8",flex:1}}>{t.title}</span>
                    {t.done&&<span style={{fontSize:10,color:"#22C55E"}}>✓ done</span>}
                  </div>
                );
              })}
            </div>
          </>
        )}

        <label style={lbl}>Notes</label>
        <textarea value={form.notes} onChange={e=>setForm(f=>({...f,notes:e.target.value}))}
          placeholder={isScheduled?"Any notes about this commitment...":"e.g. Needs deep focus, ok for evening..."}
          style={{...inp,height:60,resize:"vertical",lineHeight:1.6}}/>

        <div style={{display:"flex",gap:10,marginTop:4}}>
          <button onClick={onClose} style={{flex:1,padding:"11px",borderRadius:12,border:"1.5px solid #334155",fontSize:14,fontWeight:600,color:"#64748B",background:"transparent"}}>Cancel</button>
          <button onClick={onSave} style={{flex:2,padding:"11px",borderRadius:12,background:isScheduled?"linear-gradient(135deg,#EC4899,#8B5CF6)":"linear-gradient(135deg,#6366F1,#8B5CF6)",color:"#fff",fontSize:14,fontWeight:700,border:"none"}}>
            {editingTask?"Save Changes":isScheduled?"Add to Calendar":"Add Task"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── AI Suggestion Panel ──────────────────────────────────────────────────────
function AISuggestion({ tasks, routine, prefs, themes, priorities, efforts, people }) {
  const [loading,setLoading]=useState(false);
  const [result,setResult]=useState(null);
  const [error,setError]=useState(null);
  const [selectedSlot,setSelectedSlot]=useState(null);

  const freeWindows=useMemo(()=>computeFreeWindows(routine,tasks),[routine,tasks]);
  const scheduledToday=tasks.filter(t=>t.scheduled&&t.scheduledStart);
  const flexiblePending=tasks.filter(t=>!t.done&&!t.scheduled&&!isBlocked(t,tasks));
  const blockedTasks=tasks.filter(t=>!t.done&&!t.scheduled&&isBlocked(t,tasks));

  async function getSuggestion() {
    setLoading(true);setError(null);setResult(null);
    const now=new Date(),hour=now.getHours();
    const timeOfDay=hour<12?"morning":hour<17?"afternoon":"evening";
    const slotInfo=selectedSlot?`Suggest for window: ${selectedSlot.start}–${selectedSlot.end} (${selectedSlot.mins} min, in "${selectedSlot.label}").`:`Current time: ${timeOfDay} (${minsToDisplay(hour*60)}).`;

    const prompt=`You are a smart productivity coach.

USER PROFILE: ${prefs.notes}
Peak hours: ${prefs.peakHours}. Avoid heavy work after: ${prefs.avoidScreensAfter}.

ROUTINE: ${routine.map(r=>`${r.label} ${r.start}–${r.end} (${r.type==="free"?"FREE":"FIXED"})`).join("; ")}

BLOCKED TIMES (scheduled tasks): ${scheduledToday.length?scheduledToday.map(t=>`"${t.title}" ${t.scheduledStart}–${t.scheduledEnd}`).join("; "):"None"}

FREE WINDOWS: ${freeWindows.length?freeWindows.map(w=>`${w.start}–${w.end} (${w.mins}min)`).join("; "):"None"}

${slotInfo}

AVAILABLE FLEXIBLE TASKS (not blocked by dependencies):
${flexiblePending.map(t=>{
  const th=themes.find(x=>x.id===t.theme)||themes[0];
  const pr=priorities.find(x=>x.id===t.priority)||priorities[0];
  const ef=efforts.find(x=>x.id===t.effort)||efforts[0];
  const person=people.find(x=>x.id===t.assignee)||people[0];
  return `• "${t.title}" [${th.label}|${pr.label}|${ef?.label}|${t.duration}min|assigned:${person.name}]${t.notes?` notes:"${t.notes}"`:""}`;
}).join("\n")}

BLOCKED TASKS (waiting on dependencies): ${blockedTasks.map(t=>`"${t.title}"`).join(", ")||"None"}

Only suggest tasks from the AVAILABLE list. Do NOT suggest tasks assigned to others unless the user needs to chase them. Respond ONLY with valid JSON, no markdown:
{"headline":"Short headline (max 10 words)","summary":"2 sentence overview","suggestions":[{"rank":1,"taskTitle":"exact title","suggestedWindow":"e.g. 1:30pm–3:00pm","whyNow":"2-3 sentences","energyMatch":"High|Medium|Low","tip":"one tip"}]}`;

    try {
      const resp=await fetch("https://api.anthropic.com/v1/messages",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({model:"claude-sonnet-4-20250514",max_tokens:1000,messages:[{role:"user",content:prompt}]})});
      const data=await resp.json();
      const text=data.content?.map(c=>c.text||"").join("").trim().replace(/```json|```/g,"").trim();
      setResult(JSON.parse(text));
    } catch(e){setError("Couldn't get suggestions — check connection and try again.");}
    setLoading(false);
  }

  const ec={High:"#10B981",Medium:"#F59E0B",Low:"#64748B"};
  return (
    <div>
      {blockedTasks.length>0&&(
        <div style={{background:"#1E293B",borderRadius:10,padding:"10px 14px",marginBottom:14,border:"1px solid #334155"}}>
          <div style={{fontSize:11,color:"#F59E0B",fontWeight:700,marginBottom:6}}>⏸ BLOCKED TASKS</div>
          {blockedTasks.map(t=>(
            <div key={t.id} style={{fontSize:12,color:"#64748B",marginBottom:3}}>· {t.title} <span style={{color:"#475569"}}>(waiting on dependencies)</span></div>
          ))}
        </div>
      )}
      {freeWindows.length>0&&(
        <div style={{marginBottom:14}}>
          <div style={{fontSize:11,color:"#64748B",fontWeight:700,letterSpacing:"0.5px",marginBottom:6}}>FREE WINDOWS</div>
          {freeWindows.map((w,i)=>(
            <button key={i} onClick={()=>setSelectedSlot(selectedSlot===w?null:w)}
              style={{display:"flex",alignItems:"center",justifyContent:"space-between",width:"100%",padding:"7px 11px",borderRadius:9,background:selectedSlot===w?"#6366F122":"#1E293B",border:`1.5px solid ${selectedSlot===w?"#6366F1":"#334155"}`,cursor:"pointer",marginBottom:5,transition:"all 0.15s"}}>
              <span style={{fontSize:12,fontWeight:600,color:selectedSlot===w?"#818CF8":"#94A3B8"}}>{w.start} – {w.end}</span>
              <span style={{fontSize:11,color:"#475569"}}>{w.mins}m · {w.label}</span>
            </button>
          ))}
        </div>
      )}
      <button onClick={getSuggestion} disabled={loading} style={{width:"100%",padding:"12px",borderRadius:12,background:loading?"#334155":"linear-gradient(135deg,#6366F1,#8B5CF6)",border:"none",color:"#fff",fontSize:14,fontWeight:700,cursor:loading?"not-allowed":"pointer",marginBottom:18,display:"flex",alignItems:"center",justifyContent:"center",gap:8}}>
        {loading?<><span style={{display:"inline-block",animation:"spin 1s linear infinite"}}>⟳</span>Analysing…</>:<>✨ Get AI Suggestions</>}
      </button>
      {error&&<div style={{background:"#450a0a",border:"1px solid #7f1d1d",borderRadius:10,padding:12,color:"#fca5a5",fontSize:12}}>{error}</div>}
      {result&&(
        <div className="fade-in">
          <div style={{background:"linear-gradient(135deg,#1e1b4b,#312e81)",borderRadius:14,padding:16,marginBottom:14}}>
            <div style={{fontSize:16,fontWeight:800,color:"#fff",marginBottom:3,fontFamily:"'Fraunces',serif"}}>{result.headline}</div>
            <div style={{fontSize:12,color:"#A5B4FC",lineHeight:1.6}}>{result.summary}</div>
          </div>
          {result.suggestions?.map((s,i)=>{
            const task=flexiblePending.find(t=>t.title===s.taskTitle)||flexiblePending[0];
            const theme=task?(themes.find(th=>th.id===task.theme)||themes[0]):themes[0];
            return (
              <div key={i} className="fade-in" style={{background:"#1E293B",borderRadius:12,padding:16,marginBottom:10,border:`1.5px solid ${theme.color}33`,position:"relative",overflow:"hidden"}}>
                <div style={{position:"absolute",top:0,left:0,right:0,height:3,background:`linear-gradient(90deg,${theme.color},${theme.color}44)`}}/>
                <div style={{display:"flex",alignItems:"flex-start",gap:8,marginBottom:8}}>
                  <span style={{background:"#0F172A",border:"1.5px solid #334155",borderRadius:"50%",width:20,height:20,display:"inline-flex",alignItems:"center",justifyContent:"center",fontSize:9,fontWeight:800,color:"#94A3B8",flexShrink:0,marginTop:1}}>#{s.rank}</span>
                  <div style={{flex:1}}>
                    <div style={{fontSize:14,fontWeight:700,color:"#F1F5F9",marginBottom:4}}>{s.taskTitle}</div>
                    <div style={{display:"flex",gap:5,flexWrap:"wrap"}}>
                      <span style={{background:theme.bg,color:theme.color,borderRadius:5,padding:"1px 8px",fontSize:10,fontWeight:700}}>{theme.label}</span>
                      <span style={{background:"#0F172A",color:"#94A3B8",borderRadius:5,padding:"1px 8px",fontSize:10}}>🕐 {s.suggestedWindow}</span>
                      <span style={{background:"#0F172A",color:ec[s.energyMatch]||"#94A3B8",borderRadius:5,padding:"1px 8px",fontSize:10,fontWeight:600}}>⚡ {s.energyMatch}</span>
                    </div>
                  </div>
                </div>
                <div style={{fontSize:12,color:"#CBD5E1",lineHeight:1.6,marginBottom:8}}>{s.whyNow}</div>
                <div style={{background:"#0F172A",borderRadius:8,padding:"8px 11px",fontSize:11,color:"#818CF8",borderLeft:"3px solid #6366F1"}}>💡 {s.tip}</div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── Timeline View ────────────────────────────────────────────────────────────
function TimelineView({ tasks, routine, themes, onEdit }) {
  const DAY_START=7*60,DAY_END=23*60,TOTAL=DAY_END-DAY_START,PX=2.2;
  const nowMins=useMemo(()=>{const n=new Date();return n.getHours()*60+n.getMinutes();},[]);
  const scheduledTasks=tasks.filter(t=>t.scheduled&&t.scheduledStart&&t.scheduledEnd);
  return (
    <div style={{display:"flex",gap:0,alignItems:"flex-start",background:"#0A1628",borderRadius:20,border:"1px solid #1E293B",overflow:"hidden"}}>
      <div style={{width:52,flexShrink:0,position:"relative",height:TOTAL*PX+32,paddingTop:16,borderRight:"1px solid #1E293B"}}>
        {Array.from({length:17},(_,i)=>i+7).map(h=>(
          <div key={h} style={{position:"absolute",top:16+(h*60-DAY_START)*PX,right:8,fontSize:10,color:"#475569",fontWeight:600,transform:"translateY(-50%)"}}>{h>12?h-12:h}{h<12?"a":"p"}</div>
        ))}
      </div>
      <div style={{width:220,flexShrink:0,position:"relative",height:TOTAL*PX+32,paddingTop:16,borderRight:"1px solid #1E293B"}}>
        <div style={{fontSize:10,color:"#475569",fontWeight:700,letterSpacing:"0.6px",padding:"0 10px 10px",textTransform:"uppercase"}}>Routine</div>
        {Array.from({length:17},(_,i)=>i+7).map(h=>(
          <div key={h} style={{position:"absolute",top:16+(h*60-DAY_START)*PX,left:0,right:0,height:1,background:"#1E293B",pointerEvents:"none"}}/>
        ))}
        {routine.map(slot=>{
          const top=16+(timeToMins(slot.start)-DAY_START)*PX,h=slotDur(slot)*PX,isFree=slot.type==="free";
          return (
            <div key={slot.id} style={{position:"absolute",top,left:4,right:4,height:h-2,borderRadius:8,background:isFree?slot.color+"28":slot.color+"12",border:`1.5px solid ${isFree?slot.color+"88":slot.color+"33"}`,padding:"6px 10px",overflow:"hidden"}}>
              <div style={{fontSize:12,fontWeight:700,color:isFree?slot.color:slot.color+"bb",lineHeight:1.2,marginBottom:2}}>{slot.label}</div>
              <div style={{fontSize:10,color:isFree?slot.color+"99":"#475569"}}>{slot.start}–{slot.end}</div>
              {isFree&&h>50&&<div style={{fontSize:9,color:slot.color+"77",marginTop:3}}>✦ free</div>}
            </div>
          );
        })}
        {nowMins>=DAY_START&&nowMins<=DAY_END&&(
          <div style={{position:"absolute",top:16+(nowMins-DAY_START)*PX,left:0,right:-9999,height:2,background:"#EF4444",opacity:0.7,zIndex:20,pointerEvents:"none"}}/>
        )}
      </div>
      <div style={{flex:1,position:"relative",height:TOTAL*PX+32,paddingTop:16}}>
        <div style={{fontSize:10,color:"#475569",fontWeight:700,letterSpacing:"0.6px",padding:"0 14px 10px",textTransform:"uppercase"}}>Your Tasks</div>
        {Array.from({length:17},(_,i)=>i+7).map(h=>(
          <div key={h} style={{position:"absolute",top:16+(h*60-DAY_START)*PX,left:0,right:0,height:1,background:"#1E293B",pointerEvents:"none"}}/>
        ))}
        {scheduledTasks.map(t=>{
          const startM=timeToMins(t.scheduledStart),endM=timeToMins(t.scheduledEnd);
          if(startM<DAY_START||endM>DAY_END)return null;
          const top=16+(startM-DAY_START)*PX,h=(endM-startM)*PX,theme=themes.find(x=>x.id===t.theme)||themes[0];
          return (
            <div key={t.id} onClick={()=>onEdit(t)} className="task-card" style={{position:"absolute",top,left:10,right:10,height:h-3,borderRadius:10,background:theme.color,border:`2px solid ${theme.color}`,padding:"6px 10px",overflow:"hidden",zIndex:5,cursor:"pointer",boxShadow:`0 3px 14px ${theme.color}55`}}>
              <div style={{fontSize:12,fontWeight:800,color:"#fff",lineHeight:1.25}}>{t.title}</div>
              {h>28&&<div style={{fontSize:10,color:"#ffffff99",marginTop:2}}>{t.scheduledStart}–{t.scheduledEnd}</div>}
              {t.done&&<div style={{position:"absolute",inset:0,background:"rgba(0,0,0,0.45)",borderRadius:8,display:"flex",alignItems:"center",justifyContent:"center",fontSize:18}}>✓</div>}
            </div>
          );
        })}
        {nowMins>=DAY_START&&nowMins<=DAY_END&&(
          <div style={{position:"absolute",top:16+(nowMins-DAY_START)*PX,left:4,zIndex:21,display:"flex",alignItems:"center",gap:5,pointerEvents:"none",transform:"translateY(-50%)"}}>
            <div style={{width:9,height:9,borderRadius:"50%",background:"#EF4444",boxShadow:"0 0 6px #EF4444"}}/>
            <span style={{fontSize:10,color:"#EF4444",fontWeight:700,background:"#0A1628",padding:"1px 6px",borderRadius:4}}>{minsToDisplay(nowMins)}</span>
          </div>
        )}
        {scheduledTasks.length===0&&<div style={{position:"absolute",top:"40%",left:0,right:0,textAlign:"center",color:"#334155",fontSize:13}}>No scheduled blocks<br/><span style={{fontSize:11,color:"#1E293B"}}>Use 📅 Block to add calendar events</span></div>}
      </div>
      <div style={{width:220,flexShrink:0,borderLeft:"1px solid #1E293B",padding:14,overflowY:"auto",maxHeight:TOTAL*PX+32}}>
        <div style={{fontSize:10,color:"#475569",fontWeight:700,letterSpacing:"0.6px",marginBottom:10,textTransform:"uppercase"}}>Flexible Tasks</div>
        {tasks.filter(t=>!t.scheduled&&!t.done).map(t=>{
          const theme=themes.find(x=>x.id===t.theme)||themes[0];
          const blocked=isBlocked(t,tasks);
          return (
            <div key={t.id} onClick={()=>onEdit(t)} className="task-card" style={{background:"#0F172A",borderRadius:10,padding:"9px 11px",marginBottom:7,border:"1px solid #1E293B",borderLeft:`4px solid ${blocked?"#334155":theme.color}`,cursor:"pointer",opacity:blocked?0.5:1}}>
              <div style={{fontSize:12,fontWeight:700,color:blocked?"#475569":"#94A3B8",marginBottom:3,lineHeight:1.3}}>{t.title}</div>
              <div style={{display:"flex",gap:4,flexWrap:"wrap"}}>
                {blocked?<span style={{background:"#1E293B",color:"#F59E0B",borderRadius:4,padding:"1px 6px",fontSize:9,fontWeight:700}}>⏸ Blocked</span>:<span style={{background:theme.bg,color:theme.color,borderRadius:5,padding:"1px 6px",fontSize:9,fontWeight:700}}>{theme.label}</span>}
                <span style={{background:"#1E293B",color:"#64748B",borderRadius:5,padding:"1px 6px",fontSize:9}}>⏱ {fmtDur(t.duration)}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Task Card Grid ───────────────────────────────────────────────────────────
function TaskGrid({ tasks, themes, priorities, efforts, people, onToggle, onEdit, onDelete }) {
  const sorted=useMemo(()=>{
    const order=priorities.map(p=>p.id);
    return [...tasks].sort((a,b)=>{if(a.done!==b.done)return a.done?1:-1;if(a.scheduled!==b.scheduled)return a.scheduled?-1:1;return order.indexOf(a.priority)-order.indexOf(b.priority);});
  },[tasks,priorities]);

  return (
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(240px,1fr))",gap:14}}>
      {sorted.map(t=>{
        const theme=themes.find(x=>x.id===t.theme)||themes[0];
        const priority=priorities.find(x=>x.id===t.priority)||priorities[0];
        const effort=efforts.find(x=>x.id===t.effort)||efforts[0];
        const person=people.find(x=>x.id===t.assignee)||people[0];
        const blocked=isBlocked(t,tasks);
        const overdue=!t.done&&t.dueDate&&new Date(t.dueDate)<new Date(new Date().toDateString());
        return (
          <div key={t.id} className="task-card" style={{background:"#1E293B",borderRadius:16,padding:18,border:`1.5px solid ${overdue?"#7f1d1d":t.scheduled?"#EC489933":blocked?"#334155":"#334155"}`,opacity:t.done?0.45:1,position:"relative",overflow:"hidden",cursor:"pointer"}} onClick={()=>onEdit(t)}>
            <div style={{position:"absolute",top:0,left:0,right:0,height:3,background:`linear-gradient(90deg,${blocked?"#334155":theme.color},${blocked?"#334155":theme.color}55)`}}/>
            {t.scheduled&&<div style={{position:"absolute",top:10,right:10,fontSize:9,color:"#EC4899",fontWeight:700,background:"#EC489922",borderRadius:5,padding:"1px 6px"}}>📅 Scheduled</div>}
            {blocked&&<div style={{position:"absolute",top:10,right:10,fontSize:9,color:"#F59E0B",fontWeight:700,background:"#F59E0B22",borderRadius:5,padding:"1px 6px"}}>⏸ Blocked</div>}
            <div style={{display:"flex",alignItems:"flex-start",justifyContent:"space-between",marginBottom:8,paddingRight:70}}>
              <span style={{background:theme.bg,color:theme.color,borderRadius:7,padding:"2px 9px",fontSize:11,fontWeight:700}}>{theme.label}</span>
              <div className="check-circle" onClick={e=>{e.stopPropagation();onToggle(t.id);}} style={{width:22,height:22,borderRadius:"50%",border:`2px solid ${t.done?theme.color:"#475569"}`,background:t.done?theme.color:"transparent",display:"flex",alignItems:"center",justifyContent:"center"}}>
                {t.done&&<span style={{color:"#fff",fontSize:11}}>✓</span>}
              </div>
            </div>
            <div style={{fontWeight:700,fontSize:14,color:blocked?"#475569":t.done?"#475569":"#F1F5F9",textDecoration:t.done?"line-through":"none",marginBottom:8,lineHeight:1.3}}>{t.title}</div>
            <div style={{display:"flex",gap:5,flexWrap:"wrap",marginBottom:6}}>
              {t.scheduled&&t.scheduledStart?<span style={{background:"#EC489922",color:"#EC4899",borderRadius:5,padding:"1px 7px",fontSize:10,fontWeight:600}}>🕐 {t.scheduledStart}–{t.scheduledEnd}</span>
                :<><span style={{background:"#0F172A",color:"#64748B",borderRadius:5,padding:"1px 7px",fontSize:10}}>⏱ {fmtDur(t.duration)}</span>
                   {effort&&<span style={{background:"#0F172A",color:"#64748B",borderRadius:5,padding:"1px 7px",fontSize:10}}>💪 {effort.label}</span>}</>}
              <span style={{color:priority.color,fontSize:11}}>{priority.dot}</span>
            </div>
            {/* Assignee */}
            <div style={{display:"flex",alignItems:"center",gap:5,marginBottom:4}}>
              <span style={{fontSize:14}}>{person.avatar}</span>
              <span style={{fontSize:11,color:person.color,fontWeight:600}}>{person.name}</span>
            </div>
            {/* Dependencies */}
            {t.dependsOn&&t.dependsOn.length>0&&(
              <div style={{fontSize:10,color:"#475569",marginBottom:4}}>
                ⛓ Needs: {t.dependsOn.map(id=>{const dep=tasks.find(x=>x.id===id);return dep?<span key={id} style={{color:dep.done?"#22C55E":"#F59E0B"}}>{dep.title.slice(0,20)}{dep.title.length>20?"…":""}</span>:null}).filter(Boolean).reduce((a,b)=>[a,", ",b],[])}
              </div>
            )}
            {t.notes&&<div style={{fontSize:11,color:"#475569",fontStyle:"italic",borderTop:"1px solid #0F172A",paddingTop:6,marginTop:4}}>{t.notes}</div>}
            <div style={{display:"flex",justifyContent:"flex-end",marginTop:8}}>
              <button onClick={e=>{e.stopPropagation();onDelete(t.id);}} style={{fontSize:11,color:"#EF4444",padding:"2px 7px",borderRadius:5,background:"#450a0a22"}}>Delete</button>
            </div>
          </div>
        );
      })}
      {tasks.length===0&&<div style={{gridColumn:"1/-1",textAlign:"center",color:"#475569",padding:"60px 0"}}>No tasks yet. Add one!</div>}
    </div>
  );
}

// ─── People Settings Tab ──────────────────────────────────────────────────────
function PeopleTab({ people, setPeople }) {
  function add(){ setPeople(p=>[...p,{id:"p_"+uid(),name:"New Person",avatar:"🧑",color:"#6366F1"}]); }
  function upd(id,f,v){ setPeople(p=>p.map(x=>x.id===id?{...x,[f]:v}:x)); }
  function del(id){ if(people.length>1) setPeople(p=>p.filter(x=>x.id!==id)); }

  return (
    <div>
      <p style={{fontSize:12,color:"#64748B",marginBottom:16,lineHeight:1.6}}>People you can assign tasks to. You can add family members, colleagues, anyone you delegate to.</p>
      {people.map(p=>(
        <div key={p.id} style={{display:"flex",alignItems:"center",gap:8,padding:"10px 12px",borderRadius:12,border:"1.5px solid #1E293B",marginBottom:8,background:"#0a1628"}}>
          <select value={p.avatar} onChange={e=>upd(p.id,"avatar",e.target.value)} style={{fontSize:20,border:"1.5px solid #334155",borderRadius:8,padding:"4px 5px",background:"#1E293B",cursor:"pointer",outline:"none",flexShrink:0}}>
            {AVATARS.map(a=><option key={a} value={a}>{a}</option>)}
          </select>
          <input value={p.name} onChange={e=>upd(p.id,"name",e.target.value)} style={{flex:1,padding:"7px 10px",borderRadius:8,border:"1.5px solid #334155",fontSize:13,fontWeight:600,outline:"none",background:"#1E293B",color:"#F1F5F9",fontFamily:"inherit"}}/>
          <input type="color" value={p.color} onChange={e=>upd(p.id,"color",e.target.value)} style={{width:34,height:34,borderRadius:8,border:"1px solid #334155",cursor:"pointer",padding:2,background:"#1E293B",flexShrink:0}}/>
          <span style={{fontSize:13,color:p.color,fontWeight:700,flexShrink:0}}>{p.avatar} {p.name}</span>
          <button onClick={()=>del(p.id)} disabled={people.length<=1} style={{color:"#EF4444",fontSize:14,padding:"4px",opacity:people.length<=1?0.2:1,flexShrink:0}}>✕</button>
        </div>
      ))}
      <button onClick={add} style={{width:"100%",padding:"10px",borderRadius:12,border:"1.5px dashed #334155",fontSize:13,fontWeight:600,color:"#64748B",background:"transparent",marginTop:4}}>+ Add Person</button>
    </div>
  );
}

// ─── Settings Modal ───────────────────────────────────────────────────────────
function SettingsModal({ routine, prefs, themes, priorities, efforts, people, onSave, onClose }) {
  const [tab,setTab]=useState("routine");
  const [slots,setSlots]=useState(routine.map(r=>({...r})));
  const [lp2,setLocalPrefs]=useState({...prefs});
  const [lt,setLt]=useState(themes.map(t=>({...t})));
  const [lpr,setLpr]=useState(priorities.map(p=>({...p})));
  const [le,setLe]=useState(efforts.map(e=>({...e})));
  const [lpe,setLpe]=useState(people.map(p=>({...p})));

  const addSlot=()=>{const l=slots[slots.length-1];setSlots(s=>[...s,{id:"r_"+uid(),label:"New block",start:l?.end||"09:00",end:l?.end||"10:00",type:"free",color:"#6366F1"}]);};
  const updSlot=(id,f,v)=>setSlots(s=>s.map(r=>r.id===id?{...r,[f]:v}:r));
  const delSlot=id=>{if(slots.length>1)setSlots(s=>s.filter(r=>r.id!==id));};
  const moveSlot=(i,d)=>{const a=[...slots],s=i+d;if(s<0||s>=a.length)return;[a[i],a[s]]=[a[s],a[i]];setSlots(a);};

  const addTheme=()=>setLt(a=>[...a,{id:"th_"+uid(),label:"New Theme",color:"#6366F1",bg:"#6366F118"}]);
  const updTheme=(id,f,v)=>setLt(a=>a.map(t=>t.id===id?{...t,[f]:v,...(f==="color"?{bg:v+"22"}:{})}:t));
  const delTheme=id=>{if(lt.length>1)setLt(a=>a.filter(t=>t.id!==id));};
  const moveTheme=(i,d)=>{const a=[...lt],s=i+d;if(s<0||s>=a.length)return;[a[i],a[s]]=[a[s],a[i]];setLt(a);};

  const addPri=()=>setLpr(a=>[...a,{id:"pr_"+uid(),label:"New Level",color:"#64748B",dot:"⚫"}]);
  const updPri=(id,f,v)=>setLpr(a=>a.map(p=>p.id===id?{...p,[f]:v}:p));
  const delPri=id=>{if(lpr.length>1)setLpr(a=>a.filter(p=>p.id!==id));};
  const movePri=(i,d)=>{const a=[...lpr],s=i+d;if(s<0||s>=a.length)return;[a[i],a[s]]=[a[s],a[i]];setLpr(a);};

  const addEff=()=>setLe(a=>[...a,{id:"ef_"+uid(),label:"New",desc:"Description"}]);
  const updEff=(id,f,v)=>setLe(a=>a.map(e=>e.id===id?{...e,[f]:v}:e));
  const delEff=id=>{if(le.length>1)setLe(a=>a.filter(e=>e.id!==id));};
  const moveEff=(i,d)=>{const a=[...le],s=i+d;if(s<0||s>=a.length)return;[a[i],a[s]]=[a[s],a[i]];setLe(a);};

  const row={display:"flex",alignItems:"center",gap:8,padding:"10px 12px",borderRadius:12,border:"1.5px solid #1E293B",marginBottom:8,background:"#0a1628"};
  const Mv=({i,n,f})=>(<div style={{display:"flex",flexDirection:"column",gap:2,flexShrink:0}}><button onClick={()=>f(i,-1)} disabled={i===0} style={{fontSize:10,color:i===0?"#1E293B":"#64748B",lineHeight:1,padding:"1px 3px"}}>▲</button><button onClick={()=>f(i,1)} disabled={i===n-1} style={{fontSize:10,color:i===n-1?"#1E293B":"#64748B",lineHeight:1,padding:"1px 3px"}}>▼</button></div>);
  const Dl=({onClick,disabled})=>(<button onClick={onClick} disabled={disabled} style={{color:"#EF4444",fontSize:14,padding:"4px",opacity:disabled?0.2:1,flexShrink:0}}>✕</button>);
  const RI=({value,onChange,style={}})=>(<input value={value} onChange={onChange} style={{padding:"7px 10px",borderRadius:8,border:"1.5px solid #334155",fontSize:13,fontWeight:600,outline:"none",background:"#1E293B",color:"#F1F5F9",fontFamily:"inherit",...style}}/>);
  const CP=({value,onChange})=>(<input type="color" value={value} onChange={onChange} style={{width:34,height:34,borderRadius:8,border:"1px solid #334155",cursor:"pointer",padding:2,background:"#1E293B",flexShrink:0}}/>);
  const AB=({onClick,label})=>(<button onClick={onClick} style={{width:"100%",padding:"10px",borderRadius:12,border:"1.5px dashed #334155",fontSize:13,fontWeight:600,color:"#64748B",background:"transparent",marginTop:4}}>{label}</button>);

  const TABS=[{id:"routine",label:"⏰ Routine"},{id:"prefs",label:"🧠 Profile"},{id:"people",label:"👥 People"},{id:"themes",label:"🎨 Themes"},{id:"priorities",label:"⚡ Priorities"},{id:"efforts",label:"💪 Efforts"}];

  return (
    <div className="overlay" onClick={onClose} style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.7)",zIndex:300,display:"flex",alignItems:"center",justifyContent:"center"}}>
      <div className="modal" onClick={e=>e.stopPropagation()} style={{background:"#0F172A",border:"1.5px solid #1E293B",borderRadius:24,width:680,maxWidth:"96vw",maxHeight:"90vh",display:"flex",flexDirection:"column",boxShadow:"0 40px 100px rgba(0,0,0,0.6)",overflow:"hidden"}}>
        <div style={{padding:"22px 28px 0",borderBottom:"1px solid #1E293B"}}>
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:16}}>
            <div style={{fontFamily:"'Fraunces',serif",fontSize:20,fontWeight:700,color:"#F1F5F9"}}>⚙️ Settings</div>
            <button onClick={onClose} style={{width:30,height:30,borderRadius:"50%",background:"#1E293B",fontSize:14,color:"#94A3B8",display:"flex",alignItems:"center",justifyContent:"center"}}>✕</button>
          </div>
          <div style={{display:"flex",gap:3,flexWrap:"wrap"}}>
            {TABS.map(t=>(
              <button key={t.id} onClick={()=>setTab(t.id)} style={{padding:"6px 13px",borderRadius:"8px 8px 0 0",fontSize:12,fontWeight:600,background:tab===t.id?"#1E293B":"transparent",color:tab===t.id?"#F1F5F9":"#64748B",border:"1px solid",borderColor:tab===t.id?"#334155":"transparent",borderBottom:tab===t.id?"1px solid #1E293B":"1px solid transparent",marginBottom:tab===t.id?-1:0,position:"relative",zIndex:tab===t.id?1:0}}>
                {t.label}
              </button>
            ))}
          </div>
        </div>
        <div style={{flex:1,overflowY:"auto",padding:24}}>
          {tab==="routine"&&(<div>
            <p style={{fontSize:12,color:"#64748B",marginBottom:16,lineHeight:1.6}}>Your recurring daily structure. Mark <strong style={{color:"#8B5CF6"}}>Free ✦</strong> where tasks can go.</p>
            {slots.map((s,i)=>(<div key={s.id} style={row}><Mv i={i} n={slots.length} f={moveSlot}/><CP value={s.color} onChange={e=>updSlot(s.id,"color",e.target.value)}/><RI value={s.label} onChange={e=>updSlot(s.id,"label",e.target.value)} style={{flex:1}}/><input type="time" value={s.start} onChange={e=>updSlot(s.id,"start",e.target.value)} style={{padding:"7px 6px",borderRadius:8,border:"1.5px solid #334155",fontSize:12,outline:"none",background:"#1E293B",color:"#94A3B8",fontFamily:"inherit",width:84}}/><span style={{color:"#475569",fontSize:12,flexShrink:0}}>→</span><input type="time" value={s.end} onChange={e=>updSlot(s.id,"end",e.target.value)} style={{padding:"7px 6px",borderRadius:8,border:"1.5px solid #334155",fontSize:12,outline:"none",background:"#1E293B",color:"#94A3B8",fontFamily:"inherit",width:84}}/><select value={s.type} onChange={e=>updSlot(s.id,"type",e.target.value)} style={{padding:"7px 5px",borderRadius:8,border:"1.5px solid #334155",fontSize:11,background:"#1E293B",color:s.type==="free"?"#8B5CF6":"#64748B",outline:"none",fontFamily:"inherit",fontWeight:700}}><option value="fixed">Fixed</option><option value="free">Free ✦</option></select><Dl onClick={()=>delSlot(s.id)} disabled={slots.length<=1}/></div>))}
            <AB onClick={addSlot} label="+ Add Time Block"/>
          </div>)}
          {tab==="prefs"&&(<div>
            <p style={{fontSize:12,color:"#64748B",marginBottom:16,lineHeight:1.6}}>Tell the AI how your brain works.</p>
            <label style={lbl}>Peak mental performance</label>
            <div style={{display:"flex",gap:8,marginBottom:20}}>
              {["morning","afternoon","evening"].map(v=>(<button key={v} onClick={()=>setLocalPrefs(p=>({...p,peakHours:v}))} style={{flex:1,padding:"10px",borderRadius:10,fontSize:12,fontWeight:600,background:lp2.peakHours===v?"#6366F1":"#1E293B",color:lp2.peakHours===v?"#fff":"#64748B",border:"1.5px solid",borderColor:lp2.peakHours===v?"#6366F1":"#334155",transition:"all 0.15s"}}>{v==="morning"?"🌅 Morning":v==="afternoon"?"☀️ Afternoon":"🌙 Evening"}</button>))}
            </div>
            <label style={lbl}>Avoid heavy work after</label>
            <input type="time" value={lp2.avoidScreensAfter} onChange={e=>setLocalPrefs(p=>({...p,avoidScreensAfter:e.target.value}))} style={{...sel,width:"auto",marginBottom:20}}/>
            <label style={lbl}>How your energy works</label>
            <textarea value={lp2.notes} onChange={e=>setLocalPrefs(p=>({...p,notes:e.target.value}))} placeholder="e.g. Sharp before noon, only light tasks after 8pm..." style={{...inp,height:110,resize:"vertical",lineHeight:1.6}}/>
          </div>)}
          {tab==="people"&&<PeopleTab people={lpe} setPeople={setLpe}/>}
          {tab==="themes"&&(<div>
            <p style={{fontSize:12,color:"#64748B",marginBottom:16}}>Group tasks by area of life.</p>
            {lt.map((t,i)=>(<div key={t.id} style={row}><Mv i={i} n={lt.length} f={moveTheme}/><CP value={t.color} onChange={e=>updTheme(t.id,"color",e.target.value)}/><RI value={t.label} onChange={e=>updTheme(t.id,"label",e.target.value)} style={{flex:1}}/><span style={{background:t.bg||(t.color+"22"),color:t.color,borderRadius:8,padding:"3px 12px",fontSize:12,fontWeight:700,flexShrink:0}}>{t.label}</span><Dl onClick={()=>delTheme(t.id)} disabled={lt.length<=1}/></div>))}
            <AB onClick={addTheme} label="+ Add Theme"/>
          </div>)}
          {tab==="priorities"&&(<div>
            <p style={{fontSize:12,color:"#64748B",marginBottom:16}}>Ordered highest → lowest urgency.</p>
            {lpr.map((p,i)=>(<div key={p.id} style={row}><Mv i={i} n={lpr.length} f={movePri}/><select value={p.dot} onChange={e=>updPri(p.id,"dot",e.target.value)} style={{fontSize:18,border:"1.5px solid #334155",borderRadius:8,padding:"4px 5px",background:"#1E293B",cursor:"pointer",outline:"none",flexShrink:0}}>{PRIORITY_DOTS.map(d=><option key={d} value={d}>{d}</option>)}</select><CP value={p.color} onChange={e=>updPri(p.id,"color",e.target.value)}/><RI value={p.label} onChange={e=>updPri(p.id,"label",e.target.value)} style={{flex:1}}/><span style={{color:p.color,fontWeight:700,fontSize:13,flexShrink:0}}>{p.dot} {p.label}</span><Dl onClick={()=>delPri(p.id)} disabled={lpr.length<=1}/></div>))}
            <AB onClick={addPri} label="+ Add Priority Level"/>
          </div>)}
          {tab==="efforts"&&(<div>
            <p style={{fontSize:12,color:"#64748B",marginBottom:16}}>Effort levels describe energy cost.</p>
            {le.map((e,i)=>(<div key={e.id} style={row}><Mv i={i} n={le.length} f={moveEff}/><RI value={e.label} onChange={ev=>updEff(e.id,"label",ev.target.value)} style={{width:70,textAlign:"center"}}/><RI value={e.desc} onChange={ev=>updEff(e.id,"desc",ev.target.value)} style={{flex:1,fontWeight:400}}/><span style={{background:"#1E293B",border:"1px solid #334155",borderRadius:8,padding:"3px 10px",fontSize:11,color:"#64748B",flexShrink:0,whiteSpace:"nowrap"}}>{e.desc||e.label}</span><Dl onClick={()=>delEff(e.id)} disabled={le.length<=1}/></div>))}
            <AB onClick={addEff} label="+ Add Effort Level"/>
          </div>)}
        </div>
        <div style={{padding:"14px 24px",borderTop:"1px solid #1E293B",display:"flex",gap:12}}>
          <button onClick={onClose} style={{flex:1,padding:"11px",borderRadius:12,border:"1.5px solid #334155",fontSize:14,fontWeight:600,color:"#64748B",background:"transparent"}}>Cancel</button>
          <button onClick={()=>onSave(slots,lp2,lt,lpr,le,lpe)} style={{flex:2,padding:"11px",borderRadius:12,background:"linear-gradient(135deg,#6366F1,#8B5CF6)",color:"#fff",fontSize:14,fontWeight:700,border:"none"}}>Save All Settings</button>
        </div>
      </div>
    </div>
  );
}

// ─── Main App ─────────────────────────────────────────────────────────────────
const BLANK=()=>({title:"",theme:"work",priority:"medium",effort:"medium",dueDate:td(),duration:30,notes:"",scheduled:false,scheduledStart:"",scheduledEnd:"",assignee:"me",dependsOn:[]});

export default function App() {
  const [tasks,setTasks]           = useState(SAMPLE_TASKS);
  const [themes,setThemes]         = useState(DEFAULT_THEMES);
  const [priorities,setPriorities] = useState(DEFAULT_PRIORITIES);
  const [efforts,setEfforts]       = useState(DEFAULT_EFFORTS);
  const [routine,setRoutine]       = useState(DEFAULT_ROUTINE);
  const [prefs,setPrefs]           = useState(DEFAULT_PREFS);
  const [people,setPeople]         = useState(DEFAULT_PEOPLE);
  const [view,setView]             = useState("planner");
  const [showSettings,setShowSettings] = useState(false);
  const [showForm,setShowForm]     = useState(false);
  const [editingTask,setEditingTask] = useState(null);
  const [form,setForm]             = useState(BLANK());
  const [filterAssignee,setFilterAssignee] = useState("all");

  function openNew(scheduled=false){
    setEditingTask(null);
    setForm({...BLANK(),theme:themes[0]?.id||"work",priority:priorities[0]?.id||"medium",effort:efforts[0]?.id||"medium",scheduled,assignee:people[0]?.id||"me"});
    setShowForm(true);
  }
  function openEdit(t){setEditingTask(t.id);setForm({...BLANK(),...t});setShowForm(true);}
  function saveTask(){
    if(!form.title.trim())return;
    const saved={...form};
    if(saved.scheduled&&saved.scheduledStart&&saved.scheduledEnd){const d=timeToMins(saved.scheduledEnd)-timeToMins(saved.scheduledStart);if(d>0)saved.duration=d;}
    if(editingTask) setTasks(ts=>ts.map(t=>t.id===editingTask?{...t,...saved}:t));
    else            setTasks(ts=>[...ts,{...saved,id:uid(),done:false}]);
    setShowForm(false);
  }
  function toggleDone(id){setTasks(ts=>ts.map(t=>t.id===id?{...t,done:!t.done}:t));}
  function deleteTask(id){setTasks(ts=>ts.filter(t=>t.id!==id));}
  function handleSaveSettings(r,p,th,pr,ef,pe){setRoutine(r);setPrefs(p);setThemes(th);setPriorities(pr);setEfforts(ef);setPeople(pe);setShowSettings(false);}

  const filteredTasks = filterAssignee==="all" ? tasks : tasks.filter(t=>t.assignee===filterAssignee);
  const done=tasks.filter(t=>t.done).length,total=tasks.length;
  const todayStr=new Date().toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long"});

  return (
    <div style={{fontFamily:"'DM Sans','Segoe UI',sans-serif",background:"#070E1A",minHeight:"100vh",color:"#F1F5F9"}}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&family=Fraunces:wght@700;800;900&display=swap');
        *{box-sizing:border-box;margin:0;padding:0;}
        button{cursor:pointer;border:none;background:none;}
        input,select,textarea{font-family:inherit;}
        .task-card{transition:transform 0.18s,box-shadow 0.18s,opacity 0.18s;}
        .task-card:hover{transform:translateY(-2px);box-shadow:0 10px 28px rgba(0,0,0,0.4)!important;}
        .check-circle{transition:all 0.18s;cursor:pointer;}.check-circle:hover{transform:scale(1.12);}
        .fade-in{animation:fadeIn 0.25s ease;}
        @keyframes fadeIn{from{opacity:0;transform:translateY(8px);}to{opacity:1;transform:translateY(0);}}
        .overlay{animation:overlayIn 0.18s ease;}
        @keyframes overlayIn{from{opacity:0;}to{opacity:1;}}
        .modal{animation:modalIn 0.22s cubic-bezier(.34,1.56,.64,1);}
        @keyframes modalIn{from{opacity:0;transform:scale(0.93) translateY(14px);}to{opacity:1;transform:scale(1) translateY(0);}}
        @keyframes spin{from{transform:rotate(0deg);}to{transform:rotate(360deg);}}
        ::-webkit-scrollbar{width:5px;}::-webkit-scrollbar-track{background:transparent;}::-webkit-scrollbar-thumb{background:#334155;border-radius:3px;}
        input[type=color]{-webkit-appearance:none;} input[type=color]::-webkit-color-swatch-wrapper{padding:0;} input[type=color]::-webkit-color-swatch{border:none;border-radius:6px;}
      `}</style>

      {/* Header */}
      <div style={{background:"#0A1628",borderBottom:"1px solid #1E293B",padding:"14px 24px",display:"flex",alignItems:"center",justifyContent:"space-between",position:"sticky",top:0,zIndex:100,flexWrap:"wrap",gap:10}}>
        <div>
          <div style={{fontFamily:"'Fraunces',serif",fontSize:22,fontWeight:900,background:"linear-gradient(90deg,#818CF8,#C084FC)",WebkitBackgroundClip:"text",WebkitTextFillColor:"transparent"}}>TaskFlow</div>
          <div style={{fontSize:11,color:"#475569",marginTop:1}}>{todayStr} · {done}/{total} done</div>
        </div>
        <div style={{display:"flex",gap:5,alignItems:"center",flexWrap:"wrap"}}>
          {[{id:"planner",label:"✨ Planner"},{id:"cards",label:"🃏 Tasks"},{id:"timeline",label:"📅 Timeline"}].map(v=>(
            <button key={v.id} onClick={()=>setView(v.id)} style={{padding:"6px 13px",borderRadius:20,fontSize:12,fontWeight:600,background:view===v.id?"linear-gradient(135deg,#6366F1,#8B5CF6)":"transparent",color:view===v.id?"#fff":"#64748B",border:"1.5px solid",borderColor:view===v.id?"#6366F1":"transparent",transition:"all 0.15s"}}>{v.label}</button>
          ))}
          {/* Export buttons */}
          <button onClick={()=>exportToPDF(tasks,people,themes,priorities,"daily")} style={{padding:"6px 13px",borderRadius:20,fontSize:12,fontWeight:600,background:"#1E293B",color:"#94A3B8",border:"1.5px solid #334155"}}>📄 Daily PDF</button>
          <button onClick={()=>exportToPDF(tasks,people,themes,priorities,"weekly")} style={{padding:"6px 13px",borderRadius:20,fontSize:12,fontWeight:600,background:"#1E293B",color:"#94A3B8",border:"1.5px solid #334155"}}>📄 Weekly PDF</button>
          <button onClick={()=>setShowSettings(true)} style={{padding:"6px 13px",borderRadius:20,fontSize:12,fontWeight:600,background:"#1E293B",color:"#94A3B8",border:"1.5px solid #334155"}}>⚙️ Settings</button>
          <button onClick={()=>openNew(false)} style={{padding:"6px 14px",borderRadius:20,fontSize:12,fontWeight:700,background:"linear-gradient(135deg,#6366F1,#8B5CF6)",color:"#fff",border:"none",boxShadow:"0 4px 14px rgba(99,102,241,0.4)"}}>+ Task</button>
          <button onClick={()=>openNew(true)} style={{padding:"6px 14px",borderRadius:20,fontSize:12,fontWeight:700,background:"linear-gradient(135deg,#EC4899,#8B5CF6)",color:"#fff",border:"none",boxShadow:"0 4px 14px rgba(236,72,153,0.35)"}}>📅 Block</button>
        </div>
      </div>

      {/* Assignee filter bar */}
      <div style={{background:"#0A1628",borderBottom:"1px solid #1E293B",padding:"10px 24px",display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}>
        <span style={{fontSize:11,color:"#475569",fontWeight:700,marginRight:4}}>SHOWING:</span>
        <button onClick={()=>setFilterAssignee("all")} style={{padding:"4px 13px",borderRadius:20,fontSize:12,fontWeight:600,background:filterAssignee==="all"?"#334155":"transparent",color:filterAssignee==="all"?"#F1F5F9":"#64748B",border:"1px solid",borderColor:filterAssignee==="all"?"#475569":"transparent",transition:"all 0.15s"}}>Everyone</button>
        {people.map(p=>(
          <button key={p.id} onClick={()=>setFilterAssignee(filterAssignee===p.id?"all":p.id)}
            style={{padding:"4px 13px",borderRadius:20,fontSize:12,fontWeight:600,background:filterAssignee===p.id?p.color:"transparent",color:filterAssignee===p.id?"#fff":"#64748B",border:"1px solid",borderColor:filterAssignee===p.id?p.color:"transparent",display:"flex",alignItems:"center",gap:5,transition:"all 0.15s"}}>
            {p.avatar} {p.name}
          </button>
        ))}
      </div>

      {/* Main */}
      <div style={{padding:24,maxWidth:1400,margin:"0 auto"}}>
        {view==="planner" && (
          <div style={{display:"grid",gridTemplateColumns:"1fr 390px",gap:24,alignItems:"flex-start"}}>
            <div>
              <div style={{marginBottom:18}}>
                <div style={{fontFamily:"'Fraunces',serif",fontSize:24,fontWeight:800,color:"#F1F5F9",marginBottom:3}}>Today's Tasks</div>
                <div style={{fontSize:12,color:"#64748B"}}>⏸ = blocked by dependency · 📅 = scheduled block</div>
              </div>

              {/* Calendar blocks */}
              {filteredTasks.filter(t=>t.scheduled&&!t.done).length>0&&(
                <div style={{marginBottom:14}}>
                  <div style={{fontSize:11,color:"#EC4899",fontWeight:700,letterSpacing:"0.5px",marginBottom:7}}>📅 CALENDAR BLOCKS</div>
                  {filteredTasks.filter(t=>t.scheduled&&!t.done).sort((a,b)=>timeToMins(a.scheduledStart)-timeToMins(b.scheduledStart)).map(t=>{
                    const theme=themes.find(x=>x.id===t.theme)||themes[0];
                    const person=people.find(x=>x.id===t.assignee)||people[0];
                    return (
                      <div key={t.id} className="task-card fade-in" onClick={()=>openEdit(t)} style={{background:"#0F172A",borderRadius:10,padding:"10px 14px",border:"1px solid #EC489933",borderLeft:`4px solid ${theme.color}`,display:"flex",alignItems:"center",gap:12,marginBottom:6,cursor:"pointer"}}>
                        <div className="check-circle" onClick={e=>{e.stopPropagation();toggleDone(t.id);}} style={{width:18,height:18,borderRadius:"50%",border:`2px solid ${theme.color}55`,flexShrink:0}}/>
                        <div style={{flex:1}}>
                          <div style={{fontWeight:600,fontSize:13,color:"#F1F5F9"}}>{t.title}</div>
                          <div style={{fontSize:11,color:"#EC4899",fontWeight:600}}>{t.scheduledStart} – {t.scheduledEnd} · <span style={{color:person.color}}>{person.avatar} {person.name}</span></div>
                        </div>
                        <span style={{background:theme.bg,color:theme.color,borderRadius:6,padding:"1px 8px",fontSize:10,fontWeight:700,flexShrink:0}}>{theme.label}</span>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Flexible tasks */}
              <div style={{fontSize:11,color:"#64748B",fontWeight:700,letterSpacing:"0.5px",marginBottom:7}}>🗂 FLEXIBLE TASKS</div>
              {filteredTasks.filter(t=>!t.done&&!t.scheduled).map(t=>{
                const theme=themes.find(x=>x.id===t.theme)||themes[0];
                const priority=priorities.find(x=>x.id===t.priority)||priorities[0];
                const effort=efforts.find(x=>x.id===t.effort)||efforts[0];
                const person=people.find(x=>x.id===t.assignee)||people[0];
                const blocked=isBlocked(t,tasks);
                const deps=t.dependsOn?.map(id=>tasks.find(x=>x.id===id)).filter(Boolean)||[];
                return (
                  <div key={t.id} className="task-card fade-in" onClick={()=>openEdit(t)} style={{background:"#0F172A",borderRadius:10,padding:"11px 14px",border:`1px solid ${blocked?"#334155":"#1E293B"}`,borderLeft:`4px solid ${blocked?"#475569":theme.color}`,display:"flex",alignItems:"flex-start",gap:12,marginBottom:7,cursor:"pointer",opacity:blocked?0.7:1}}>
                    <div className="check-circle" onClick={e=>{e.stopPropagation();if(!blocked)toggleDone(t.id);}} style={{width:18,height:18,borderRadius:"50%",border:`2px solid ${blocked?"#334155":theme.color+"55"}`,flexShrink:0,marginTop:2}}/>
                    <div style={{flex:1,minWidth:0}}>
                      <div style={{fontWeight:600,fontSize:13,color:blocked?"#64748B":"#F1F5F9",marginBottom:3}}>{t.title} {blocked&&<span style={{fontSize:10,background:"#F59E0B22",color:"#F59E0B",borderRadius:4,padding:"1px 5px",marginLeft:4}}>⏸ Blocked</span>}</div>
                      <div style={{display:"flex",gap:5,flexWrap:"wrap",alignItems:"center",marginBottom:blocked?4:0}}>
                        <span style={{background:theme.bg,color:theme.color,borderRadius:5,padding:"1px 7px",fontSize:10,fontWeight:700}}>{theme.label}</span>
                        <span style={{color:priority.color,fontSize:11}}>{priority.dot} {priority.label}</span>
                        <span style={{color:"#475569",fontSize:11}}>⏱ {fmtDur(t.duration)}</span>
                        {effort&&<span style={{color:"#475569",fontSize:11}}>💪 {effort.label}</span>}
                        <span style={{color:person.color,fontSize:11}}>{person.avatar} {person.name}</span>
                      </div>
                      {deps.length>0&&<div style={{fontSize:10,color:"#475569",marginTop:2}}>⛓ Needs: {deps.map(d=><span key={d.id} style={{color:d.done?"#22C55E":"#F59E0B",marginRight:4}}>{d.title.slice(0,25)}{d.title.length>25?"…":""} {d.done?"✓":"⏳"}</span>)}</div>}
                    </div>
                    {!blocked&&<button onClick={e=>{e.stopPropagation();toggleDone(t.id);}} style={{fontSize:11,color:theme.color,fontWeight:600,background:`${theme.color}15`,border:`1px solid ${theme.color}33`,borderRadius:8,padding:"4px 9px",flexShrink:0}}>✓ Done</button>}
                  </div>
                );
              })}

              {/* Completed */}
              {filteredTasks.filter(t=>t.done).length>0&&(
                <div style={{marginTop:14}}>
                  <div style={{fontSize:11,color:"#334155",fontWeight:700,letterSpacing:"0.5px",marginBottom:7}}>✅ COMPLETED</div>
                  {filteredTasks.filter(t=>t.done).map(t=>{
                    const theme=themes.find(x=>x.id===t.theme)||themes[0];
                    return(
                      <div key={t.id} className="task-card" onClick={()=>toggleDone(t.id)} style={{background:"#0a0f1a",borderRadius:8,padding:"8px 13px",border:"1px solid #1E293B",borderLeft:`3px solid ${theme.color}33`,display:"flex",alignItems:"center",gap:10,marginBottom:5,opacity:0.4,cursor:"pointer"}}>
                        <div style={{width:16,height:16,borderRadius:"50%",background:theme.color,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><span style={{color:"#fff",fontSize:9}}>✓</span></div>
                        <div style={{fontSize:12,color:"#475569",textDecoration:"line-through",flex:1}}>{t.title}</div>
                        <span style={{fontSize:10,color:"#334155"}}>undo</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* AI Panel */}
            <div style={{background:"#0A1628",borderRadius:20,padding:20,border:"1px solid #1E293B",position:"sticky",top:120}}>
              <div style={{fontFamily:"'Fraunces',serif",fontSize:18,fontWeight:800,color:"#F1F5F9",marginBottom:3}}>✨ AI Suggestions</div>
              <div style={{fontSize:12,color:"#475569",marginBottom:16}}>Aware of blocks, dependencies & free windows</div>
              <AISuggestion tasks={tasks} routine={routine} prefs={prefs} themes={themes} priorities={priorities} efforts={efforts} people={people}/>
            </div>
          </div>
        )}

        {view==="cards"&&(
          <div>
            <div style={{marginBottom:18}}>
              <div style={{fontFamily:"'Fraunces',serif",fontSize:24,fontWeight:800,color:"#F1F5F9",marginBottom:3}}>All Tasks</div>
              <div style={{fontSize:12,color:"#64748B"}}>Click any card to edit · ⏸ = blocked · 📅 = scheduled</div>
            </div>
            <TaskGrid tasks={filteredTasks} themes={themes} priorities={priorities} efforts={efforts} people={people} onToggle={toggleDone} onEdit={openEdit} onDelete={deleteTask}/>
          </div>
        )}

        {view==="timeline"&&(
          <div>
            <div style={{marginBottom:18,display:"flex",alignItems:"center",justifyContent:"space-between"}}>
              <div>
                <div style={{fontFamily:"'Fraunces',serif",fontSize:24,fontWeight:800,color:"#F1F5F9",marginBottom:3}}>Day Timeline</div>
                <div style={{fontSize:12,color:"#64748B"}}>Routine + scheduled task blocks</div>
              </div>
              <div style={{display:"flex",gap:8}}>
                <button onClick={()=>openNew(true)} style={{padding:"7px 14px",borderRadius:12,background:"linear-gradient(135deg,#EC4899,#8B5CF6)",color:"#fff",border:"none",fontSize:12,fontWeight:700}}>📅 Add Block</button>
                <button onClick={()=>setShowSettings(true)} style={{padding:"7px 14px",borderRadius:12,background:"#1E293B",color:"#94A3B8",border:"1px solid #334155",fontSize:12,fontWeight:600}}>⚙️ Settings</button>
              </div>
            </div>
            <TimelineView tasks={filteredTasks} routine={routine} themes={themes} onEdit={openEdit}/>
          </div>
        )}
      </div>

      {showForm&&(
        <TaskForm form={form} setForm={setForm} onSave={saveTask} onClose={()=>setShowForm(false)} editingTask={editingTask} themes={themes} priorities={priorities} efforts={efforts} people={people} allTasks={tasks}/>
      )}
      {showSettings&&(
        <SettingsModal routine={routine} prefs={prefs} themes={themes} priorities={priorities} efforts={efforts} people={people} onSave={handleSaveSettings} onClose={()=>setShowSettings(false)}/>
      )}
    </div>
  );
}
