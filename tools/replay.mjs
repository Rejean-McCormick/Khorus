import {readFile} from 'node:fs/promises';import {replay} from '../dist/replay.js';
if(process.argv.length!==3){console.error('Usage: node tools/replay.mjs rapport-prive.json');process.exit(2);}
try{const result=await replay(JSON.parse(await readFile(process.argv[2],'utf8')));console.log(JSON.stringify({matches:result.matches,summary:result.summary},null,2));if(!result.matches)process.exitCode=1;}catch(e){console.error(String(e));process.exitCode=1;}
