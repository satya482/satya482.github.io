(() => {
"use strict";
const el=id=>document.getElementById(id), safe=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])), H=["1M","3M","6M"], key="satya-momentum-v1", tickerOK=t=>typeof t==="string"&&/^[A-Z0-9&._-]{1,30}$/.test(t);
let archive=new Map();
function validate(input){
 if(input?.schema!==1||!Array.isArray(input.snapshots)||input.snapshots.length>300)throw Error("Invalid momentum file schema");
 let result=[];
 for(const s of input.snapshots){
  if(!/^20\d\d-\d\d-\d\d$/.test(s.date)||!s.lists)throw Error("Invalid session");
  let lists={};for(const h of H){const arr=s.lists[h];if(!Array.isArray(arr)||arr.length>50)throw Error("Invalid "+h+" list");let seen=new Set();lists[h]=arr.map(r=>{if(!tickerOK(r.ticker)||seen.has(r.ticker)||!Number.isFinite(r.returnPct)||r.returnPct<=0||typeof r.industry!=="string")throw Error("Invalid "+h+" record");seen.add(r.ticker);return {ticker:r.ticker,returnPct:r.returnPct,industry:r.industry.slice(0,150)}});if(lists[h].some((r,i)=>i>0&&r.returnPct>lists[h][i-1].returnPct))throw Error("Unsorted "+h+" list");}
  let highs=null;if(s.highs?.date===s.date&&Array.isArray(s.highs.full)&&Array.isArray(s.highs.listing)&&[...s.highs.full,...s.highs.listing].every(tickerOK))highs={date:s.date,full:s.highs.full,listing:s.highs.listing};
  result.push({date:s.date,lists,highs,source:String(input.source||"Unspecified"),periodBasis:String(input.periodBasis||"Unspecified"),notes:(Array.isArray(s.notes)?s.notes:[]).map(String)});
 }return result;
}
function install(input){const rows=validate(input);for(const s of rows)archive.set(s.date,s);while(archive.size>300)archive.delete([...archive.keys()].sort()[0]);persist();dates(rows.map(s=>s.date).sort().at(-1));}
function persist(){try{localStorage.setItem(key,JSON.stringify([...archive.values()]))}catch{el("m-status").textContent="Browser storage unavailable. Data is available until this tab closes."}}
function dates(pref){const prev=pref||el("m-date").value;const ds=[...archive.keys()].sort().reverse();el("m-date").innerHTML=ds.map(d=>'<option>'+safe(d)+'</option>').join("");if(ds.includes(prev))el("m-date").value=prev;render();}
function mode(show){document.body.classList.toggle("momentum-mode",show);el("momentum-panel").hidden=!show;el("mode-highs").setAttribute("aria-pressed",String(!show));el("mode-momentum").setAttribute("aria-pressed",String(show));if(show)render();}
function rankMap(s){const out=new Map();for(const h of H)(s?.lists[h]||[]).forEach((r,i)=>{const v=out.get(r.ticker)||{ticker:r.ticker,industry:r.industry,ranks:{},returns:{}};v.ranks[h]=i+1;v.returns[h]=r.returnPct;out.set(r.ticker,v)});return out}
function render(){
 const s=archive.get(el("m-date").value);if(!s){el("m-cards").hidden=true;el("m-table").hidden=true;el("m-body").innerHTML="";el("m-changes").innerHTML="";el("m-status").textContent="Import a private snapshot to view rankings.";el("m-highnote").textContent="";return;}
 const last=[...archive.keys()].filter(d=>d<s.date).sort().at(-1),prev=archive.get(last),before=rankMap(prev),rows=[...rankMap(s).values()],view=el("m-view").value,query=el("m-search").value.trim().toLowerCase(),sort=el("m-sort").value; const count=r=>Object.keys(r.ranks).length,est=r=>r.ranks["3M"]&&r.ranks["6M"];
 const displayed=rows.filter(r=> (H.includes(view)?r.ranks[view]:view==="aligned"?count(r)===3:view==="established"?est(r):view==="emerging"?r.ranks["1M"]&&!r.ranks["3M"]&&!r.ranks["6M"]:true)&&(!query||r.ticker.toLowerCase().includes(query)||r.industry.toLowerCase().includes(query)));const k=sort==="selected"?(H.includes(view)?view:"3M"):sort;
 displayed.sort((a,b)=> (k==="ticker"?a.ticker.localeCompare(b.ticker):k==="overlap"?count(b)-count(a):(a.ranks[k]??999)-(b.ranks[k]??999))||a.ticker.localeCompare(b.ticker));
 const highs=s.highs,full=new Set(highs?.full||[]),listing=new Set(highs?.listing||[]);
 el("m-cards").hidden=false;el("m-cards").innerHTML=[["Distinct leaders",rows.length],["All three periods",rows.filter(r=>count(r)===3).length],["3M &amp; 6M",rows.filter(est).length],["Also closing high",highs?rows.filter(r=>full.has(r.ticker)).length:"—"]].map(([l,v])=>'<div class="card"><span class="metric">'+v+'</span>'+l+'</div>').join("");
 el("m-status").textContent=s.date+" · "+s.source+" · "+displayed.length+" shown · "+(last?"Rank comparison: "+last:"No preceding imported session");el("m-highnote").textContent=highs?"High overlap uses the published close-high archive for "+highs.date+". A dash does not establish absence from all market highs.":"No matching-date high snapshot supplied.";
 function cell(r,h){if(!r.ranks[h])return "—";const prior=before.get(r.ticker)?.ranks[h],d=prior-r.ranks[h],movement=!prev?"":!prior?"New to top 50":d>0?"↑ "+d:d<0?"↓ "+(-d):"Unchanged";return '<b>#'+r.ranks[h]+'</b> <span class="tag active">+'+r.returns[h].toFixed(2)+'%</span>'+(movement?'<span class="rankmove '+(d>0?"up":"")+'">'+movement+'</span>':"")}
 el("m-table").hidden=false;el("m-body").innerHTML=displayed.map(r=>'<tr><td><b><a href="https://www.tradingview.com/chart/?symbol='+encodeURIComponent("NSE:"+r.ticker)+'" target="_blank" rel="noopener noreferrer">'+safe(r.ticker)+'</a></b><span class="sub">'+safe(r.industry)+'</span></td>'+H.map(h=>'<td data-label="'+h+'">'+cell(r,h)+'</td>').join("")+'<td data-label="Leadership"><span class="tag '+(count(r)===3?"active":"")+'">'+(count(r)===3?"All three":est(r)?"3M + 6M":r.ranks["1M"]&&count(r)===1?"1M only":count(r)+" period"+(count(r)===1?"":"s"))+'</span></td><td data-label="Archived high">'+(full.has(r.ticker)?'<span class="tag active">52W close</span>':listing.has(r.ticker)?'<span class="tag">Since listing</span>':'—')+'</td></tr>').join("")||'<tr><td colspan="6">No matching leaders.</td></tr>';
 el("m-changes").innerHTML=prev?H.map(h=>{let now=new Set(s.lists[h].map(r=>r.ticker)),past=new Set(prev.lists[h].map(r=>r.ticker)),add=[...now].filter(t=>!past.has(t)),drop=[...past].filter(t=>!now.has(t));return '<details><summary>'+h+' · '+add.length+' entries · '+drop.length+' exits</summary><p>Entered: '+safe(add.join(", ")||"None")+'</p><p>Exited: '+safe(drop.join(", ")||"None")+'</p></details>'}).join(""):"";
 el("m-method").textContent=s.periodBasis+". "+s.notes.join(" ");
}
el("mode-highs").onclick=()=>mode(false);el("mode-momentum").onclick=()=>mode(true);
for(const id of ["m-date","m-view","m-sort"])el(id).onchange=render;el("m-search").oninput=render;
el("m-file").onchange=async e=>{try{for(const f of e.target.files){if(f.size>5e6)throw Error("File exceeds 5 MB");install(JSON.parse(await f.text()));}}catch(err){el("m-status").textContent="Could not import: "+err.message}finally{e.target.value=""}};
el("m-clear").onclick=()=>{if(confirm("Clear locally imported momentum snapshots from this browser?")){archive.clear();persist();dates()}};
try{for(const s of JSON.parse(localStorage.getItem(key)||"[]")){const clean=validate({schema:1,source:s.source,periodBasis:s.periodBasis,snapshots:[s]});archive.set(s.date,clean[0]);}}catch{};dates();
const seed=document.getElementById("momentum-seed");if(seed){try{install(JSON.parse(seed.textContent));}catch(e){el("m-status").textContent=e.message}mode(true)}else if(new URLSearchParams(location.search).get("view")==="momentum"){mode(true)}
})();