import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
const [train,holdout]=process.argv.slice(2);
const interval=Number(process.env.NOETIVUS_FUNCTIONAL_INTERVAL_MS||86400000);
if(!train||!holdout||!process.env.NOETIVUS_FUNCTIONAL_DB||process.env.NOETIVUS_ALLOW_DOCKER!=='1'||!Number.isSafeInteger(interval)||interval<60000||interval>604800000)throw Error('Invalid functional loop configuration');
const controller=new AbortController();
for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>controller.abort());
while(!controller.signal.aborted){
 await new Promise(resolve=>{
 const child=spawn(process.execPath,[fileURLToPath(new URL('./functional-cycle.js',import.meta.url)),train,holdout],{stdio:'inherit'});
 const stop=()=>child.kill('SIGTERM');
 controller.signal.addEventListener('abort',stop,{once:true});
 child.once('error',e=>console.error(e.message));
 child.once('close',code=>{controller.signal.removeEventListener('abort',stop);if(code!==0&&!controller.signal.aborted)console.error('Functional cycle failed');resolve();});
 });
 try{await delay(interval,undefined,{signal:controller.signal});}catch(e){if(e.name!=='AbortError')throw e;}
}
