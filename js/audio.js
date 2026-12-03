/**
 * Spanish Classical Guitar Sound Manager
 *
 * Uses the authentic sampled SoundFont 3 (`./soundfonts/spanish-classical.sf3`)
 * from ~/projects/partituras/ by parsing its RIFF `shdr` + `smpl` Ogg-Vorbis clips
 * directly in pure Web Audio API (zero external dependencies).
 * Falls back gracefully to Karplus-Strong plucked string synthesis on browsers
 * without native Ogg Vorbis decoding (e.g. Safari).
 */
export const SoundManager = {
    ctx: null,
    muted: false,
    activeTimers: [],

    // SF3 state
    sf3Url: './soundfonts/spanish-classical.sf3',
    sf3Samples: null,      // Array of { name, origPitch, pitchCorr, oggBytes, buffer, decodeFailed }
    sf3LoadPromise: null,
    sf3Failed: false,

    // Standard guitar tuning MIDI numbers: String 6 (E2=40) -> String 1 (E4=64)
    STRING_BASE_MIDI: {
        6: 40,
        5: 45,
        4: 50,
        3: 55,
        2: 59,
        1: 64
    },

    STRING_BASE_FREQS: {
        6: 82.41,
        5: 110.00,
        4: 146.83,
        3: 196.00,
        2: 246.94,
        1: 329.63
    },

    init() {
        if (!this.ctx && (window.AudioContext || window.webkitAudioContext)) {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        }
        this.preloadSoundfont();
    },

    /**
     * Fetch and index the SF3 Ogg-Vorbis sample headers in the background.
     */
    preloadSoundfont() {
        if (this.sf3LoadPromise || this.sf3Failed) return this.sf3LoadPromise;

        this.sf3LoadPromise = fetch(this.sf3Url)
            .then(res => {
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                return res.arrayBuffer();
            })
            .then(arrayBuf => {
                this.sf3Samples = this._parseSF3(arrayBuf);
                return this.sf3Samples;
            })
            .catch(err => {
                console.warn('SF3 load failed, using Karplus-Strong fallback:', err);
                this.sf3Failed = true;
                return null;
            });

        return this.sf3LoadPromise;
    },

    /**
     * Minimal RIFF SF3 parser extracting `smpl` Ogg-Vorbis slices and `shdr` pitch metadata.
     */
    _parseSF3(arrayBuf) {
        const view = new DataView(arrayBuf);
        const bytes = new Uint8Array(arrayBuf);

        const readStr = (off, len) => {
            let s = '';
            for (let i = 0; i < len; i++) {
                const c = bytes[off + i];
                if (c === 0) break;
                s += String.fromCharCode(c);
            }
            return s;
        };

        let smplOff = -1;
        let shdrOff = -1;
        let shdrLen = 0;

        const scan = (start, end) => {
            let o = start;
            while (o + 8 <= end) {
                const id = readStr(o, 4);
                const sz = view.getUint32(o + 4, true);
                if (id === 'RIFF' || id === 'LIST') {
                    scan(o + 12, o + 8 + sz);
                } else if (id === 'smpl') {
                    smplOff = o + 8;
                } else if (id === 'shdr') {
                    shdrOff = o + 8;
                    shdrLen = sz;
                }
                o += 8 + sz + (sz % 2);
            }
        };

        scan(0, arrayBuf.byteLength);
        if (smplOff < 0 || shdrOff < 0) return [];

        const samples = [];
        const recordCount = Math.floor(shdrLen / 46) - 1; // Last record is EOS sentinel

        for (let i = 0; i < recordCount; i++) {
            const b = shdrOff + i * 46;
            const name = readStr(b, 20);
            const start = view.getUint32(b + 20, true);
            const end = view.getUint32(b + 24, true);
            const origPitch = view.getUint8(b + 40);
            const pitchCorr = view.getInt8(b + 41);

            if (end > start && origPitch >= 24 && origPitch <= 96) {
                const magic = readStr(smplOff + start, 4);
                if (magic === 'OggS') {
                    samples.push({
                        name,
                        origPitch,
                        pitchCorr,
                        oggBytes: arrayBuf.slice(smplOff + start, smplOff + end),
                        buffer: null,
                        decoding: null,
                        decodeFailed: false
                    });
                }
            }
        }

        // Sort ascending by original MIDI pitch for fast nearest-neighbor lookup
        samples.sort((a, b) => a.origPitch - b.origPitch);
        return samples;
    },

    _findNearestSample(midi) {
        if (!this.sf3Samples || this.sf3Samples.length === 0) return null;
        let best = this.sf3Samples[0];
        let bestDist = Math.abs(best.origPitch - midi);
        for (let i = 1; i < this.sf3Samples.length; i++) {
            const s = this.sf3Samples[i];
            const d = Math.abs(s.origPitch - midi);
            if (d < bestDist) {
                bestDist = d;
                best = s;
            }
        }
        return best;
    },

    async _decodeSample(sample) {
        if (!sample || sample.decodeFailed || !this.ctx) return null;
        if (sample.buffer) return sample.buffer;
        if (sample.decoding) return sample.decoding;

        sample.decoding = this.ctx.decodeAudioData(sample.oggBytes.slice(0))
            .then(buf => {
                sample.buffer = buf;
                sample.decoding = null;
                return buf;
            })
            .catch(() => {
                sample.decodeFailed = true;
                sample.decoding = null;
                return null;
            });

        return sample.decoding;
    },

    toggleMute() {
        this.muted = !this.muted;
        if (this.muted) {
            this.cancelScheduled();
        } else if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
        return this.muted;
    },

    cancelScheduled() {
        this.activeTimers.forEach(id => clearTimeout(id));
        this.activeTimers = [];
    },

    /**
     * Play a single Spanish classical guitar note by MIDI pitch using SF3 sample,
     * falling back to Karplus-Strong synthesis if unavailable.
     */
    async playMidiNote(midi, delaySec = 0, gainLevel = 0.65) {
        if (this.muted) return;
        this.init();
        if (!this.ctx) return;
        if (this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
        }

        // Wait briefly for SF3 if still loading
        if (!this.sf3Samples && !this.sf3Failed && this.sf3LoadPromise) {
            await this.sf3LoadPromise;
        }

        const sample = this._findNearestSample(midi);
        const audioBuffer = sample ? await this._decodeSample(sample) : null;

        if (audioBuffer) {
            const source = this.ctx.createBufferSource();
            source.buffer = audioBuffer;
            const semitoneShift = (midi - sample.origPitch) - (sample.pitchCorr / 100);
            source.playbackRate.value = Math.pow(2, semitoneShift / 12);

            const gainNode = this.ctx.createGain();
            const startTime = this.ctx.currentTime + delaySec;
            const dur = Math.min(3.0, audioBuffer.duration / source.playbackRate.value);

            gainNode.gain.setValueAtTime(0.0001, startTime);
            gainNode.gain.linearRampToValueAtTime(gainLevel, startTime + 0.008);
            gainNode.gain.setValueAtTime(gainLevel, startTime + Math.max(0.15, dur - 0.5));
            gainNode.gain.exponentialRampToValueAtTime(0.001, startTime + dur);

            source.connect(gainNode);
            gainNode.connect(this.ctx.destination);
            source.start(startTime);
            source.stop(startTime + dur + 0.05);
            return;
        }

        // Fallback: Karplus-Strong synthesis
        const freq = 440 * Math.pow(2, (midi - 69) / 12);
        this.playPluckFallback(freq, delaySec, gainLevel * 0.35);
    },

    /**
     * Karplus-Strong acoustic fallback for browsers that cannot decode Ogg Vorbis.
     */
    playPluckFallback(freq, delaySec = 0, gainLevel = 0.24, durationSec = 2.4) {
        if (this.muted || !this.ctx) return;
        const sampleRate = this.ctx.sampleRate;
        const totalSamples = Math.floor(sampleRate * durationSec);
        const period = Math.max(2, Math.round(sampleRate / freq));

        const buffer = this.ctx.createBuffer(1, totalSamples, sampleRate);
        const data = buffer.getChannelData(0);

        const ring = new Float32Array(period);
        let prevNoise = 0;
        for (let i = 0; i < period; i++) {
            const raw = Math.random() * 2 - 1;
            prevNoise = prevNoise * 0.45 + raw * 0.55;
            ring[i] = prevNoise;
        }

        const decay = freq < 160 ? 0.9968 : (freq < 260 ? 0.9958 : 0.9948);
        let idx = 0;
        for (let i = 0; i < totalSamples; i++) {
            const nextIdx = (idx + 1) % period;
            const sample = ring[idx];
            data[i] = sample;
            ring[idx] = (sample + ring[nextIdx]) * 0.5 * decay;
            idx = nextIdx;
        }

        const source = this.ctx.createBufferSource();
        source.buffer = buffer;

        const gainNode = this.ctx.createGain();
        const startTime = this.ctx.currentTime + delaySec;
        gainNode.gain.setValueAtTime(gainLevel, startTime);
        gainNode.gain.exponentialRampToValueAtTime(0.001, startTime + durationSec);

        source.connect(gainNode);
        gainNode.connect(this.ctx.destination);
        source.start(startTime);
    },

    /**
     * Play a chord as 'strum', 'arpeggio', or 'both', syncing 3D string vibrations!
     */
    playChord(chordData, { mode = 'strum', onStringPluck = null } = {}) {
        if (!chordData) return;
        this.cancelScheduled();

        const positions = chordData.positions || chordData;
        const playable = [];
        for (let s = 6; s >= 1; s--) {
            const pos = positions.find(p => p.string === s);
            if (pos && pos.fret >= 0) {
                const midi = this.STRING_BASE_MIDI[s] + pos.fret;
                playable.push({ string: s, fret: pos.fret, midi });
            }
        }

        const scheduleNote = (note, delaySec, gainLevel) => {
            if (!this.muted) {
                this.playMidiNote(note.midi, delaySec, gainLevel);
            }
            if (onStringPluck) {
                const timerId = setTimeout(() => onStringPluck(note.string), delaySec * 1000);
                this.activeTimers.push(timerId);
            }
        };

        if (mode === 'strum' || mode === 'both') {
            playable.forEach((n, idx) => {
                scheduleNote(n, idx * 0.036, 0.55);
            });
        }

        if (mode === 'arpeggio') {
            playable.forEach((n, idx) => {
                scheduleNote(n, idx * 0.28, 0.70);
            });
        } else if (mode === 'both') {
            const startAfter = playable.length * 0.036 + 0.55;
            playable.forEach((n, idx) => {
                scheduleNote(n, startAfter + idx * 0.26, 0.65);
            });
        }
    },

    /**
     * Play an arbitrary polyphonic set of plucked notes [{ s: string, f: fret }]
     * without cancelling already-ringing notes (essential for fingerstyle scores).
     */
    playNotes(notes, { onStringPluck = null } = {}) {
        if (!notes || !notes.length) return;
        const microRoll = notes.length >= 3 ? 0.012 : 0;
        const gainLevel = notes.length >= 4 ? 0.52 : (notes.length >= 2 ? 0.60 : 0.68);
        notes.forEach((n, idx) => {
            const midi = this.STRING_BASE_MIDI[n.s] + n.f;
            const delaySec = idx * microRoll;
            if (!this.muted) {
                this.playMidiNote(midi, delaySec, gainLevel);
            }
            if (onStringPluck) {
                if (delaySec <= 0) {
                    onStringPluck(n.s);
                } else {
                    const timerId = setTimeout(() => onStringPluck(n.s), delaySec * 1000);
                    this.activeTimers.push(timerId);
                }
            }
        });
    }
};

// Pre-fetch the 1.6 MB Spanish Classical SF3 file in the background on load
SoundManager.preloadSoundfont();
