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
  var name=(data.recipient||'você').trim();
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
  container.innerHTML=
  '<section class="card-stage" aria-label="Cartão interativo de presente musical">'+
    '<div class="stage-top"><span class="badge">🎵 Seu presente é uma música especial</span><div class="stage-title"></div><div class="stage-subtitle"></div></div>'+
    '<div class="gift-scene"><button class="gift-button" type="button" aria-label="Abrir a caixa de presente">'+
      '<span class="gift-glow"></span><span class="mini-card"><span class="note">🎵</span><strong>Seu presente é uma música especial</strong><span class="mini-title"></span></span>'+
      '<span class="bow"></span><span class="gift-lid"></span><span class="gift-body"></span>'+
      '<span class="notes" aria-hidden="true"><i style="--x:-130px;--r:-18deg">♪</i><i style="--x:-55px;--r:12deg">♫</i><i style="--x:15px;--r:-8deg">♪</i><i style="--x:85px;--r:18deg">♬</i><i style="--x:145px;--r:-14deg">♪</i></span>'+
      '<span class="tap-text">Toque para abrir o presente</span>'+
    '</button></div>'+
    '<article class="big-card" aria-live="polite"><span class="music-badge">🎵 Seu presente é uma música especial</span><h2></h2><div class="dedication"></div><div class="from"></div>'+
      '<div class="equalizer" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>'+
      '<div class="lyrics"></div>'+
      '<div class="card-actions"><button class="btn play-btn" type="button">⏸ Pausar a música</button><button class="btn secondary replay-btn" type="button">↻ Abrir de novo</button></div>'+
    '</article><audio preload="metadata"></audio></section>';
  var stage=container.querySelector('.card-stage');
  var giftBtn=container.querySelector('.gift-button');
  var audio=container.querySelector('audio');
  var playBtn=container.querySelector('.play-btn');
  var replayBtn=container.querySelector('.replay-btn');

  function audioSrc(){
    if(data.audioUrl)return data.audioUrl;
    if(data.audio)return base+'audios/'+data.audio;
    return '';
  }
  function render(){
    stage.dataset.theme=themeFor(data);
    container.querySelector('.stage-title').textContent=recipientText(data);
    container.querySelector('.stage-subtitle').textContent=data.occasion||'Um presente feito com carinho';
    container.querySelector('.mini-title').textContent=data.title||'Feita para você';
    container.querySelector('.big-card h2').textContent=data.title||'Uma música para você';
    container.querySelector('.dedication').textContent=data.dedication||'Uma mensagem especial feita para você.';
    container.querySelector('.from').textContent=data.sender?('Com carinho, '+data.sender):'';
    var lines=lyricLines(data);
    container.querySelector('.lyrics').innerHTML=lines.length?lines.map(function(line){return '<p>'+esc(line)+'</p>';}).join(''):'<p>♪ ♫ ♪</p>';
    var src=audioSrc();
    if(src&&audio.getAttribute('src')!==src)audio.src=src;
    if(!src)audio.removeAttribute('src');
  }
  function setPlaying(value){
    playing=value;stage.classList.toggle('playing',value);
    playBtn.textContent=value?'⏸ Pausar a música':'▶ Tocar a música';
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
  function play(){
    if(audioSrc()){
      audio.play().then(function(){setPlaying(true);}).catch(function(){setPlaying(false);});
    }else playMelody();
  }
  function pause(){
    if(audioSrc())audio.pause();else{stopMelody();}
    setPlaying(false);
  }
  audio.addEventListener('timeupdate',function(){if(audio.duration)highlight(audio.currentTime/audio.duration);});
  audio.addEventListener('ended',function(){setPlaying(false);highlight(1);});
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
  playBtn.addEventListener('click',function(){playing?pause():play();});
  replayBtn.addEventListener('click',function(){
    pause();if(audioSrc())audio.currentTime=0;melodyElapsed=0;highlight(0);
    opened=false;opening=false;stage.classList.remove('open','opening');
  });
  render();highlight(0);
  return {
    setData:function(next){data=Object.assign({},data,next||{});render();},
    getData:function(){return Object.assign({},data);},
    destroy:function(){pause();stopMelody();}
  };
}
window.CardGift={mount:mount,generateCode:generateCode,validCode:validCode,themeFor:themeFor,recipientText:recipientText};
})();
