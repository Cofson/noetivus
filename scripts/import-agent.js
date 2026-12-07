import {createInterface} from 'node:readline';
import {summarizeAgentEvents} from '../src/agent-events.js';
const meta=JSON.parse(process.env.NOETIVUS_META||'{}');
if(!meta.id||!meta.project||!meta.task_type||typeof meta.success!=='boolean')throw Error('Set NOETIVUS_META');
const events=[];
for await(const line of createInterface({input:process.stdin,crlfDelay:Infinity})){
 if(!line.trim())continue;
 if(Buffer.byteLength(line)>8*1024*1024)throw Error('Event too large');
 const e=JSON.parse(line);
 if(['result','turn.completed'].includes(e.type)&&e.usage){if(events.length)throw Error('Multiple executions');events.push({type:e.type,usage:e.usage,duration_ms:e.duration_ms,model:e.model,is_error:e.is_error,subtype:e.subtype});}
}
console.log(JSON.stringify(summarizeAgentEvents(events,meta)));
