import {spawnSync} from 'node:child_process';
import {cpSync, mkdirSync, rmSync} from 'node:fs';
rmSync('dist',{recursive:true,force:true});
const result=spawnSync(process.platform==='win32'?'tsc.cmd':'tsc',['-p','tsconfig.json'],{stdio:'inherit',shell:process.platform==='win32'});
if(result.status!==0) process.exit(result.status??1);
mkdirSync('dist',{recursive:true}); cpSync('public','dist',{recursive:true});
console.log('Khorus: dist/ ready');
