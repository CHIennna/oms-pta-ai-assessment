'use strict';
const crypto=require('node:crypto');
const path=require('node:path');
const {validKey}=require('../../client/core/guest-mode');
function createGuestAccess(options={}){
  const dataDir=options.dataDir||process.env.OMS_AUTH_DATA_DIR||path.resolve(__dirname,'../../../..','fzupta-runtime','auth-data');
  function send(res,status,data){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data));}
  function authorize(req,res){
    if(!['GET','HEAD'].includes(req.method)){
      const origin=req.headers.origin,host=req.headers.host;
      let sameOrigin=!origin;try{sameOrigin=!!origin&&new URL(origin).host===host||!origin;}catch{}
      if(!sameOrigin||req.headers['x-oms-request']!=='1'){send(res,403,{message:'请求来源无效，请刷新页面重试。'});return null;}
    }
    const cookie=String(req.headers.cookie||'').match(/(?:^|;\s*)oms_guest=([^;]+)/)?.[1];
    const supplied=req.headers['x-oms-guest'];
    if(supplied!==undefined&&!validKey(supplied)){send(res,400,{message:'访客记录标识无效，请刷新页面。'});return null;}
    const key=supplied||(validKey(cookie)?cookie:crypto.randomUUID());
    if(cookie!==key)res.setHeader('Set-Cookie',`oms_guest=${key}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${process.env.RENDER?'; Secure':''}`);
    return {user:{id:'guest:'+key,username:'guest',nickname:'访客',guest:true}};
  }
  return {ready:Promise.resolve(),available:true,dataDir,storageKind:'guest',authorize,
    async handle(req,res,url){if(!url.pathname.startsWith('/api/auth/'))return false;
      if(req.method==='GET'&&url.pathname==='/api/auth/session'){const current=authorize(req,res);if(current)send(res,200,{available:true,authenticated:true,registrationEnabled:false,user:current.user});}
      else send(res,410,{message:'本站已取消账号登录，请使用访客模式及本机个人设置。'});return true;
    }};
}
module.exports={createGuestAccess};
