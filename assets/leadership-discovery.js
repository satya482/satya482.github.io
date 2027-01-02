"use strict";
(function(){
const $=id=>document.getElementById(id), esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])), mode=document.body.dataset.view;
const {compute,highBasis}=SatyaLeadership;
const tv=t=>"https://www.tradingview.com/chart/?symbol="+encodeURIComponent("NSE:"+t);
const radar=(kind,name)=>"../market/leadership-radar/?view="+encodeURIComponent(kind)+(name?"&q="+encodeURIComponent(name):"");
function httpUrl(s){try{const u=new URL(s);return ["https:","http:"].includes(u.protocol)?u.href:null}catch{return null}}
function researchUrl(p){if(!p)return null;try{const u=new URL(p,new URL("../market/leadership-radar/",location.href));return u.origin===location.origin&&u.pathname.includes("/theme/")?u.href:null}catch{return null}}
function toggleText(){const dark=document.documentElement.dataset.theme==="dark";$("toggle").textContent=dark?"☀ Day":"☾ Night";$("toggle").setAttribute("aria-pressed",String(dark))}
toggleText();$("toggle").onclick=()=>{const t=document.documentElement.dataset.theme==="dark"?"light":"dark";document.documentElement.dataset.theme=t;try{localStorage.setItem("satya-market-theme",t)}catch{}toggleText()};
async function get(p){const r=await fetch(p,{cache:"no-cache"});if(!r.ok)throw Error("Unavailable: "+p);return r.json()}
let groups=[],sessions=[],archive=[],dataDate="",trendReady=false,unknown=0;
const sum=(g,days)=>days.reduce((n,d)=>n+(g.byDay.get(d)||0),0);
function prepare(g,kind){
 const recent=sessions.slice(-5),prior=sessions.slice(-10,-5);
 return Object.assign(g,{kind,emerging:g.name!=="Unclassified"&&!g.sustained&&(g.today>=2||(g.unique>=3&&g.sessions>=2)),cooling:g.name!=="Unclassified"&&trendReady&&sum(g,prior)>sum(g,recent),periods:[5,10,20].map(n=>({n,used:Math.min(n,sessions.length),hits:sum(g,sessions.slice(-n))}))});
}
function card(g){
 const status=g.sustained?"Sustained":g.emerging?"Emerging":g.name==="Unclassified"?"Unclassified":"Observed";
 const tags='<span class="tag '+(g.sustained||g.emerging?"active":"")+'">'+status+'</span>'+(g.cooling?' <span class="tag cool">Cooling</span>':"");
 const t=g.kind==="theme"?g.theme:null,path=researchUrl(t?.page);
 const current=[...g.tickers].filter(([,v])=>v.last===dataDate),past=[...g.tickers].filter(([,v])=>v.last!==dataDate);
 const chips=(list,isToday)=>list.sort((a,b)=>b[1].count-a[1].count||a[0].localeCompare(b[0])).map(([sym,v])=>'<a class="chip '+(isToday?"today":"")+'" href="'+tv(sym)+'" target="_blank" rel="noopener noreferrer" title="'+esc(sym+" · "+v.count+" full high sessions; last "+v.last)+'">'+esc(sym)+(v.count>1?" ×"+v.count:"")+'</a>').join("");
 const cutoff=new Date(Date.parse(dataDate+"T00:00:00Z")-29*86400000).toISOString().slice(0,10);
 const events=[...g.events.values()].filter(e=>e.date>=cutoff&&e.date<=dataDate).sort((a,b)=>b.date.localeCompare(a.date)||a.ticker.localeCompare(b.ticker)).slice(0,6);
 const evidence=events.length?'<details class="evidence"><summary>Recent business evidence ('+events.length+' examples)</summary><ul>'+events.map(e=>{const link=httpUrl(e.source);return '<li><a href="'+tv(e.ticker)+'" target="_blank" rel="noopener noreferrer">'+esc(e.ticker)+'</a> · '+esc(e.date)+' — '+esc(e.summary)+(e.detail?' <small>'+esc(e.detail)+'</small>':'')+(link?' <a href="'+esc(link)+'" target="_blank" rel="noopener noreferrer">Source</a>':'')+'</li>'}).join("")+'</ul><small>Company-specific examples from saved high snapshots; coverage is partial and does not establish a shared cause.</small></details>':'<p class="muted evidence">No business events in the available recent high snapshots.</p>';
 const membership=t?'<small>'+esc(t.tickerList?.length??0)+' catalog members · '+esc(t.membershipSource||"Source unavailable")+' · '+esc(t.membershipDate||"Date unavailable")+'</small>':g.kind==="industry"?'<small>Provider industry cluster — theme membership and common business drivers not yet established.</small>':'';
 return '<article class="group"><div class="group-head"><h3>'+esc(g.name)+'</h3><div>'+tags+'</div></div>'+membership+
 '<div class="facts">'+[["Today",g.today],["Distinct",g.unique],["Repeat",g.repeat],["Active sessions",g.sessions]].map(([l,v])=>'<div><b>'+v+'</b><span>'+l+'</span></div>').join("")+'</div>'+
 '<span class="label">High occurrences by window</span><div class="periods">'+g.periods.map(p=>'<div><b>'+p.hits+'</b><small>'+p.n+' sessions'+(p.used<p.n?' · '+p.used+' available':'')+'</small></div>').join("")+'</div>'+
 (g.cooling?'<p class="muted">Last 5 vs prior 5: '+sum(g,sessions.slice(-5))+' vs '+sum(g,sessions.slice(-10,-5))+' high occurrences.</p>':'')+
 '<span class="label">Today · '+current.length+'</span><div class="chips">'+(chips(current,true)||'<small>None in the saved session</small>')+'</div>'+
 (past.length?'<span class="label">Earlier in window · '+past.length+'</span><div class="chips">'+chips(past,false)+'</div>':'')+
 evidence+'<div class="links">'+(path?'<a href="'+esc(path)+'">Research dashboard →</a>':'')+'<a href="'+radar(g.kind,g.name)+'">Radar drill-down →</a></div></article>';
}
function render(){
 const search=$("search").value.toLowerCase().trim(),key=$("sort").value,filter=$("filter").value;
 const visible=g=> (!search||g.name.toLowerCase().includes(search)||[...g.tickers.keys()].some(t=>t.toLowerCase().includes(search)))&&(filter==="all"||g[filter]===true);
 const sort=(a,b)=>key==="name"?a.name.localeCompare(b.name):(b[key]-a[key]||Number(b.sustained)-Number(a.sustained)||a.name.localeCompare(b.name));
 const list=(title,desc,items)=>{const v=items.filter(visible).sort(sort);return {count:v.length,html:'<section class="section"><div class="section-head"><h2>'+esc(title)+'</h2><small>'+v.length+' of '+items.length+' groups</small></div><p class="muted">'+esc(desc)+'</p><div class="grid">'+(v.map(card).join("")||'<p class="notice">No groups match the selected filter.</p>')+'</div></section>'}};
 let sections=mode==="theme"?[
 list("Established research themes","Verified catalog membership and standing research pages. Leadership can strengthen or cool; the catalogue persists.",groups.filter(g=>g.kind==="theme"&&g.theme?.page)),
 list("Other confirmed themes","Dated, verified membership without a standalone research page.",groups.filter(g=>g.kind==="theme"&&!g.theme?.page)),
 list("Industry discovery candidates","Repeated or emerging industry clusters to investigate. These are not classified as business themes.",groups.filter(g=>g.kind==="industry"))
 ]:[
 list("Sector participation","Exact provider sector classifications; all observed groups are listed.",groups)
 ];
 $("sections").innerHTML=sections.map(s=>s.html).join("");$("resultStatus").textContent=sections.reduce((n,s)=>n+s.count,0)+" of "+groups.length+" groups shown";
}
(async()=>{
 try{
 const manifest=await get("../market/52-week-high/manifest.json");if(manifest.schema!==1||!manifest.dates?.includes(manifest.latest))throw Error("Invalid archive manifest");
 dataDate=manifest.latest;const dates=[...new Set(manifest.dates)].filter(d=>d<=dataDate).sort().slice(-20);
 for(let i=0;i<dates.length;i+=8){const batch=await Promise.all(dates.slice(i,i+8).map(async date=>{const [s,l]=await Promise.allSettled([get("../market/52-week-high/data/"+date+".json"),get("../market/leadership-radar/data/"+date+".json")]);return {date,s:s.status==="fulfilled"&&s.value.date===date&&Array.isArray(s.value.rows)?s.value:null,l:l.status==="fulfilled"&&l.value.date===date?l.value:null}}));archive.push(...batch)}
 const latest=archive.at(-1);if(!latest?.s)throw Error("Latest saved market snapshot unavailable");
 if(highBasis(latest.s)!=="close")throw Error("Latest saved session is legacy intraday; closing-high discovery is unavailable");
 const comparable=archive.filter(d=>d.s&&highBasis(d.s)==="close");sessions=comparable.map(d=>d.date);
 const main=compute(archive,mode),industry=mode==="theme"?compute(archive,"industry"):null;unknown=mode==="theme"?industry.unknown:main.unknown;
 trendReady=sessions.length>=10&&archive.every(d=>d.s)&&comparable.slice(-10).every(d=>d.l)&&unknown===0&&(mode!=="theme"||comparable.slice(-10).every(d=>d.l?.themes));
 groups=main.groups.filter(g=>mode==="theme"||g.unique>0).map(g=>prepare(g,mode));
 if(industry)groups.push(...industry.groups.map(g=>prepare(g,"industry")).filter(g=>g.sustained||g.emerging));
 const total=latest.s.rows.filter(r=>r.kind==="52w").length,metrics=mode==="theme"?[[total,"Full highs today"],[sessions.length,"Comparable saved sessions"],[groups.filter(g=>g.kind==="theme"&&g.sustained).length,"Sustained catalog themes"],[groups.filter(g=>g.kind==="industry").length,"Industry discovery candidates"]]:[[total,"Full highs today"],[sessions.length,"Comparable saved sessions"],[groups.filter(g=>g.sustained).length,"Sustained sectors"],[groups.filter(g=>g.today>0&&g.name!=="Unclassified").length,"Sectors active today"]];
 $("metrics").innerHTML=metrics.map(([value,label])=>'<div class="metric"><strong>'+value+'</strong><span>'+esc(label)+'</span></div>').join("");
 $("status").textContent="As of "+dataDate+" · "+sessions.length+"/"+dates.length+" matching-basis saved sessions · "+(latest.l?"Dated enrichment available":"Latest enrichment unavailable; cached classifications only");
 $("coverage").textContent=archive.filter(d=>d.l).length+"/"+archive.length+" saved sessions have dated enrichment. "+unknown+" full-high occurrences lack a "+(mode==="theme"?"provider industry":"sector")+" label. "+(trendReady?"Cooling comparison enabled.":"Cooling comparison unavailable until ten comparable sessions with adequate coverage are saved.")+" Missing or different-basis snapshots are not zero-high sessions.";
 $("app").hidden=false;$("fallback").hidden=true;render();$("search").oninput=render;$("sort").onchange=render;$("filter").onchange=render;
 }catch(e){$("status").textContent="Discovery data unavailable: "+e.message+"; existing links remain available."}
})();
})();