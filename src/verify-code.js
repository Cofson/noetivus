import {spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
// Experimental local runner. Docker is not a hardened multi-tenant security boundary.
export async function verifyCode({source,cases,image='node:24-bookworm-slim'}){
 if(typeof source!=='string'||Buffer.byteLength(source)>65536||!Array.isArray(cases)||!cases.length||cases.length>100||cases.some(c=>!Array.isArray(c.args)||!Object.hasOwn(c,'expected'))||Buffer.byteLength(JSON.stringify(cases))>65536)throw Error('Invalid verification job');
 if(!/^node:24-bookworm-slim(?:@sha256:[a-f0-9]{64})?$/.test(image))throw Error('Unsupported image');
 const name='noetivus-verify-'+randomUUID();
 // Each invocation receives one input only; expected results are compared on the host.
 const harness='const fs=require("node:fs");const vm=require("node:vm");const job=JSON.parse(fs.readFileSync(0,"utf8"));const ctx=vm.createContext({args:job.args},{codeGeneration:{strings:false,wasm:false}});const result=vm.runInContext(job.source+"\\n;JSON.stringify(solution(...args))",ctx,{timeout:1000});process.stdout.write(result);';
 const run=(args,input,timeout)=>new Promise(resolve=>{
  const p=spawn('docker',args,{stdio:['pipe','pipe','ignore']});let output='',timedOut=false,overflow=false;
  const timer=setTimeout(()=>{timedOut=true;p.kill('SIGKILL');},timeout);
  p.stdout.on('data',b=>{if(Buffer.byteLength(output)+b.length>65536){overflow=true;p.kill('SIGKILL');}else output+=b.toString();});
  p.stdin.on('error',()=>{});p.stdin.end(input);
  p.once('error',()=>{clearTimeout(timer);resolve({exitCode:null,timedOut,overflow,output});});
  p.once('close',exitCode=>{clearTimeout(timer);resolve({exitCode,timedOut,overflow,output});});
 });
 const results=[];
 for(const [i,c] of cases.entries()){
  const container=name+'-'+i;
  const result=await run(['run','-i','--pull=never','--name',container,'--network=none','--read-only','--cap-drop=ALL','--security-opt=no-new-privileges','--user=65534:65534','--memory=256m','--cpus=1','--pids-limit=64',image,'node','-e',harness],JSON.stringify({source,args:c.args}),10000);
  const cleanup=await run(['rm','-f',container],'',10000);
  let matched=false;try{matched=JSON.stringify(JSON.parse(result.output))===JSON.stringify(c.expected);}catch{}
  const passed=result.exitCode===0&&!result.timedOut&&!result.overflow&&cleanup.exitCode===0&&matched;
  results.push({index:i,passed,timedOut:result.timedOut,cleanup:cleanup.exitCode===0,exitCode:result.exitCode,reason:passed?null:result.timedOut?'timeout':result.overflow?'output-limit':cleanup.exitCode!==0?'cleanup-failed':result.exitCode!==0?'execution-error':'output-mismatch'});
  if(!passed)break;
 }
 return {verified:results.length===cases.length&&results.every(r=>r.passed),results};
}
