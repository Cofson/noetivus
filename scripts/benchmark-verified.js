import {validateDataset} from '../src/dataset-validation.js';
import {readFileSync} from 'node:fs';
import {openPolicyStore} from '../src/local-policy-store.js';
import {adaptiveRetry} from '../src/adaptive-retry.js';
import {verifiedBenchmark} from '../src/verified-benchmark.js';
const [file,model]=process.argv.slice(2);
if(!file||!model||!process.env.NOETIVUS_POLICY_DB||process.env.NOETIVUS_ALLOW_DOCKER!=='1')throw Error('Dataset, model, policy DB and explicit Docker opt-in required');
const store=openPolicyStore(process.env.NOETIVUS_POLICY_DB);
try{console.log(JSON.stringify(await verifiedBenchmark(validateDataset(JSON.parse(readFileSync(file,'utf8'))),{execute:adaptiveRetry,retryTokenBudget:Number(process.env.NOETIVUS_RETRY_BUDGET||4096),maxAttempts:Number(process.env.NOETIVUS_ATTEMPTS||1),repeats:Number(process.env.NOETIVUS_REPEATS||1),model,store,baseUrl:process.env.OLLAMA_URL,ast:process.env.NOETIVUS_AST==='1'}),null,2));}finally{store.close();}
