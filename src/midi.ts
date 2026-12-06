import { digest, validateSong, type Song, type MusicNote, type Tempo } from './music.js';
// Standard MIDI File format 0/1, PPQ, no pitch bend. One candidate per track/channel.
export async function parseMidi(buffer: ArrayBuffer): Promise<Song[]> {
    if (buffer.byteLength > 10000000)
        throw Error('MIDI trop volumineux.');
    const d = new DataView(buffer), bytes = new Uint8Array(buffer);
    let p = 0;
    const need = (n: number, end = bytes.length) => { if (p + n > end)
        throw Error('MIDI tronqué.'); };
    const u8 = () => { need(1); return d.getUint8(p++); };
    const u16 = () => { need(2); const v = d.getUint16(p); p += 2; return v; };
    const u32 = () => { need(4); const v = d.getUint32(p); p += 4; return v; };
    const tag = () => { need(4); const v = String.fromCharCode(...bytes.subarray(p, p + 4)); p += 4; return v; };
    const vlq = (end: number) => { let v = 0; for (let i = 0; i < 4; i++) {
        need(1, end);
        const x = u8();
        v = (v << 7) | (x & 127);
        if (!(x & 128))
            return v;
    } throw Error('VLQ MIDI invalide.'); };
    if (tag() !== 'MThd')
        throw Error('En-tête MIDI invalide.');
    const size = u32();
    if (size < 6)
        throw Error('En-tête MIDI invalide.');
    const fmt = u16(), tracks = u16(), ppq = u16();
    if (fmt > 1 || !ppq || (ppq & 0x8000) || tracks > 256)
        throw Error('Format MIDI ou horloge SMPTE non pris en charge.');
    p += size - 6;
    const hash = await digest(buffer), tempos: Tempo[] = [{ beat: 0, bpm: 120 }], candidates: {
        key: string;
        voice: string;
        title: string;
        notes: MusicNote[];
    }[] = [];
    for (let t = 0; t < tracks; t++) {
        if (tag() !== 'MTrk')
            throw Error('Piste MIDI invalide.');
        const length = u32(), end = p + length;
        need(length);
        let tick = 0, running = 0, name = `Piste ${t + 1}`;
        const active = new Map<string, number[]>(), notes = new Map<number, MusicNote[]>(), bend = new Set<number>();
        while (p < end) {
            tick += vlq(end);
            need(1, end);
            let status = bytes[p];
            if (status >= 128) {
                p++;
                if (status < 240)
                    running = status;
                else
                    running = 0;
            }
            else {
                status = running;
                if (!status)
                    throw Error('Statut MIDI absent.');
            }
            if (status === 255) {
                need(1, end);
                const kind = u8(), n = vlq(end);
                need(n, end);
                if (kind === 0x51 && n === 3) {
                    const us = bytes[p] * 65536 + bytes[p + 1] * 256 + bytes[p + 2];
                    if (!us)
                        throw Error('Tempo MIDI nul.');
                    tempos.push({ beat: tick / ppq, bpm: 60000000 / us });
                }
                if (kind === 3)
                    name = new TextDecoder().decode(bytes.subarray(p, p + n));
                p += n;
                continue;
            }
            if (status === 240 || status === 247) {
                const n = vlq(end);
                need(n, end);
                p += n;
                continue;
            }
            if (status >= 240)
                throw Error('Événement MIDI non pris en charge.');
            const op = status >> 4, ch = status & 15;
            need(op === 12 || op === 13 ? 1 : 2, end);
            const a = u8(), b = op === 12 || op === 13 ? 0 : u8();
            if (a > 127 || b > 127)
                throw Error('Donnée MIDI invalide.');
            if (ch === 9)
                continue;
            if (op === 14 && (a !== 0 || b !== 64))
                bend.add(ch);
            const key = `${ch}:${a}`;
            if (op === 9 && b > 0) {
                const q = active.get(key) || [];
                q.push(tick);
                active.set(key, q);
            }
            else if (op === 8 || (op === 9 && b === 0)) {
                const q = active.get(key);
                if (!q?.length)
                    continue;
                const start = q.shift()!;
                if (tick <= start)
                    continue;
                const arr = notes.get(ch) || [];
                arr.push({ id: `midi:${t}:${ch}:${arr.length}`, midi: a, beat: start / ppq, duration: (tick - start) / ppq });
                notes.set(ch, arr);
            }
        }
        if ([...active.values()].some(x => x.length))
            throw Error('Notes MIDI sans fin.');
        for (const [ch, arr] of notes) {
            if (!bend.has(ch))
                candidates.push({ key: `${t}:${ch}`, voice: `${name} · canal ${ch + 1}`, title: name, notes: arr.sort((a, b) => a.beat - b.beat) });
        }
        p = end;
    }
    tempos.sort((a, b) => a.beat - b.beat);
    const ts: Tempo[] = [];
    for (const t of tempos) {
        if (ts.at(-1)?.beat === t.beat)
            ts[ts.length - 1] = t;
        else
            ts.push(t);
    }
    const out: Song[] = [];
    for (const c of candidates) {
        const s: Song = { ...c, id: hash + '-' + c.key, tempos: ts, sourceHash: hash, approved: false, warnings: ['MIDI : vérifier la piste et la mélodie avant approbation. Pédale et contrôleurs non interprétés.'] };
        try {
            validateSong(s);
            out.push(s);
        }
        catch { }
    }
    if (!out.length)
        throw Error('Aucune piste MIDI monodique sans pitch bend.');
    return out;
}
