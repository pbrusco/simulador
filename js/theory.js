/**
 * Music Theory Engine for Diatonic Key / Mode Filtering.
 * Computes exact pitch-class containment for all 14 chord qualities across 7 scales/modes,
 * plus Roman numeral degree labels (I, ii, iii, IV, V, vi, vii°).
 */

export const CHROMATIC_NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export const SCALES = {
    major: {
        intervals: [0, 2, 4, 5, 7, 9, 11],
        label: { es: 'Mayor (Jónica)', en: 'Major (Ionian)' }
    },
    aeolian: {
        intervals: [0, 2, 3, 5, 7, 8, 10],
        label: { es: 'Menor (Eólica)', en: 'Natural Minor (Aeolian)' }
    },
    harmonic_minor: {
        intervals: [0, 2, 3, 5, 7, 8, 11],
        label: { es: 'Menor armónica', en: 'Harmonic Minor' }
    },
    dorian: {
        intervals: [0, 2, 3, 5, 7, 9, 10],
        label: { es: 'Dórica', en: 'Dorian' }
    },
    phrygian: {
        intervals: [0, 1, 3, 5, 7, 8, 10],
        label: { es: 'Frigia', en: 'Phrygian' }
    },
    lydian: {
        intervals: [0, 2, 4, 6, 7, 9, 11],
        label: { es: 'Lidia', en: 'Lydian' }
    },
    mixolydian: {
        intervals: [0, 2, 4, 5, 7, 9, 10],
        label: { es: 'Mixolidia', en: 'Mixolydian' }
    }
};

// Pitch-class intervals for every chord type in the simulator library
export const CHORD_TYPE_INTERVALS = {
    Major: [0, 4, 7],
    m:     [0, 3, 7],
    '7':   [0, 4, 7, 10],
    Maj7:  [0, 4, 7, 11],
    m7:    [0, 3, 7, 10],
    m7b5:  [0, 3, 6, 10],
    dim:   [0, 3, 6],
    dim7:  [0, 3, 6, 9],
    aug:   [0, 4, 8],
    mMaj7: [0, 3, 7, 11],
    '6':   [0, 4, 7, 9],
    m6:    [0, 3, 7, 9],
    sus2:  [0, 2, 7],
    sus4:  [0, 5, 7]
};

const ROMAN_UPPER = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
const ROMAN_LOWER = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii'];

/**
 * Normalize note name (handles enharmonic flats like Db -> C#).
 */
export function noteToPitchClass(note) {
    const flats = { Db: 'C#', Eb: 'D#', Gb: 'F#', Ab: 'G#', Bb: 'A#' };
    const norm = flats[note] || note;
    return CHROMATIC_NOTES.indexOf(norm);
}

/**
 * Returns the 7 pitch classes belonging to (keyRoot, scaleId) as a Set.
 */
export function getScalePitchSet(keyRoot, scaleId) {
    const rootPc = noteToPitchClass(keyRoot);
    const scale = SCALES[scaleId];
    if (rootPc === -1 || !scale) return null;
    return new Set(scale.intervals.map(iv => (rootPc + iv) % 12));
}

/**
 * Returns ordered scale degrees for (keyRoot, scaleId), each with:
 * { note, pc, degreeIndex, roman }
 */
export function getScaleDegrees(keyRoot, scaleId) {
    const rootPc = noteToPitchClass(keyRoot);
    const scale = SCALES[scaleId];
    if (rootPc === -1 || !scale) return [];

    const pitchSet = getScalePitchSet(keyRoot, scaleId);
    return scale.intervals.map((iv, degIdx) => {
        const pc = (rootPc + iv) % 12;
        const note = CHROMATIC_NOTES[pc];

        // Determine triad quality on this scale degree for exact Roman numeral casing
        const hasMaj3 = pitchSet.has((pc + 4) % 12);
        const hasMin3 = pitchSet.has((pc + 3) % 12);
        const hasP5   = pitchSet.has((pc + 7) % 12);
        const hasDim5 = pitchSet.has((pc + 6) % 12);
        const hasAug5 = pitchSet.has((pc + 8) % 12);

        let roman = ROMAN_UPPER[degIdx];
        if (hasMaj3 && hasAug5) roman = `${ROMAN_UPPER[degIdx]}+`;
        else if (hasMaj3 && hasP5) roman = ROMAN_UPPER[degIdx];
        else if (hasMin3 && hasDim5) roman = `${ROMAN_LOWER[degIdx]}°`;
        else if (hasMin3) roman = ROMAN_LOWER[degIdx];

        return { note, pc, degreeIndex: degIdx, roman };
    });
}

/**
 * Parse chord root & normalized quality from a library chord key (e.g. "C#m7 (Barre 4fr)", "D Open").
 */
export function parseChordKey(chordKey) {
    let root = chordKey[0];
    if (chordKey[1] === '#' || chordKey[1] === 'b') root += chordKey[1];

    let suffix = chordKey.substring(root.length);
    let type = 'Major';
    const pIdx = suffix.indexOf(' (');
    if (pIdx !== -1) {
        const t = suffix.substring(0, pIdx).trim();
        if (t) type = t;
    } else if (suffix.trim()) {
        type = suffix.trim();
    }
    type = type.replace(/Open/g, '').trim();
    if (type === '') type = 'Major';

    return { root, type };
}

/**
 * Returns true if the chord (all its pitch classes) fits strictly inside the given (keyRoot, scaleId).
 */
export function isChordInScale(chordKey, keyRoot, scaleId) {
    if (!keyRoot || keyRoot === 'All') return true;
    const pitchSet = getScalePitchSet(keyRoot, scaleId);
    if (!pitchSet) return true;

    const { root, type } = parseChordKey(chordKey);
    const rootPc = noteToPitchClass(root);
    const intervals = CHORD_TYPE_INTERVALS[type];
    if (rootPc === -1 || !intervals) return false;

    return intervals.every(iv => pitchSet.has((rootPc + iv) % 12));
}
