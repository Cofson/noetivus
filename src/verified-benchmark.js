import {verifiedExecution} from './verified-execution.js';
export async function verifiedBenchmark(tasks,{execute=verifiedExecution,...options}={}){
 if(!Array.isArray(tasks)||!tasks.length||tasks.length>100)throw Error('Invalid tasks');
 const pairs=[];
 for(const [i,t] of tasks.entries()){
  const run=enabled=>execute(t,{...options,enabled});
  let baseline,candidate;
  if(i%2){candidate=await run(true);baseline=await run(false);}else{baseline=await run(false);candidate=await run(true);}
  pairs.push({id:t.id,baseline,candidate});
 }
 const summarize=key=>{const runs=pairs.map(p=>p[key]),tokens=runs.reduce((s,r)=>s+r.tokens,0),passed=runs.filter(r=>r.verified).length;return {tokens,passed,tokensPerVerifiedSuccess:passed?tokens/passed:null};};
 const baseline=summarize('baseline'),candidate=summarize('candidate');
 const regressions=pairs.filter(p=>p.baseline.verified&&!p.candidate.verified).length;
 const missingEvidenceCount=pairs.reduce((s,p)=>s+(p.candidate.missingEvidence??[]).length+(p.baseline.missingEvidence??[]).length,0);
 return {pairs,baseline,candidate,regressions,missingEvidenceCount,tokenReduction:baseline.tokens?1-candidate.tokens/baseline.tokens:null,qualityGate:baseline.passed===tasks.length&&candidate.passed===tasks.length&&regressions===0&&missingEvidenceCount===0,policyApplied:pairs.some(p=>['file','chunk'].includes(p.candidate.strategy)&&p.candidate.fallback===false&&p.candidate.contextReduced===true)};
}
