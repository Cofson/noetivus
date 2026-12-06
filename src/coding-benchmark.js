import {ollamaGenerate} from './providers.js';
import {selectContext} from './context.js';
export async function codingBenchmark(tasks,{model,baseUrl,generate=ollamaGenerate}={}){
 if(!model||!Array.isArray(tasks)||!tasks.length)throw Error('Model and tasks required');
 const ids=new Set(),pairs=[];
 for(const t of tasks){
  if(typeof t.id!=='string'||ids.has(t.id)||typeof t.expected!=='string'||!t.expected.trim()||typeof t.question!=='string')throw Error('Invalid task');ids.add(t.id);
  const selected=selectContext(t.context,t.budget);
  const prompt=items=>[t.question,...items.map(i=>i.text)].join('\n\n');
  const run=async items=>{const r=await generate({model,baseUrl,prompt:prompt(items)});const input=r.prompt_eval_count,output=r.eval_count;if(!Number.isSafeInteger(input)||input<0||!Number.isSafeInteger(output)||output<0)throw Error('Invalid token counts');return {input,output,tokens:input+output,passed:typeof r.response==='string'&&r.response.trim()===t.expected.trim()};};
  let baseline,candidate;if(pairs.length%2===0){baseline=await run(t.context);candidate=await run(selected.items);}else{candidate=await run(selected.items);baseline=await run(t.context);}
  pairs.push({id:t.id,baseline,candidate,dropped:selected.dropped});
 }
 const sum=k=>pairs.reduce((a,p)=>a+p[k].tokens,0),passes=k=>pairs.filter(p=>p[k].passed).length;
 const baselineTokens=sum('baseline'),candidateTokens=sum('candidate'),baselinePassed=passes('baseline'),candidatePassed=passes('candidate');
 return {model,pairs,baselineTokens,candidateTokens,baselinePassed,candidatePassed,regressions:pairs.filter(p=>p.baseline.passed&&!p.candidate.passed).length,tokenReduction:baselineTokens?1-candidateTokens/baselineTokens:null,optimizerModelTokens:0,qualityGate:baselinePassed>0&&pairs.every(p=>!p.baseline.passed||p.candidate.passed)};
}