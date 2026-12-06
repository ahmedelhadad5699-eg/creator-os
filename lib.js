/* AI Creator OS shared library
   - localStorage holds the index (small JSON)
   - IndexedDB holds video/file blobs (too big for localStorage)
   - zip packs so a whole project (text + images + video) leaves as ONE file that opens anywhere
*/
window.COS_LIB=(function(){
  var K="cos_lib", DB="cos_lib_db", ST="files", MAX=200;
  let dbp=null;
  function db(){
    if(dbp)return dbp;
    dbp=new Promise((res,rej)=>{
      if(!window.indexedDB)return rej(new Error("no idb"));
      const r=indexedDB.open(DB,1);
      r.onupgradeneeded=()=>{const d=r.result;if(!d.objectStoreNames.contains(ST))d.createObjectStore(ST)};
      r.onsuccess=()=>res(r.result);
      r.onerror=()=>rej(r.error||new Error("idb"));
    });
    return dbp;
  }
  function tx(mode,fn){
    return db().then(d=>new Promise((res,rej)=>{
      const t=d.transaction(ST,mode),s=t.objectStore(ST);let out;
      try{const q=fn(s);if(q)q.onsuccess=()=>{out=q.result}}catch(e){return rej(e)}
      t.oncomplete=()=>res(out);t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error);
    }));
  }
  function put(id,blob){return tx("readwrite",s=>s.put(blob,id)).then(()=>true).catch(e=>{window.COS_LIB_ERR="idb";return false})}
  function get(id){return tx("readonly",s=>s.get(id)).then(b=>b||null).catch(()=>null)}
  function rm(id){return tx("readwrite",s=>s.delete(id)).then(()=>true).catch(()=>false)}
  function rmAll(){return tx("readwrite",s=>s.clear()).then(()=>true).catch(()=>false)}
  function all(){try{const a=JSON.parse(localStorage.getItem(K)||"[]");return Array.isArray(a)?a:[]}catch(e){return[]}}
  function write(a){try{localStorage.setItem(K,JSON.stringify(a));return true}catch(e){return false}}
  function nid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,6)}

  /* ---- zip (store only, UTF-8 names) ---- */
  const CT=(function(){const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=(c&1)?(0xEDB88320^(c>>>1)):(c>>>1);t[n]=c>>>0}return t})();
  function crc32(u8){let c=0xFFFFFFFF;for(let i=0;i<u8.length;i++)c=CT[(c^u8[i])&0xFF]^(c>>>8);return (c^0xFFFFFFFF)>>>0}
  function extOf(mime){mime=(mime||"").toLowerCase();
    if(mime.indexOf("mp4")>=0)return "mp4";
    if(mime.indexOf("webm")>=0)return "webm";
    if(mime.indexOf("quicktime")>=0)return "mov";
    if(mime.indexOf("jpeg")>=0||mime.indexOf("jpg")>=0)return "jpg";
    if(mime.indexOf("png")>=0)return "png";
    if(mime.indexOf("webp")>=0)return "webp";
    if(mime.indexOf("pdf")>=0)return "pdf";
    return "bin";
  }
  function zip(files){
    return Promise.all(files.map(f=>f.blob.arrayBuffer().then(ab=>({name:f.name,data:new Uint8Array(ab)})))).then(list=>{
      const enc=new TextEncoder(),parts=[],central=[];let off=0;
      const d=new Date();
      const time=((d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1))&0xFFFF;
      const date=(((d.getFullYear()-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate())&0xFFFF;
      for(const f of list){
        const nm=enc.encode(f.name),crc=crc32(f.data),sz=f.data.length;
        const lh=new Uint8Array(30+nm.length),v=new DataView(lh.buffer);
        v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x0800,true);v.setUint16(8,0,true);
        v.setUint16(10,time,true);v.setUint16(12,date,true);v.setUint32(14,crc,true);v.setUint32(18,sz,true);v.setUint32(22,sz,true);
        v.setUint16(26,nm.length,true);v.setUint16(28,0,true);lh.set(nm,30);
        parts.push(lh,f.data);
        const ch=new Uint8Array(46+nm.length),cv=new DataView(ch.buffer);
        cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);cv.setUint16(8,0x0800,true);cv.setUint16(10,0,true);
        cv.setUint16(12,time,true);cv.setUint16(14,date,true);cv.setUint32(16,crc,true);cv.setUint32(20,sz,true);cv.setUint32(24,sz,true);
        cv.setUint16(28,nm.length,true);cv.setUint16(30,0,true);cv.setUint16(32,0,true);cv.setUint16(34,0,true);cv.setUint16(36,0,true);
        cv.setUint32(38,0,true);cv.setUint32(42,off,true);ch.set(nm,46);
        central.push(ch);off+=lh.length+sz;
      }
      let cdSize=0;for(const c of central)cdSize+=c.length;
      const eo=new Uint8Array(22),ev=new DataView(eo.buffer);
      ev.setUint32(0,0x06054b50,true);ev.setUint16(8,list.length,true);ev.setUint16(10,list.length,true);
      ev.setUint32(12,cdSize,true);ev.setUint32(16,off,true);
      return new Blob([...parts,...central,eo],{type:"application/zip"});
    });
  }
  function inflate(u8){
    if(!window.DecompressionStream)return Promise.reject(new Error("no inflate"));
    const stream=new Blob([u8]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    return new Response(stream).arrayBuffer().then(ab=>new Uint8Array(ab));
  }
  function unzip(blob){
    return blob.arrayBuffer().then(ab=>{
      const u8=new Uint8Array(ab),v=new DataView(ab);
      let e=-1;
      for(let i=u8.length-22;i>=Math.max(0,u8.length-66000);i--){if(v.getUint32(i,true)===0x06054b50){e=i;break}}
      if(e<0)throw new Error("not a zip");
      const n=v.getUint16(e+10,true),cdOff=v.getUint32(e+16,true),dec=new TextDecoder(),out=[];let p=cdOff;
      for(let k=0;k<n;k++){
        if(v.getUint32(p,true)!==0x02014b50)throw new Error("bad central dir");
        const method=v.getUint16(p+10,true),csize=v.getUint32(p+20,true),nl=v.getUint16(p+28,true),el=v.getUint16(p+30,true),cl=v.getUint16(p+32,true),lo=v.getUint32(p+42,true);
        const name=dec.decode(u8.subarray(p+46,p+46+nl));
        const lnl=v.getUint16(lo+26,true),lel=v.getUint16(lo+28,true),start=lo+30+lnl+lel;
        out.push({name:name,method:method,raw:u8.slice(start,start+csize)});
        p+=46+nl+el+cl;
      }
      if(!window.DecompressionStream&&out.some(x=>x.method!==0))throw new Error("needs-inflate");
      return Promise.all(out.map(x=>x.method===0?{name:x.name,data:x.raw}:inflate(x.raw).then(d=>({name:x.name,data:d}))));
    });
  }

  return {
    setNS:function(ns){K="cos_lib"+(ns?":"+ns:"");return K},
    ns:function(){return K},
    all:all,
    /* item: {type,proj,title,...}. item.blob (a Blob) is stored in IndexedDB and the index keeps a pointer.
       Returns the saved item for normal saves, or a Promise<item|null> when a blob is involved. */
    save:function(item){
      const it=Object.assign({id:nid(),ts:Date.now()},item||{});
      const blob=it.blob;delete it.blob;
      if(blob&&blob.size){
        it.file=true;it.mime=blob.type||"application/octet-stream";it.bytes=blob.size;
        if(!it.type)it.type="social";
        return put(it.id,blob).then(ok=>{
          if(!ok)return null;
          const a=all();a.unshift(it);
          return write(a.slice(0,MAX))?it:null;
        });
      }
      const a=all();a.unshift(it);
      return write(a.slice(0,MAX))?it:null;
    },
    del:function(id){rm(id);return write(all().filter(x=>x.id!==id))},
    clear:function(){rmAll();try{localStorage.removeItem(K);return true}catch(e){return false}},
    replace:function(arr){return write(Array.isArray(arr)?arr.slice(0,MAX):[])},
    get:function(id){return get(id)},
    setFile:function(id,blob){return put(id,blob)},
    url:function(id){return get(id).then(b=>b?URL.createObjectURL(b):"")},
    /* one project (or the whole library) as a single .zip: pack.json + files/ */
    pack:function(items,opt){
      opt=opt||{};const metas=[],files=[];
      return Promise.all((items||[]).map(it=>it.file?get(it.id).then(b=>({it:it,b:b})):Promise.resolve({it:it,b:null}))).then(list=>{
        for(const r of list){
          metas.push(r.it);
          if(r.b)files.push({name:"creator-os/files/"+r.it.id+"."+extOf(r.it.mime||r.b.type),blob:r.b});
        }
        const manifest=new Blob([JSON.stringify({app:"creator-os",version:2,kind:opt.kind||"pack",project:opt.project||"",exported:new Date().toISOString(),items:metas},null,1)],{type:"application/json"});
        files.unshift({name:"creator-os/pack.json",blob:manifest});
        return zip(files);
      });
    },
    /* read a pack .zip back: restores the index entries and their files */
    unpack:function(file){
      return unzip(file).then(entries=>{
        const mf=entries.filter(e=>/pack\.json$/.test(e.name))[0];
        if(!mf)throw new Error("no pack.json");
        const j=JSON.parse(new TextDecoder().decode(mf.data));
        const items=Array.isArray(j)?j:(j.items||[]);
        const files=entries.filter(e=>e.name.indexOf("/files/")>=0);
        return Promise.all(items.map(it=>{
          if(!it.file)return null;
          const f=files.filter(e=>e.name.split("/").pop().split(".")[0]===it.id)[0];
          if(!f)return null;
          return put(it.id,new Blob([f.data],{type:it.mime||"application/octet-stream"}));
        })).then(()=>items);
      });
    },
    merge:function(items){
      const cur=all(),ids={};for(const x of cur)ids[x.id]=1;
      const add=(items||[]).filter(x=>x&&x.id&&!ids[x.id]);
      return write(cur.concat(add).slice(0,MAX))?add.length:0;
    }
  };
})();
