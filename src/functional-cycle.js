import {modelKey} from './model-policy.js';
import {datasetProvenance} from './dataset-provenance.js';
import {verifiedBenchmark} from './verified-benchmark.js';
import {adaptiveRetry} from './adaptive-retry.js';
import {createHash} from 'node:crypto';
export function functionalDatasetKey(training,holdout){return createHash('sha256').update(JSON.stringify(datasetProvenance(training,holdout))).digest('hex');}
export async function functionalCycle({models,training,holdout,registry,benchmark=verifiedBenchmark,now=Date.now(),intervalMs=86400000,maxModels=1,ast=false,baseUrl,repeats=2,maxAttempts=4,retryTokenBudget=4096}){
 const provenance=datasetProvenance(training,holdout);
 const types=new Set([...training,...holdout].map(t=>t.task_type));
 if(types.size!==1||training.length<20||holdout.length<20)throw Error('Need one task type and at least 20 tasks per split');
 if(new Set(provenance.manifest.training).size!==training.length||new Set(provenance.manifest.holdout).size!==holdout.length)throw Error('Duplicate task content');
 if(!Number.isSafeInteger(intervalMs)||intervalMs<60000||!Number.isSafeInteger(maxModels)||maxModels<1||maxModels>8)throw Error('Invalid cycle limits');
 const taskType=[...types][0],datasetKey=functionalDatasetKey(training,holdout);
 const history=registry.history();
 const pending=models.map(m=>({...m,agent:'noetivus-local',agent_version:ast?'2':'1'})).filter(m=>modelKey(m)).map(identity=>{
 const last=history.find(h=>h.key===modelKey(identity)&&h.task_type===taskType);
 const same=last&&createHash('sha256').update(JSON.stringify(last.evidence.provenance)).digest('hex')===datasetKey;
 return {identity,last:same?last.recorded_at:0};
 }).filter(x=>now-x.last>=intervalMs||x.last===0).sort((a,b)=>a.last-b.last||a.identity.model.localeCompare(b.identity.model));
 const results=[];
 for(const {identity} of pending.slice(0,maxModels)){
  const options={execute:adaptiveRetry,model:identity.model,ast,baseUrl,repeats,maxAttempts,retryTokenBudget,store:{get:key=>modelKey(key)===modelKey(identity)?'chunk':null}};
  try{
   const trainReport=await benchmark(training,options),holdoutReport=await benchmark(holdout,options);
   const assessment=registry.evaluate(identity,'chunk',training,holdout,trainReport,holdoutReport);
   results.push({model:identity.model,version:identity.version,state:assessment.state,training:assessment.training,holdout:assessment.holdout});
  }catch(e){results.push({model:identity.model,version:identity.version,state:'error',error:String(e.message).slice(0,500)});}
 }
 return {datasetKey,taskType,pending:pending.length,results};
}
