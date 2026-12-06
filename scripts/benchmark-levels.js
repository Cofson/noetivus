import {tasks} from '../examples/advanced-tasks.js';import {advancedBenchmark} from '../src/advanced-benchmark.js';
const [level,...models]=process.argv.slice(2);if(!['2','3','4','5','6','7','8'].includes(level)||!models.length)throw Error('Usage: node scripts/benchmark-levels.js LEVEL MODEL [MODEL...]');
if(level==='7'&&models.length<2)throw Error('Level 7 requires two installed models');
if(['3','4','5','6','7','8'].includes(level))throw Error('Code execution verifier not yet enabled; use level 2 for safe live validation');
const results=[];for(const model of models)results.push(await advancedBenchmark(tasks.filter(t=>t.level===2),{model,baseUrl:process.env.OLLAMA_URL,verify:async(t,response)=>typeof response==='string'&&response.trim()===t.expected}));
console.log(JSON.stringify({level,results},null,2));
