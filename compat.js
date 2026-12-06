/* Small compatibility shims so the tools behave on Safari/iOS and older phones. */
(function(){
  /* ctx.roundRect: Safari < 16 lacks it; every card/frame we draw uses it. */
  if(window.CanvasRenderingContext2D&&!CanvasRenderingContext2D.prototype.roundRect){
    CanvasRenderingContext2D.prototype.roundRect=function(x,y,w,h,r){
      var rr=Math.min(typeof r==="number"?r:(r&&r[0])||0,Math.abs(w)/2,Math.abs(h)/2);
      this.moveTo(x+rr,y);this.lineTo(x+w-rr,y);this.quadraticCurveTo(x+w,y,x+w,y+rr);
      this.lineTo(x+w,y+h-rr);this.quadraticCurveTo(x+w,y+h,x+w-rr,y+h);
      this.lineTo(x+rr,y+h);this.quadraticCurveTo(x,y+h,x,y+h-rr);
      this.lineTo(x,y+rr);this.quadraticCurveTo(x,y,x+rr,y);return this;
    };
  }
  /* canvas.captureStream: prefixed on some older engines. */
  if(window.HTMLCanvasElement&&!HTMLCanvasElement.prototype.captureStream&&HTMLCanvasElement.prototype.mozCaptureStream){
    HTMLCanvasElement.prototype.captureStream=HTMLCanvasElement.prototype.mozCaptureStream;
  }
  window.COS_CANREC=!!(window.MediaRecorder&&HTMLCanvasElement.prototype.captureStream);
  /* Blob.arrayBuffer: very old Safari only has FileReader. */
  if(window.Blob&&!Blob.prototype.arrayBuffer){
    Blob.prototype.arrayBuffer=function(){var b=this;return new Promise(function(res,rej){
      var f=new FileReader();f.onload=function(){res(f.result)};f.onerror=function(){rej(f.error)};f.readAsArrayBuffer(b)})};
  }
  window.COS_NOZIP=!window.DecompressionStream;
})();
