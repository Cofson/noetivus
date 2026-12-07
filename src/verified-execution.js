import {localExecution} from './local-execution.js';
import {verifyCode} from './verify-code.js';
export async function verifiedExecution(task,{execute=localExecution,verify=verifyCode,...options}={}){
 if(!Array.isArray(task.cases)||!task.cases.length)throw Error('Verification cases required');
 const start=performance.now();
 const run=await execute({...options,question:task.question+'\nReturn only JavaScript defining a synchronous function named solution. No markdown.',items:task.context,budget:task.budget});
 const source=run.response?.response;
 const input=run.response?.prompt_eval_count,output=run.response?.eval_count;
 if(![input,output].every(n=>Number.isSafeInteger(n)&&n>=0))throw Error('Invalid token counts');
 const verification=typeof source==='string'&&Buffer.byteLength(source)<=65536?await verify({source,cases:task.cases}):{verified:false};
 return {strategy:run.strategy,fallback:run.fallback,inputTokens:input,outputTokens:output,tokens:input+output,durationMs:performance.now()-start,verified:verification.verified===true};
}
