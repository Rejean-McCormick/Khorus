import {writeFileSync} from 'node:fs';
import http from 'node:http';
import {readFile,stat,lstat} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
const root=resolve('dist'), port=Number(process.env.PORT||4173);
const local=process.env.KHORUS_LOCAL_PACK_DIR?resolve(process.env.KHORUS_LOCAL_PACK_DIR):process.env.KHORUS_TEST_READY?null:resolve('repertoires-local');
const names=['Khorus-Catholic-v0.1.0.khoruspack','Khorus-Catholic-collecte01-prive.khoruspack','Khorus-Catholic-collecte02-prive.khoruspack'];
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.wasm':'application/wasm','.css':'text/css; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.txt':'text/plain; charset=utf-8'};
await stat(resolve(root,'index.html')).catch(()=>{console.error('Run npm run build first.');process.exit(1)});
async function localPacks(req,res){
 const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'};
 const host=req.headers.host,bound=server.address().port;
 if(req.method!=='GET'||!['localhost','127.0.0.1',`localhost:${bound}`,`127.0.0.1:${bound}`].includes(host)||req.headers.origin&&req.headers.origin!==`http://${host}`||['cross-site','same-site'].includes(req.headers['sec-fetch-site'])){res.writeHead(403,headers).end('[]');return;}
 try{const result=[];if(local){const marker=await lstat(resolve(local,'enabled')).catch(e=>{if(e.code==='ENOENT')return null;throw e;});if(marker?.isFile())for(const name of names){const file=resolve(local,name);const info=await lstat(file).catch(e=>{if(e.code==='ENOENT')return null;throw e;});if(!info)continue;if(!info.isFile()||info.size>5_000_000)throw Error('Invalid local file');const value=await readFile(file,'utf8');if(value.length>5_000_000)throw Error('Invalid local size');result.push(value.replace(/^\uFEFF/,''));}}res.writeHead(200,headers).end(JSON.stringify(result));}catch{res.writeHead(500,headers).end('[]');}
}
const server=http.createServer(async(req,res)=>{try{const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);if(pathname==='/__local-catholic-packs'){await localPacks(req,res);return;}const file=resolve(root,'.'+(pathname==='/'?'/index.html':pathname));if(!file.startsWith(root+sep)){res.writeHead(403).end();return;}const data=await readFile(file);res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});res.end(data);}catch{res.writeHead(404).end('Not found');}});
server.on('error',e=>{console.error(`Khorus server error: ${e.code??e.message}. Select another PORT.`);process.exitCode=1;});
server.listen(port,'127.0.0.1',()=>{const bound=server.address().port;if(process.env.KHORUS_TEST_READY)writeFileSync(process.env.KHORUS_TEST_READY,String(bound),'utf8');console.log(`Khorus: http://localhost:${bound}`);});
