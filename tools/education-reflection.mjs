import {pathToFileURL} from 'node:url';
// Local reflection only. No access to recordings, pitch tracks, profiles, scores or lyrics.
import {writeFileSync} from 'node:fs';
import {educationReflection} from '../public/education-reflection-core.mjs';
export {educationReflection};
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [, ,observation,adjustment,out]=process.argv;
  if(!out||!out.endsWith('.json'))throw Error('Usage : node tools/education-reflection.mjs "observation" "ajustement" sortie.json');
  writeFileSync(out,JSON.stringify(educationReflection(observation,adjustment),null,2)+'\n',{flag:'wx'});
}
