window.COS_LIB=(function(){
  const K="cos_lib";
  function all(){try{const a=JSON.parse(localStorage.getItem(K)||"[]");return Array.isArray(a)?a:[]}catch(e){return[]}}
  function write(a){try{localStorage.setItem(K,JSON.stringify(a));return true}catch(e){return false}}
  return {
    all:all,
    save:function(item){const a=all();const it=Object.assign({id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),ts:Date.now()},item);a.unshift(it);return write(a.slice(0,120))?it:null},
    del:function(id){return write(all().filter(x=>x.id!==id))},
    clear:function(){try{localStorage.removeItem(K);return true}catch(e){return false}},
    replace:function(arr){return write(Array.isArray(arr)?arr.slice(0,120):[])}
  };
})();
