export function validateAnswer(response,expected,type='exact'){
 if(!['exact','identifier','json','algorithm-list'].includes(type))throw Error('Unknown answer type');
 if(typeof response!=='string'||typeof expected!=='string')return false;
 if(type==='exact')return response.trim()===expected;
 const unwrap=s=>{s=s.trim();const fence=s.match(/^\x60\x60\x60(?:json|text)?[ \t]*\r?\n([\s\S]*?)\r?\n\x60\x60\x60$/i);if(fence)return fence[1].trim();const inline=s.match(/^\x60([^\x60\r\n]+)\x60$/);return inline?inline[1].trim():s;};
 const a=unwrap(response),e=unwrap(expected);
 if(type==='identifier')return a===e;
 if(type==='json'){try{return JSON.stringify(JSON.parse(a))===JSON.stringify(JSON.parse(e));}catch{return false;}}
 const normalize=s=>s.split(',').map(x=>{x=x.trim();return /^sha-?256$/i.test(x)?'sha256':x;}).join(',');
 return normalize(a)===normalize(e);
}
