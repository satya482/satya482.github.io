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

let layout=$("matrixView")?"matrix":"cards",sortDir=-1,expanded=new Set(),visibleKeys=[];
const groupKey=g=>encodeURIComponent(g.kind+"|"+g.name);
const statusText=g=>g.sustained?"Sustained":g.emerging?"Emerging":g.name==="Unclassified"?"Unclassified":"Observed";
const statusRank=g=>g.sustained?3:g.emerging?2:g.name==="Unclassified"?0:1;
const sortValue=(g,k)=>k==="status"?statusRank(g):k.startsWith("window")?g.periods.find(p=>p.n===Number(k.slice(6)))?.hits??0:g[k];
const columns=[["name",mode==="sector"?"Sector":"Group"],["status","Status"],["today","Today"],["unique","Distinct"],["repeat","Repeat"],["sessions","Active days"],["window5","5 sessions"],["window10","10 sessions"],["window20","20 sessions"]];
function syncExpand(){
 const b=$("expandAll");if(!b)return;
 b.hidden=layout!=="matrix";b.disabled=!visibleKeys.length;
 b.textContent=visibleKeys.length&&visibleKeys.every(key=>expanded.has(key))?"Collapse all":"Expand all";
}
function updateRow(key){
 const row=$("detail-"+key),button=$("row-"+key),open=expanded.has(key);
 if(row)row.hidden=!open;
 if(button)button.setAttribute("aria-expanded",String(open));
}

function matrixSymbols(g){
 const list=[...g.tickers].sort((a,b)=>Number(b[1].last===dataDate)-Number(a[1].last===dataDate)||b[1].count-a[1].count||a[0].localeCompare(b[0]));
 return '<div class="matrix-symbols" aria-label="All participating stock symbols">'+list.map(([ticker,v])=>{
  const today=v.last===dataDate,desc=ticker+' · '+(today?'Today’s closing high':'Earlier closing high')+' · '+v.count+' full high session'+(v.count===1?'':'s')+'; last '+v.last;
  return '<a href="'+tv(ticker)+'" target="_blank" rel="noopener noreferrer" class="matrix-symbol'+(today?' is-today':'')+'" title="'+esc(desc)+'" aria-label="'+esc(desc)+'">'+esc(ticker)+(v.count>1?' <small>×'+v.count+'</small>':'')+'</a>';
 }).join('')+'</div>';
}

