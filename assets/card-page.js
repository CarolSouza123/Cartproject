(function(){
'use strict';
var base=window.CARD_BASE||'../';
function codeFromUrl(){
  if(window.CARD_CODE)return String(window.CARD_CODE).toUpperCase();
  var params=new URLSearchParams(location.search);
  var fromQuery=params.get('codigo')||params.get('code');
  if(fromQuery)return fromQuery.toUpperCase();
  var parts=location.pathname.split('/').filter(Boolean);
  var cIndex=parts.lastIndexOf('c');
  if(cIndex>=0&&parts[cIndex+1])return decodeURIComponent(parts[cIndex+1]).toUpperCase();
  return '';
}
function showError(message){
  var el=document.getElementById('card-root');
  el.innerHTML='<div class="panel error-box"><h2>Não encontrei este presente</h2><p>'+message+'</p><p><a href="'+base+'">Voltar para a página inicial</a></p></div>';
}
async function start(){
  var code=codeFromUrl();
  if(!window.CardGift.validCode(code)){showError('Confira se o link foi copiado inteiro.');return;}
  try{
    var response=await fetch(base+'cards/'+encodeURIComponent(code)+'.json',{cache:'no-store'});
    if(!response.ok)throw new Error('not found');
    var data=await response.json();
    document.title=(data.title||'Presente Musical')+' 🎵';
    window.CardGift.mount(document.getElementById('card-root'),data,{base:base});
  }catch(error){
    showError('Este cartão ainda não foi publicado ou o código está errado.');
  }
}
document.addEventListener('DOMContentLoaded',start);
})();
