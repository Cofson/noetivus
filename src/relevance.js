// Deterministic lexical ranking; no oracle labels or model calls.
const words=s=>new Set((s.toLowerCase().match(/[a-z_][a-z_0-9]*/g)||[]).filter(w=>w.length>2));
export function rankContext(question,items){const q=words(question);return items.map(i=>({...i,required:false,priority:[...words(i.id+' '+i.text)].filter(w=>q.has(w)).length}));}