function matrix(items,all,sectionId){
 const maxima=[5,10,20].map(n=>Math.max(1,...all.map(g=>sortValue(g,"window"+n))));
 const current=$("sort").value;
 const headings=columns.map(([key,label])=>{
  const active=key===current;
  const coverage=key.startsWith("window")?Math.min(Number(key.slice(6)),sessions.length):null;
  const sub=coverage!==null&&coverage<Number(key.slice(6))?'<small class="window-coverage">'+coverage+' available</small>':'';
  return '<th role="columnheader" scope="col"'+(active?' aria-sort="'+(sortDir===1?"ascending":"descending")+'"':'')+'><button type="button" class="column-sort" data-matrix-sort="'+key+'" data-section="'+sectionId+'">'+esc(label)+(active?'<span aria-hidden="true"> '+(sortDir===1?'↑':'↓')+'</span>':'')+sub+'</button></th>';
 }).join("");
 const cell=(label,value,extra="",style="")=>'<td role="cell" class="'+extra+'"'+(style?' style="'+style+'"':'')+'><span class="mobile-label" aria-hidden="true">'+esc(label)+'</span><span>'+value+'</span></td>';
 return '<table class="leadership-matrix" role="table" aria-label="Leadership participation matrix"><thead role="rowgroup"><tr role="row">'+headings+'</tr></thead>'+
 items.map(g=>{
  const key=groupKey(g),open=expanded.has(key),status=statusText(g);
  const tags='<span class="tag '+(g.sustained||g.emerging?"active":"")+'">'+status+'</span>'+(g.cooling?' <span class="tag cool">Cooling</span>':'');
  const heat=g.periods.map((p,i)=>cell(p.n+" sessions"+(p.used<p.n?" ("+p.used+" available)":""),p.hits,"matrix-number heat-cell","--heat:"+Math.round(37*p.hits/maxima[i])+"%")).join("");
  return '<tbody role="rowgroup"><tr role="row" class="matrix-row"><th role="rowheader" scope="row" class="matrix-name"><button type="button" id="row-'+esc(key)+'" class="row-toggle" data-expand="'+esc(key)+'" aria-expanded="'+open+'" aria-controls="detail-'+esc(key)+'"><span class="chevron" aria-hidden="true">›</span><span>'+esc(g.name)+'</span></button>'+matrixSymbols(g)+'</th>'+
  cell("Status",tags,"matrix-status")+cell("Today",g.today,"matrix-number"+(g.today>0?" matrix-today":""))+cell("Distinct",g.unique,"matrix-number")+cell("Repeat",g.repeat,"matrix-number")+cell("Active days",g.sessions,"matrix-number")+heat+
  '</tr><tr role="row" class="matrix-detail" id="detail-'+esc(key)+'"'+(open?'':' hidden')+'><td role="cell" colspan="9">'+card(g)+'</td></tr></tbody>';
 }).join("")+'</table>';
}
function render(){
 const search=$("search").value.toLowerCase().trim(),key=$("sort").value,filter=$("filter").value;
 const visible=g=> (!search||g.name.toLowerCase().includes(search)||[...g.tickers.keys()].some(t=>t.toLowerCase().includes(search)))&&(filter==="all"||g[filter]===true);
 const sort=(a,b)=>{const av=sortValue(a,key),bv=sortValue(b,key);return (key==="name"?sortDir*av.localeCompare(bv):sortDir*(av-bv))||Number(b.sustained)-Number(a.sustained)||a.name.localeCompare(b.name)};
 visibleKeys=[];
 const list=(title,desc,items,sectionId)=>{
  const v=items.filter(visible).sort(sort);visibleKeys.push(...v.map(groupKey));
  const content=v.length?(layout==="matrix"?matrix(v,items,sectionId):'<div class="grid">'+v.map(card).join("")+'</div>'):'<p class="notice">No groups match the selected filter.</p>';
  return {count:v.length,html:'<section class="section"><div class="section-head"><h2>'+esc(title)+'</h2><small>'+v.length+' of '+items.length+' groups</small></div><p class="muted">'+esc(desc)+'</p>'+content+'</section>'}
 };
 let sections=mode==="theme"?[
 list("Established research themes","Verified catalog membership and standing research pages. Leadership can strengthen or cool; the catalogue persists.",groups.filter(g=>g.kind==="theme"&&g.theme?.page),"established"),
 list("Other confirmed themes","Dated, verified membership without a standalone research page.",groups.filter(g=>g.kind==="theme"&&!g.theme?.page),"other"),
 list("Industry discovery candidates","Repeated or emerging industry clusters to investigate. These are not classified as business themes.",groups.filter(g=>g.kind==="industry"),"industry")
 ]:[
 list("Sector participation","Exact provider sector classifications; all observed groups are listed.",groups,"sector")
 ];
 $("sections").innerHTML=sections.map(s=>s.html).join("");$("resultStatus").textContent=sections.reduce((n,s)=>n+s.count,0)+" of "+groups.length+" groups shown";
 $("matrixView")?.setAttribute("aria-pressed",String(layout==="matrix"));$("cardsView")?.setAttribute("aria-pressed",String(layout==="cards"));
 if($("heatLegend"))$("heatLegend").hidden=layout!=="matrix";
 if($("sortDirection"))$("sortDirection").textContent=sortDir===1?"↑ Asc":"↓ Desc";$("sortDirection")?.setAttribute("aria-label",sortDir===1?"Sort ascending; switch to descending":"Sort descending; switch to ascending");
 syncExpand();
}
function changeSort(key,toggle){
 if(toggle&&key===$("sort").value)sortDir*=-1;
 else{sortDir=key==="name"?1:-1;$("sort").value=key}
 render();
}
if($("matrixView"))$("matrixView").onclick=()=>{layout="matrix";render()};
if($("cardsView"))$("cardsView").onclick=()=>{layout="cards";render()};
if($("sortDirection"))$("sortDirection").onclick=()=>{sortDir*=-1;render()};
if($("expandAll"))$("expandAll").onclick=()=>{
 const close=visibleKeys.every(key=>expanded.has(key));
 for(const key of visibleKeys){if(close)expanded.delete(key);else expanded.add(key);updateRow(key)}
 syncExpand();
};
$("sections").addEventListener("click",e=>{
 const sort=e.target.closest("[data-matrix-sort]");
 if(sort){const key=sort.dataset.matrixSort,section=sort.dataset.section;changeSort(key,true);document.querySelector('[data-matrix-sort="'+key+'"][data-section="'+section+'"]')?.focus();return}
 const row=e.target.closest("[data-expand]");if(!row)return;
 const key=row.dataset.expand;if(expanded.has(key))expanded.delete(key);else expanded.add(key);updateRow(key);syncExpand();
});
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
 $("app").hidden=false;$("fallback").hidden=true;render();$("search").oninput=render;$("sort").onchange=()=>changeSort($("sort").value,false);$("filter").onchange=render;
 }catch(e){$("status").textContent="Discovery data unavailable: "+e.message+"; existing links remain available."}
})();
})();