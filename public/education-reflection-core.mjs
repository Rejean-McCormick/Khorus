export function educationReflection(observation, adjustment){
  for(const v of [observation,adjustment])if(typeof v!=='string'||!v.trim()||v.length>900)throw Error('Observation et ajustement requis (900 caractères maximum).');
  return {format:'koa.education-artifact/1',tool:'khorus',status:'candidate',summary:'Observation : '+observation.trim()+' — Prochain essai : '+adjustment.trim()};
}
