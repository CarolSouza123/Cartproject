(function(root,factory){
  var api=factory();
  if(typeof module==='object'&&module.exports){module.exports=api;}
  root.CardZip=api;
})(typeof self!=='undefined'?self:this,function(){
  'use strict';
  var table=null;
  function crcTable(){
    if(table)return table;
    table=new Uint32Array(256);
    for(var n=0;n<256;n++){
      var c=n;
      for(var k=0;k<8;k++)c=(c&1)?(0xEDB88320^(c>>>1)):(c>>>1);
      table[n]=c>>>0;
    }
    return table;
  }
  function crc32(bytes){
    var t=crcTable(),crc=0xFFFFFFFF;
    for(var i=0;i<bytes.length;i++)crc=t[(crc^bytes[i])&0xFF]^(crc>>>8);
    return (crc^0xFFFFFFFF)>>>0;
  }
  function dosDateTime(date){
    date=date||new Date();
    var year=Math.max(1980,date.getFullYear());
    var dosTime=(date.getHours()<<11)|(date.getMinutes()<<5)|Math.floor(date.getSeconds()/2);
    var dosDate=((year-1980)<<9)|((date.getMonth()+1)<<5)|date.getDate();
    return {time:dosTime,date:dosDate};
  }
  function createZip(files){
    var encoder=new TextEncoder();
    var chunks=[],central=[],offset=0,stamp=dosDateTime(new Date());
    files.forEach(function(file){
      var name=encoder.encode(file.name);
      var data=file.data instanceof Uint8Array?file.data:new Uint8Array(file.data);
      var crc=crc32(data);
      var local=new DataView(new ArrayBuffer(30));
      local.setUint32(0,0x04034b50,true);
      local.setUint16(4,20,true);
      local.setUint16(6,0x0800,true); // UTF-8 names
      local.setUint16(8,0,true); // stored, no compression
      local.setUint16(10,stamp.time,true);
      local.setUint16(12,stamp.date,true);
      local.setUint32(14,crc,true);
      local.setUint32(18,data.length,true);
      local.setUint32(22,data.length,true);
      local.setUint16(26,name.length,true);
      local.setUint16(28,0,true);
      chunks.push(new Uint8Array(local.buffer),name,data);

      var dir=new DataView(new ArrayBuffer(46));
      dir.setUint32(0,0x02014b50,true);
      dir.setUint16(4,20,true);
      dir.setUint16(6,20,true);
      dir.setUint16(8,0x0800,true);
      dir.setUint16(10,0,true);
      dir.setUint16(12,stamp.time,true);
      dir.setUint16(14,stamp.date,true);
      dir.setUint32(16,crc,true);
      dir.setUint32(20,data.length,true);
      dir.setUint32(24,data.length,true);
      dir.setUint16(28,name.length,true);
      dir.setUint32(42,offset,true);
      central.push(new Uint8Array(dir.buffer),name);
      offset+=30+name.length+data.length;
    });
    var centralSize=central.reduce(function(sum,part){return sum+part.length;},0);
    var end=new DataView(new ArrayBuffer(22));
    end.setUint32(0,0x06054b50,true);
    end.setUint16(8,files.length,true);
    end.setUint16(10,files.length,true);
    end.setUint32(12,centralSize,true);
    end.setUint32(16,offset,true);
    return new Blob(chunks.concat(central,[new Uint8Array(end.buffer)]),{type:'application/zip'});
  }
  return {createZip:createZip,crc32:crc32};
});
