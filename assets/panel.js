(function(){
'use strict';
var $=function(id){return document.getElementById(id);};
var fields=['recipient','sender','occasion','dedication','title','lyrics'];
var audioFile=null,audioUrl='';
function defaultBase(){
  if(location.protocol==='http:'||location.protocol==='https:'){
    return location.origin+location.pathname.replace(/painel\/?(?:index\.html)?$/,'');
  }
  return 'https://carolsouza123.github.io/Cartproject/';
}
function normalizedBase(){
  var value=$('base-url').value.trim()||defaultBase();
  return value.endsWith('/')?value:value+'/';
}
function selectedType(){return document.querySelector('input[name="type"]:checked').value;}
function data(){
  var code=$('code').value.trim().toUpperCase();
  return {
    code:code,type:selectedType(),recipient:$('recipient').value.trim(),sender:$('sender').value.trim(),
    occasion:$('occasion').value.trim(),dedication:$('dedication').value.trim(),title:$('title').value.trim(),
    lyrics:$('lyrics').value.trim(),audio:audioFile?code+'.mp3':null,melody:!audioFile,audioUrl:audioUrl||undefined
  };
}
function publicData(){
  var d=data();delete d.audioUrl;return d;
}
function finalLink(){return normalizedBase()+'c/'+encodeURIComponent($('code').value.trim().toUpperCase())+'/';}
function setStatus(message,ok){
  var el=$('status');el.textContent=message;el.className='status '+(ok?'ok':'erro');
}
var preview=window.CardGift.mount($('preview'),{
  type:'familia',recipient:'Exemplo',sender:'Carol',occasion:'Natal em família',
  dedication:'Uma mensagem especial feita para você.',title:'Presente de Natal',
  lyrics:'Hoje a casa se enche de luz\nE o coração fica em paz\nFeliz Natal, família querida\nQue o amor permaneça aqui',audio:null,melody:true
},{base:'../'});
function refresh(){
  $('code').value=$('code').value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,6);
  preview.setData(data());
  var link=finalLink();$('final-link').textContent=link;$('final-link').href=link;
}
function validate(requireAudio){
  var d=data();
  if(!window.CardGift.validCode(d.code)){setStatus('O código precisa ter 4 números e 2 letras, em qualquer ordem.',false);return false;}
  if(!d.recipient){setStatus('Preencha o nome de quem recebe.',false);return false;}
  if(!d.title){setStatus('Preencha o título da música.',false);return false;}
  if(!d.lyrics){setStatus('Cole a letra da música, uma frase por linha.',false);return false;}
  if(requireAudio&&!audioFile){setStatus('Escolha o arquivo MP3 da música primeiro.',false);return false;}
  return true;
}
function download(blob,filename){
  var url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();
  setTimeout(function(){URL.revokeObjectURL(url);},1000);
}
function routeHtml(code){
  return '<!doctype html>\n<html lang="pt-BR">\n<head>\n<meta charset="utf-8">\n'+
  '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n'+
  '<title>Presente Musical</title>\n<link rel="stylesheet" href="../../assets/styles.css">\n'+
  '<script>window.CARD_BASE=\'../../\';window.CARD_CODE=\''+code+'\';<\/script>\n</head>\n<body>\n'+
  '<main class="narrow card-page"><div id="card-root"><div class="panel center"><h2>Preparando seu presente…</h2><p class="lead">Só um instante.</p></div></div></main>\n'+
  '<script src="../../assets/card.js"><\/script>\n<script src="../../assets/card-page.js"><\/script>\n</body>\n</html>\n';
}
async function packageFiles(){
  var d=publicData(),encoder=new TextEncoder();
  var files=[
    {name:'cards/'+d.code+'.json',data:encoder.encode(JSON.stringify(d,null,2)+'\n')},
    {name:'c/'+d.code+'/index.html',data:encoder.encode(routeHtml(d.code))}
  ];
  if(audioFile)files.push({name:'audios/'+d.code+'.mp3',data:new Uint8Array(await audioFile.arrayBuffer())});
  return files;
}
$('base-url').value=defaultBase();
$('code').value=window.CardGift.generateCode();
$('recipient').value='Exemplo';$('sender').value='Carol';$('occasion').value='Natal em família';
$('dedication').value='Uma mensagem especial feita para você.';$('title').value='Presente de Natal';
$('lyrics').value='Hoje a casa se enche de luz\nE o coração fica em paz\nFeliz Natal, família querida\nQue o amor permaneça aqui';
document.querySelector('input[name="type"][value="familia"]').checked=true;
fields.concat(['code','base-url']).forEach(function(id){$(id).addEventListener('input',refresh);});
document.querySelectorAll('input[name="type"]').forEach(function(el){el.addEventListener('change',refresh);});
$('new-code').addEventListener('click',function(){$('code').value=window.CardGift.generateCode();refresh();setStatus('Código novo gerado.',true);});
$('audio').addEventListener('change',function(event){
  audioFile=event.target.files[0]||null;
  if(audioUrl)URL.revokeObjectURL(audioUrl);
  audioUrl=audioFile?URL.createObjectURL(audioFile):'';
  $('audio-name').textContent=audioFile?('Arquivo escolhido: '+audioFile.name):'Nenhum arquivo escolhido. Sem MP3, a prévia usa uma melodia de caixinha de música.';
  refresh();
});
$('download-package').addEventListener('click',async function(){
  if(!validate(false))return;
  var files=await packageFiles();
  download(window.CardZip.createZip(files),'cartao-'+data().code+'.zip');
  setStatus('Pacote pronto baixado. Descompacte na raiz do repositório e suba os arquivos.',true);
});
$('download-json').addEventListener('click',function(){
  if(!validate(false))return;
  download(new Blob([JSON.stringify(publicData(),null,2)+'\n'],{type:'application/json'}),data().code+'.json');
  setStatus('JSON baixado. Ele vai em cards/'+data().code+'.json.',true);
});
$('download-route').addEventListener('click',function(){
  if(!validate(false))return;
  download(new Blob([routeHtml(data().code)],{type:'text/html'}),'index.html');
  setStatus('Página do código baixada. Ela vai em c/'+data().code+'/index.html.',true);
});
$('download-audio').addEventListener('click',function(){
  if(!validate(true))return;
  download(audioFile,data().code+'.mp3');
  setStatus('MP3 renomeado baixado. Ele vai em audios/'+data().code+'.mp3.',true);
});
$('copy-link').addEventListener('click',async function(){
  try{await navigator.clipboard.writeText(finalLink());setStatus('Link copiado.',true);}
  catch(error){setStatus('Não consegui copiar sozinho. Toque e segure no link para copiar.',false);}
});
refresh();
})();
