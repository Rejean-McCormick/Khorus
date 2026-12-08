import {existsSync,mkdirSync,copyFileSync} from 'node:fs';
import {join} from 'node:path';
const src='node_modules/opensheetmusicdisplay',dst='public/vendor/osmd';
const bundle='build/opensheetmusicdisplay.min.js';
if(!existsSync(join(src,bundle)))throw Error('Install opensheetmusicdisplay@2.1.3 locally before running setup:osmd.');
mkdirSync(dst,{recursive:true});copyFileSync(join(src,bundle),join(dst,'osmd.min.js'));
for(const name of ['LICENSE','LICENSE.md','LICENSE.txt','AUTHORS','build/opensheetmusicdisplay.min.js.LICENSE.txt'])if(existsSync(join(src,name)))copyFileSync(join(src,name),join(dst,name.split('/').at(-1)));
console.log('OSMD bundle copied; rebuild and validate browser rendering.');
