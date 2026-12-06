import {rankContext} from './relevance.js';
import {selectContext} from './context.js';
// Dependencies are explicit trusted metadata, not inferred from arbitrary source.
export function dependencyContext(question,items,budget){
 const ranked=rankContext(question,items);
 const byId=new Map(ranked.map(i=>[i.id,i]));
 if(byId.size!==items.length)throw Error('Duplicate context ID');
 const fallback=()=>({items,dropped:[],fallback:true});
 if(!ranked.some(i=>i.required||i.priority>0))return fallback();
 const roots=ranked.filter(i=>i.required||i.priority>0);
 const seen=new Set();
 function visit(i){
  if(seen.has(i.id))return true;
  seen.add(i.id);
  for(const id of i.dependencies||[]){if(!byId.has(id)||!visit(byId.get(id)))return false;}
  return true;
 }
 for(const root of roots)if(!visit(root))return fallback();
 const marked=ranked.map(i=>({...i,required:seen.has(i.id)}));
 if(marked.filter(i=>i.required).reduce((s,i)=>s+i.tokens,0)>budget)return fallback();
 // Only include the dependency closure; unrelated optional files can introduce unresolved imports.
 return {items:items.filter(i=>seen.has(i.id)),dropped:items.filter(i=>!seen.has(i.id)).map(i=>i.id),fallback:false};
}
