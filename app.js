'use strict';
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
const esc=s=>String(s??'').replace(/[&<>"']/g,a=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[a]));
const api=globalThis.webApi;
let S,day='',view='home',period='week',filter='all',limit=40,serial=0,quiz=null,offline=false,toastHandle;
const modal=$('#modal'),page=$('#page');
const icons={
 sport:'M13 3a1.5 1.5 0 1 1 3 0 1.5 1.5 0 1 1-3 0M4 10l4-3 4 1 4 4 4-1M12 8l-3 6 5 2 2 5M9 14l-3 5-4 1',
 home:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 history:'M3 11a9 9 0 1 1 2.5 7M3 5v6h6M12 7v5l3 2',
 report:'M3 3v18h18M7 16v-4M12 16V6M17 16V9',
 book:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
 settings:'M3 6h4m4 0h10M3 12h10m4 0h4M3 18h4m4 0h10M11 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M11 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 plus:'M12 5v14M5 12h14',left:'M15 6l-6 6 6 6',right:'M9 6l6 6-6 6',arrow:'M4 12h16m-6-6 6 6-6 6',
 cal:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M3 10h18M8 3v4m8-4v4',
 add:'M4 14v5q0 2 2 2h12q2 0 2-2v-5M12 16V3M7 8l5-5 5 5',down:'M4 15v5h16v-5M12 15V3M7 10l5 5 5-5',
 focus:'M12 6v6l4 2M9 2h6M12 4a9 9 0 1 0 .1 0',play:'M6 4v16l14-8Z',stop:'M6 6h12v12H6z',
 rest:'M3 9h14v6a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5ZM17 10h2a3 3 0 0 1 0 6h-2M6 3q-1 1 0 3m5-3q-1 1 0 3',
 check:'M2 10C0 4 8 0 12 6c4-6 12-2 10 4q-1 5-10 11Q5 16 4 14m-2-2h5l2-3 3 6 2-4 2 1h5',
 output:'M5 4h10v4h4v13H5ZM8 12h7m-7 4h5M15 4l4 4',
 target:'M21 12a9 9 0 1 1-9-9M17 12a5 5 0 1 1-5-5M12 12l9-9M17 3v4h4',
 edit:'M15 5l4 4M3 21l5-1L21 7l-4-4L4 16z',
 x:'M6 6l12 12M18 6 6 18',moon:'M20 14A9 9 0 0 1 10 3a9 9 0 1 0 10 11Z',
 decision:'M12 21V9l-6-6M3 8V3h5M12 15l8-8M16 7h4v4',
 plan:'M5 3h14v18H5z M8 8l1 1 2-2M14 8h2M8 13l1 1 2-2m3 1h2',note:'M4 4h16v12l-4 4H4z M8 9h8m-8 4h6',yes:'M4 12l5 5L20 6',screen:'M2 4h20v13H2zM8 21h8m-4-4v4',spark:'M12 2q0 10 10 10-10 0-10 10 0-10-10-10 10 0 10-10Z'
};
function ic(name,n=18){return `<svg aria-hidden="true" width="${n}" height="${n}" viewBox="0 0 24 24" fill="${['play','stop'].includes(name)?'currentColor':'none'}" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[name]||icons.note}"/></svg>`}
function btn(cmd,label,ico='',cls='',title=''){return `<button type="button" class="${cls}" data-do="${esc(cmd)}" ${title?`title="${esc(title)}" aria-label="${esc(title)}"`:''}>${ico?ic(ico):''}${esc(label)}</button>`}
const kindNames={sport:'运动',focus:'专注',rest:'休息',check:'身心状态',output:'学习产出',decision:'决策',plan:'任务',intent:'用途确认',note:'笔记'};
const pages={home:'专注',history:'时间线',report:'复盘报告',book:'基础自测'};
function toast(msg){$('#toast').textContent=msg;$('#toast').hidden=false;clearTimeout(toastHandle);toastHandle=setTimeout(()=>$('#toast').hidden=true,3300)}
const stamp=(ms=Date.now())=>new Date(ms+28800000).toISOString().slice(0,19);
const pad=n=>String(n).padStart(2,'0');
function delta(d,num){return new Date(Date.parse(d+'T00:00Z')+num*864e5).toISOString().slice(0,10)}
function weekday(d){return '日一二三四五六'[new Date(d+'T00:00Z').getUTCDay()]}
function short(d){return d?`${+d.slice(5,7)} 月 ${+d.slice(8)} 日`:'—'}
const mins=n=>n==null?'—':n>0&&n<1?Math.max(1,Math.round(n*60))+' 秒':n>=60?`${Math.floor(Math.round(n)/60)} 小时 ${Math.round(n)%60} 分`:`${+(+n).toFixed(1)} 分钟`;
function clock(){
 let node=$('#digit'),t=S?.timer;
 if(node){let secs=t?Math.max(0,Math.floor((Date.now()-Date.parse(t.at+'+08:00'))/1000)):0;if(t?.five){
 const phase=$('#fiveState');
 if(phase)phase.textContent=secs<300?'先学 5 分钟 · 剩余时间':'已满 5 分钟 · 累计专注';
 if(secs<300)secs=300-secs;
 }
 node.textContent=[Math.floor(secs/3600),Math.floor(secs/60)%60,secs%60].map(pad).join(':')}
 if($('#time'))$('#time').textContent=stamp().slice(11,16);
}
async function refresh(){
 let num=++serial;
 try{
 let data=await api('state',{day:day||stamp().slice(0,10),period:view==='report'?period:'day'});
 if(num!==serial)return;
 S=data;day=day||S.today;offline=false;render()
 }catch(e){if(!S)page.innerHTML=`<h2>无法打开研习录</h2><p>${esc(e.message)}</p>${btn('retry','重新连接','','primary')}`;else lost()}
}
function lost(){offline=true;$('#status').innerHTML=btn('retry','重新连接','history','danger')}
async function poll(){
 if(document.hidden||modal.open||quiz||!S)return;
 try{let p=await api('ping',{});if(offline||p.version!==S.version||p.today!==S.today){if(p.today!==S.today&&day===S.today)day=p.today;await refresh()}}catch{lost()}
}
function nav(){
 $('#nav').innerHTML=Object.entries(pages).map(([k,v])=>btn(k,v,k,k===view?'active':'')).join('');
 $('#status').innerHTML=`<button data-do="settings" class="conn"><i class="lamp"></i>仅本浏览器</button>${btn('import','导入','add','small outline')}${btn('settings','','settings','icon','目标与设置')}`
}
function heading(){
 const main=view==='home',t=day===S.today,txt=main?(t?'专注空间':short(day)+'的研习'):pages[view];
 return `<div class="heading"><div><h1>${txt}</h1>${main?`<div class="sub">${day.slice(0,4)} 年 ${short(day)}　星期${weekday(day)} <span class="tz">北京时间 <span id="time"></span></span></div>`:''}</div>
 <div class="actions">${['home','history','report'].includes(view)?`<div class="dates">${btn('prev','','left','icon','上一天')}<label class="datefield">${ic('cal',17)}${day.replaceAll('-','.')}<input aria-label="选择日期" id="picked" type="date" min="1990-01-02" max="2099-12-31" value="${day}"></label>${btn('next','','right','icon','下一天')}</div>${!t?btn('today','今天','','outline'):''}${btn('new','补记','plus','primary')}`:''}</div></div>`
}
function hero(){
 const t=S.timer,rest=t?.kind==='rest';
 return `<section class="hero ${t?'live':''}"><div class="phase"><i></i><span id="fiveState">${t?(rest?'正在休息':'正在专注'):'专注计时'}</span></div>
 <div class="task"><button data-do="${t?'finish':'settings'}">${esc(rest?t.method:t?.title||S.settings.focusTitle)}${t?'':ic('edit',15)}</button></div>
 <div id="digit">00:00:00</div>
 <div class="run">${t?btn('stopNow',rest?'结束休息':'结束专注','stop','light')+btn('finish','附上笔记','edit','glass'):btn('five','先学 5 分钟','play','light')+btn('start','自由计时','focus','glass')}</div>
 <div class="hintline">${t?btn('cancelTimer','放弃本轮','','minor'):(btn('restTimer','开始休息','rest','minor')+'<span>5 分钟后自动继续，不打断</span>')}</div></section>`
}
function quick(){
 const items=[['unsure','spark','卡住了','选一个现在能做的动作'],['new:sport','sport','补记运动','跑步、球类、搏击等'],['new:output','output','留下成果','题目、代码、推导或笔记']];
 return `<section class="panel quick"><div class="bar"><h2>随手用</h2>${btn('new','更多','plus','text')}</div>${items.map(([cmd,k,a,b])=>`<button class="qrow" data-do="${cmd}"><span class="symbol ${k}">${ic(k,23)}</span><span><b>${a}</b><small>${b}</small></span>${ic('right')}</button>`).join('')}</section>`
}
function unsure(){
 popup('现在卡在哪里？',`<div class="helpbox"><p><b>不太想开始</b><br>先打开手头的材料，只做第一步。五分钟后再决定是继续、换个做法，还是休息。</p>
 <p><b>不知道下一步</b><br>把最具体的卡点贴到聊天里。也可以复制下面这句话，不需要做状态记录。</p>
 <textarea aria-label="提问草稿" id="helptext">我在学${esc(S.timer?.subject||S.settings.subject)}。我卡在……。只给我一个 5 分钟内能动手的步骤，以及做完的标志。</textarea>
 <div class="buttons">${btn('copyQ','复制提问','','outline')}${S.timer?btn('close','返回计时','focus','primary'):btn('five','先学 5 分钟','play','primary')}</div>
 <p class="muted">如果身体不舒服，可以先休息。这里不打分，也不保存提问。</p></div>`)
}
function metrics(d){
 const items=[['output','学习产出',d.outputs||0,'条'],['focus','专注时长',d.focus_entries||d.focus?d.focus>0&&d.focus<1?Math.max(1,Math.round(d.focus*60)):+d.focus.toFixed(1):null,d.focus>0&&d.focus<1?'秒':'分钟'],['rest','休息时长',d.rest_entries||d.rest?d.rest>0&&d.rest<1?Math.max(1,Math.round(d.rest*60)):+d.rest.toFixed(1):null,d.rest>0&&d.rest<1?'秒':'分钟'],['moon','夜间睡眠',d.sleep==null?null:+(d.sleep/60).toFixed(1),'小时'],['target','闭卷答对',d.attempts?d.correct+'/'+d.attempts:null,'题']];
 return `<div class="panel metrics">${items.map(([k,name,num,unit])=>`<div><span class="label">${ic(k,17)}${name}</span><strong>${num??'—'}</strong><small>${unit}</small></div>`).join('')}</div>`
}
function dayChart(){
 const list=S.events.filter(e=>e.minutes&&!e.approximate);
 let bars=list.map(e=>`<i class="span ${esc(e.kind)}" title="${esc(e.title)}　${mins(e.minutes)}" style="--offset:${(+e.at.slice(11,13)*60+ +e.at.slice(14,16))/14.4}%;left:var(--offset);width:${Math.min(100,Math.max(.29,e.minutes/14.4))}%"></i>`).join('');
 return `<div class="dayChart"><div>${bars}${day===S.today?`<i class="cursor" style="left:${(+stamp().slice(11,13)*60+ +stamp().slice(14,16))/14.4}%"></i>`:''}</div><div class="ticks">${[0,4,8,12,16,20,24].map(n=>`<span>${pad(n)}:00</span>`).join('')}</div></div>`
}
function home(){
 const recent=S.events.filter(e=>!['intent','plan'].includes(e.kind)).reverse();
 const p=S.settings,plans=S.events.filter(e=>e.kind==='plan'),exam=p.exam?Math.round((Date.parse(p.exam)-Date.parse(S.today))/864e5):null;
 return `<div class="front">${hero()}${quick()}</div>
 <div class="panel workline"><div class="workgoal">${ic('target',20)}<span>${esc(p.goal||p.subject)}${exam!==null?' · '+(exam===0?'今天考试':exam>0?'距考试 '+exam+' 天':'考试已过 '+(-exam)+' 天'):''}</span></div><div class="actions">${btn('new:rest','休息','rest','text')}${btn('new:check','状态','check','text')}${btn('new:note','随记','note','text')}${btn('history','回看','history','text')}</div></div>
 ${recent.length||S.notes.length||plans.length||S.pending.length?`<section class="panel recently"><div class="bar"><h2>${short(day)} · 记录</h2>${btn('history','时间线','arrow','text')}</div>
 ${plans.map(e=>`<div class="todo">${btn('toggle:'+e.id,'',e.done?'yes':'','box '+(e.done?'done':''),'切换完成状态')}${btn('edit:'+e.id,e.title,'',e.done?'strike':'')}</div>`).join('')}
 ${S.pending.map(e=>btn('edit:'+e.id,'待复查 · '+e.title,'decision','due')).join('')}
 ${recent.slice(0,4).map(e=>row(e)).join('')}${notes()}</section>`:''}`
}
function row(e){
 const k=e.kind,details=[e.subject,e.minutes?mins(e.minutes):'',e.output&&k!=='output'?e.output:'',e.attempts?'闭卷 '+e.correct+'/'+e.attempts:'',e.sleep!=null?'夜睡 '+mins(e.sleep):'',e.bed&&'入睡 '+e.bed,e.wake&&'起床 '+e.wake,e.mood&&'心情 '+e.mood,e.body&&'身体 '+e.body,e.energy&&'精力 '+e.energy,e.before&&'休息前 '+e.before,e.after&&'休息后 '+e.after,e.due&&e.due+' 复查',e.result&&'验证结果 '+e.result,e.source,e.samples&&e.samples+' 次采样'];
 const label=k==='output'?e.output||e.title:e.title;
 return `<div class="entry"><time>${e.approximate?'日汇总':e.at.slice(11,16)}${e.until||e.end?' – '+(e.until||e.end).slice(11,16):''}</time><span class="tag ${k}">${kindNames[k]}</span><div class="info"><b>${esc(label)}</b>${details.some(Boolean)?`<small>${esc(details.filter(Boolean).join(' · '))}</small>`:''}${e.note?`<p>${esc(e.note)}</p>`:''}</div>${k!=='intent'?btn('edit:'+e.id,'','edit','icon','编辑记录'):''}</div>`
}
function notes(){return ''}
function calendar(){
 let first=day.slice(0,8)+'01',start=delta(first,-((new Date(first).getUTCDay()+6)%7)),dd=new Set(S.dates);
 return `<aside class="panel cal"><div class="bar">${btn('prevM','','left','icon','上月')}<b>${day.slice(0,4)} 年 ${+day.slice(5,7)} 月</b>${btn('nextM','','right','icon','下月')}</div>
 <div class="calendar">${Array.from('一二三四五六日',s=>`<small>${s}</small>`).join('')}${Array.from({length:42},(_,i)=>{let d=delta(start,i);return btn('date:'+d,String(+d.slice(8)),'',[day===d?'selected':'',d===S.today?'today':'',dd.has(d)?'filled':'',d.slice(5,7)===day.slice(5,7)?'':'dim'].join(' '),d)}).join('')}</div>
 <p class="muted">圆点表示当天有主动记录</p><hr><p>已存 ${S.stats.count.toLocaleString()} 条记录</p>${S.stats.first?`<p class="muted">${S.stats.first} 至 ${S.stats.last}</p>${btn('date:'+S.stats.last,'最近有记录的一天','history','text')}`:''}</aside>`
}
function historyView(){
 const data=filter==='all'?S.events:S.events.filter(e=>filter==='output'?e.output||e.kind==='output':e.kind===filter);
 const tabs={all:'手动与导入',focus:'专注',output:'产出',rest:'休息',sport:'运动',check:'状态',decision:'决策'};
 return `<div class="columns">${calendar()}<section class="panel"><div class="bar"><h2>${short(day)} · 周${weekday(day)}</h2>${btn('report:day','查看日报','report','text')}</div>${dayChart()}
 <div class="filters">${Object.entries(tabs).map(([k,v])=>btn('filter:'+k,v,'',filter===k?'chosen':'')).join('')}</div>
 ${data.slice(0,limit).map(e=>row(e)).join('')||'<div class="empty">这天还没有这类记录</div>'}
 ${data.length>limit?btn('more','再看 40 条','','outline'):''}${notes()}</section></div>`
}
function md(raw){
 const th=s=>s.split('|').slice(1,-1).map(x=>`<td>${line(x.trim())}</td>`).join('');
 const line=s=>esc(s.replace(/&#(\d{1,3});/g,(_,n)=>String.fromCharCode(+n))).replace(/\*\*([^\n*]+)\*\*/g,'<b>$1</b>');
 let open=false,res='';
 for(let s of raw.split('\n')){
 if(s.startsWith('|')){if(!open){res+='<div class="scroll"><table>';open=true}if(!/^[ |:-]+$/.test(s))res+='<tr>'+th(s)+'</tr>';continue}
 if(open){res+='</table></div>';open=false}
 if(s.startsWith('# ')||!s)continue;
 if(s.startsWith('### ')){res+='<h3>'+line(s.slice(4))+'</h3>';continue}
 res+=s.startsWith('## ')?`<h3>${line(s.slice(3))}</h3>`:s.startsWith('- ')?`<div class="bullet">${line(s.slice(2))}</div>`:`<p>${line(s.replace(/^> /,''))}</p>`
 }
 return res+(open?'</table></div>':'')
}
function reportView(){
 const r=S.report,max=Math.max(30,...r.days.map(d=>Math.max(d.focus,d.rest,d.sport||0)));
 return `<div class="tools"><div class="seg">${Object.entries({day:'日报',week:'周报',month:'月报'}).map(([k,v])=>btn('report:'+k,v,'',period===k?'on':'')).join('')}</div>
 <b>${r.start}${period==='day'?'':' 至 '+r.end}</b>
 <div class="actions">${btn('md','导出 Markdown','down','outline')}</div></div>
 ${r.total.recorded?metrics(r.total):''}<section class="panel reading" style="margin-top:18px">${period!=='day'&&r.total.recorded?`<div class="bar"><h2>专注、休息与运动</h2><div class="legend"><span>专注</span><span>休息</span><span>运动</span></div></div>
 <div class="plot">${r.days.map((d,i)=>`<button data-do="jump:${d.date}" title="${d.date}  专注 ${mins(d.focus)}，休息 ${mins(d.rest)}，运动 ${mins(d.sport||0)}"><span><i style="height:${d.focus/max*97}%"></i><i style="height:${d.rest/max*97}%"></i><i style="height:${(d.sport||0)/max*97}%"></i></span><small>${period==='week'?'周'+weekday(d.date):i%3===0?d.date.slice(8):''}</small></button>`).join('')}</div>`:''}
 <div class="prose">${md(r.markdown)}</div></section>`
}
function book(){
 if(!quiz)return `<section class="panel"><h2>做一组闭卷小测</h2><p class="muted">每组 8 题，提交后可查看解法和薄弱点，并选择是否记入学习产出。仅用来摸底。</p>
 ${Object.entries(banks).map(([k,list])=>`<button class="qrow" data-do="quiz:${esc(k)}"><span class="symbol focus">${ic('book',22)}</span><span><b>${esc(k)}</b><small>${esc([...new Set(list.map(q=>q.topic))].join(' · '))}</small></span>${ic('right')}</button>`).join('')}</section>`;
 const list=banks[quiz.k],done=!!quiz.answers;
 return `<section class="panel exam"><div class="bar"><h2>${esc(quiz.k)} · ${done?'答对 '+quiz.score+' / '+list.length:'基础摸底'}</h2>${btn('backQuiz','返回题库','left','text')}</div>
 ${done?`<div class="goal">${esc(quiz.summary)}</div>${btn('saveQuiz','存为今日产出','output','primary')}`:''}
 <form id="examform">${list.map((q,i)=>`<fieldset><legend>${i+1}. ${esc(q.q)}</legend>${q.options.map((opt,j)=>`<label class="option ${done?(q.correct===j?'good':quiz.answers[i]===j?'bad':''):''}"><input type="radio" name="a${i}" required value="${j}" ${done?'disabled':''} ${done&&quiz.answers[i]===j?'checked':''}>${esc(opt)}</label>`).join('')}${done?`<p><b>${esc(q.topic)}</b>　${esc(q.why)}</p>`:''}</fieldset>`).join('')}${done?'':'<button class="primary">交卷并查看解析</button>'}</form></section>`
}
function render(){
 nav();page.innerHTML=heading()+[S.report_error].filter(Boolean).map(x=>`<p class="warn">${esc(x)}</p>`).join('')+({home,history:historyView,report:reportView,book}[view])();
 if($('#examform'))$('#examform').onsubmit=grade;
 clock();
}
function popup(caption,body){
 modal.innerHTML=`<div class="bar"><h2 id="caption">${esc(caption)}</h2>${btn('close','','x','icon','关闭')}</div>${body}<div id="err" role="alert"></div>`;
 if(!modal.open)modal.showModal();
 modal.scrollTop=0
}
function form(caption,fields,handler,button='保存记录',footer=''){
 popup(caption,`<form id="editform">${fields}<div class="buttons">${footer}${btn('close','取消','','outline')}<button type="submit" class="primary">${button}</button></div></form>`);
 $('#editform').onsubmit=async ev=>{
 ev.preventDefault();let f=ev.target;
 const b=f.querySelector('button[type=submit]');b.disabled=true;
 try{await handler(Object.fromEntries(new FormData(f)),f);modal.close();await refresh()}catch(e){$('#err').textContent=e.message}finally{b.disabled=false}}
}
function field(key,label,value='',type='text',attrs=''){
 let v=esc(value);return `<label>${esc(label)}${type==='area'?`<textarea maxlength="5000" name="${key}" ${attrs}>${v}</textarea>`:`<input type="${type}" name="${key}" value="${v}" ${attrs}>`}</label>`
}
const pair=(a,b)=>`<div class="pair">${a+b}</div>`;
function scale(key,label,v){
 return `<fieldset class="scale"><legend>${esc(label)}</legend>${[1,2,3,4,5].map(n=>`<label><input type="radio" name="${key}" value="${n}" ${n==v?'checked':''}><span>${n}</span></label>`).join('')}</fieldset>`
}

function choose(){
 popup('补记一条',`<div class="pick">${['focus','rest','sport','output','check','plan','decision','note'].map(k=>btn('new:'+k,kindNames[k],k,'outline')).join('')}</div>`)
}
function editor(k,e={},timerId=null){
 const edit=!!e.id,real=!!timerId,now=stamp(),duration=e.minutes??(k==='rest'?15:k==='sport'?30:25);
 let at=e.at||day+now.slice(10);
 if(!edit&&!real&&['rest','focus','sport'].includes(k))at=stamp(Date.parse(at+'+08:00')-duration*60000);
 const subject=e.subject??S.settings.subject;
 const f=(key,name,type='text',attrs='',value=e[key])=>field(key,name,value,type,attrs);
 const t=field('at',k==='rest'||k==='focus'||k==='sport'?'开始时间 · 北京':'记录时间 · 北京',at,'datetime-local','required step="1"');
 let fields=['rest','focus','sport'].includes(k)?pair(t,field('minutes','时长（分钟）',duration,'number','required min="0.001" max="1440" step="any"')):t;
 if(['focus','output'].includes(k)){
 fields+=f('subject','科目或项目','text','maxlength="160"',subject);
 if(k==='focus')fields+=f('title','学习任务','text','required maxlength="200"',e.title??S.settings.focusTitle);
 fields+=f('output',k==='focus'?'实际产出（可留空）':'实际产出','area',`${k==='output'?'required':''} placeholder="例如：独立推导出单摆周期，并核对了近似条件"`);
 fields+=pair(f('correct','闭卷做对（选填）','number','min="0" max="10000"'),f('attempts','闭卷总题数','number','min="1" max="10000"'));
 }
 if(k==='sport'){
 fields+=f('title','运动项目','text','required maxlength="120"',e.title||'运动')+`<div class="filters">${['跑步','健走','力量训练','球类','搏击','游泳'].map(m=>btn('sport:'+m,m)).join('')}</div><div class="filters">${[15,30,45,60,90,120].map(n=>btn('mins:'+n,n+' 分')).join('')}</div>`;
 }
 if(k==='rest'){
 fields+=`<label>休息方式<input name="method" list="methods" value="${esc(e.method||'小睡')}" maxlength="50" required></label><datalist id="methods">${['小睡','散步','发呆','闭目养神','听音乐','聊天','吃饭','其他'].map(m=>`<option>${m}</option>`).join('')}</datalist>
 <div class="filters">${['小睡','散步','发呆','闭目养神','听音乐'].map(m=>btn('method:'+m,m)).join('')}</div>
 <div class="filters">${[5,10,13,15,17,20,30].map(n=>btn('mins:'+n,n+' 分')).join('')}</div><p class="muted">精力选填，1 为很疲惫，5 为很充沛。</p>`;
 fields+=pair(scale('before','休息前',e.before),scale('after','休息后',e.after));
 }
 if(k==='check'){
 fields+=pair(f('bed','入睡','time'),f('wake','起床','time'))+field('hours','夜间睡眠（小时，可直接填估计值）',e.sleep!=null?+(e.sleep/60).toFixed(3):'','number','min="0" max="24" step="any" placeholder="有入睡和起床时间时自动计算"');
 fields+='<p class="muted">按醒来日期记录。1 为很差，5 为很好，可跳过。</p>'+scale('mood','心情',e.mood)+scale('body','身体舒适度',e.body)+scale('energy','清醒与精力',e.energy)
 }
 if(['plan','note','decision'].includes(k))fields+=f('title',{plan:'今天要交付什么',decision:'做了什么选择',note:'标题'}[k],'text','required maxlength="200"');
 if(k==='decision')fields+=f('due','哪天回来验证','date','',e.due??delta(day,7));
 fields+=f('note',({sport:'运动感受',plan:'可能的障碍和预案',decision:'为什么这样选，预期有什么变化',check:'感受、入睡困难或身体不适',rest:'醒来或休息后有什么变化',note:'正文'})[k]||'本轮心得、卡点或作品位置','area','placeholder="选填"');
 if(k==='decision')fields+=f('result','实际结果和下次选择','area','placeholder="可以到复查日再填"');
 if(e.approximate)fields+='<label class="inline"><input name="approximate" type="checkbox" checked>仅有日汇总，时刻未知</label>';
 form((real?'结束':edit?'编辑':'记录')+kindNames[k],fields,async(d,el)=>{
 const item={...e,...d,kind:k,timerId};
 if(e.approximate)item.approximate=el.elements.approximate.checked;
 if(e.end&&(e.at!==d.at||+d.minutes!==e.minutes))delete item.end;
 if(k==='check'){
 if(d.hours!=='')item.sleep=Math.round(Number(d.hours)*60);
 else if(d.bed&&d.wake){
 let m=s=>Number(s.slice(0,2))*60+Number(s.slice(3));
 item.sleep=(m(d.wake)-m(d.bed)+1440)%1440;
 }else delete item.sleep;
 }
 await api('save',item);day=d.at.slice(0,10);toast('已保存到 '+day);
 },'保存记录',edit?btn('del:'+e.id,'删除','','danger'):'');
 if(k==='check')for(let id of ['bed','wake'])$('#editform').elements[id].onchange=()=>{$('#editform').elements.hours.value=''};
 if(!real&&!edit&&['rest','focus','sport'].includes(k)){
 const controls=$('#editform').elements;
 controls.at.oninput=()=>controls.at.dataset.fixed='yes';
 controls.minutes.oninput=()=>{if(!controls.at.dataset.fixed&&+controls.minutes.value>0&&+controls.minutes.value<=1440)controls.at.value=stamp(Date.parse(day+now.slice(10)+'+08:00')-Number(controls.minutes.value)*60000)}
 }
}
function settings(){
 const p=S.settings;
 form('目标与设置',field('goal','长期目标',p.goal)+pair(field('subject','当前科目',p.subject,'text','required'),field('exam','考试日期（选填）',p.exam,'date'))+field('focusTitle','计时器上的任务',p.focusTitle,'text','required')+`<hr><p class="muted">数据仅保存在当前浏览器。清除网站数据前，请先导出。JSON 备份可在导入中恢复。</p><div class="actions">${btn('export','导出记录 JSON','down','outline')}${btn('import','导入记录','add','outline')}</div>`,async d=>{await api('settings',d);toast('目标已更新')},'保存设置')
}
function download(name,text,type='text/plain'){
 const u=URL.createObjectURL(new Blob([text],{type:type+';charset=utf-8'})),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),60000)
}
function importer(){
 let src=null;
 popup('导入学习记录',`<p>支持标准 CSV、TSV 和研习录 JSON。</p><p class="muted">文件不超过 5 MB。先预览，确认后再写入。相同开始时间、任务和时长的记录会去重。</p>
 ${S.settings.resetAt?`<p class="muted">仅导入 ${esc(S.settings.resetAt.replace("T"," "))} 起的记录。</p>`:''}<a href="template.csv" download="学习记录模板.csv">下载 CSV 模板</a>
 <label>选择数据文件<input type="file" accept=".csv,.tsv,.json" id="upload"></label>
 <div id="preview"></div><div class="buttons">${btn('close','取消','','outline')}<button class="primary" id="apply" disabled>确认导入</button></div>`);
 const el=$('#upload'),ok=$('#apply'),pr=$('#preview');
 el.onchange=async()=>{
 ok.disabled=true;src=null;pr.textContent='';$('#err').textContent='';
 let file=el.files[0];if(!file)return;
 try{
 if(file.size>5242880)throw Error('请选择 5 MB 以内的文件');
 let raw=await new Promise((res,rej)=>{let r=new FileReader();r.onload=()=>res(r.result.split(',')[1]);r.onerror=()=>rej(Error('文件读取失败'));r.readAsDataURL(file)});
 let obj={raw,name:file.name},v=await api('import',obj);
 if(file!==el.files[0])return;
 pr.innerHTML=`<p>新增 <b>${v.count}</b> 条 · 重复 ${v.duplicate} 条 · 跳过 ${v.skipped} 条</p>${v.first?`<small>${v.first} 至 ${v.last}</small>`:''}${v.sample.map(e=>`<p>${esc(e.at)}　${esc(e.title)}　${e.minutes?mins(e.minutes):''}</p>`).join('')}<p class="muted">${esc(v.warnings.join(' '))}</p>`;src=obj;ok.disabled=!v.count;
 }catch(e){$('#err').textContent=e.message}
 };
 ok.onclick=async()=>{if(!src)return;ok.disabled=true;
 try{const v=await api('import',{...src,apply:true});modal.close();day=v.last||day;view='history';filter='all';await refresh();toast('新增 '+v.count+' 条记录')}catch(e){$('#err').textContent=e.message;ok.disabled=false}}
}
function grade(ev){
 ev.preventDefault();let f=new FormData(ev.target),list=banks[quiz.k];
 quiz.answers=list.map((_,i)=>Number(f.get('a'+i)));
 let missed=list.filter((q,i)=>q.correct!==quiz.answers[i]);
 quiz.score=list.length-missed.length;quiz.summary=missed.length?'待复习 · '+missed.map(q=>q.topic).join('、'):'本组全部答对，可隔天复测。';
 render();window.scrollTo(0,0)
}
function ask(text,yes,action){
 form('确认操作',`<p>${esc(text)}</p>`,action,yes)
}
async function cmd(str){
 let [act,arg]=str.split(':');
 if(act in pages||['date','prev','next','prevM','nextM','today','jump','retry'].includes(act)){
 if(quiz&&!quiz.answers&&act!=='book'&&!confirm('离开会清除本次未交卷的答案。继续离开？'))return;
 if(act!=='book')quiz=null;
 if(act in pages){view=act;if(view==='home')day=S.today;if(view==='report'&&arg)period=arg;if(view==='history')filter='all'}
 if(act==='date'||act==='jump')day=arg;
 if(act==='jump'){view='history';filter='all'}
 if(act==='today')day=S.today;
 if(act==='prev'||act==='next')day=delta(day,act==='prev'?-1:1);
 if(act==='prevM'||act==='nextM')day=delta(day.slice(0,8)+'01',act==='prevM'?-1:32).slice(0,8)+'01';
 if(day&&day<'1990-01-02')day='1990-01-02';if(day>'2099-12-31')day='2099-12-31';
 limit=40;await refresh();window.scrollTo(0,0);return
 }
 const e=arg&&[...S.events,...S.pending].find(x=>x.id===arg);
 switch(act){
 case 'new':return arg?editor(arg):choose();
 case 'edit':if(e)return editor(e.kind,e);break;
 case 'del':return ask('删除这条记录？','删除',async()=>{await api('delete',{id:arg});toast('记录已删除')});
 case 'sport':$('#editform').elements.title.value=arg;return;
 case 'method':$('#editform').elements.method.value=arg;return;
 case 'mins':{const m=$('#editform').elements.minutes;m.value=arg;m.dispatchEvent(new Event('input'));return}
 case 'toggle':await api('save',{...e,done:!e.done});break;
 case 'close':modal.close();return;
 case 'settings':return settings();
 case 'filter':filter=arg;limit=40;render();return;
 case 'more':limit+=40;render();return;
 case 'import':return importer();
 case 'md':return download(S.report.start+'-'+period+'.md',S.report.markdown,'text/markdown');
 case 'export':return download('研习录-'+S.today+'.json',JSON.stringify(await api('export',{}),null,2),'application/json');
 case 'unsure':return unsure();
 case 'copyQ':{const area=$('#helptext');area.select();try{await navigator.clipboard.writeText(area.value);$('[data-do="copyQ"]').textContent='已复制'}catch{$('#err').textContent='草稿已选中，请按 Ctrl+C 复制'}return}
 case 'stopNow':{
 const {id,...t}=S.timer;
 const seconds=Math.max(1,Math.floor((Date.now()-Date.parse(t.at+'+08:00'))/1000));
 if(seconds>86400)return editor(t.kind,{...t,minutes:1440},id);
 await api('save',{...t,minutes:seconds/60,timerId:id});
 day=S.today;toast('已保存 '+mins(seconds/60));break}
 case 'start':case 'five':case 'beginRest':
 await api('timer',{kind:act==='beginRest'?'rest':'focus',five:act==='five',method:arg});day=S.today;modal.close();break;
 case 'restTimer':return popup('开始休息',`<p>选择一种方式，回来后结束计时。</p><div class="pick">${['小睡','散步','发呆','闭目养神','听音乐','其他'].map(m=>btn('beginRest:'+m,m,'rest','outline')).join('')}</div>`);
 case 'finish':{let {id,...t}=S.timer;t.minutes=Math.min(1440,Math.max(.017,Math.round((Date.now()-Date.parse(t.at+'+08:00'))/60)/1000));return editor(t.kind,t,id)}
 case 'cancelTimer':return ask('放弃这轮计时，不生成记录？','放弃本轮',()=>api('timer',{cancel:true,id:S.timer.id}));
 case 'quiz':quiz={k:arg};render();return;
 case 'backQuiz':if(!quiz.answers&&!confirm('离开本次小测并清除未交卷的答案？'))return;quiz=null;render();return;
 case 'saveQuiz':{
 const list=banks[quiz.k],ans=quiz.answers.map((v,i)=>list[i].topic+' '+String.fromCharCode(65+v)+(v===list[i].correct?' ✓':' → '+String.fromCharCode(65+list[i].correct))).join('、');
 await api('save',{kind:'output',at:stamp(),subject:quiz.k,output:quiz.k+'基础自测 · '+quiz.score+'/'+list.length,correct:quiz.score,attempts:list.length,note:quiz.summary+'\n'+ans});
 quiz=null;view='history';filter='output';day=S.today;toast('自测结果已保存');break}
 }
 await refresh()
}
document.addEventListener('click',ev=>{let b=ev.target.closest('button[data-do]');if(!b||b.disabled)return;b.disabled=true;cmd(b.dataset.do).catch(e=>toast(e.message)).finally(()=>b.disabled=false)});
document.addEventListener('change',ev=>{if(ev.target.id==='picked'&&ev.target.value&&ev.target.validity.valid)cmd('date:'+ev.target.value)});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)poll()});
refresh();setInterval(clock,1000);setInterval(poll,5000);
