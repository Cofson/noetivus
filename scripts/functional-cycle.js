import {readFileSync} from 'node:fs';
import {discoverOllama} from '../src/discovery.js';
import {openFunctionalRegistry} from '../src/functional-registry.js';
import {functionalCycle} from '../src/functional-cycle.js';
const [train,holdout]=process.argv.slice(2);
if(!train||!holdout||!process.env.NOETIVUS_FUNCTIONAL_DB||process.env.NOETIVUS_ALLOW_DOCKER!=='1')throw Error('Datasets, functional DB and Docker opt-in required');
const registry=openFunctionalRegistry(process.env.NOETIVUS_FUNCTIONAL_DB);
try{
 const result=await functionalCycle({registry,training:JSON.parse(readFileSync(train,'utf8')),holdout:JSON.parse(readFileSync(holdout,'utf8')),models:await discoverOllama({baseUrl:process.env.OLLAMA_URL}),baseUrl:process.env.OLLAMA_URL,ast:process.env.NOETIVUS_AST==='1',intervalMs:Number(process.env.NOETIVUS_FUNCTIONAL_INTERVAL_MS||86400000),maxModels:Number(process.env.NOETIVUS_FUNCTIONAL_MAX_MODELS||1)});
 console.log(JSON.stringify(result,null,2));if(result.results.some(r=>r.state==='error'))process.exitCode=1;
}finally{registry.close();}
