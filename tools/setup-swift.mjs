import {existsSync, mkdirSync, readdirSync, copyFileSync} from 'node:fs';
import {join} from 'node:path';
const src='node_modules/onnxruntime-web/dist',dest='public/vendor/ort';
if(!existsSync(join(src,'ort.wasm.min.mjs'))){console.error('Installer localement : npm install --no-save --package-lock=false onnxruntime-web@1.22.0');process.exit(1);}
mkdirSync(dest,{recursive:true});for(const f of readdirSync(src)){if(f==='ort.wasm.min.mjs'||/^(ort-wasm|ort\.wasm).*\.(wasm|mjs|js)$/.test(f))copyFileSync(join(src,f),join(dest,f));}
for(const name of ['LICENSE','ThirdPartyNotices.txt']){const file=join('node_modules/onnxruntime-web',name);if(existsSync(file))copyFileSync(file,join(dest,name));}
console.log('Runtime ONNX copié. npm run build puis redémarrer. Ne pas annoncer validé avant les tests.');
