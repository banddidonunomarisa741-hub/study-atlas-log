/* Browser edition. Entries never leave localStorage. All dates use UTC+08:00. */
(() => {
  "use strict";
  const key = "sota-journal:v1";
  const kinds = ["focus", "rest", "sport", "check", "output", "plan", "decision", "note"];
  const scores = ["mood", "body", "energy"];
  const activities = ["focus", "rest", "sport"];
  const counters = ["outputs","attempts","correct","checks","plans","done","decisions",
    "focus_entries","rest_entries","sport_entries","sleep_days","screen_samples","intents","ignored"];
  const localStamp = () => new Date(Date.now() + 8 * 3600000).toISOString().slice(0,19);
  const dayOf = str => str.slice(0,10);
  const today = () => dayOf(localStamp());
  const millis = day => Date.parse(day+"T00:00:00Z");
  const shift = (day,n) => dayOf(new Date(millis(day)+n*86400000).toISOString());
  const uid = () => crypto.randomUUID().replaceAll("-","");
  const round = n => Math.round(n * 100) / 100;
  const present = x => x != null && x !== "";
  const sum = items => items.reduce((s,n)=>s+n,0);
  const mean = values => {
    const valid = values.filter(Number.isFinite);
    return valid.length ? round(sum(valid) / valid.length) : null;
  };
  const fail = message => { throw new Error(message); };
  const clock = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
  function validDay(value) {
    if (!/^(?:199\d|20\d\d)-\d\d-\d\d$/.test(value) ||
        !Number.isFinite(millis(value)) || shift(value,0)!==value)
      fail("请选择 1990 到 2099 年间的有效日期");
    return value;
  }
  function validStamp(value) {
    const str = String(value).replace(" ","T");
    validDay(dayOf(str));
    const full = str.length===16 ? str+":00" : str;
    if (full[10]!=="T" || !clock.test(full.slice(11,16)) || !/^:[0-5]\d$/.test(full.slice(16)))
      fail("请输入正确的北京时间");
    return full;
  }

  function read() {
    let raw;
    try { raw = localStorage.getItem(key); }
    catch { fail("浏览器未允许本地存储，请开启后再试"); }
    if (!raw) return {
      version:1, timer:null, entries:[],
      settings:{subject:"自主学习", focusTitle:"本轮学习", goal:"", exam:"", startDay:today(), remind:false}
    };
    try {
      const state = JSON.parse(raw);
      if (Array.isArray(state.entries) && state.settings && Number.isInteger(state.version)) return state;
    } catch {}
    fail("浏览器内的记录无法读取，已保留原文件");
  }
  function write(state) {
    state.version++;
    try { localStorage.setItem(key,JSON.stringify(state)); }
    catch { fail("本机存储受限或空间不足。本次未写入，请先导出备份"); }
  }
  function clean(data) {
    const kind = data.kind;
    if (!kinds.includes(kind)) fail("请选择有效的记录类型");
    const e = {kind, at:validStamp(data.at)};
    for (const k of ["title","note","subject","output","method","result","due","bed","wake","source","end"]) {
      if (!present(data[k])) continue;
      e[k] = String(data[k]).trim();
      if (e[k].length > (["note","output","result"].includes(k)?5000:240)) fail("内容过长，请分条记录");
    }
    if (e.due) validDay(e.due);
    if (e.end) e.end=validStamp(e.end);
    for (const k of ["bed","wake"]) if (e[k] && !clock.test(e[k])) fail("请检查入睡和起床时间");
    for (const k of ["approximate","done"]) if (data[k]===true) e[k]=true;
    for (const k of ["minutes","sleep","correct","attempts","before","after",...scores]) {
      if (!present(data[k])) continue;
      const n=Number(data[k]);
      const [lo,hi] = ({minutes:[.001,1440],sleep:[0,1440],correct:[0,10000],attempts:[1,10000]})[k] || [1,5];
      if (!Number.isFinite(n)||n<lo||n>hi||(k!=="minutes"&&!Number.isInteger(n))) fail("请核对时长、评分和题数");
      e[k] = k==="minutes" ? Math.round(n*10000)/10000 : n;
    }
    if (present(e.attempts)!==present(e.correct) || e.correct>e.attempts) fail("请检查闭卷做对题数和总题数");
    if (activities.includes(kind) && !e.minutes) fail("请填写分钟数");
    if (kind==="rest") e.title=e.method || "休息";
    if (kind==="output") e.title=e.output?.slice(0,90)||e.title;
    if (kind==="check") {
      if (![...scores,"sleep","note","bed","wake"].some(k=>present(e[k]))) fail("至少记录一项状态");
      e.title="身心记录";
    }
    if (!e.title) fail("请填写内容");
    return e;
  }

  // Split timed activities at midnight. Coalesce overlaps within each activity.
  function union(intervals) {
    let end=0, n=0;
    for (const [a,b] of [...intervals].sort((a,b)=>a[0]-b[0])) {
      n+=Math.max(0,b-Math.max(a,end));
      end=Math.max(end,b);
    }
    return n;
  }
  function summarize(entries, day, period) {
    const stamp=new Date(millis(day));
    let start=day, end=day;
    if (period==="week") {
      start=shift(day,-((stamp.getUTCDay()+6)%7));
      end=shift(start,6);
    } else if (period==="month") {
      start=day.slice(0,8)+"01";
      end=dayOf(new Date(Date.UTC(stamp.getUTCFullYear(),stamp.getUTCMonth()+1,0)).toISOString());
    } else if (period!=="day") fail("请选择日报、周报或月报");
    const bins=new Map();
    for (let date=start;date<=end;date=shift(date,1)) {
      const row={date, recorded:false, sleep:null, overlap:0, conflict:0,
        ...Object.fromEntries(counters.map(k=>[k,0]))};
      bins.set(date,{row,records:[],focus:[],rest:[],sport:[],checks:[]});
    }
    const previous=[];
    for (const e of entries) {
      const d=dayOf(e.at), bin=bins.get(d);
      if (d<start && e.kind==="decision" && e.due>=start && e.due<=end) previous.push(e);
      if (d<shift(start,-1)||d>end) continue;
      if (activities.includes(e.kind)&&!e.approximate) {
        const t=(Date.parse(e.at+"Z")-millis(d))/60000;
        if (bin) bin[e.kind].push([t,Math.min(1440,t+e.minutes)]);
        const next=bins.get(shift(d,1));
        if (t+e.minutes>1440 && next) next[e.kind].push([0,t+e.minutes-1440]);
      }
      if (bin) bin.records.push(e);
    }
    const inbox=[], recovery=Object.create(null);
    for (const bin of bins.values()) {
      const {row,records,checks}=bin;
      for (const kind of activities) {
        const spans=bin[kind];
        row[kind]=union(spans);
        row[kind+"_entries"]=spans.length;
        row.overlap+=sum(spans.map(([a,b])=>b-a))-row[kind];
      }
      row.conflict=round(Math.max(0,row.focus+row.rest-union([...bin.focus,...bin.rest])));
      row.overlap=round(row.overlap);
      row.recorded=activities.some(k=>bin[k].length);
      for (const e of records) {
        if (activities.includes(e.kind) && e.approximate) {
          if (bin[e.kind].length) { row.ignored++; continue; }
          row[e.kind]+=e.minutes;
          row[e.kind+"_entries"]++;
        }
        inbox.push(e);
        row.recorded=true;
        switch (e.kind) {
          case "focus": case "output":
            if (e.output || e.kind==="output") row.outputs++;
            row.correct+=e.correct||0;
            row.attempts+=e.attempts||0;
            break;
          case "rest": {
            const name=e.method||e.title||"未分方式";
            const r=recovery[name]??={count:0,minutes:0,paired:0,delta:0};
            r.count++; r.minutes+=e.minutes;
            if (e.before&&e.after) { r.paired++; r.delta+=e.after-e.before; }
            break;
          }
          case "check":
            checks.push(e); row.checks++;
            if (present(e.sleep)) { row.sleep_days=1; row.sleep=e.sleep; }
            break;
          case "plan":
            row.plans++; if(e.done) row.done++;
            break;
          case "decision": row.decisions++; break;
        }
      }
      for (const k of activities) row[k]=round(row[k]);
      for (const k of scores) row[k]=mean(checks.map(e=>e[k]));
    }
    for (const r of Object.values(recovery)) {
      r.minutes=round(r.minutes); r.delta=r.paired?round(r.delta/r.paired):null;
    }
    const days=[...bins.values()].map(bin=>bin.row), total={};
    for (const k of [...counters,...activities,"overlap","conflict","recorded"])
      total[k]=round(sum(days.map(r=>Number(r[k]))));
    for (const k of [...scores,"sleep"]) total[k]=mean(days.map(r=>r[k]));
    const report={start,end,days,total,recovery};
    report.markdown=markdown(report,period,inbox,previous);
    return report;
  }

  function markdown(report,period,inbox,previous) {
    const {start,end,total:t,days,recovery}=report;
    const fmt=x=>x??"—";
    const esc=x=>String(x??"").replace(/\s+/g," ").replace(/[&<>|[\]!*_\x60\\~#^$%=]/g,c=>"&#"+c.charCodeAt(0)+";");
    const label=({day:"日报",week:"周报",month:"月报"})[period];
    const when=e=>[period==="day"?"":e.at.slice(5,10),e.approximate?"时刻未知":e.at.slice(11,16)].filter(Boolean).join(" ");
    const closed=r=>r.attempts?r.correct+"/"+r.attempts:"—";
    const duration=(r,k)=>r[k+"_entries"]?r[k]:"—";
    const lines=["# 学习"+label+" · "+start+(start===end?"":" 至 "+end),"","> 北京时间"];
    if(!t.recorded&&!previous.length) return [...lines,"","这个时段没有记录。",""].join("\n");
    const results=[t.outputs?"已记产出 "+t.outputs+" 条":"",t.attempts?"闭卷 "+closed(t):"",
      t.plans?"计划完成 "+t.done+"/"+t.plans+" 项":""].filter(Boolean);
    if(results.length) lines.push("","## 学习产出","",results.join(" · "),"");
    for (const e of inbox.filter(e=>["output","focus"].includes(e.kind)&&(e.output||e.kind==="output"||e.attempts))) {
      lines.push("- "+[when(e),esc(e.subject),esc(e.output||e.title),e.attempts?"闭卷 "+closed(e):""].filter(Boolean).join(" · "));
    }
    const times=activities.filter(k=>t[k+"_entries"]).map(k=>({focus:"专注",rest:"休息",sport:"运动"})[k]+" "+t[k]+" 分");
    if(t.sleep_days) times.push("夜睡 "+t.sleep+" 分"+(t.sleep_days>1?"（"+t.sleep_days+" 晚均值）":""));
    const ratings=scores.filter(k=>present(t[k])).map(k=>({mood:"心情",body:"身体",energy:"精力"})[k]+" "+t[k]);
    if(times.length||ratings.length) lines.push("","## 时间与状态","");
    if(times.length) lines.push(times.join(" · "));
    if(ratings.length) lines.push("",ratings.join(" · ")+"（1–5 分）");
    if (period!=="day"&&t.recorded) {
      lines.push("","| 日期 | 产出 | 闭卷对/做 | 专注分 | 休息分 | 运动分 | 夜睡分 | 心情 | 身体 | 精力 |",
        "|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|");
      for (const r of days.filter(r=>r.recorded)) {
        lines.push("| "+[r.date.slice(5),r.outputs||"—",closed(r),duration(r,"focus"),duration(r,"rest"),duration(r,"sport"),
          fmt(r.sleep),fmt(r.mood),fmt(r.body),fmt(r.energy)].join(" | ")+" |");
      }
    }
    if (t.rest_entries&&Object.keys(recovery).length) {
      lines.push("","### 休息前后的精力","","| 休息方式 | 记录数 | 原记分钟 | 前后都打分 | 平均变化 |","|---|---:|---:|---:|---:|");
      for(const [name,r] of Object.entries(recovery))
        lines.push("| "+[esc(name),r.count,r.minutes,r.paired,r.delta>0?"+"+r.delta:fmt(r.delta)].join(" | ")+" |");
    }
    if(period==="day"&&inbox.length) {
      lines.push("","## 当天记录","");
      for(const e of inbox) {
        const details=[when(e), e.kind==="plan"?(e.done?"已完成":"待完成"):e.kind==="sport"?"运动":"",
          esc(e.subject),esc(e.title),e.minutes?e.minutes+" 分":"",esc(e.note)];
        for(const [k,name] of [["bed","入睡"],["wake","起床"],["mood","心情"],["body","身体"],["energy","精力"]])
          if(present(e[k])) details.push(name+" "+esc(e[k]));
        lines.push("- "+details.filter(Boolean).join(" · "));
      }
    }
    const reviews=[...previous,...inbox.filter(e=>e.kind==="decision")];
    if (reviews.length) {
      lines.push("","## 决策复查","");
      for(const e of reviews) lines.push("- "+[dayOf(e.at),esc(e.title),esc(e.note),e.due?e.due+" 复看":"",
        e.result?"结果 "+esc(e.result):"待验证"].filter(Boolean).join(" · "));
    }
    if(t.overlap||t.conflict||t.ignored) {
      lines.push("","## 数据说明","");
      if(t.overlap) lines.push("- 相同时段的同类记录已合并，共扣除 "+t.overlap+" 分钟。");
      if(t.conflict) lines.push("- 专注与休息有 "+t.conflict+" 分钟交叉。");
      if(t.ignored) lines.push("- 同日已有同类明细，跳过 "+t.ignored+" 条无时刻的汇总。");
    }
    return lines.join("\n")+"\n";
  }

  function state(s,data) {
    const day=validDay(data.day||today());
    const all=[...s.entries].sort((a,b)=>a.at.localeCompare(b.at));
    const dates=[...new Set(all.map(e=>dayOf(e.at)))];
    const report=summarize(all,day,data.period||"day");
    const pending=all.filter(e=>e.kind==="decision"&&e.due&&e.due<=today()&&!e.result);
    return {today:today(),version:s.version,settings:s.settings,timer:s.timer,
      events:all.filter(e=>dayOf(e.at)===day),notes:[],screen:[],guard:{},report,
      daily:report.days.find(row=>row.date===day),dates,pending,report_error:"",
      stats:{count:all.length,first:dates[0]||"",last:dates.at(-1)||""}};
  }

  function parseCSV(text) {
    const lines=[];
    const sep=text.split(/\r?\n/,1)[0].includes("\t")?"\t":",";
    let row=[],field="",quoted=false;
    for(let i=0;i<text.length;i++) {
      const c=text[i];
      if(c==='"' && quoted && text[i+1]==='"') {field+='"';i++;}
      else if(c==='"' && (quoted||!field)) quoted=!quoted;
      else if(!quoted&&(c===sep||c==="\r"||c==="\n")) {
        row.push(field.trim()); field="";
        if(row.length>96) fail("CSV 超过 96 列，请拆分");
        if(c!==sep) {
          if(row.some(Boolean)) lines.push(row);
          if(lines.length>12000) fail("CSV 超过 12000 行，请拆分");
          row=[];
          if(c==="\r" && text[i+1]==="\n") i++;
        }
      } else field+=c;
    }
    if(quoted) fail("CSV 引号未闭合");
    row.push(field.trim());
    if(row.some(Boolean)) lines.push(row);
    const headers=lines.shift()||[];
    const col=(...names)=>headers.findIndex(h=>names.includes(h));
    const index={
      day:col("日期","date"),at:col("开始时间","开始","at"),minutes:col("分钟","时长(分钟)","专注时长(分钟)","minutes"),
      kind:col("类型","kind"),title:col("任务","任务名称","待办名称","title"),
      subject:col("科目","subject"),method:col("休息方式","method"),note:col("心得","备注","总结","note"),
      output:col("产出","学习产出","output")
    };
    if(index.minutes===-1||(index.day===-1&&index.at===-1)) fail("请使用模板列，至少提供日期和分钟");
    return lines.map(r=>{
      const e=Object.fromEntries(Object.entries(index).map(([name,i])=>[name,r[i]||""]));
      e.kind=e.kind|| (e.method?"休息":"专注");
      if(["休息","rest"].includes(e.kind)) e.kind="rest";
      else if(["专注","focus"].includes(e.kind)) e.kind="focus";
      else if(["运动","体育运动","sport"].includes(e.kind)) e.kind="sport";
      else return null;
      if(e.kind==="focus"&&e.method) return null;
      if(e.kind==="rest"&&!e.method) e.method=e.title||"休息";
      e.title=e.title||e.method||(e.kind==="sport"?"运动":"专注");
      if(!e.at) {e.at=e.day+"T00:00";e.approximate=true;}
      else if(/^\d{1,2}:\d\d(:\d\d)?$/.test(e.at)) e.at=e.day+"T"+(e.at[1]===":"?"0":"")+e.at;
      else if(e.day&&e.day!==dayOf(e.at)) return null;
      e.source="文件导入";
      return e;
    });
  }

  function importFile(s,data) {
    const {name,raw,apply}=data;
    if(typeof raw!=="string"||raw.length>6990510) fail("请使用不超过 5 MiB 的 JSON 或 CSV");
    let bytes, text;
    try {bytes=Uint8Array.from(atob(raw),c=>c.charCodeAt(0));}
    catch {fail("文件数据不完整，请重新选择");}
    if(bytes.length>5242880) fail("请使用不超过 5 MiB 的文件");
    try {text=new TextDecoder("utf-8",{fatal:true}).decode(bytes);}
    catch {try {text=new TextDecoder("gb18030",{fatal:true}).decode(bytes);}
      catch {fail("请另存为 UTF-8 格式");}}
    const backup=/\.json$/i.test(name);
    let incoming;
    if (backup) {
      try {incoming=JSON.parse(text).entries;} catch {}
      if (!Array.isArray(incoming)) fail("请选择从研习录导出的 JSON 备份");
    } else if(/\.(csv|tsv)$/i.test(name)) incoming=parseCSV(text);
    else fail("网页版支持研习录 JSON 及模板 CSV、TSV");
    const ids=new Set(s.entries.map(e=>e.id)), good=[], warnings=[];
    const sig=e=>JSON.stringify([e.kind,e.at,e.title,e.minutes]);
    const known=new Set(s.entries.filter(e=>activities.includes(e.kind)).map(sig));
    let skipped=0, duplicate=0;
    for (const item of incoming) {
      let e;
      try {e=clean(item);} catch {skipped++;continue;}
      const id=backup && typeof item.id==="string" && /^[a-zA-Z0-9_-]{1,80}$/.test(item.id) ? item.id : uid();
      if(ids.has(id)||(!backup&&known.has(sig(e)))) {duplicate++;continue;}
      ids.add(id); known.add(sig(e));
      good.push({...e,id});
    }
    if(skipped) warnings.push("已跳过格式无效或不支持的记录 "+skipped+" 条。");
    if(good.some(e=>e.approximate)) warnings.push("没有时刻的记录按日汇总，00:00 为占位。");
    if(apply===true && good.length) {s.entries=s.entries.concat(good);write(s);}
    const dates=good.map(e=>dayOf(e.at)).sort();
    return {count:good.length,sample:good.slice(0,4),duplicate,warnings,skipped,
      first:dates[0]||null,last:dates.at(-1)||null};
  }

  function dispatch(path,data) {
    const s=read();
    switch (path) {
      case "ping": return {version:s.version,today:today(),app:"SOTA-Journal"};
      case "state": return state(s,data);
      case "export": return {format:"sota-1",created:localStamp(),entries:s.entries};
      case "import": return importFile(s,data);
      case "settings": {
        const p=s.settings;
        if (typeof data.remind==="boolean") p.remind=data.remind;
        for (const k of ["goal","subject","focusTitle","exam"]) {
          if (typeof data[k]==="string") p[k]=data[k].trim().slice(0,200);
        }
        if (p.exam) validDay(p.exam);
        if (!p.subject||!p.focusTitle) fail("请填写科目和任务名称");
        write(s);
        return p;
      }
      case "timer": {
        if (data.cancel) {
          if (!s.timer||s.timer.id!==data.id) fail("计时状态已变化，请刷新");
          s.timer=null;
        } else {
          if(s.timer) fail("已有一轮正在计时");
          s.timer={kind:data.kind==="rest"?"rest":"focus",at:localStamp(),id:uid(),
            title:s.settings.focusTitle,subject:s.settings.subject,method:String(data.method||"小睡").slice(0,32)};
          if(data.kind==="focus"&&data.five===true) s.timer.five=true;
        }
        write(s);
        return {timer:s.timer};
      }
      case "delete": case "save": {
        const index=s.entries.findIndex(e=>e.id===data.id);
        if ((data.id||path==="delete")&&index===-1) fail("原记录不存在，请刷新");
        if (path==="delete") s.entries.splice(index,1);
        else {
          const e=clean(data);
          if (data.timerId) {
            if (!s.timer||data.timerId!==s.timer.id) fail("本轮已结束，请刷新页面");
            s.timer=null;
          }
          if(index===-1) s.entries.push({...e,id:uid()});
          else s.entries[index]={...e,id:data.id};
        }
        write(s);
        return {ok:true};
      }
      default: fail("网页版不支持此操作");
    }
  }
  globalThis.webApi=async function(path,data={}) {
    const run=async()=>dispatch(path,data);
    if (globalThis.navigator?.locks?.request && !["ping","state","export"].includes(path)) {
      return navigator.locks.request(key,async()=>{
        // Finish a browser task while holding the lock so storage notifications
        // from the preceding tab can be delivered before reading the snapshot.
        await new Promise(resolve=>{
          const channel=new MessageChannel();
          channel.port1.onmessage=()=>{
            channel.port1.close();
            channel.port2.close();
            resolve();
          };
          channel.port2.postMessage(0);
        });
        return run();
      });
    }
    return run();
  };
})();
