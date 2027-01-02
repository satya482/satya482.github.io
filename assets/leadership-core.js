/* Shared archive aggregation for Leadership Radar and discovery pages. */
(function(root){
"use strict";
const highBasis=s=>s?.highBasis==="close"?"close":"intraday";
function compute(data,mode){let groups=new Map(),all=new Map(),maps={},themes={},context={},today=data.at(-1)?.date;let unknown=0;const group=n=>{if(!groups.has(n))groups.set(n,{name:n,tickers:new Map(),listings:new Set(),days:new Set(),today:0,hits:0,byDay:new Map(),events:new Map()});return groups.get(n)};
for(const d of data){if(d.l){Object.assign(maps,d.l.taxonomy||{});if(d.l.themes)themes=d.l.themes;Object.assign(context,d.l.industryContext||{})}if(!d.s||highBasis(d.s)!==highBasis(data.at(-1)?.s))continue;for(const r of d.s.rows){if(r.kind==="52w")all.set(r.ticker,(all.get(r.ticker)||0)+1);let item=maps[r.ticker],names=mode==="theme"?Object.entries(themes).filter(([,t])=>(t.tickerList||[]).includes(r.ticker)).map(([n])=>n):[item?.[mode]||(mode==="industry"&&r.industry!=="Unclassified"?r.industry:null)||"Unclassified"];
if(mode!=="theme"&&names[0]==="Unclassified"&&r.kind==="52w")unknown++;for(const n of names){let g=group(n);if(r.kind==="listing"){if(d.date===today)g.listings.add(r.ticker);continue}if(r.kind!=="52w")continue;let t=g.tickers.get(r.ticker)||{count:0,last:""};t.count++;t.last=d.date;g.tickers.set(r.ticker,t);g.days.add(d.date);g.hits++;g.byDay.set(d.date,(g.byDay.get(d.date)||0)+1);for(const e of r.events||[]){if(!e?.date||!e.summary||!e.source||!["Business","Business update"].includes(e.type))continue;const key=[r.ticker,e.date,e.category,e.summary].join("|");g.events.set(key,{ticker:r.ticker,...e})}if(d.date===today)g.today++}}}
if(mode==="theme")for(const n of Object.keys(themes))group(n);
for(const g of groups.values()){g.unique=g.tickers.size;g.repeat=[...g.tickers.values()].filter(t=>t.count>=2).length;g.sessions=g.days.size;g.sustained=g.name!=="Unclassified"&&g.unique>=3&&g.repeat>=2&&g.sessions>=3;g.context=mode==="industry"?context[g.name]:mode==="theme"?themes[g.name]?.providerContext:null;g.score=Number.isFinite(g.context?.score)?g.context.score:null;g.theme=themes[g.name];}
return {groups:[...groups.values()],all,unknown};}

root.SatyaLeadership={highBasis,compute};
})(globalThis);
