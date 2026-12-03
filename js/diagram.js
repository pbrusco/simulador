import { FINGER_HEX } from './hand.js';

/**
 * Renders a crisp SVG Guitar Chord Diagram (standard vertical chart:
 * Left = String 6 Low E, Right = String 1 High e) with color-coded finger numbers,
 * barre bar, open 'O' and muted 'X' indicators, and starting fret label.
 */
export function renderChordSVG(chordData) {
    if (!chordData) return '';
    const positions = chordData.positions || chordData;

    const fretted = positions.filter(p => p.fret > 0);
    const minFret = fretted.length ? Math.min(...fretted.map(p => p.fret)) : 1;
    const maxFret = fretted.length ? Math.max(...fretted.map(p => p.fret)) : 1;

    const startFret = maxFret <= 4 ? 1 : minFret;
    const numFrets = 4;

    // Layout geometry
    const width = 166;
    const height = 148;
    const padLeft = 28;
    const padTop = 26;
    const stringSpacing = 22;
    const fretSpacing = 24;
    const boardW = stringSpacing * 5;
    const boardH = fretSpacing * numFrets;

    const stringX = (s) => padLeft + (6 - s) * stringSpacing; // s=6 -> left, s=1 -> right
    const fretY = (row) => padTop + row * fretSpacing;         // row=0 -> top line

    let svg = `<svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" class="chord-svg" xmlns="http://www.w3.org/2000/svg">`;

    // Fret number indicator if not starting at nut
    if (startFret > 1) {
        svg += `<text x="${padLeft - 8}" y="${padTop + fretSpacing * 0.65}" text-anchor="end" fill="var(--ink-muted)" font-size="11" font-weight="600" font-family="'Manrope', sans-serif">${startFret}fr</text>`;
    }

    // Nut or top fret line
    if (startFret === 1) {
        svg += `<rect x="${padLeft - 1}" y="${padTop - 3}" width="${boardW + 2}" height="5" rx="1.5" fill="var(--diagram-nut)"/>`;
    } else {
        svg += `<line x1="${padLeft}" y1="${padTop}" x2="${padLeft + boardW}" y2="${padTop}" stroke="var(--diagram-fret)" stroke-width="1.5"/>`;
    }

    // Horizontal fret lines
    for (let f = 1; f <= numFrets; f++) {
        const y = fretY(f);
        svg += `<line x1="${padLeft}" y1="${y}" x2="${padLeft + boardW}" y2="${y}" stroke="var(--diagram-fret)" stroke-width="1.2"/>`;
    }

    // Vertical strings (thicker for bass strings 6..4)
    const stringNames = ['E', 'A', 'D', 'G', 'B', 'e'];
    for (let s = 6; s >= 1; s--) {
        const x = stringX(s);
        const strokeW = s >= 4 ? 1.8 - (6 - s) * 0.2 : 1.05;
        svg += `<line x1="${x}" y1="${padTop}" x2="${x}" y2="${padTop + boardH}" stroke="var(--diagram-string)" stroke-width="${strokeW}"/>`;
        // String name at bottom
        svg += `<text x="${x}" y="${padTop + boardH + 15}" text-anchor="middle" fill="var(--ink-subtle)" font-size="10" font-weight="500" font-family="'Manrope', sans-serif">${stringNames[6 - s]}</text>`;
    }

    // Open (O) and Muted (X) markers above nut
    for (let s = 6; s >= 1; s--) {
        const x = stringX(s);
        const pos = positions.find(p => p.string === s);
        if (!pos) {
            // Muted X
            svg += `<text x="${x}" y="${padTop - 10}" text-anchor="middle" fill="var(--diagram-mute)" font-size="11" font-weight="700" font-family="'Manrope', sans-serif">×</text>`;
        } else if (pos.fret === 0) {
            // Open O
            svg += `<circle cx="${x}" cy="${padTop - 13}" r="4.2" fill="none" stroke="var(--diagram-open)" stroke-width="1.6"/>`;
        }
    }

    // Detect barre (same finger on 2+ strings at same fret)
    const byFinger = {};
    fretted.forEach(p => {
        if (p.finger >= 0 && p.finger < 4) {
            const key = `${p.finger}_${p.fret}`;
            if (!byFinger[key]) byFinger[key] = [];
            byFinger[key].push(p);
        }
    });

    const drawnBarreKeys = new Set();
    Object.entries(byFinger).forEach(([key, notes]) => {
        if (notes.length >= 2) {
            const fIdx = notes[0].finger;
            const fret = notes[0].fret;
            const row = fret - startFret;
            if (row < 0 || row >= numFrets) return;

            const xs = notes.map(n => stringX(n.string));
            const minX = Math.min(...xs);
            const maxX = Math.max(...xs);
            const y = padTop + (row + 0.5) * fretSpacing;
            const color = FINGER_HEX[fIdx] || '#3b82f6';

            svg += `<rect x="${minX - 8}" y="${y - 7}" width="${(maxX - minX) + 16}" height="14" rx="7" fill="${color}" fill-opacity="0.88"/>`;
            svg += `<text x="${(minX + maxX) / 2}" y="${y + 3.5}" text-anchor="middle" fill="#12100e" font-size="10" font-weight="800" font-family="'Manrope', sans-serif">${fIdx + 1}</text>`;
            drawnBarreKeys.add(key);
        }
    });

    // Individual fretted dots
    fretted.forEach(p => {
        const key = `${p.finger}_${p.fret}`;
        if (drawnBarreKeys.has(key)) return;

        const row = p.fret - startFret;
        if (row < 0 || row >= numFrets) return;

        const x = stringX(p.string);
        const y = padTop + (row + 0.5) * fretSpacing;
        const hasFinger = p.finger >= 0 && p.finger < 4;
        const color = hasFinger ? FINGER_HEX[p.finger] : '#94a3b8';
        const label = hasFinger ? (p.finger + 1).toString() : (p.finger === -1 ? 'T' : '●');

        svg += `<circle cx="${x}" cy="${y}" r="8" fill="${color}" stroke="var(--diagram-dot-stroke)" stroke-width="1.2"/>`;
        svg += `<text x="${x}" y="${y + 3.5}" text-anchor="middle" fill="#12100e" font-size="10" font-weight="800" font-family="'Manrope', sans-serif">${label}</text>`;
    });

    svg += `</svg>`;
    return svg;
}

