/* AI Creator OS - accounts and sync.
   Local storage stays the working copy (works offline). When signed in, items are
   pushed to the account and pulled back, so another device shows the same library.
   Conflict rule: the newest edit wins (last write wins by its `updated` time). */
window.COS_SYNC=(function(){
  var URLB="https://chnmliptuefemqfkdvsc.supabase.co";
  var KEY="sb_publishable_juy_iBM34g0d5w2aV8A2Jg_lar_6zVF";
  var SKEY="cos_session";
  function applyNS(){try{var x=session();if(window.COS_LIB&&COS_LIB.setNS)COS_LIB.setNS(x&&x.user_id?x.user_id:"")}catch(e){}}
  function session(){try{return JSON.parse(localStorage.getItem(SKEY)||"null")}catch(e){return null}}
  function setSession(s){try{s?localStorage.setItem(SKEY,JSON.stringify(s)):localStorage.removeItem(SKEY)}catch(e){}}
  function saveSession(j){
    var s={access_token:j.access_token,refresh_token:j.refresh_token,
      expires_at:(j.expires_at||0)*1000||(Date.now()+(j.expires_in||3600)*1000),
      email:(j.user&&j.user.email)||"",user_id:(j.user&&j.user.id)||""};
    setSession(s);applyNS();return s;
  }
  function api(path,opt){
    opt=opt||{};var s=session();
    var h=Object.assign({"apikey":KEY},opt.headers||{});
    if(s&&s.access_token)h["Authorization"]="Bearer "+s.access_token;
    if(opt.body&&!h["Content-Type"])h["Content-Type"]="application/json";
    return fetch(URLB+path,{method:opt.method||"GET",headers:h,body:opt.body}).then(function(r){
      return r.text().then(function(t){
        var j=null;try{j=t?JSON.parse(t):null}catch(e){}
        if(r.status===401&&s&&s.refresh_token&&!opt._retry){
          return refresh().then(function(ok){
            if(!ok)throw new Error("signed-out");
            return api(path,Object.assign({},opt,{_retry:1}));
          });
        }
        if(!r.ok)throw new Error((j&&(j.message||j.msg||j.error_description||j.error))||("http "+r.status));
        return j;
      });
    });
  }
  function refresh(){
    var s=session();if(!s||!s.refresh_token)return Promise.resolve(false);
    return fetch(URLB+"/auth/v1/token?grant_type=refresh_token",{method:"POST",
      headers:{"apikey":KEY,"Content-Type":"application/json"},
      body:JSON.stringify({refresh_token:s.refresh_token})}).then(function(r){
        return r.ok?r.json().then(function(j){saveSession(j);return true}):(setSession(null),false);
      }).catch(function(){return false});
  }
  function signUp(email,pass){return fetch(URLB+"/auth/v1/signup",{method:"POST",
    headers:{"apikey":KEY,"Content-Type":"application/json"},
    body:JSON.stringify({email:email,password:pass})}).then(function(r){
      return r.json().then(function(j){
        if(!r.ok)throw new Error(j.msg||j.message||j.error_description||"signup failed");
        if(!j.access_token)throw new Error("check-email");
        return saveSession(j);
      });
    })}
  function signIn(email,pass){return fetch(URLB+"/auth/v1/token?grant_type=password",{method:"POST",
    headers:{"apikey":KEY,"Content-Type":"application/json"},
    body:JSON.stringify({email:email,password:pass})}).then(function(r){
      return r.json().then(function(j){
        if(!r.ok)throw new Error(j.error_description||j.msg||"sign-in failed");
        return saveSession(j);
      });
    })}
  function signOut(){var s=session();setSession(null);applyNS();
    if(s&&s.access_token)return api("/auth/v1/logout",{method:"POST"}).catch(function(){});
    return Promise.resolve()}

  function ext(m){m=(m||"").toLowerCase();
    return m.indexOf("mp4")>=0?"mp4":m.indexOf("webm")>=0?"webm":m.indexOf("jpeg")>=0?"jpg":
      m.indexOf("png")>=0?"png":(m.split("/").pop()||"bin")}
  function upload(path,blob,type){
    var s=session();if(!s)return Promise.reject(new Error("signed-out"));
    return fetch(URLB+"/storage/v1/object/"+path,{method:"POST",
      headers:{"apikey":KEY,"Authorization":"Bearer "+s.access_token,
        "Content-Type":type||"application/octet-stream","x-upsert":"true"},
      body:blob}).then(function(r){
        if(!r.ok)return r.text().then(function(t){throw new Error("upload "+r.status+" "+t.slice(0,80))});
        return path;
      })}
  function signedUrl(path){
    if(!/^cos-files\//.test(path))path="cos-files/"+path;
    return api("/storage/v1/object/sign/"+path,{method:"POST",body:JSON.stringify({expiresIn:3600})})
      .then(function(j){return URLB+"/storage/v1"+j.signedURL})}

  /* push one item (metadata + its file if any) */
  function pushItem(it){
    var s=session();if(!s)return Promise.resolve(null);
    var meta={id:it.id,type:it.type||"other",proj:it.proj||"",title:it.title||"",
      ts:it.ts||Date.now(),updated:it.updated||it.ts||Date.now(),
      deleted:!!it.deleted,mime:it.mime||null,bytes:it.bytes||null,
      data:it.data||null,img:it.img||null,hook:it.hook||null,secs:it.secs||null,
      brand:it.brand||null,lang:it.lang||null,file:!!it.file,file_path:it.file_path||null};
    var pre=Promise.resolve();
    if(it.file&&!meta.file_path){
      pre=COS_LIB.get(it.id).then(function(b){
        if(!b)return null;
        var p=s.user_id+"/"+it.id+"."+ext(it.mime||b.type);
        return upload("cos-files/"+p,b,it.mime||b.type).then(function(){meta.file_path="cos-files/"+p});
      }).catch(function(){return null});
    }
    return pre.then(function(){
      return api("/rest/v1/cos_items?on_conflict=id",{method:"POST",
        headers:{"Prefer":"resolution=merge-duplicates,return=minimal"},
        body:JSON.stringify([meta])}).then(function(){return meta.file_path});
    });
  }
  function markLocal(id,patch){
    var a=COS_LIB.all(),hit=false;
    for(var i=0;i<a.length;i++)if(a[i].id===id){Object.assign(a[i],patch);hit=true}
    if(hit)COS_LIB.replace(a);
  }
  /* two-way sync: pull newest, then push anything local that is newer */
  function sync(){
    var s=session();if(!s)return Promise.resolve({ok:false,reason:"signed-out"});
    var pulled=0,pushed=0;
    return api("/rest/v1/cos_items?select=*&order=updated.asc").then(function(rows){
      var local=COS_LIB.all(),byId={},i;
      for(i=0;i<local.length;i++)byId[local[i].id]=local[i];
      var del=[];
      (rows||[]).forEach(function(r){
        var l=byId[r.id],lu=(l&&(l.updated||l.ts))||0,ru=r.updated||0;
        if(ru<=lu)return;
        if(r.deleted){del.push(r.id);return}
        var it={id:r.id,type:r.type,proj:r.proj,title:r.title,ts:r.ts,updated:r.updated,
          data:r.data,img:r.img,hook:r.hook,secs:r.secs,brand:r.brand,lang:r.lang,
          file:!!r.file,mime:r.mime,bytes:r.bytes,file_path:r.file_path,synced:true};
        if(l){Object.assign(l,it)}else{local.unshift(it)}
        pulled++;
      });
      if(del.length){local=local.filter(function(x){return del.indexOf(x.id)<0});
        del.forEach(function(id){COS_LIB.del(id)})}
      COS_LIB.replace(local);
      try{if(window.COS_AFTER_SYNC)window.COS_AFTER_SYNC()}catch(e){}
      /* pull missing files for this device */
      var need=local.filter(function(x){return x.file&&x.file_path});
      return need.reduce(function(p,x){
        return p.then(function(){return COS_LIB.get(x.id)}).then(function(b){
          if(b)return null;
          return signedUrl(x.file_path).then(function(u){return fetch(u)}).then(function(r){
            return r.ok?r.blob():null}).then(function(bl){
            if(bl)return COS_LIB.setFile(x.id,bl);
          }).catch(function(){return null});
        });
      },Promise.resolve()).then(function(){
        var toPush=local.filter(function(x){return !x.synced||(x.updated||0)>(x.ts||0)||x.dirty});
        return toPush.reduce(function(p,x){
          return p.then(function(){return pushItem(x).then(function(fp){
            markLocal(x.id,{synced:true,file_path:fp||x.file_path||null});pushed++;
          }).catch(function(){return null})});
        },Promise.resolve());
      });
    }).then(function(){
      try{localStorage.setItem("cos_last_sync",String(Date.now()))}catch(e){}
      try{if(window.COS_AFTER_SYNC)window.COS_AFTER_SYNC()}catch(e){}
      return {ok:true,pulled:pulled,pushed:pushed};
    });
  }
  function lastSync(){return parseInt(localStorage.getItem("cos_last_sync")||"0",10)}

  /* share a project as one read-only page */
  function sharePack(project,items){
    var s=session();if(!s)return Promise.reject(new Error("signed-out"));
    var pid="p"+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
    var metas=[],files=[];
    return items.reduce(function(p,it){
      return p.then(function(){
        var m={id:it.id,type:it.type,proj:it.proj||project,title:it.title||"",
          ts:it.ts,data:it.data||null,img:it.img||null,hook:it.hook||null,secs:it.secs||null,brand:it.brand||null};
        metas.push(m);
        if(it.file){
          return COS_LIB.get(it.id).then(function(b){
            if(!b)return null;
            var path=s.user_id+"/"+pid+"/"+it.id+"."+ext(it.mime||b.type);
            return upload("cos-share/"+path,b,it.mime||b.type).then(function(){
              m.video=URLB+"/storage/v1/object/public/cos-share/"+path;
              m.mime=it.mime;m.bytes=it.bytes;
            });
          }).catch(function(){return null});
        }
        return null;
      });
    },Promise.resolve()).then(function(){
      var payload={app:"creator-os",project:project,created:Date.now(),items:metas};
      return api("/rest/v1/cos_packs?on_conflict=id",{method:"POST",
        headers:{"Prefer":"resolution=merge-duplicates,return=minimal"},
        body:JSON.stringify([{id:pid,project:project,created:Date.now(),shared:true,payload:payload}])})
        .then(function(){return pid});
    });
  }
  function shareUrl(pid){
    var base=location.origin+location.pathname.replace(/[^/]+$/,"");
    return base+"share.html?id="+encodeURIComponent(pid);
  }
  /* keep every save/delete marked for the next sync */
  function hookLib(){
    if(!window.COS_LIB||COS_LIB.__hooked)return;
    var save=COS_LIB.save,del=COS_LIB.del;
    COS_LIB.save=function(item){
      item=item||{};item.updated=Date.now();item.synced=false;
      var r=save.call(COS_LIB,item);
      if(r&&r.then)return r.then(function(it){
        if(it&&session())pushItem(it).then(function(fp){markLocal(it.id,{synced:true,file_path:fp||null})}).catch(function(){});
        return it});
      if(r&&session())pushItem(r).then(function(fp){markLocal(r.id,{synced:true,file_path:fp||null})}).catch(function(){});
      return r;
    };
    COS_LIB.del=function(id){
      if(session())pushItem({id:id,deleted:true,updated:Date.now()}).catch(function(){});
      return del.call(COS_LIB,id);
    };
    COS_LIB.__hooked=true;
  }
  function boot(){applyNS();hookLib()}
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
  return {session:session,signUp:signUp,signIn:signIn,signOut:signOut,sync:sync,
    lastSync:lastSync,sharePack:sharePack,shareUrl:shareUrl,api:api,URL:URLB,KEY:KEY};
})();
