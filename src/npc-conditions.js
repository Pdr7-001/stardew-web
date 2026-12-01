
export function characterCondition(value,s={}){if(value==null||value===true||String(value).trim()==='')return true;if(value===false)return false;let unknown=false;
 for(let term of String(value).split(',')){term=term.trim();if(!term)continue;let negate=false;if(term.startsWith('!')){negate=true;term=term.slice(1).trim()}const [cmd,...args]=term.split(/\s+/);let result;
 switch(cmd.toUpperCase()){case 'TRUE':result=true;break;case 'FALSE':result=false;break;case 'SEASON':result=args.some(a=>a.toLowerCase()===s.season);break;case 'YEAR':result=Number(s.year||1)>=Number(args[0]);break;case 'DAY_OF_MONTH':result=args.map(Number).includes(s.day||1);break;case 'PLAYER_HAS_MAIL':case 'PLAYER_HAS_FLAG':result=(s.mailReceived||[]).includes(args.at(-1));break;case 'PLAYER_FRIENDSHIP_POINTS':{const a=args.slice(1),name=a[0]?.toLowerCase(),min=Number(a[1]);result=name&&Number.isFinite(min)?(s.friendship?.[name]||0)>=min:undefined;break}default:result=undefined}
 if(result===undefined){unknown=true;continue}if(negate?result:!result)return false}
 return unknown?null:true}
export function characterEnabled(data,session){return !!data&&data.SpawnIfMissing!==false&&characterCondition(data.UnlockConditions,session)===true}
