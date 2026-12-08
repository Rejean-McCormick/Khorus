interface Viewer {load(xml:string):Promise<unknown>;render():void;clear?():void;}
type Constructor=new(container:HTMLElement,opts:{autoResize:boolean;backend:string;drawTitle:boolean})=>Viewer;
let loadBundle:Promise<Constructor>|null=null;
/** Separate original-score viewer, never a scoring reference. No external URLs. */
export function validateViewerXml(xml:string):string {
 if(!xml||xml.length>5_000_000)throw Error('Partition trop volumineuse ou vide.');
 // Allow the usual external MusicXML DOCTYPE declaration but remove it before parsing.
 const clean=xml.replace(/<!DOCTYPE\s+(?:score-partwise|score-timewise)\s+(?:PUBLIC\s+"[^"<>]*"\s+"[^"<>]*"|SYSTEM\s+"[^"<>]*")\s*>/i,'');
 if(/<!DOCTYPE|<!ENTITY|<\?xml-stylesheet/i.test(clean))throw Error('Déclarations XML non prises en charge.');
 const doc=new DOMParser().parseFromString(clean,'application/xml');if(doc.querySelector('parsererror')||!['score-partwise','score-timewise'].includes(doc.documentElement.localName))throw Error('MusicXML invalide.');
 // This viewer does not need external images or hyperlinks.
 if(Array.from(doc.getElementsByTagName('*')).some(e=>['image','link'].includes(e.localName)||Array.from(e.attributes).some(a=>a.localName==='href'||a.localName==='src')))throw Error('Ressources externes non prises en charge.');
 return clean;
}
function bundle():Promise<Constructor>{if(loadBundle)return loadBundle;loadBundle=new Promise<Constructor>((resolve,reject)=>{const s=document.createElement('script');s.src='./vendor/osmd/osmd.min.js';s.onload=()=>{const c=(window as unknown as {opensheetmusicdisplay?:{OpenSheetMusicDisplay?:Constructor}}).opensheetmusicdisplay?.OpenSheetMusicDisplay;if(!c){s.remove();reject(Error('Bundle OSMD incompatible.'));}else resolve(c);};s.onerror=()=>{s.remove();reject(Error('OSMD absent : installer et lancer npm run setup:osmd puis npm run build.'));};document.head.append(s);}).catch(e=>{loadBundle=null;throw e;});return loadBundle;}
export class OriginalScoreViewer {
 private version=0;private viewer:Viewer|null=null;
 constructor(private container:HTMLElement){}
 clear(){this.version++;this.viewer?.clear?.();this.viewer=null;this.container.replaceChildren();}
 async show(file:File){this.clear();const version=this.version;if(file.size>5_000_000)throw Error('Partition trop volumineuse.');const xml=validateViewerXml(await file.text());const C=await bundle();if(version!==this.version)return;const host=document.createElement('div');this.container.append(host);const viewer=new C(host,{autoResize:false,backend:'svg',drawTitle:true});try{await viewer.load(xml);if(version!==this.version){viewer.clear?.();return;}viewer.render();this.viewer=viewer;}catch(e){host.remove();throw e;}}
}
