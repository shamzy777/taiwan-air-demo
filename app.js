const $=id=>document.getElementById(id), tabs=['Forecast','Capacity','Compare','Network','Model lab']
const fmt=n=>n==null?'—':Math.round(n).toLocaleString('en-US'), pct=n=>n.toFixed(1)+'%'
const opt=(arr,key)=>arr.map(x=>'<option '+(x==key?'selected':'')+'>'+x+'</option>').join('')
const stats=rows=>'<div class="metrics">'+rows.map(([k,v])=>'<div><small>'+k+'</small><b>'+v+'</b></div>').join('')+'</div>'
const table=(cols,rows,i=-1)=>'<table><thead><tr>'+cols.map(c=>'<th>'+c+'</th>').join('')+'</tr></thead><tbody>'+rows.map((r,j)=>'<tr class="'+(i==j?'active':'')+'">'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table>'
const graph='<div id="chart"></div>', view=$('view'), date=i=>new Date(Date.UTC(2011,i+2)).toISOString().slice(0,7)
const trace=(x,y,name,color='#007978',mode='lines')=>({x,y,name,mode,line:{color,width:3},marker:{color,size:8},hovertemplate:'%{x} · %{y:,.2f}<extra>%{fullData.name}</extra>'})
function plot(traces,layout={}){
 Plotly.react('chart',traces,{height:320,margin:{t:12,l:66,b:52,r:22},font:{family:'Plex,Arial',color:'#385366'},legend:{orientation:'h',y:1.17},yaxis:{gridcolor:'#e3edef',tickformat:',~s'},hovermode:'x unified',...layout},{displayModeBar:false,responsive:true,scrollZoom:false})
}
let d,s,r,di,m,model,v,p,tab=0,shown=false,land
async function get(path){let res=await fetch(path);if(!res.ok)throw Error('Data unavailable');return res.json()}
function err(){ $('notice').textContent='Unable to load this view. Refresh to try again.' }
function render(){
 $('tabs').innerHTML=tabs.map((a,i)=>'<button class="'+(tab===i?'on':'')+'">'+a+'</button>').join('')
 Array.from($('tabs').children).forEach((a,i)=>a.onclick=()=>{tab=i;render()})
 const [from,to]=di==='outbound'?r.split('-'):r.split('-').reverse()
 view.innerHTML='<div class="meta">'+(tab===4?'All 162 directions · Jan – Nov 2024':from+' → '+to+' &nbsp; / &nbsp; '+di+' &nbsp; / &nbsp; '+(tab===2?'22 test months':d.months[m]+' · '+model))+'</div><h1>'+[d.air[from][0]+' → '+d.air[to][0],'Seat supply and load factor','How the models compare','International route network','Model lab'][tab]+'</h1><div id="panel"></div>'
 ;[forecast,capacity,compare,network,lab][tab]($('panel'))
}
function forecast(el){
 let future=v.passengers==null, rows=[['Forecast passengers',fmt(p)],['Last observed · '+date(v.end-1),fmt(v.Lag2)],['One year earlier',fmt(v.Seasonal)]]
 if(shown)rows.push(['Actual',fmt(v.passengers)],['Forecast − actual',fmt(p-v.passengers)])
 el.innerHTML=stats(rows)+'<div class="box"><div class="row"><h2>Monthly passengers</h2>'+(future?'<small>Prospective Ridge forecast · Actual unavailable</small>':'<button id="show">'+(shown?'Hide actual':'Reveal actual')+'</button>')+'</div>'+graph+'<small>Last 24 observed months and a two-step forecast. The intervening month is unknown at the cutoff.</small></div>'
 let a=s.h.slice(v.end-24,v.end),x=a.map((_,i)=>date(v.end-24+i)),b=trace([x.at(-1),d.months[m]],[a.at(-1),p],model,'#cc670d','lines+markers'); b.line.dash='dot'
 let tr=[trace(x,a,'Observed'),b]
 if(shown)tr.push(trace([d.months[m]],[v.passengers],'Actual','#25469a','markers'))
 plot(tr)
 if(!future)$('show').onclick=()=>{shown=!shown;forecast(el)}
 if(v.effects[model])el.insertAdjacentHTML('beforeend','<details class="box"><summary>Five largest contributions to the predicted change</summary>'+table(['Feature','Passengers'],v.effects[model].map(([k,n])=>[k.replaceAll('_',' '),fmt(n)]))+'<p>Signed terms before the intercept and last observed count. These are model contributions, not causal effects.</p></details>')
}
function capacity(el){
 if(!(v.seats_central>0)||v.lf_last_year==null){el.innerHTML='<p>No comparable seat supply or prior-year load factor for this route and month.</p>';return}
 el.innerHTML='<div id="loads"></div><div class="box"><div class="row"><label>Seat change <output id="delta"></output><input id="cut" type="range" min="-20" max="20" value="0"></label><label>Target load <output id="goal"></output><input id="target" type="range" min="60" max="100" value="85"></label></div>'+graph+'<p id="explain"></p><small>Demand stays fixed in this scenario. A load above 100% means the assumptions are incompatible.</small></div>'
 function draw(){
 let c=+$('cut').value,t=+$('target').value,seats=v.seats_central*(1+c/100),load=p*100/seats,diff=load-v.lf_last_year
 $('delta').value=c+'%';$('goal').value=t+'%'
 $('loads').innerHTML=stats([['Load factor',pct(load)],['Seats',fmt(seats)],['Seats for target',fmt(Math.ceil(p*100/t))],['Year-over-year signal',diff>=d.bounds.high?'High':diff<=d.bounds.low?'Low':'Normal']])
 $('explain').textContent=fmt(p)+' passengers held fixed. Central load '+pct(p*100/v.seats_central)+' · Last year '+pct(v.lf_last_year)+' · Alert thresholds '+d.bounds.low+' / +'+d.bounds.high+' percentage points.'
 let x=Array.from({length:41},(_,i)=>i-20)
 plot([trace(x,x.map(i=>p*100/v.seats_central/(1+i/100)),'Load'),trace([c],[load],'Scenario','#cb6000','markers')],{xaxis:{ticksuffix:'%',title:{text:'Change in seats'}},yaxis:{ticksuffix:'%'}})
 }
 $('cut').oninput=$('target').oninput=draw;draw()
}
function compare(el){
 let rows=s.obs.slice(0,-1),x=d.months.slice(0,-1),sum=rows.reduce((a,b)=>a+b.passengers,0)
 let scores=[...d.models,'Lag2','Seasonal'].map(k=>{let err=rows.map(o=>o[k]-o.passengers),ae=err.reduce((a,b)=>a+Math.abs(b),0);return [k,sum?(100*ae/sum).toFixed(2)+'%':'—',fmt(ae/22),fmt(Math.sqrt(err.reduce((a,b)=>a+b*b,0)/22)),ae]}).sort((a,b)=>a[4]-b[4])
 el.innerHTML='<div class="box"><div class="row"><label>Model<select id="cmp">'+opt(d.models,model)+'</select></label><label>View<select id="kind">'+opt(['Passenger counts','Signed error'])+'</select></label></div>'+graph+'</div><div class="box"><h2>Test results by model</h2><div id="scores"></div><p>Lag2 repeats the last available count. Seasonal repeats the same month last year. WAPE is undefined when total traffic is zero.</p></div>'
 function draw(){let k=$('cmp').value;plot($('kind').selectedIndex?[trace(x,rows.map(o=>o[k]-o.passengers),'Forecast − actual')]:[trace(x,rows.map(o=>o.passengers),'Actual'),trace(x,rows.map(o=>o[k]),k,'#bc5712')]);$('scores').innerHTML=table(['Model','WAPE','MAE','RMSE'],scores.map(a=>a.slice(0,4)),scores.findIndex(a=>a[0]===k))}
 $('cmp').onchange=$('kind').onchange=draw;draw()
}
function network(el){
 el.innerHTML='<div class="box"><div id="map"></div><small>Airport pairs, including inactive routes. Schematic connections · Natural Earth / OurAirports.</small></div><div class="box"><label>Traffic through '+date(v.end-1)+'<select id="kind">'+opt(['Passengers','Trend','Seasonality','Residual','Autocorrelation'])+'</select></label>'+graph+'<small>Robust STL with a 12-month period. Calendar shading marks March 2020 – December 2022.</small></div><div class="box"><h2>Pandemic training policies · Ridge</h2>'+table(['All directions · Jan–Nov 2024','Validation WAPE'],d.covid.map(o=>[({all:'All history',exclude:'Exclude pandemic targets',flag:'Pandemic indicator',post:'From 2023'})[o.covid],o.selection_WAPE.toFixed(3)+'%']),2)+'</div>'
 function draw(){let i=$('kind').selectedIndex,y=i?v.series[i-1]:s.h.slice(0,v.end)
 if(!y.length){$('chart').innerHTML='Autocorrelation is undefined for a constant series.';return}
 $('chart').replaceChildren()
 let a=trace(y.map((_,j)=>i===4?j+1:date(j)),y,$('kind').value)
 if(i===4)a.type='bar'
 plot([a],i===4?{xaxis:{title:{text:'Lag (months)'}},yaxis:{range:[-1,1]}}:{shapes:[{type:'rect',xref:'x',yref:'paper',x0:'2020-03',x1:'2023-01',y0:0,y1:1,fillcolor:'#839aa8',opacity:.17,line:{width:0}}]})
 }
 $('kind').onchange=draw;draw()
 let box=$('map')
 const xy=([x,y])=>[(x<0?x+360:x)*3,(72-y)*3],pt=k=>xy(d.air[k].slice(1))
 get('land.json').then(data=>{
 let paths=data.map(ring=>{let last;return '<path d="'+ring.map(q=>{let a=xy(q),cmd=!last||Math.abs(last-a[0])>500?'M':'L';last=a[0];return cmd+a}).join('')+'"/>'}).join('')
 let links=[...d.routes,r].map(pair=>{let [a,b]=pair.split('-').map(pt);return '<path d="M'+a+' Q'+((a[0]+b[0])/2)+' '+(Math.min(a[1],b[1])-18)+' '+b+'" stroke="'+(r===pair?'#b94800':'#00677555')+'" stroke-width="'+(r===pair?3:1)+'"><title>'+pair+'</title></path>'}).join('')
 box.innerHTML='<svg viewBox="0 0 900 350"><g fill="#bbd2d9">'+paths+'</g><g fill="none">'+links+'</g>'+r.split('-').map((k,i)=>{let [x,y]=pt(k);return '<circle cx="'+x+'" cy="'+y+'" r="5" fill="#ba4300"/><text x="'+x+'" y="'+(y+(i?-13:24))+'" fill="#102b3f" text-anchor="middle" font-weight="bold">'+k+'</text>'}).join('')+'</svg>'
 }).catch(()=>box.textContent='Map unavailable.')
}
function lab(el){
 let labs={alpha:'Ridge · penalty',order:'ARIMA / SARIMA · order',max_depth:'Tree · depth',learning_rate:'XGBoost · learning rate',n_estimators:'Forest · trees',window:'LSTM · months',hidden:'LSTM · hidden units',epochs:'LSTM · epochs'}
 el.innerHTML='<p>Saved validation results across the network. Each experiment varies one setting at a time. These comparisons do not retrain models online.</p><div class="row"><label>Experiment<select id="exp">'+Object.entries(labs).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')+'</select></label><label>Setting<select id="set"></select></label></div><div id="metrics"></div><div class="box" id="results"></div>'
 function change(){let k=$('exp').value,g=d.lab.filter(o=>o.parameter===k),best=g.reduce((a,b)=>a.WAPE<b.WAPE?a:b)
 $('set').innerHTML=opt(g.map(o=>o.setting),best.setting)
 function draw(){let i=$('set').selectedIndex,z=g[i]
 $('metrics').innerHTML=stats([['Validation WAPE',z.WAPE.toFixed(3)+'%'],['Seasonal naive',z.seasonal_WAPE.toFixed(2)+'%'],['Gap to lowest',(z.WAPE-best.WAPE).toFixed(3)+' pp'],['Omission wins',z.omit_month_wins+' / 11']])
 let tree=k==='max_depth',order=k==='order'
 $('results').innerHTML=(order?'':graph)+table(['Setting','WAPE',...(tree?['Mean train WAPE']:order?['Median ΔAIC','Median ΔBIC','Ljung–Box at lag 12']:[])],g.map(o=>[o.setting,o.WAPE.toFixed(3)+'%',...(tree?[o.mean_train_WAPE.toFixed(2)+'%']:order?[o.median_delta_AIC.toFixed(2),o.median_delta_BIC.toFixed(2),o.lb12_reject+' / 148']:[])]),i)+'<p>Omission wins count how often a setting led after dropping one month from scoring. '+(order?'Diagnostics use 148 comparable series. Forecasts cover all 162.':'Lower WAPE is better.')+'</p>'
 if(!order){let x=g.map(o=>o.setting);plot([trace(x,g.map(o=>o.WAPE),'Validation','#007978','lines+markers'),...(tree?[trace(x,g.map(o=>o.mean_train_WAPE),'Mean training','#536587')]:[]),trace([z.setting],[z.WAPE],'Selected','#cb6000','markers')],{xaxis:{type:'category'},yaxis:{ticksuffix:'%'}})}
 }
 $('set').onchange=draw;draw()
 }
 $('exp').onchange=change;change()
}
async function run(){
 let [pair,dir,month,mdl]=['route','direction','month','model'].map(id=>$(id).value)
 $('run').disabled=true;$('notice').textContent='Loading route…'
 try{s=await get('routes/'+pair+'-'+dir+'.json');r=pair;di=dir;m=d.months.indexOf(month);model=mdl;v=s.obs[m];p=v[model];shown=false;tab=0;$('notice').textContent='';render()}catch(e){err();console.error(e)}finally{$('run').disabled=false}
}
get('data.json').then(data=>{
 d=data;$('route').innerHTML=opt(d.routes,'TPE-NRT');$('month').innerHTML=opt(d.months,'2026-10');$('model').innerHTML=opt(d.models)
 $('month').onchange=()=>{let future=$('month').value===d.months.at(-1);if(future)$('model').value='Ridge';$('model').disabled=future}
 $('controls').onsubmit=e=>{e.preventDefault();run()};run()
}).catch(err)
