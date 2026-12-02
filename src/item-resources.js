// Resource selection from the player's own item catalogue, independent of
// particular game IDs or bundled artwork.
const normalize=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function identity(item){return normalize([item.internalName,item.name,...(item.tags||[])].join(' '));}
const roles={
 stone:/^(?:stone|rock|pedra|slate)(?:\s|$)|item_stone/,
 ore:/\b(?:ore|minerio|carvao|coal)\b|item_.*_ore/,
 geode:/\b(?:geodes?|geodos?)\b|item_.*geode/,
 crystal:/\b(?:quartz|crystal|quartzo|cristal|gem|gema)\b/,
 creature:/\b(?:insect|shell|chitin|essence|slime|fiber|quitina|essencia|fibra|carapaca)\b|monster_drop/,
 salvage:/\b(?:trash|garbage|driftwood|scrap|recyclable|lixo|sucata|reciclavel|broken\s+glass|vidro\s+quebrado)\b|recycl/
};
export function resourceItems(inventory,role){
 const pattern=roles[role];if(!pattern||!inventory?.items)return [];
 return [...inventory.items.values()].filter(i=>!i.big&&!i.tool&&!i.id.startsWith('vale:')&&!i.id.startsWith('T:')&&Number.isInteger(i.sprite)&&i.sprite>=0&&pattern.test(identity(i))&&!/\b(?:crusher|ring|brick|fence|bar|necklace|machine|statue|flooring|triturador|anel|tijolo|cerca|barra)\b/.test(normalize(i.internalName||i.name))).sort((a,b)=>String(a.id).localeCompare(String(b.id),'en'));
}
export function hashResource(value){
 let n=2166136261;for(const c of String(value)){n=Math.imul(n^c.charCodeAt(0),16777619)}return n>>>0;
}
export function chooseResource(inventory,role,key){
 const pool=resourceItems(inventory,role);return pool.length?pool[hashResource(key)%pool.length]:null;
}
export function depositResource(inventory,node,level=1,seed=0){
 const role=node.kind==='vale:jade'?'crystal':node.kind==='vale:amber'?'ore':'stone';
 // One of the deposits per room can yield a geode if the imported
 // catalogue provides it. Other rocks provide ores or stone.
 const primary=node.id===0?'geode':role;
 const key=[seed,level,node.id,primary].join(':');
 return chooseResource(inventory,primary,key)||chooseResource(inventory,role,key)||inventory?.items.get(node.kind)||null;
}
export function binResource(inventory,session,key){
 return chooseResource(inventory,'salvage',[session.seed,session.year,session.season,session.day,key].join(':'))||inventory?.items.get('vale:salvage')||null;
}
