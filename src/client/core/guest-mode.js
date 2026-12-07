'use strict';
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.OMS_GUEST=api.create(root.localStorage,()=>root.crypto.randomUUID());})(typeof globalThis==='object'?globalThis:this,()=>{
  const validKey=value=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
  function create(storage,uuid){
    const key='oms-pta-guest-profile-v1';let profile;
    try{profile=JSON.parse(storage.getItem(key)||'null');}catch{}
    if(!validKey(profile?.key))profile={key:uuid(),username:'guest',nickname:'访客',userId:'访客',avatar:'',email:'',phone:''};
    const save=()=>{try{storage.setItem(key,JSON.stringify(profile));}catch{}};save();
    const session=()=>({available:true,authenticated:true,registrationEnabled:false,user:{...profile,id:'guest:'+profile.key,guest:true}});
    const progressKey=()=>`oms-pta-guest-progress-${profile.key}`;
    const readProgress=()=>{const value=JSON.parse(storage.getItem(progressKey())||'{"exams":{},"schedules":{}}');return {exams:value.exams||{},schedules:value.schedules||{}};};
    const writeProgress=value=>storage.setItem(progressKey(),JSON.stringify(value));
    return {get key(){return profile.key;},session,update(values){
      for(const field of ['username','nickname','userId','avatar','email','phone'])if(typeof values?.[field]==='string')profile[field]=values[field].trim().slice(0,field==='avatar'?1500000:120);
      profile.username=profile.username||'guest';profile.nickname=profile.nickname||'访客';save();return session();
    },settings(version,source){try{const saved=JSON.parse(storage.getItem('oms-pta-custom-settings-v1')||'{}')[version]||{};if(source&&source.revision!==saved.revision&&(source.revision||saved.revision)){const {questions,totalScore,revision,...display}=saved;return display;}return saved;}catch{return{};}},
    saveSettings(config){const all=JSON.parse(storage.getItem('oms-pta-custom-settings-v1')||'{}');all[config.examVersion]={...config,customized:true};storage.setItem('oms-pta-custom-settings-v1',JSON.stringify(all));},
    progress(){return {available:true,exams:readProgress().exams};},
    draft(payload){const value=readProgress(),exam=value.exams[payload.examVersion]||(value.exams[payload.examVersion]={}),drafts=exam.drafts||(exam.drafts={});
      const previous=drafts[payload.problemId],stamp=Number(payload.updatedAt)||Math.max(Date.now(),Number(previous?.updatedAt||0)+1);
      if(!previous||stamp>=Number(previous.updatedAt))drafts[payload.problemId]={code:payload.code,updatedAt:stamp,language:payload.language};
      writeProgress(value);return {saved:true,draft:drafts[payload.problemId]};},
    schedules(){return {schedules:readProgress().schedules};},
    schedule(version,startAt,duration){const start=Date.parse(startAt);if(!Number.isFinite(start)||!Number.isFinite(Number(duration))||duration<=0)throw Error('请选择有效的开考时间。');const value=readProgress(),schedule={startAt:new Date(start).toISOString(),endAt:new Date(start+Number(duration)*60000).toISOString()};value.schedules[version]=schedule;writeProgress(value);return {schedule};},
    record(version,id,result,scoring){const value=readProgress(),exam=value.exams[version]||(value.exams[version]={});
      const submission=result.submission||{id:uuid(),examVersion:version,problemId:id,createdAt:new Date().toISOString(),verdict:result.verdict,status:scoring.status,score:scoring.score,maxScore:scoring.maxScore,passedTests:result.passedTests,totalTests:result.totalTests,message:result.message,compilerOutput:String(result.compilerOutput||'').slice(0,12000),testCases:(result.testCases||[]).map(t=>({index:t.index,verdict:t.verdict,timeMs:t.timeMs,memoryKb:t.memoryKb}))};
      exam.scores={...exam.scores,[id]:Math.max(Number(exam.scores?.[id])||0,scoring.score)};exam.statuses={...exam.statuses,[id]:scoring.maxScore>0&&exam.scores[id]>=scoring.maxScore?'accepted':exam.scores[id]>0?'partial':'wrong'};
      exam.submissions=[submission,...(exam.submissions||[]).filter(item=>item.id!==submission.id)].slice(0,500);writeProgress(value);
      return {...result,scoring,submission,progress:exam,progressSaved:true,progressStorage:'browser'};
    },
    merge(remote){if(remote.available===false)return;const value=readProgress();for(const [version,incoming]of Object.entries(remote.exams||{})){
      const own=value.exams[version]||{},scores={...incoming.scores,...own.scores},statuses={...incoming.statuses,...own.statuses};
      for(const [id,score]of Object.entries(incoming.scores||{}))scores[id]=Math.max(Number(scores[id])||0,Number(score)||0);
      for(const [id,status]of Object.entries(incoming.statuses||{}))if(status==='accepted')statuses[id]=status;
      const records=new Map([...(incoming.submissions||[]),...(own.submissions||[])].map(item=>[item.id,item]));
      const drafts={...incoming.drafts,...own.drafts};for(const [id,draft]of Object.entries(incoming.drafts||{}))if(Number(draft.updatedAt)>Number(drafts[id]?.updatedAt||0))drafts[id]=draft;
      value.exams[version]={...incoming,...own,scores,statuses,drafts,submissions:[...records.values()].sort((a,b)=>Date.parse(b.createdAt)-Date.parse(a.createdAt)).slice(0,500)};
    }writeProgress(value);}
    };
  }
  return {create,validKey};
});
