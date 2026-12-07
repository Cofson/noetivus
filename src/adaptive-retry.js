import {verifiedExecution} from './verified-execution.js';
export async function adaptiveRetry(task,{execute=verifiedExecution,maxAttempts=2,enabled=false,generationOptions={},...options}={}){
 if(!Number.isSafeInteger(maxAttempts)||maxAttempts<1||maxAttempts>3)throw Error('Invalid attempt limit');
 const attempts=[];let version;
 for(let i=0;i<maxAttempts;i++){
  const previous=attempts.at(-1);
  // Infrastructure failures must not trigger additional generation.
  if(previous&&!previous.verification?.results?.some(r=>['output-mismatch','execution-error'].includes(r.reason)&&r.cleanup===true))break;
  const reason=previous?.verification?.results?.find(r=>!r.passed)?.reason;
  const question=i?task.question+'\nPrevious attempt failed verification ('+reason+'). Check the requested argument order, return type and all business rules.':task.question;
  const run=await execute({...task,question},{...options,enabled:enabled&&i===0,expectedVersion:version,generationOptions:{...generationOptions,temperature:0,seed:42+i}});
  if(version&&run.modelVersion!==version)throw Error('Model changed between attempts');
  version=run.modelVersion;attempts.push(run);
  if(run.verified)break;
 }
 const last=attempts.at(-1);
 const sum=k=>attempts.reduce((s,a)=>s+a[k],0);
 return {...last,inputTokens:sum('inputTokens'),outputTokens:sum('outputTokens'),tokens:sum('tokens'),durationMs:sum('durationMs'),missingEvidence:[...new Set(attempts.flatMap(a=>a.missingEvidence??[]))],contextReduced:attempts.some(a=>a.contextReduced),strategy:attempts[0].strategy,fallback:attempts[0].fallback,fullContextRetry:enabled&&attempts.length>1,attempts};
}
