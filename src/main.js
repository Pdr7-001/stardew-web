import {returnSurfacePath} from './expedition.js';
import {isMineArea} from './mine-lobby.js';
import {npcReport,reportText} from './npc-report.js';
import {drawGrid} from './interface.js';
import {prologue} from './prologue.js';
import {EventPlayer} from './events.js';
import {TitleScreen} from './title.js';
import {farmTypes,newSession,restoreSession} from './session.js';import {presentIntro} from './intro.js';
import {unpackArchive} from './archive.js';
import {Assets} from './assets.js';import {Inventory} from './inventory.js';import {Dialogue} from './dialogue.js';import {Engine} from './engine.js';import {Sound} from './audio.js';import {demoAssets} from './demo.js';import {load,save} from './save.js';
const $=s=>document.querySelector(s);let assets=null,inventory,dialogue,engine,sound,key='local',saved=null,working=false,ready=false,session=null;const title=new TitleScreen($('#titlescreen'));const info=t=>$('#info').textContent=t,notice=t=>$('#notice').textContent=t;const fail=e=>{console.error(e);($('#game').hidden?info:notice)(e.message||String(e))};
function controls(on){const enabled=!!on&&ready&&!working;$('#start').disabled=!enabled;$('#maps').disabled=!enabled;$('#resume').disabled=!enabled;$('#demo').disabled=working;$('#folder').disabled=working;$('#import').disabled=working;$('#archive').disabled=working;$('#create').disabled=working;}
function resetImport(){title.hide();$('#loadpanel').hidden=true;ready=false;saved=null;assets?.dispose();assets=null;inventory=null;$('#maps').replaceChildren();$('#report').textContent='';$('#mode').textContent='Nenhum recurso carregado';controls(false)}
async function prepare(a,k){
 assets=a;key=k;saved=null;const maps=a.maps();
 if(k==='local'){
  const s=a.summary();$('#report').textContent=`Selecionados: ${s.selected} | Recursos reconhecidos: ${s.accepted} | Ignorados: ${s.ignored} | Vazios: ${s.empty}\nXNB: ${s.xnb} | Candidatos a mapa: ${s.maps} | Sprites de NPC: ${s.characters} | Diálogos: ${s.dialogues} | Retratos: ${s.portraits}`;
  try{const checks=await a.diagnostics(['data/objects.xnb','data/bigcraftables.xnb','maps/farm.xnb','characters/farmer/farmer_base.xnb','maps/springobjects.xnb']);$('#report').textContent+='\n\nVerificação de arquivos (local):\n'+checks.join('\n')}catch(e){$('#report').textContent+='\nFalha no diagnóstico: '+e.message;console.error(e)}
  if(s.accepted>0&&s.empty===s.accepted)throw Error('Todos os recursos selecionados estão vazios. Extraia novamente a instalação antes de jogar.');
  if(!maps.length)throw Error(s.accepted===0?'Não há recursos do jogo nessa seleção. Procure a pasta Content com Maps, Characters e Data. Arquivos DLL/EXE não contêm os mapas necessários.':'Recursos encontrados, mas nenhum mapa. Verifique se a pasta Content/Maps foi copiada.');
 }
 if(!maps.length)throw Error('Nenhum mapa encontrado.');
 info('Lendo catálogo de itens…');inventory=new Inventory(a);const count=await inventory.load();
 $('#maps').replaceChildren(...maps.map(p=>{const o=document.createElement('option');o.value=p;o.textContent=p.split('/').pop();return o}));
 $('#maps').value=a.mapPath('Farm')||maps[0];$('#farmtype').replaceChildren(...farmTypes.filter(([id])=>a.mapPath(id)).map(([id,label])=>new Option(label,id)));
 try{saved=await load(key==='local'?'local-v12':key)}catch(e){console.warn(e)}
 if(k==='local'&&count===0)inventory.error='Catálogo indisponível; é possível testar os mapas separadamente. '+(inventory.error||'Verifique Content/Data.');
 $('#mode').textContent=k==='demo'?'MODO DE TESTE — SEM ASSETS ORIGINAIS':'RECURSOS LOCAIS IMPORTADOS';
 info(`${a.files.size} recursos reconhecidos · ${maps.length} candidatos a mapa · ${count} itens`+(inventory.error?' | Aviso: '+inventory.error:''));
 if(k==='local'){info('Montando menu original…');await title.load(a);$('#setup').hidden=true;title.show();refreshSaveCard()}ready=true;
}
async function importSelected(){
 if(working)return;const files=Array.from($('#folder').files||[]);$('#archive').value='';resetImport();if(!files.length){info('Selecione uma pasta primeiro.');return}
 working=true;controls(false);info('Analisando '+files.length+' arquivos selecionados…');
 try{await prepare(new Assets(files),'local')}catch(e){fail(e)}finally{working=false;controls(ready)}
}
$('#folder').addEventListener('change',importSelected);$('#import').onclick=importSelected;
$('#archive').addEventListener('change',async()=>{
 if(working)return;const file=$('#archive').files[0];if(!file)return;
 $('#folder').value='';resetImport();working=true;controls(false);
 try{const files=await unpackArchive(file,info);await prepare(new Assets(files),'local')}
 catch(e){$('#archive').value='';fail(e)}finally{working=false;controls(ready)}
});
$('#demo').onclick=async()=>{if(working)return;resetImport();$('#folder').value='';$('#archive').value='';working=true;controls(false);try{await prepare(await demoAssets(),'demo');$('#maps').value='maps/meadow.tmx'}catch(e){fail(e)}finally{working=false;controls(ready)}if(ready)await start(false)};
async function start(resume,profile=null){
 if(working||!assets||!ready)return;
 working=true;controls(false);
 session=resume?restoreSession(saved?.session):newSession(profile||{});const path=resume?saved?.map:(key==='local'?(assets.mapPath(session.profile.layout)||assets.mapPath('Farm')):$('#maps').value);
 const progress=t=>{info(t);$('#loading').textContent=t;$('#loading').hidden=false};
 try{
  if(!path)throw Error('Selecione um mapa.');
  progress('Abrindo '+path+'…');
  await new Promise(requestAnimationFrame);
  inventory.restore(resume?saved?.inventory:null);if(key==='local')inventory.ensureStarterTools(session);
  if(!resume&&key==='demo')for(const id of ['1','2'])inventory.add(id,5);
  dialogue=new Dialogue(assets,$('#dialog'),session);
  engine=new Engine($('#world'),assets,dialogue,notice,()=>!$('#inventory').hidden||!$('#intro').hidden||!$('#objectpanel').hidden||!$('#prologue').hidden);
  sound=new Sound(assets);$('#inventory').hidden=true;
  await engine.start(path,resume?saved:null,{strict:key==='local',progress,session,inventory});
  engine.events=new EventPlayer(engine,$('#intro'));engine.persistGame=persist;inventory.draw($('#bar'));
  title.hide();$('#loadpanel').hidden=true;$('#setup').hidden=true;$('#character').hidden=true;$('#game').hidden=false;$('#menu').hidden=false;
  $('#playmode').textContent=key==='demo'?'DEMONSTRAÇÃO — gráficos de teste':'';window.scrollTo(0,0);
  if(key==='local'&&!resume){if(!$('#skipintro').checked){await prologue(assets,session,$('#prologue'));await presentIntro(assets,session,$('#intro'),engine.events);if(engine.events.beginGame)await engine.warp({name:'FarmHouse',tx:9,ty:9})}else session.introSeen=true;await save('local-v12',{...engine.snapshot(),session,inventory:inventory.slots});saved=await load('local-v12')}
  notice('Mapa aberto · '+engine.map.sets.length+' texturas · '+(engine.map.structures?.length||0)+' construções · '+(engine.map.terrain?.length||0)+' elementos · '+engine.npcs.length+' NPCs · '+inventory.items.size+' itens. E para conversar ou abrir portas.'+(inventory.error?' Aviso: '+inventory.error:''));
 }catch(e){
  engine?.stop();sound?.close();$('#game').hidden=true;$('#setup').hidden=false;title.hide();
  info('Não foi possível iniciar '+path+': '+(e.message||e));
  console.error(e);
 }finally{working=false;$('#loading').hidden=true;controls(ready)}
}

