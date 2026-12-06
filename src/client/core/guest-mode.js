'use strict';
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.OMS_GUEST=api.create(root.localStorage,()=>root.crypto.randomUUID());})(typeof globalThis==='object'?globalThis:this,()=>{
  const validKey=value=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
  function create(storage,uuid){
    const key='oms-pta-guest-profile-v1';let profile;
    try{profile=JSON.parse(storage.getItem(key)||'null');}catch{}
    if(!validKey(profile?.key))profile={key:uuid(),username:'guest',nickname:'访客',userId:'访客',avatar:'',email:'',phone:''};
    const save=()=>{try{storage.setItem(key,JSON.stringify(profile));}catch{}};save();
    const session=()=>({available:true,authenticated:true,registrationEnabled:false,user:{...profile,id:'guest:'+profile.key,guest:true}});
    return {get key(){return profile.key;},session,update(values){
      for(const field of ['username','nickname','userId','avatar','email','phone'])if(typeof values?.[field]==='string')profile[field]=values[field].trim().slice(0,field==='avatar'?1500000:120);
      profile.username=profile.username||'guest';profile.nickname=profile.nickname||'访客';save();return session();
    },settings(version){try{return JSON.parse(storage.getItem('oms-pta-custom-settings-v1')||'{}')[version]||{};}catch{return{};}},
    saveSettings(config){const all=JSON.parse(storage.getItem('oms-pta-custom-settings-v1')||'{}');all[config.examVersion]={...config,customized:true};storage.setItem('oms-pta-custom-settings-v1',JSON.stringify(all));}
    };
  }
  return {create,validKey};
});
