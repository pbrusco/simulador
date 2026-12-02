/**
 * Acoustic Guitar Sound Manager using Karplus-Strong Plucked String Synthesis.
 * Produces warm, realistic acoustic guitar notes without any external audio files.
 */
export const SoundManager = {
    ctx: null,
    muted: false,
    activeTimers: [],

    // Standard tuning frequencies: String 6 (Low E) -> String 1 (High e)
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
     * Synthesize a single plucked guitar string using Karplus-Strong algorithm
     * rendered into an AudioBuffer for zero-glitch Web Audio playback.
     */
    playPluck(freq, delaySec = 0, gainLevel = 0.24, durationSec = 2.4) {
        if (this.muted) return;
        this.init();
        if (!this.ctx) return;
        if (this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
        }

        const sampleRate = this.ctx.sampleRate;
        const totalSamples = Math.floor(sampleRate * durationSec);
        const period = Math.max(2, Math.round(sampleRate / freq));

        const buffer = this.ctx.createBuffer(1, totalSamples, sampleRate);
        const data = buffer.getChannelData(0);

        // Initial excitation burst: smoothed noise simulating finger/pick pluck
        const ring = new Float32Array(period);
        let prevNoise = 0;
        for (let i = 0; i < period; i++) {
            const raw = Math.random() * 2 - 1;
            // Gentle low-pass on excitation for warm acoustic nylon/steel tone
            prevNoise = prevNoise * 0.45 + raw * 0.55;
            ring[i] = prevNoise;
        }

        // Decay factor slightly higher for bass notes so they ring naturally
        const decay = freq < 160 ? 0.9968 : (freq < 260 ? 0.9958 : 0.9948);

        let idx = 0;
        for (let i = 0; i < totalSamples; i++) {
            const nextIdx = (idx + 1) % period;
            const sample = ring[idx];
            data[i] = sample;
            // Karplus-Strong two-point averaging filter
            ring[idx] = (sample + ring[nextIdx]) * 0.5 * decay;
            idx = nextIdx;
        }

        // Play buffer through a subtle acoustic body resonance filter
        const source = this.ctx.createBufferSource();
        source.buffer = buffer;

        const bodyFilter = this.ctx.createBiquadFilter();
        bodyFilter.type = 'peaking';
        bodyFilter.frequency.value = 180;
        bodyFilter.Q.value = 1.2;
        bodyFilter.gain.value = 3.0;

        const gainNode = this.ctx.createGain();
        const startTime = this.ctx.currentTime + delaySec;
        gainNode.gain.setValueAtTime(gainLevel, startTime);
        gainNode.gain.exponentialRampToValueAtTime(0.001, startTime + durationSec);

        source.connect(bodyFilter);
        bodyFilter.connect(gainNode);
        gainNode.connect(this.ctx.destination);

        source.start(startTime);
    },

    /**
     * Play a chord either as a 'strum', 'arpeggio', or 'both' (strum then arpeggio).
     * Calls onStringPluck(stringNum) in sync with each played string for 3D vibration!
     */
    playChord(chordData, { mode = 'strum', onStringPluck = null } = {}) {
        if (!chordData) return;
        this.cancelScheduled();

        const positions = chordData.positions || chordData;
        const playable = [];
        for (let s = 6; s >= 1; s--) {
            const pos = positions.find(p => p.string === s);
            if (pos && pos.fret >= 0) {
                const freq = this.STRING_BASE_FREQS[s] * Math.pow(2, pos.fret / 12);
                playable.push({ string: s, fret: pos.fret, freq });
            }
        }

        const scheduleNote = (note, delaySec, gainLevel) => {
            if (!this.muted) {
                this.playPluck(note.freq, delaySec, gainLevel);
            }
            if (onStringPluck) {
                const timerId = setTimeout(() => onStringPluck(note.string), delaySec * 1000);
                this.activeTimers.push(timerId);
            }
        };

        if (mode === 'strum' || mode === 'both') {
            playable.forEach((n, idx) => {
                scheduleNote(n, idx * 0.036, 0.22);
            });
        }

        if (mode === 'arpeggio') {
            playable.forEach((n, idx) => {
                scheduleNote(n, idx * 0.26, 0.26);
            });
        } else if (mode === 'both') {
            const startAfter = playable.length * 0.036 + 0.55;
            playable.forEach((n, idx) => {
                scheduleNote(n, startAfter + idx * 0.25, 0.24);
            });
        }
    }
};
