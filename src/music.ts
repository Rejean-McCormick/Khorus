import {addBuiltinLyrics} from './catalog-lyrics.js';
import type { ReferenceNote } from './contracts.js';
import { midiHz } from './scoring.js';
export interface MusicNote {
    id: string;
    midi: number;
    beat: number;
    duration: number;
    lyric?: string;
    measure?: string;
}
export interface Tempo {
    beat: number;
    bpm: number;
}
export interface Song {
    id: string;
    title: string;
    voice: string;
    notes: MusicNote[];
    tempos: Tempo[];
    warnings: string[];
    sourceHash: string;
    approved: boolean;
    /** Optional local pedagogical classification; not part of the musical identity. */
    exercise?: boolean;
}
export const noteName = (m: number) => ['Do', 'Do♯', 'Ré', 'Ré♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'Si♭', 'Si'][((Math.round(m) % 12) + 12) % 12] + (Math.floor(Math.round(m) / 12) - 1);
export async function digest(data: string | ArrayBuffer) { const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data; const h = await crypto.subtle.digest('SHA-256', bytes); return Array.from(new Uint8Array(h), b => b.toString(16).padStart(2, '0')).join(''); }
export function secondsAt(beat: number, tempos: Tempo[]) { let sec = 0, last = 0, bpm = tempos[0]?.bpm || 100; for (const t of tempos) {
    if (t.beat > beat)
        break;
    sec += (t.beat - last) * 60 / bpm;
    last = t.beat;
    bpm = t.bpm;
} return sec + (beat - last) * 60 / bpm; }
export function reference(song: Song, from: number, to: number, speed = 1): ReferenceNote[] { if (!Number.isFinite(speed) || speed<=0) throw Error('Vitesse invalide.'); const notes = song.notes.slice(from, to); if (!notes.length)
    return []; const base = secondsAt(notes[0].beat, song.tempos); return notes.map(n => ({ id: n.id, targetMidi: n.midi, targetHz: midiHz(n.midi), startSec: (secondsAt(n.beat, song.tempos) - base) / speed, endSec: (secondsAt(n.beat + n.duration, song.tempos) - base) / speed })); }
export function validateSong(s: Song) {
    if (!s || typeof s.id !== 'string' || !s.id || typeof s.title !== 'string' || s.title.length > 512 || typeof s.voice !== 'string' || typeof s.sourceHash !== 'string' || typeof s.approved !== 'boolean' || (s.exercise!==undefined&&typeof s.exercise!=='boolean') || !Array.isArray(s.warnings) || !s.warnings.every(w=>typeof w==='string') || !Array.isArray(s.notes) || !s.notes.length || s.notes.length > 20000) throw Error('Mélodie invalide ou trop longue.');
    let end = -Infinity; const ids = new Set<string>();
    for (const n of s.notes) {
        if (!n || typeof n.id !== 'string' || !n.id || ids.has(n.id) || ![n.beat,n.duration,n.midi,n.beat+n.duration].every(Number.isFinite) || n.beat<0 || n.duration<=0 || n.midi<0 || n.midi>127 || (n.lyric!==undefined&&(typeof n.lyric!=='string'||n.lyric.length>1024)) || (n.measure!==undefined&&typeof n.measure!=='string')) throw Error('Note ou identité invalide.');
        if (n.beat < end - 1e-7) throw Error('Voix polyphonique : choisir une mélodie monodique.');
        ids.add(n.id); end=n.beat+n.duration;
    }
    if (!Array.isArray(s.tempos) || !s.tempos.length || s.tempos[0]?.beat!==0 || s.tempos.some((t,i)=>!t || !Number.isFinite(t.bpm)||t.bpm<10||t.bpm>500||!Number.isFinite(t.beat)||t.beat<0||(i>0&&t.beat<=s.tempos[i-1].beat))) throw Error('Tempo invalide.');
}
function normalizeTempos(tempos: Tempo[], warnings: string[]) { tempos.sort((a, b) => a.beat - b.beat); const out: Tempo[] = []; for (const t of tempos) {
    if (out.length && Math.abs(out.at(-1)!.beat - t.beat) < 1e-8)
        out[out.length - 1] = t;
    else
        out.push(t);
} if (!out.length || out[0].beat > 0) {
    out.unshift({ beat: 0, bpm: 100 });
    warnings.push('Tempo initial non indiqué : 100 BPM proposé.');
} return out; }
const children = (el: Element, tag: string) => Array.from(el.children).filter(e => e.localName === tag);
const child = (el: Element, tag: string) => children(el, tag)[0];
const txt = (el: Element | undefined, tag: string, def = '') => el ? child(el, tag)?.textContent?.trim() || def : def;
export async function parseMusicXML(xml: string): Promise<Song[]> {
    if (xml.length > 10000000)
        throw Error('MusicXML trop volumineux.');
    if (/<!ENTITY/i.test(xml))
        throw Error('Entités XML interdites.');
    const doc = new DOMParser().parseFromString(xml.replace(/<!DOCTYPE[^>]*>/gi, ''), 'application/xml');
    if (doc.querySelector('parsererror'))
        throw Error('XML invalide.');
    if (doc.documentElement.localName !== 'score-partwise')
        throw Error('Seul MusicXML score-partwise est pris en charge.');
    if (doc.querySelector('repeat, ending, segno, coda, sound[dal-segno], sound[dacapo], sound[dalsegno], sound[tocoda], sound[fine]'))
        throw Error('Reprises ou sauts non pris en charge : exporter une partition déroulée.');
    const hash = await digest(xml), title = doc.querySelector('work-title, movement-title')?.textContent?.trim() || 'Partition importée';
    const result: Song[] = [];
    for (const part of Array.from(doc.documentElement.children).filter(e => e.localName === 'part')) {
        const partId = part.getAttribute('id') || 'part';
        let divisions = 1, base = 0, transpose = 0, measureIndex = 0;
        const tracks = new Map<string, MusicNote[]>(), tempos: Tempo[] = [], ties = new Map<string, MusicNote>(), warnings: string[] = [];
        for (const measure of children(part, 'measure')) {
            measureIndex++;
            let pos = 0, max = 0, lastStart = 0;
            for (const e of Array.from(measure.children)) {
                if (e.localName === 'attributes') {
                    divisions = Number(txt(e, 'divisions', String(divisions)));
                    if (!Number.isFinite(divisions) || divisions <= 0)
                        throw Error('Divisions invalides');
                    const tr = child(e, 'transpose');
                    if (tr)
                        transpose = Number(txt(tr, 'chromatic', '0')) + 12 * Number(txt(tr, 'octave-change', '0'));
                }
                else if (e.localName === 'backup' || e.localName === 'forward') {
                    pos += (e.localName === 'backup' ? -1 : 1) * Number(txt(e, 'duration', '0')) / divisions;
                    if (pos < -1e-7)
                        throw Error('Position musicale invalide.');
                    max = Math.max(max, pos);
                }
                else if (e.localName === 'direction' || e.localName === 'sound') {
                    const sound = e.localName === 'sound' ? e : child(e, 'sound');
                    let bpm = Number(sound?.getAttribute('tempo') || 0);
                    const met = e.querySelector('metronome');
                    if (!bpm && met) {
                        const unit = txt(met, 'beat-unit', 'quarter');
                        const scale: Record<string, number> = { whole: 4, half: 2, quarter: 1, eighth: .5, '16th': .25 };
                        if (!scale[unit])
                            throw Error('Unité de tempo non prise en charge.');
                        bpm = Number(txt(met, 'per-minute', '0')) * scale[unit] * (child(met, 'beat-unit-dot') ? 1.5 : 1);
                    }
                    if (bpm > 0)
                        tempos.push({ beat: base + pos + Number(txt(e, 'offset', '0')) / divisions, bpm });
                }
                else if (e.localName === 'note') {
                    if (child(e, 'grace'))
                        throw Error('Appoggiatures non prises en charge dans ce prototype.');
                    if (child(e, 'unpitched'))
                        throw Error('Notes non pitchées non prises en charge.');
                    const dur = Number(txt(e, 'duration', '0')) / divisions;
                    if (!Number.isFinite(dur) || dur <= 0)
                        throw Error('Durée invalide.');
                    const chord = !!child(e, 'chord'), at = chord ? lastStart : pos;
                    if (!chord) {
                        lastStart = pos;
                        pos += dur;
                    }
                    max = Math.max(max, pos, at + dur);
                    if (child(e, 'rest'))
                        continue;
                    const pitch = child(e, 'pitch');
                    if (!pitch)
                        throw Error('Note sans hauteur.');
                    const semis: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
                    const midi = (Number(txt(pitch, 'octave')) + 1) * 12 + semis[txt(pitch, 'step')] + Number(txt(pitch, 'alter', '0')) + transpose;
                    const key = partId + '/' + txt(e, 'voice', '1') + '/' + txt(e, 'staff', '1');
                    const notes = tracks.get(key) || [];
                    tracks.set(key, notes);
                    const tieKey = key + '/' + midi;
                    const tieTypes = children(e, 'tie').map(t => t.getAttribute('type'));
                    const tieStart = tieTypes.includes('start'), tieStop = tieTypes.includes('stop');
                    if (tieStop) {
                        const prev = ties.get(tieKey);
                        if (!prev || Math.abs(prev.beat + prev.duration - (base + at)) > 1e-6)
                            throw Error('Liaison tie incohérente.');
                        prev.duration += dur;
                        if (!tieStart)
                            ties.delete(tieKey);
                        continue;
                    }
                    const n: MusicNote = { id: `${key}:${measureIndex}:${notes.length}`, midi, beat: base + at, duration: dur, lyric: txt(child(e, 'lyric'), 'text') || undefined, measure: measure.getAttribute('number') || String(measureIndex) };
                    notes.push(n);
                    if (tieStart)
                        ties.set(tieKey, n);
                }
            }
            base += max;
        }
        if (ties.size)
            throw Error('Liaison non terminée.');
        const normalized = normalizeTempos(tempos, warnings);
        for (const [voice, notes] of tracks) {
            notes.sort((a, b) => a.beat - b.beat);
            const song: Song = { id: hash + '-' + voice, title, voice, notes, tempos: normalized, warnings: [...warnings], sourceHash: hash, approved: false };
            try {
                validateSong(song);
                result.push(song);
            }
            catch { /* reject polyphonic candidates */ }
        }
    }
    if (!result.length)
        throw Error('Aucune voix monodique valide trouvée.');
    return result;
}
export async function demoSong(): Promise<Song> { const pitches = [64, 64, 64, 64, 64, 64, 64, 67, 60, 62, 64, 65, 65, 65, 65, 65, 64, 64, 64, 64, 62, 62, 64, 62, 67]; const durations = [1, 1, 2, 1, 1, 2, 1, 1, 1, 1, 4, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2]; let beat = 0; const notes = pitches.map((midi, i) => { const n = { id: `demo:${i}`, midi, beat, duration: durations[i] }; beat += n.duration; return n; }); return addBuiltinLyrics({ id: 'demo-jingle-bells-v1', title: 'Vive le vent — refrain simplifié', voice: 'Mélodie', notes, tempos: [{ beat: 0, bpm: 100 }], warnings: [], sourceHash: await digest(JSON.stringify(notes)), approved: true }); }
