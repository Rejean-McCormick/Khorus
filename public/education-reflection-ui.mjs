import {educationReflection} from './education-reflection-core.mjs';
const get=id=>document.getElementById(id);
get('education-reflection').addEventListener('submit',event=>{
  event.preventDefault();
  try{
    const data=educationReflection(get('observation').value,get('adjustment').value);
    const href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)+'\n'],{type:'application/json'}));
    const a=document.createElement('a');a.href=href;a.download='khorus-ekole.json';a.click();setTimeout(()=>URL.revokeObjectURL(href),3000);
    get('education-status').textContent='Fichier prêt pour ton activité Ékole.';
  }catch(error){get('education-status').textContent=error instanceof Error?error.message:'Vérifie tes deux réponses.';}
});
