'use strict';
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.OMS_PROGRESS_ANALYSIS=api;})(typeof globalThis==='object'?globalThis:this,()=>{
  const DAY=86400000;
  const dateKey=time=>new Date(time+8*3600000).toISOString().slice(0,10);
  const escaped=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const accepted=value=>['accepted','Accepted','答案正确'].includes(value);
  const ratings=['入门','普及-','普及','普及+/提高-','提高','提高+/省选-','省选/NOI-','NOI/NOI+/CTS','待定'];
  function analyze(payload={},exams=[],now=Date.now()){
    const catalogue=new Map(),aliases=new Map();
    for(const exam of exams.filter(Boolean)){
      (exam.questions||[]).forEach((q,index)=>{
        const id=String(q.id);aliases.set(`${exam.examVersion}:${id}`,id);
        if(!catalogue.has(id))catalogue.set(id,{...q,id,examVersion:exam.examVersion,index});
      });
      for(const q of exam.questions||[])for(const alias of q.legacyIds||[]){const key=`${exam.examVersion}:${alias}`;if(!aliases.has(key))aliases.set(key,String(q.id));}
    }
    const problems=new Map(),records=[],seen=new Set();
    const problem=(version,raw)=>{
      const id=aliases.get(`${version}:${raw}`)||String(raw),meta=catalogue.get(id);
      if(meta?.judgeable===false)return null;
      if(!problems.has(id))problems.set(id,{id,meta,solved:false,attempts:0,lastAt:0});
      return problems.get(id);
    };
    for(const [version,data]of Object.entries(payload.exams||{})){
      if(!data||typeof data!=='object')continue;
      for(const id of new Set([...Object.keys(data.statuses||{}),...Object.keys(data.scores||{})])){
        const p=problem(version,id);if(p&&accepted(data.statuses?.[id]))p.solved=true;
      }
      for(const record of Array.isArray(data.submissions)?data.submissions:[]){
        if(!record?.problemId)continue;
        const key=record.id?String(record.id):JSON.stringify([version,record.problemId,record.createdAt,record.verdict,record.score,record.language]);
        if(seen.has(key))continue;seen.add(key);
        const p=problem(version,record.problemId);if(!p)continue;
        const solved=accepted(record.status)||accepted(record.verdict);
        const time=Date.parse(record.createdAt),validTime=Number.isFinite(time)&&time<=now;
        p.solved=p.solved||solved;p.attempts++;
        if(validTime)p.lastAt=Math.max(p.lastAt,time);
        records.push({solved,time:validTime?time:null});
      }
    }
    const days=Array.from({length:14},(_,i)=>({date:dateKey(now-(13-i)*DAY),submissions:0,accepted:0}));
    const byDay=new Map(days.map(d=>[d.date,d]));
    for(const r of records)if(r.time!==null){const d=byDay.get(dateKey(r.time));if(d){d.submissions++;if(r.solved)d.accepted++;}}
    const distribution=new Map();
    for(const p of problems.values()){
      const rating=p.meta?.difficulty||p.meta?.difficultyEstimate||'待定';
      if(!distribution.has(rating))distribution.set(rating,{rating,attempted:0,solved:0});
      const item=distribution.get(rating);item.attempted++;if(p.solved)item.solved++;
    }
    const attempted=problems.size,solved=[...problems.values()].filter(p=>p.solved).length;
    const backlog=[...problems.values()].filter(p=>!p.solved).sort((a,b)=>b.lastAt-a.lastAt||b.attempts-a.attempts).slice(0,5)
      .map(p=>({id:p.id,name:p.meta?.name||`题目 ${p.id}`,attempts:p.attempts,examVersion:p.meta?.examVersion,index:p.meta?.index}));
    return {attempted,solved,completion:attempted?Math.round(solved/attempted*100):0,submissions:records.length,
      submissionRate:records.length?Math.round(records.filter(r=>r.solved).length/records.length*100):0,
      days,activeDays:days.filter(d=>d.submissions>0).length,recentSubmissions:days.reduce((s,d)=>s+d.submissions,0),
      distribution:[...distribution.values()].sort((a,b)=>ratings.indexOf(a.rating)-ratings.indexOf(b.rating)),backlog};
  }
  function render(model){
    const maximum=Math.max(1,...model.days.map(d=>d.submissions));
    const metric=(label,value,note)=>`<div class="progress-metric"><span>${label}</span><strong>${value}</strong><small>${note}</small></div>`;
    const empty=model.attempted===0?'<p class="progress-empty">还没有已同步的提交记录。完成一次正式提交后，可在这里查看进展。</p>':'';
    return `<div class="progress-toolbar"><h3>进展分析</h3><button type="button" data-progress-refresh>刷新记录</button></div>${empty}<div class="progress-metrics">${metric('通过题数',model.solved,`共尝试 ${model.attempted} 题`)}${metric('题目完成率',model.completion+'%','通过题数 / 尝试题数')}${metric('已保存提交',model.submissions,`通过提交占 ${model.submissionRate}%`)}${metric('近14天练习天数',model.activeDays,`共提交 ${model.recentSubmissions} 次`)}</div><section class="progress-section"><h4>近14天提交趋势</h4><p class="progress-caption">蓝色为提交总数，绿色为其中通过的提交。日期按北京时间统计。</p><div class="progress-trend" role="list" aria-label="近14天每日提交统计">${model.days.map(d=>`<div class="progress-day" role="listitem" aria-label="${d.date}，提交${d.submissions}次，通过${d.accepted}次" title="${d.date}：提交 ${d.submissions}，通过 ${d.accepted}"><span>${d.submissions}</span><div class="progress-track"><i style="height:${d.submissions/maximum*100}%"></i><b style="height:${d.accepted/maximum*100}%"></b></div><small>${d.date.slice(5).replace('-','/')}</small></div>`).join('')}</div></section><section class="progress-section"><h4>难度分布</h4>${model.distribution.length?`<table class="progress-table"><thead><tr><th>难度</th><th>尝试</th><th>通过</th><th>完成率</th></tr></thead><tbody>${model.distribution.map(d=>`<tr><th>${escaped(d.rating)}</th><td>${d.attempted}</td><td>${d.solved}</td><td>${Math.round(d.solved/d.attempted*100)}%</td></tr>`).join('')}</tbody></table>`:'<p class="progress-caption">提交题目后生成难度分布。</p>'}</section><section class="progress-section"><h4>继续攻克</h4>${model.backlog.length?`<ul class="progress-backlog">${model.backlog.map(p=>`<li><span><b>${escaped(p.id)} ${escaped(p.name)}</b><small>已保存 ${p.attempts} 次提交</small></span>${p.examVersion&&/^\d+$/.test(p.id)?`<button type="button" data-progress-exam="${escaped(p.examVersion)}" data-progress-index="${p.index}">继续作答</button>`:'<small>历史题目</small>'}</li>`).join('')}</ul>`:`<p class="progress-caption">${model.attempted?'已尝试的题目均已通过，可以继续挑战新题。':'提交记录会帮助你找到下一道要攻克的题目。'}</p>`}</section><p class="progress-caption progress-footnote">通过与尝试题数按题号去重，同题跨作业合并。提交及趋势按已保存记录统计，每场最多保留500条。历史通过记录不会因测试点更新自动重评。</p>`;
  }
  function createLoader({request,user,exams,paint,now=Date.now}){
    let revision=0;
    return {
      clear(){revision++;paint({phase:'closed'});},
      async load(){
        const turn=++revision,owner=user();
        if(!owner){paint({phase:'signedOut'});return;}
        paint({phase:'loading'});
        try{
          const payload=await request('/api/progress');
          if(turn!==revision||user()!==owner)return;
          if(payload.available===false)throw Error('unavailable');
          paint({phase:'ready',model:analyze(payload,exams(),now())});
        }catch{
          if(turn===revision&&user()===owner)paint({phase:'error'});
        }
      }
    };
  }
  return {analyze,render,createLoader,dateKey};
});