/**
 * Generates a concise, actionable posture tip for beginners based on the current chord's mechanics.
 */
export function getBeginnerTip(chordData, lang = 'es') {
    if (!chordData) return '';
    const positions = chordData.positions || chordData;
    const tags = chordData.tags || [];

    const hasOpenStrings = positions.some(p => p.fret === 0);
    const hasMutedBass = !positions.some(p => p.string === 6);
    const isBarre = tags.includes('Barre') || (() => {
        const counts = {};
        for (const p of positions) {
            if (p.fret > 0 && p.finger >= 0) {
                const k = `${p.finger}_${p.fret}`;
                counts[k] = (counts[k] || 0) + 1;
                if (counts[k] >= 2) return true;
            }
        }
        return false;
    })();

    if (isBarre) {
        return lang === 'es'
            ? 'Cejilla: girá levemente el índice hacia su borde lateral y apoyá el pulgar en el centro trasero del mástil para hacer palanca.'
            : 'Barre: roll your index finger slightly onto its bony side and press your thumb against the center-back of the neck for firm support.';
    }

    // Compute longitudinal (elbow in) vs transversal (elbow out) presentation from active fingers
    const activeFretted = positions.filter(p => p.fret > 0 && p.finger >= 0 && p.finger < 4);
    let slopeStr = 0;
    if (activeFretted.length >= 2) {
        const sorted = [...activeFretted].sort((a, b) => a.finger - b.finger);
        slopeStr = sorted[sorted.length - 1].string - sorted[0].string; // negative => lower finger on bass, higher on treble (elbow in!)
    }

    if (hasOpenStrings && hasMutedBass) {
        return lang === 'es'
            ? 'Abrí ligeramente el codo hacia el clavijero, arqueá los dedos para dejar sonar las cuerdas al aire y evitá la 6ª cuerda (×).'
            : 'Open your elbow slightly toward the headstock, arch your fingers so open strings ring clearly, and avoid the muted 6th string (×).';
    }

    if (hasOpenStrings) {
        return lang === 'es'
            ? 'Presioná justo detrás del traste metálico (no encima) y mantené los dedos arqueados para no apagar las cuerdas al aire.'
            : 'Press just behind the fret wire (not on top of it) and keep your fingers arched so open strings ring cleanly.';
    }

    if (slopeStr <= -2) {
        return lang === 'es'
            ? 'Acercá el codo al cuerpo para atacar el acorde en diagonal desde el costado, manteniendo la muñeca recta y sin tensión.'
            : 'Tuck your elbow slightly toward your body to approach the chord diagonally from the side with a relaxed, straight wrist.';
    }

    if (slopeStr >= 2) {
        return lang === 'es'
            ? 'Separá levemente el codo del cuerpo hacia el clavijero para que el anular y meñique alcancen las cuerdas graves cómodamente.'
            : 'Move your elbow slightly out toward the headstock so your ring and pinky fingers reach the bass strings comfortably.';
    }

    return lang === 'es'
        ? 'Mantené el pulgar detrás del mástil frente al dedo medio y presioná justo detrás de cada traste con la punta del dedo.'
        : 'Keep your thumb behind the neck opposite your middle finger and fret just behind each wire with your fingertips.';
}
