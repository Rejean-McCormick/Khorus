import { digest,validateSong,type Song,type MusicNote } from './music.js';
/** UltraStar single-player TXT. BPM is a quarter of the file beat rate.
 * Les conventions de hauteur doivent être explicites. Relative timing and duet are explicitly refused. */
export async function parseUltraStar(text:string):Promise<Song[]> {
    const lines=text.replace(/^\uFEFF/,'').split(/\r?\n/);const headers=new Map<string,string>();const notes:MusicNote[]=[];let excluded=0,ended=false;
    for(const line of lines){if(!line.trim())continue;if(line.startsWith('#')){const i=line.indexOf(':');if(i>0)headers.set(line.slice(1,i).toUpperCase(),line.slice(i+1).trim());continue;}
        if(/^P\s*\d/.test(line)||/^B\s/.test(line))throw Error('UltraStar : duo ou changements de BPM non pris en charge.');
        if(line.trim()==='E'){ended=true;break;}if(line.startsWith('- '))continue;
        const m=/^([:*FRG])\s+(-?\d+)\s+(\d+)\s+(-?\d+)\s?(.*)$/.exec(line);if(!m)throw Error('Ligne UltraStar non reconnue.');if(['F','R','G'].includes(m[1])){excluded++;continue;}
        notes.push({id:`us:${notes.length}`,beat:Number(m[2])/4,duration:Number(m[3])/4,midi:Number(m[4]),lyric:m[5]});
    }
    if(!ended||!notes.length||headers.get('RELATIVE')?.toUpperCase()==='YES')throw Error('UltraStar : fichier incomplet ou temps relatifs non pris en charge.');
    const bpm=Number(headers.get('BPM')?.replace(',','.'));const hash=await digest(text);const base=notes[0].beat;for(const n of notes)n.beat-=base;
    const version=headers.get('VERSION')||'';const shifts=version.startsWith('1.')?[48]:[0,48,60];const result:Song[]=[];for(const shift of shifts){const song:Song={id:hash+'-us-'+shift,sourceHash:hash,title:headers.get('TITLE')||'UltraStar',voice:`UltraStar · MIDI = valeur + ${shift}`,notes:notes.map(n=>({...n,midi:n.midi+shift})),tempos:[{beat:0,bpm}],approved:false,warnings:[`UltraStar : ${excluded} événement(s) rap/libres exclus à l’import. GAP et audio associé non appliqués ; référence relative à la première note. Vérifier la convention MIDI et le BPM ; ne jamais choisir selon le score.`]};try{validateSong(song);result.push(song);}catch{}}if(!result.length)throw Error('Aucune convention UltraStar valide.');return result;
}