function refreshSaveCard(){const p=saved?.session?.profile;$('#savecard').textContent=p?p.name+' · Fazenda '+p.farm+' · Dia '+saved.session.day+' · '+saved.session.money+'g':'Nenhuma partida salva neste navegador.';$('#openSave').disabled=!saved||!(assets?.has(saved.map)||isMineArea(saved.map)&&assets&&returnSurfacePath(assets,saved.session))}
function preview(){title.preview($('#charpreview'),{hair:Number($('#hair').value),shirt:Number($('#shirt').value),gender:$('#gender').value},Number($('#previewdir').value))}
$('#hair').oninput=preview;$('#shirt').oninput=preview;$('#gender').onchange=preview;$('#previewdir').onchange=preview;for(const b of document.querySelectorAll('[data-step]'))b.onclick=()=>{const input=$('#'+b.dataset.step),n=Number(input.value)+Number(b.dataset.delta);input.value=(n+Number(input.max)+1)%(Number(input.max)+1);preview()};
$('#start').onclick=()=>{if(key==='demo'){start(false);return}title.hide();$('#setup').hidden=true;$('#character').hidden=false;preview()};
$('#backcreate').onclick=()=>{$('#character').hidden=true;title.show()};
$('#createform').onsubmit=e=>{e.preventDefault();$('#setup').hidden=false;$('#character').hidden=true;start(false,{name:$('#playername').value,farm:$('#farmname').value,favorite:$('#favorite').value,layout:$('#farmtype').value,hair:$('#hair').value,shirt:$('#shirt').value,gender:$('#gender').value})};
$('#resume').onclick=()=>{refreshSaveCard();$('#loadpanel').hidden=false};
$('#backload').onclick=()=>{$('#loadpanel').hidden=true};
$('#openSave').onclick=()=>{$('#loadpanel').hidden=true;title.hide();$('#setup').hidden=false;start(true)};
$('#titleexit').onclick=()=>{title.hide();$('#loadpanel').hidden=true;$('#setup').hidden=false};
$('#titlecoop').onclick=()=>{$('#titlemessage').textContent='Multijogador ainda não disponível neste motor.'};
$('#titlefull').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch(e){$('#titlemessage').textContent=e.message}};
async function persist(){if(!engine?.running)return;const slot=key==='local'?'local-v12':key;await save(slot,{...engine.snapshot(),session,inventory:inventory.slots});saved=await load(slot);notice('Progresso salvo neste navegador')}
$('#save').onclick=()=>persist().catch(fail);$('#menu').onclick=async()=>{if(working)return;working=true;try{await persist()}catch(e){fail(e)}finally{engine?.stop();sound?.close();$('#game').hidden=true;$('#menu').hidden=true;if(key==='local'){title.show();refreshSaveCard();$('#setup').hidden=true}else $('#setup').hidden=false;working=false;controls(true)}};
function bag(){if(!engine?.running||engine.cutscene||engine.searchAction)return;dialogue.close();$('#inventory').hidden=!$('#inventory').hidden;engine.keys.clear();if(!$('#inventory').hidden)renderBag()}
function renderBag(){if(key==='local'){const c=$('#contents');c.className='slot-grid';drawGrid(c,inventory,inventory.slots,i=>{inventory.selected=i;inventory.draw($('#bar'));renderBag()},{numbers:true,selected:inventory.selected});$('#catalog').hidden=true;$('#search').parentElement.hidden=true;return}const c=$('#contents');c.replaceChildren();for(const s of inventory.slots.filter(Boolean)){const p=document.createElement('p');p.textContent=inventory.items.get(s.id).name+' × '+s.count;c.append(p)}if(!c.children.length)c.textContent='Inventário vazio';const query=$('#search').value.toLowerCase();$('#catalog').replaceChildren(...[...inventory.items.values()].filter(i=>String(i.name).toLowerCase().includes(query)).slice(0,60).map(i=>{const b=document.createElement('button');const icon=document.createElement('canvas');icon.width=icon.height=32;const label=document.createElement('span');label.textContent=i.name;b.append(icon,label);inventory.icon(icon,i).catch(console.warn);b.title=i.description||i.name;b.onclick=()=>{if(!inventory.add(i.id))notice('Inventário cheio');inventory.draw($('#bar'));renderBag()};return b}))}
const journal=()=>{if(engine?.running&&!engine.busy&&!engine.cutscene&&!engine.searchAction&&!engine.toolAction&&!dialogue.active&&!engine.paused())engine.interiorActions.journal()};$('#quests').onclick=journal;$('#bag').onclick=bag;$('#closebag').onclick=bag;$('#search').oninput=renderBag;$('#sound').onclick=()=>sound?.toggle().then(notice).catch(fail);const interact=()=>engine?.interact().catch(fail);$('#interact').onclick=interact;$('#world').addEventListener('click',e=>{const r=$('#world').getBoundingClientRect();const x=(e.clientX-r.left)*$('#world').width/r.width,y=(e.clientY-r.top)*$('#world').height/r.height;if(engine?.civicClick(x,y)){interact();return}engine?.faceClick(x,y);engine?.useTool()});$('#world').addEventListener('contextmenu',e=>{e.preventDefault();const r=$('#world').getBoundingClientRect();engine?.faceClick((e.clientX-r.left)*$('#world').width/r.width,(e.clientY-r.top)*$('#world').height/r.height);interact()});$('#closeobject').onclick=()=>engine?.interiorActions?.close();
async function full(){try{if(document.fullscreenElement)await document.exitFullscreen();else await $('#game').requestFullscreen()}catch(e){notice(e.message)}}$('#gamefull').onclick=full;$('#npcdiag').onclick=()=>{if(!engine?.running)return;const r=npcReport(engine);console.info('Diagnóstico NPCs',r);engine.interiorActions.open('Diagnóstico dos moradores',reportText(r),[['Copiar relatório',async()=>{try{await navigator.clipboard.writeText(JSON.stringify(r,null,2));notice('Relatório copiado')}catch{notice('Não foi possível copiar; use Baixar relatório.')}}],['Baixar relatório',()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(r,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='stardew-npcs-v21.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}]]);const p=$('#objectpanel').querySelector('p');p.style.whiteSpace='pre-wrap'};$('#gamemenu').onclick=()=>$('#menu').click();function resizeGame(){const c=$('#world'),g=$('#game');if(g.hidden)return;const r=g.getBoundingClientRect();const w=Math.max(320,Math.floor(r.width/3)*3),h=Math.max(240,Math.floor((document.fullscreenElement===g?r.height:Math.min(innerHeight-90,r.width*9/16))/3)*3);if(c.width!==w)c.width=w;if(c.height!==h)c.height=h}window.addEventListener('resize',resizeGame);document.addEventListener('fullscreenchange',resizeGame);const moving=['w','a','s','d','arrowup','arrowleft','arrowdown','arrowright'];window.addEventListener('keydown',e=>{if(!engine?.running||/^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(e.target.tagName)&&e.target.closest('#inventory'))return;const k=e.key.toLowerCase();if(k==='f11'){e.preventDefault();full();return}if(k==='g'&&!e.repeat){e.preventDefault();engine.gift().catch(fail);return}if(k==='c'&&!e.repeat){e.preventDefault();engine.useTool();return}if(k==='j'&&!e.repeat){e.preventDefault();journal();return}if(k==='tab'){e.preventDefault();bag();return}if(/^[0-9]$/.test(k)&&!engine.paused()){inventory.selected=k==='0'?9:Number(k)-1;inventory.draw($('#bar'));return}if(moving.includes(k)){e.preventDefault();engine.keys.add(k)}if(['e','x','enter'].includes(k)&&!e.repeat&&!e.target.closest('input,select,textarea')&&(k!=='enter'||!e.target.closest('button'))){e.preventDefault();interact()}if(k==='escape'){engine.interiorActions?.close();dialogue.close();$('#inventory').hidden=true;engine.keys.clear()}});window.addEventListener('keyup',e=>engine?.keys.delete(e.key.toLowerCase()));window.addEventListener('blur',()=>engine?.keys.clear());document.addEventListener('visibilitychange',()=>engine?.keys.clear());for(const b of document.querySelectorAll('[data-key]')){b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);engine?.keys.add(b.dataset.key)};for(const name of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(name,()=>engine?.keys.delete(b.dataset.key))}function hud(){if(engine?.running){resizeGame();$('#location').textContent=(engine.map.expedition?engine.map.label+' · '+engine.map.expedition.guards.length+' sent. · '+Math.min(2,engine.map.expedition.broken)+'/2 depósitos':engine.map.label)||engine.map.path.split('/').pop().replace(/\.(tmx|tbin|xnb)$/,'');if(session){const min=session.minutes;$('#clock').textContent=({spring:'Primavera',summer:'Verão',fall:'Outono',winter:'Inverno'})[session.season]+' '+session.day+' · '+String(Math.floor(min/60)%24).padStart(2,'0')+':'+String(min%60).padStart(2,'0')+' · '+session.money+'g · '+(session.energy??270)+' E'+(engine.map.expedition||engine.map.mineLobby?' · Vida '+(session.health??100)+'/100':'')}}requestAnimationFrame(hud)}requestAnimationFrame(hud);
