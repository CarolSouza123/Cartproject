(function(){
'use strict';
function esc(value){return String(value==null?'':value).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function validCode(code){return /^[A-Z0-9]{6}$/.test(code||'')&&(code.match(/[0-9]/g)||[]).length===4&&(code.match(/[A-Z]/g)||[]).length===2;}
function generateCode(){
  var digits='0123456789',letters='ABCDEFGHIJKLMNOPQRSTUVWXYZ',chars=[];
  function pick(pool){var a=new Uint32Array(1);crypto.getRandomValues(a);return pool[a[0]%pool.length];}
  for(var i=0;i<4;i++)chars.push(pick(digits));
  for(var j=0;j<2;j++)chars.push(pick(letters));
  for(var k=chars.length-1;k>0;k--){var a=new Uint32Array(1);crypto.getRandomValues(a);var r=a[0]%(k+1);var tmp=chars[k];chars[k]=chars[r];chars[r]=tmp;}
  return chars.join('');
}
function themeFor(data){
  var text=((data&&data.occasion)||'').toLowerCase();
  if(/natal|ceia/.test(text))return'natal';
  if(/anivers/.test(text))return'aniversario';
  if(/casal|amor|namor|casamento|esposa|marido/.test(text))return'casal';
  if(/fam[ií]lia/.test(text))return'familia';
  if(/grupo|equipe|amigos/.test(text))return'grupo';
  if(/f[eé]|gospel|deus|igreja/.test(text))return'fe';
  return ({pessoa:'casal',casal:'casal',familia:'familia',grupo:'grupo'})[data&&data.type]||'natal';
}
function recipientText(data){
  var name=String(data.recipient||'').trim();
  if(!name)return '';
  if(data.type==='familia')return 'Para a família '+name;
  if(data.type==='grupo')return 'Para o grupo '+name;
  if(data.type==='casal')return 'Para '+name;
  return 'Para '+name;
}
function lyricLines(data){return String(data.lyrics||'').split(/\r?\n/).map(function(x){return x.trim();}).filter(Boolean);}
function mount(container,initialData,options){
  options=options||{};
  var data=Object.assign({},initialData||{});
  var base=options.base||'./';
  var opened=false,opening=false,playing=false,melodyTimer=null,melodyStart=0,melodyElapsed=0,audioCtx=null,oscillators=[];
  var chunkState='idle',chunkPromise=null,chunkObjectUrl='',chunkKey='',chunkDone=0,chunkTotal=0,pendingPlay=false,loadToken=0;
  container.innerHTML=
  '<section class="card-stage" aria-label="Cartão interativo de presente musical">'+
    '<div class="stage-top"><div class="stage-title"></div><div class="stage-subtitle"></div></div>'+
    '<div class="gift-scene"><button class="gift-button" type="button" aria-label="Abrir a caixa de presente">'+
      '<span class="gift-glow"></span><span class="mini-card"><span class="note">🎵</span><span class="mini-title"></span></span>'+
      '<span class="bow"></span><span class="gift-lid"></span><span class="gift-body"></span>'+
      '<span class="notes" aria-hidden="true"><i style="--x:-130px;--r:-18deg">♪</i><i style="--x:-55px;--r:12deg">♫</i><i style="--x:15px;--r:-8deg">♪</i><i style="--x:85px;--r:18deg">♬</i><i style="--x:145px;--r:-14deg">♪</i></span>'+
      '<span class="tap-text">Toque para abrir o presente</span>'+
    '</button></div>'+
    '<article class="big-card" aria-live="polite"><span class="music-badge">🎵 Seu presente é uma música especial</span><h2></h2><div class="dedication"></div><div class="from"></div>'+
      '<div class="equalizer" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>'+
      '<div class="lyrics"></div>'+
      '<div class="audio-status" role="status" hidden></div>'+
      '<div class="card-actions"><button class="btn play-btn" type="button">⏸ Pausar a música</button><button class="btn secondary replay-btn" type="button">↻ Abrir de novo</button></div>'+
    '</article><audio preload="metadata"></audio></section>';
  var stage=container.querySelector('.card-stage');
  var giftBtn=container.querySelector('.gift-button');
  var audio=container.querySelector('audio');
  var playBtn=container.querySelector('.play-btn');
  var replayBtn=container.querySelector('.replay-btn');

  function directSrc(){
    if(data.audioUrl)return data.audioUrl;
    if(data.audio)return base+'audios/'+data.audio;
    return '';
  }
  function chunkPaths(){
    if(!Array.isArray(data.audioChunks))return [];
    return data.audioChunks.filter(function(p){return typeof p==='string'&&p.trim();}).map(function(p){return p.trim();});
  }
  function hasChunks(){return !directSrc()&&chunkPaths().length>0;}
  function hasAudio(){return !!directSrc()||chunkPaths().length>0;}
  function chunkUrl(path){
    if(/^(https?:|blob:|data:)/i.test(path)||path.charAt(0)==='/')return path;
    return base+path.replace(/^\.\//,'');
  }
  function updateAudioUI(){
    var status=container.querySelector('.audio-status');
    if(chunkState==='loading'){
      var pct=chunkTotal?Math.round(chunkDone/chunkTotal*100):0;
      status.textContent='🎵 Carregando a música… '+pct+'%';
      status.hidden=false;
    }else if(chunkState==='error'){
      status.textContent='Não consegui carregar a música agora. Toque em Tocar para tentar de novo.';
      status.hidden=false;
    }else{
      status.textContent='';
      status.hidden=true;
    }
    if(playing)playBtn.textContent='⏸ Pausar a música';
    else if(chunkState==='loading'&&pendingPlay)playBtn.textContent='⏳ Carregando a música…';
    else playBtn.textContent='▶ Tocar a música';
  }
  function decodeBase64(text){
    var clean=String(text||'').replace(/^data:[^,]*,/,'').replace(/\s+/g,'');
    if(!clean)throw new Error('empty audio');
    var binary=atob(clean);
    var bytes=new Uint8Array(binary.length);
    for(var i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
    return bytes;
  }
  function ensureChunkLoad(){
    if(chunkState==='ready')return Promise.resolve(chunkObjectUrl);
    if(chunkState==='loading'&&chunkPromise)return chunkPromise;
    var paths=chunkPaths();
    if(!paths.length)return Promise.reject(new Error('no chunks'));
    var token=++loadToken;
    chunkState='loading';chunkDone=0;chunkTotal=paths.length;
    updateAudioUI();
    chunkPromise=Promise.all(paths.map(function(path){
      return fetch(chunkUrl(path),{cache:'no-cache'}).then(function(response){
        if(!response.ok)throw new Error('chunk '+response.status);
        return response.text();
      }).then(function(text){
        if(token===loadToken){chunkDone++;updateAudioUI();}
        return text;
      });
    })).then(function(parts){
      if(token!==loadToken)throw new Error('stale');
      var type=(typeof data.audioType==='string'&&data.audioType.indexOf('/')>0)?data.audioType:'audio/mpeg';
      var blob=new Blob([decodeBase64(parts.join(''))],{type:type});
      if(chunkObjectUrl)URL.revokeObjectURL(chunkObjectUrl);
      chunkObjectUrl=URL.createObjectURL(blob);
      audio.src=chunkObjectUrl;
      chunkState='ready';chunkPromise=null;
      updateAudioUI();
      return chunkObjectUrl;
    }).catch(function(error){
      if(token!==loadToken)throw error;
      chunkState='error';chunkPromise=null;pendingPlay=false;
      setPlaying(false);updateAudioUI();
      throw error;
    });
    return chunkPromise;
  }
  function resetChunks(){
    loadToken++;
    chunkState='idle';chunkPromise=null;chunkDone=0;chunkTotal=0;pendingPlay=false;
    if(chunkObjectUrl){URL.revokeObjectURL(chunkObjectUrl);chunkObjectUrl='';}
  }
  function setOptionalText(selector,value){
    var element=container.querySelector(selector);
    var text=String(value==null?'':value).trim();
    element.textContent=text;
    element.hidden=!text;
  }
  function render(){
    stage.dataset.theme=themeFor(data);
    setOptionalText('.stage-title',recipientText(data));
    setOptionalText('.stage-subtitle',data.occasion);
    setOptionalText('.mini-title',data.title);
    setOptionalText('.big-card h2',data.title);
    setOptionalText('.dedication',data.dedication);
    setOptionalText('.from',data.sender?('Com carinho, '+String(data.sender).trim()):'');
    var lines=lyricLines(data);
    var lyricsEl=container.querySelector('.lyrics');
    lyricsEl.innerHTML=lines.map(function(line){return '<p>'+esc(line)+'</p>';}).join('');
    lyricsEl.hidden=!lines.length;
    var src=directSrc();
    var paths=chunkPaths();
    var key=paths.join('|')+'#'+(data.audioType||'');
    if(src){
      if(chunkKey)resetChunks();
      chunkKey='';
      if(audio.getAttribute('src')!==src)audio.src=src;
      updateAudioUI();
    }else if(paths.length){
      if(key!==chunkKey){
        resetChunks();
        chunkKey=key;
        audio.removeAttribute('src');
        ensureChunkLoad().catch(function(){});
      }else updateAudioUI();
    }else{
      if(chunkKey)resetChunks();
      chunkKey='';
      audio.removeAttribute('src');
      updateAudioUI();
    }
  }
  function setPlaying(value){
    playing=value;stage.classList.toggle('playing',value);
    updateAudioUI();
  }
  function highlight(progress){
    var lines=container.querySelectorAll('.lyrics p');if(!lines.length)return;
    var index=Math.min(lines.length-1,Math.max(0,Math.floor(progress*lines.length)));
    lines.forEach(function(line,i){line.classList.toggle('active',i===index);});
    if(lines[index])lines[index].scrollIntoView({block:'nearest',behavior:'smooth'});
  }
  function stopMelody(){
    oscillators.forEach(function(o){try{o.stop();}catch(e){}});oscillators=[];
    if(melodyTimer)clearInterval(melodyTimer);melodyTimer=null;
  }
  function playMelody(){
    var lines=Math.max(4,lyricLines(data).length);
    var duration=Math.max(12,lines*2.4);
    if(melodyElapsed>=duration)melodyElapsed=0;
    var AudioCtor=window.AudioContext||window.webkitAudioContext;
    if(!AudioCtor){setPlaying(false);return;}
    audioCtx=audioCtx||new AudioCtor();
    if(audioCtx.state==='suspended')audioCtx.resume();
    stopMelody();
    var notes=[523.25,587.33,659.25,783.99,659.25,587.33,523.25,440,523.25,587.33,659.25,587.33];
    var startAt=audioCtx.currentTime+0.05;
    var remaining=duration-melodyElapsed;
    var step=duration/notes.length;
    notes.forEach(function(freq,i){
      var when=i*step-melodyElapsed;
      if(when+step<=0)return;
      var osc=audioCtx.createOscillator(),gain=audioCtx.createGain();
      osc.type='sine';osc.frequency.value=freq;
      var t=startAt+Math.max(0,when);
      gain.gain.setValueAtTime(0.0001,t);
      gain.gain.exponentialRampToValueAtTime(0.16,t+0.06);
      gain.gain.exponentialRampToValueAtTime(0.0001,t+Math.max(0.25,step-0.08));
      osc.connect(gain).connect(audioCtx.destination);osc.start(t);osc.stop(t+step);oscillators.push(osc);
    });
    melodyStart=performance.now()-melodyElapsed*1000;
    setPlaying(true);
    melodyTimer=setInterval(function(){
      melodyElapsed=(performance.now()-melodyStart)/1000;
      highlight(Math.min(1,melodyElapsed/duration));
      if(melodyElapsed>=duration){stopMelody();melodyElapsed=0;setPlaying(false);highlight(1);}
    },200);
  }
  function playAudio(){
    var result=audio.play();
    if(result&&result.catch)result.catch(function(){pendingPlay=false;setPlaying(false);updateAudioUI();});
  }
  function play(){
    if(directSrc()||chunkState==='ready'){
      pendingPlay=false;
      playAudio();
    }else if(hasChunks()){
      pendingPlay=true;
      updateAudioUI();
      ensureChunkLoad().then(function(){
        if(pendingPlay&&opened){pendingPlay=false;playAudio();}
        else updateAudioUI();
      }).catch(function(){});
    }else playMelody();
  }
  function pause(){
    pendingPlay=false;
    if(hasAudio())audio.pause();else{stopMelody();}
    setPlaying(false);
  }
  audio.addEventListener('timeupdate',function(){if(audio.duration)highlight(audio.currentTime/audio.duration);});
  audio.addEventListener('ended',function(){pendingPlay=false;setPlaying(false);highlight(1);});
  audio.addEventListener('error',function(){
    if(!audio.getAttribute('src'))return;
    pendingPlay=false;setPlaying(false);
    if(hasChunks()&&chunkState==='ready'){
      chunkState='error';updateAudioUI();
    }
  });
  audio.addEventListener('pause',function(){if(opened)setPlaying(false);});
  audio.addEventListener('play',function(){setPlaying(true);});
  giftBtn.addEventListener('click',function(){
    if(opening||opened)return;opening=true;stage.classList.add('opening');
    var reduced=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setTimeout(function(){
      stage.classList.remove('opening');stage.classList.add('open');opened=true;opening=false;
      setTimeout(play,reduced?50:450);
    },reduced?150:2850);
  });
  playBtn.addEventListener('click',function(){(playing||pendingPlay)?pause():play();});
  replayBtn.addEventListener('click',function(){
    pause();if(directSrc()||chunkState==='ready'){try{audio.currentTime=0;}catch(e){}}melodyElapsed=0;highlight(0);
    opened=false;opening=false;stage.classList.remove('open','opening');
  });
  render();highlight(0);
  return {
    setData:function(next){data=Object.assign({},data,next||{});render();},
    getData:function(){return Object.assign({},data);},
    destroy:function(){pause();stopMelody();resetChunks();chunkKey='';}
  };
}
window.CardGift={mount:mount,generateCode:generateCode,validCode:validCode,themeFor:themeFor,recipientText:recipientText};
})();
