import * as THREE from 'three';

/**
 * Procedural wood grain texture generator using HTML5 Canvas.
 */
function createWoodTexture({
    baseColor = '#4a2b18',
    grainColor = '#2c170b',
    highlightColor = '#663d24',
    streaks = 110,
    width = 512,
    height = 256,
    horizontal = true,
    bookmatch = false
} = {}) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, width, height);

    // Subtle tonal depth gradient across the wood
    if (bookmatch) {
        const g = ctx.createLinearGradient(0, 0, 0, height);
        g.addColorStop(0.0, 'rgba(60,25,8,0.12)');
        g.addColorStop(0.49, 'rgba(255,220,175,0.06)');
        g.addColorStop(0.50, 'rgba(70,35,12,0.16)'); // subtle bookmatch centerline
        g.addColorStop(0.51, 'rgba(255,220,175,0.06)');
        g.addColorStop(1.0, 'rgba(60,25,8,0.12)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, width, height);
    }

    for (let i = 0; i < streaks; i++) {
        const isHighlight = i % 4 === 0;
        ctx.strokeStyle = isHighlight ? highlightColor : grainColor;
        ctx.globalAlpha = isHighlight ? 0.14 : (0.10 + Math.random() * 0.22);
        ctx.lineWidth = 0.8 + Math.random() * 2.6;

        ctx.beginPath();
        if (horizontal) {
            const y = Math.random() * height;
            const amp = 1.5 + Math.random() * 6;
            ctx.moveTo(0, y);
            ctx.bezierCurveTo(
                width * 0.33, y + (Math.random() - 0.5) * amp * 2,
                width * 0.66, y + (Math.random() - 0.5) * amp * 2,
                width, y + (Math.random() - 0.5) * amp
            );
        } else {
            const x = Math.random() * width;
            const amp = 1.5 + Math.random() * 6;
            ctx.moveTo(x, 0);
            ctx.bezierCurveTo(
                x + (Math.random() - 0.5) * amp * 2, height * 0.33,
                x + (Math.random() - 0.5) * amp * 2, height * 0.66,
                x + (Math.random() - 0.5) * amp, height
            );
        }
        ctx.stroke();
    }

    // Fine wood pores
    ctx.globalAlpha = 0.07;
    ctx.fillStyle = grainColor;
    for (let i = 0; i < 3200; i++) {
        const x = Math.random() * width;
        const y = Math.random() * height;
        ctx.fillRect(x, y, horizontal ? 7 : 1.5, horizontal ? 1.5 : 7);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
}

/**
 * Procedural Spanish Classical Guitar Mosaic Rosette texture (transparent outside rings).
 */
function createSpanishRosetteTexture() {
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const cx = size / 2;
    const cy = size / 2;

    const drawRing = (rInner, rOuter, color) => {
        ctx.beginPath();
        ctx.arc(cx, cy, (rInner + rOuter) / 2, 0, Math.PI * 2);
        ctx.strokeStyle = color;
        ctx.lineWidth = rOuter - rInner;
        ctx.stroke();
    };

    // Inner & outer traditional ebony / ivory / burgundy purfling borders
    drawRing(168, 174, '#1a0f0a');
    drawRing(174, 179, '#f3e5c8');
    drawRing(179, 184, '#6b1d1d');
    drawRing(184, 189, '#1a0f0a');

    // Central mosaic tile band (alternating warm gold, ivory, burgundy, forest & ebony diamonds)
    const rMid = 207;
    drawRing(189, 225, '#2b160c');
    const segments = 48;
    const palette = ['#d4a259', '#f2e4c9', '#7d201c', '#2d4a35', '#f2e4c9', '#b87d3b'];
    for (let i = 0; i < segments; i++) {
        const a0 = (i / segments) * Math.PI * 2;
        const a1 = ((i + 0.85) / segments) * Math.PI * 2;
        const am = (a0 + a1) / 2;

        // Outer mosaic diamond
        ctx.fillStyle = palette[i % palette.length];
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a0) * rMid, cy + Math.sin(a0) * rMid);
        ctx.lineTo(cx + Math.cos(am) * (rMid + 14), cy + Math.sin(am) * (rMid + 14));
        ctx.lineTo(cx + Math.cos(a1) * rMid, cy + Math.sin(a1) * rMid);
        ctx.lineTo(cx + Math.cos(am) * (rMid - 14), cy + Math.sin(am) * (rMid - 14));
        ctx.closePath();
        ctx.fill();

        // Tiny contrasting center gem
        ctx.fillStyle = i % 2 === 0 ? '#1b0f0a' : '#f7ecd6';
        ctx.beginPath();
        ctx.arc(cx + Math.cos(am) * rMid, cy + Math.sin(am) * rMid, 3.2, 0, Math.PI * 2);
        ctx.fill();
    }

    drawRing(225, 230, '#1a0f0a');
    drawRing(230, 235, '#6b1d1d');
    drawRing(235, 240, '#f3e5c8');
    drawRing(240, 246, '#1a0f0a');

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

/**
 * Subtle wound-string bump texture for silver-plated copper bass strings (4th, 5th, 6th).
 */
function createWoundStringBump() {
    const canvas = document.createElement('canvas');
    canvas.width = 16;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    for (let y = 0; y < 128; y++) {
        const v = Math.round(128 + Math.sin(y * Math.PI * 0.5) * 90);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(0, y, 16, 1);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 38);
    return tex;
}

/**
 * Spanish Classical Nylon-String Guitar 3D Model
 *
 * True Right-Handed 3D Geometry:
 *  - X axis: Along the neck. Nut at X = -6.0, Headstock toward -X, 12th-fret body join at X = 0.0, Bridge at X = +6.0.
 *  - Y axis: Normal to fretboard. Fretboard top surface at Y = +0.15. Strings at Y = +0.255, pressed at Y = +0.192.
 *  - Z axis: Across fretboard width (-1.0 to +1.0).
 *      +Z = Bass side (String 6 Low E at Z = +0.70, closest to guitarist's chest)
 *      -Z = Treble side (String 1 High e at Z = -0.70, farthest from guitarist's chest)
 */
export class GuitarModel {
    constructor(scene) {
        this.scene = scene;
        this.group = new THREE.Group();
        this.scene.add(this.group);

        this.fretPositions = [];
        this.strings = []; // Index 0 = String 6 (Low E), Index 5 = String 1 (High e)
        this.stringBaseY = 0.255;
        this.stringPressedY = 0.192;
        this.fretboardTopY = 0.15;
        this.neckBackY = -0.58;
        this.nutX = -6.0;
        this.scaleLength = 12.0;

        this.stringVibrations = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
        this.stringPressTargets = { 1: null, 2: null, 3: null, 4: null, 5: null, 6: null };
        this.stringPressCurrent = {
            1: { amount: 0, x: -4.5, fretX: -4.3 },
            2: { amount: 0, x: -4.5, fretX: -4.3 },
            3: { amount: 0, x: -4.5, fretX: -4.3 },
            4: { amount: 0, x: -4.5, fretX: -4.3 },
            5: { amount: 0, x: -4.5, fretX: -4.3 },
            6: { amount: 0, x: -4.5, fretX: -4.3 }
        };

        this._buildNeckAndFretboard();
        this._buildSlottedClassicalHeadstock();
        this._buildClassicalBody();
        this._buildNylonStrings();
    }

    getNotePosition(stringNum, fret) {
        const idx = 6 - stringNum;
        if (!this.strings[idx]) return new THREE.Vector3();

        const z = this.strings[idx].z;
        let x;
        if (fret <= 0) {
            x = this.fretPositions[0] - 0.35;
        } else {
            const prevFretX = this.fretPositions[fret - 1];
            const currFretX = this.fretPositions[fret];
            x = THREE.MathUtils.lerp(prevFretX, currFretX, 0.64);
        }

        return new THREE.Vector3(x, this.stringBaseY, z);
    }

    getStringZ(stringNum) {
        const idx = 6 - stringNum;
        return this.strings[idx] ? this.strings[idx].z : 0;
    }

    getNeckBackY(z = 0) {
        const halfWidth = 0.98;
        const normalizedZ = THREE.MathUtils.clamp(z / halfWidth, -1, 1);
        const depth = Math.sqrt(Math.max(0, 1 - normalizedZ * normalizedZ));
        return -0.02 - depth * 0.56;
    }

    setPressedNotes(chordNotes) {
        for (let s = 1; s <= 6; s++) {
            this.stringPressTargets[s] = null;
        }
        if (!chordNotes) return;

        chordNotes.forEach(note => {
            if (note.fret > 0 && note.string >= 1 && note.string <= 6) {
                const pos = this.getNotePosition(note.string, note.fret);
                const fretX = this.fretPositions[note.fret] ?? pos.x;
                const existing = this.stringPressTargets[note.string];
                if (!existing || note.fret > existing.fret) {
                    this.stringPressTargets[note.string] = { fret: note.fret, x: pos.x, fretX };
                }
            }
        });
    }

    pluckString(stringNum) {
        this.stringVibrations[stringNum] = 1.0;
    }

    update(dt = 0.016) {
        const time = performance.now() * 0.06;
        const pressLerp = 1 - Math.exp(-dt * 12);
        const nutX = this.nutX;
        const bridgeX = this.nutX + this.scaleLength;
        const maxDrop = this.stringBaseY - this.stringPressedY;

        for (let s = 1; s <= 6; s++) {
            const idx = 6 - s;
            const strObj = this.strings[idx];
            if (!strObj) continue;

            const target = this.stringPressTargets[s];
            const curr = this.stringPressCurrent[s];
            const targetAmt = target ? 1.0 : 0.0;
            if (target) {
                if (curr.amount < 0.05) {
                    curr.x = target.x;
                    curr.fretX = target.fretX;
                } else {
                    curr.x = THREE.MathUtils.lerp(curr.x, target.x, pressLerp);
                    curr.fretX = THREE.MathUtils.lerp(curr.fretX, target.fretX, pressLerp);
                }
            }
            const prevAmt = curr.amount;
            curr.amount = THREE.MathUtils.lerp(curr.amount, targetAmt, pressLerp);
            if (Math.abs(curr.amount - targetAmt) < 0.001) curr.amount = targetAmt;

            const amp = this.stringVibrations[s];
            const needsGeomUpdate = (curr.amount > 0.001 || prevAmt > 0.001 || amp > 0.001);

            if (needsGeomUpdate) {
                const posAttr = strObj.mesh.geometry.attributes.position;
                const baseY = strObj.baseY;
                const baseZ = strObj.baseZ;
                const worldXArr = strObj.worldX;

                const vibStartX = curr.amount > 0.25 ? curr.fretX : nutX;
                const vibSpan = Math.max(0.5, bridgeX - vibStartX);
                const vibPhase = Math.sin(time * (1.2 + (7 - s) * 0.25)) * amp * 0.026;

                const px = curr.x;
                const drop = maxDrop * curr.amount;

                for (let v = 0; v < posAttr.count; v++) {
                    const wx = worldXArr[v];
                    let dy = 0;

                    if (drop > 0.0005 && wx > nutX && wx < bridgeX) {
                        let tent;
                        if (wx <= px) {
                            tent = (wx - nutX) / Math.max(0.1, px - nutX);
                        } else {
                            tent = (bridgeX - wx) / Math.max(0.1, bridgeX - px);
                        }
                        const distFromPress = wx - px;
                        const localCurve = Math.exp(-(distFromPress * distFromPress) / 0.22);
                        dy = -drop * (tent * 0.35 + localCurve * 0.65);
                    }

                    let dz = 0;
                    if (amp > 0.002 && wx > vibStartX && wx < bridgeX) {
                        const u = (wx - vibStartX) / vibSpan;
                        dz = Math.sin(Math.PI * u) * vibPhase;
                    }

                    posAttr.setY(v, baseY[v] + dy);
                    posAttr.setZ(v, baseZ[v] + dz);
                }
                posAttr.needsUpdate = true;
            }

            if (amp > 0.002) {
                strObj.mesh.material.emissiveIntensity = amp * 0.55;
                this.stringVibrations[s] *= Math.pow(0.18, dt);
            } else if (amp > 0) {
                strObj.mesh.material.emissiveIntensity = 0;
                this.stringVibrations[s] = 0;
            }
        }
    }

    _buildNeckAndFretboard() {
        // Deep Indian Rosewood / Ebony classical fretboard
        const ebonyRosewoodTex = createWoodTexture({
            baseColor: '#2c1810',
            grainColor: '#160b07',
            highlightColor: '#47271a',
            streaks: 130
        });
        ebonyRosewoodTex.repeat.set(2, 1);

        // Warm glossy Spanish Cedar neck back (matching user's classical guitar photos!)
        const spanishCedarTex = createWoodTexture({
            baseColor: '#9e5c2b',
            grainColor: '#6d3915',
            highlightColor: '#bd7740',
            streaks: 95
        });
        spanishCedarTex.repeat.set(2, 1);

        // 1. Fretboard (extends from nut X = -6.0 to soundhole edge X = +2.3, 19 frets span)
        const fretboardLength = 8.35;
        const fretboardGeo = new THREE.BoxGeometry(fretboardLength, 0.15, 2.0);
        const fretboardMat = new THREE.MeshStandardMaterial({
            map: ebonyRosewoodTex,
            roughness: 0.52,
            metalness: 0.03
        });
        const fretboard = new THREE.Mesh(fretboardGeo, fretboardMat);
        fretboard.position.set(this.nutX + fretboardLength / 2, 0.075, 0);
        fretboard.receiveShadow = true;
        fretboard.castShadow = true;
        this.group.add(fretboard);

        // Subtle dark rosewood edge trim (authentic Spanish guitar, no bulky plastic binding!)
        const edgeMat = new THREE.MeshStandardMaterial({ color: 0x3b2013, roughness: 0.42 });
        [-1.01, 1.01].forEach(zSide => {
            const edge = new THREE.Mesh(new THREE.BoxGeometry(fretboardLength, 0.148, 0.025), edgeMat);
            edge.position.set(this.nutX + fretboardLength / 2, 0.075, zSide);
            this.group.add(edge);
        });

        // 2. Curved C-Profile Glossy Spanish Cedar Neck Back (from nut to 12th-fret heel join)
        const neckCrossSection = new THREE.Shape();
        const halfW = 0.99;
        const neckDepth = 0.58;
        neckCrossSection.moveTo(-halfW, 0);
        const curveSteps = 24;
        for (let i = 0; i <= curveSteps; i++) {
            const t = i / curveSteps;
            const angle = Math.PI * t;
            const z = -Math.cos(angle) * halfW;
            const y = -Math.sin(angle) * neckDepth;
            neckCrossSection.lineTo(z, y);
        }
        neckCrossSection.lineTo(-halfW, 0);

        const neckLen = 6.2; // Joins body right at 12th fret (X = 0.0)
        const neckGeo = new THREE.ExtrudeGeometry(neckCrossSection, {
            depth: neckLen,
            bevelEnabled: false,
            steps: 1
        });
        neckGeo.rotateY(Math.PI / 2);

        this.cedarNeckMat = new THREE.MeshPhysicalMaterial({
            map: spanishCedarTex,
            roughness: 0.24,
            metalness: 0.02,
            clearcoat: 0.65,
            clearcoatRoughness: 0.18
        });
        const neckBack = new THREE.Mesh(neckGeo, this.cedarNeckMat);
        neckBack.position.set(this.nutX - 0.05, 0.0, 0);
        neckBack.castShadow = true;
        neckBack.receiveShadow = true;
        this.group.add(neckBack);

        // Sculpted Spanish Heel (Tacón) strictly BELOW the fretboard (y <= -0.12 even after bevel!)
        const heelShape = new THREE.Shape();
        heelShape.moveTo(-1.05, -0.52);
        heelShape.quadraticCurveTo(-0.35, -0.62, -0.05, -1.95);
        heelShape.lineTo(0.40, -1.95);
        heelShape.lineTo(0.40, -0.36);
        heelShape.lineTo(-1.05, -0.36);
        heelShape.closePath();

        const heelGeo = new THREE.ExtrudeGeometry(heelShape, {
            depth: 1.10,
            bevelEnabled: true,
            bevelSize: 0.22,
            bevelThickness: 0.22,
            bevelSegments: 5
        });
        heelGeo.translate(0, 0, -0.55);
        const heel = new THREE.Mesh(heelGeo, this.cedarNeckMat);
        heel.position.set(0.0, 0.0, 0);
        heel.castShadow = true;
        this.group.add(heel);

        // 3. Bone Nut & Warm Brass/Nickel-Silver Fret Wires (1..18)
        const fretMat = new THREE.MeshStandardMaterial({
            color: 0xd9c79e, // Warm classic nickel-brass tint (like real classical frets)
            metalness: 0.86,
            roughness: 0.22
        });
        const nutMat = new THREE.MeshPhysicalMaterial({
            color: 0xf8f3e3,
            roughness: 0.22,
            clearcoat: 0.35
        });
        const sideDotMat = new THREE.MeshStandardMaterial({
            color: 0xf0e4c8,
            roughness: 0.25
        });
        const subtleInlayMat = new THREE.MeshStandardMaterial({
            color: 0x6b4b35, // Very understated warm wood/amber position dot so fretboard stays classical yet navigable
            roughness: 0.4
        });

        for (let i = 0; i <= 18; i++) {
            const dist = this.scaleLength - (this.scaleLength / Math.pow(2, i / 12));
            const fretX = this.nutX + dist;
            this.fretPositions.push(fretX);

            if (i === 0) {
                // Classical Bone Nut with subtle beveled crown
                const nut = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.17, 2.02), nutMat);
                nut.position.set(fretX - 0.07, 0.205, 0);
                nut.castShadow = true;
                this.group.add(nut);
            } else if (fretX < 2.25) {
                const wire = new THREE.Mesh(
                    new THREE.CylinderGeometry(0.030, 0.034, 1.98, 10),
                    fretMat
                );
                wire.rotation.x = Math.PI / 2;
                wire.position.set(fretX, 0.166, 0);
                wire.castShadow = true;
                this.group.add(wire);
            }

            // Classical side markers on top (+Z bass) edge at 5, 7, 9, 12 (plus subtle 3rd fret)
            if ([3, 5, 7, 9, 12].includes(i)) {
                const prevX = this.fretPositions[i - 1];
                const centerX = (fretX + prevX) / 2;

                // Crisp ivory/gold side dot on top (+Z) edge for Guitarist POV!
                const sideDot = new THREE.Mesh(new THREE.CircleGeometry(0.036, 14), sideDotMat);
                sideDot.position.set(centerX, 0.075, 1.024);
                this.group.add(sideDot);

                // Subtle understated fretboard reference dot (keeps Spanish aesthetic while helping beginners!)
                if (i === 12) {
                    [-0.48, 0.48].forEach(zOff => {
                        const dot = new THREE.Mesh(new THREE.CircleGeometry(0.065, 18), subtleInlayMat);
                        dot.rotation.x = -Math.PI / 2;
                        dot.position.set(centerX, 0.152, zOff);
                        this.group.add(dot);
                    });
                } else {
                    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.065, 18), subtleInlayMat);
                    dot.rotation.x = -Math.PI / 2;
                    dot.position.set(centerX, 0.152, 0);
                    this.group.add(dot);
                }
            }
        }
    }

    /**
     * Iconic Spanish Classical Slotted Headstock (Pala Calada) with:
     * - Sculpted classical crown silhouette
     * - Two parallel longitudinal slots carved straight through the wood
     * - 6 white bone/plastic horizontal capstan rollers inside the slots
     * - Gilded brass side tuner plates & 6 ivory/pearloid tuning buttons
     */
    _buildSlottedClassicalHeadstock() {
        const headGroup = new THREE.Group();
        headGroup.position.set(this.nutX - 0.10, 0.04, 0);
        headGroup.rotation.z = 0.24; // Authentic steeper ~14° classical headstock back-angle
        this.group.add(headGroup);

        const headTopTex = createWoodTexture({
            baseColor: '#422011',
            grainColor: '#210e06',
            highlightColor: '#61331d',
            streaks: 70
        });
        const headMat = new THREE.MeshPhysicalMaterial({
            map: headTopTex,
            roughness: 0.22,
            metalness: 0.04,
            clearcoat: 0.72,
            clearcoatRoughness: 0.15
        });

        // Build headstock outline in XY (X = length toward -X, Y = width along Z before rotating flat)
        const outline = new THREE.Shape();
        outline.moveTo(0.0, -1.00);
        outline.lineTo(-2.75, -1.06);
        // Sculpted classical crown wave at tip
        outline.bezierCurveTo(-3.12, -1.02, -3.12, -0.45, -2.95, -0.30);
        outline.bezierCurveTo(-3.18, -0.15, -3.18, 0.15, -2.95, 0.30);
        outline.bezierCurveTo(-3.12, 0.45, -3.12, 1.02, -2.75, 1.06);
        outline.lineTo(0.0, 1.00);
        outline.closePath();

        // Carve the TWO iconic classical parallel slots!
        [-0.46, 0.46].forEach(slotCenter => {
            const hole = new THREE.Path();
            const xStart = -0.58;
            const xEnd = -2.42;
            const halfSlotW = 0.20;
            hole.moveTo(xStart, slotCenter - halfSlotW);
            hole.lineTo(xEnd, slotCenter - halfSlotW);
            hole.absarc(xEnd, slotCenter, halfSlotW, -Math.PI / 2, Math.PI / 2, true);
            hole.lineTo(xStart, slotCenter + halfSlotW);
            hole.absarc(xStart, slotCenter, halfSlotW, Math.PI / 2, -Math.PI / 2, true);
            outline.holes.push(hole);
        });

        const headGeo = new THREE.ExtrudeGeometry(outline, {
            depth: 0.24,
            bevelEnabled: true,
            bevelSize: 0.025,
            bevelThickness: 0.02,
            bevelSegments: 3
        });
        // Rotate so shape lies in XZ plane and thickness is along Y
        headGeo.rotateX(Math.PI / 2);
        const headstockMesh = new THREE.Mesh(headGeo, headMat);
        headstockMesh.position.set(0, 0.08, 0);
        headstockMesh.castShadow = true;
        headstockMesh.receiveShadow = true;
        headGroup.add(headstockMesh);

        // Decorative brass tuner plates along both outer sides + 6 white rollers + 6 pearloid buttons
        const brassMat = new THREE.MeshStandardMaterial({
            color: 0xd4af5a,
            metalness: 0.85,
            roughness: 0.26
        });
        const rollerMat = new THREE.MeshPhysicalMaterial({
            color: 0xf7f2e4,
            roughness: 0.25,
            clearcoat: 0.4
        });
        const pearlButtonMat = new THREE.MeshPhysicalMaterial({
            color: 0xfbf8f0,
            roughness: 0.16,
            metalness: 0.05,
            clearcoat: 0.85,
            clearcoatRoughness: 0.12
        });

        const rollerXs = [-0.90, -1.50, -2.10];

        [-1, 1].forEach(side => {
            // Engraved-look brass side plate
            const plate = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.20, 0.045), brassMat);
            plate.position.set(-1.50, -0.04, side * 1.055);
            headGroup.add(plate);

            rollerXs.forEach(rx => {
                // Horizontal white capstan roller spanning across the slot!
                const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.56, 14), rollerMat);
                roller.rotation.x = Math.PI / 2;
                roller.position.set(rx, -0.04, side * 0.46);
                roller.castShadow = true;
                headGroup.add(roller);

                // Brass worm gear wheel on the side plate
                const gear = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.04, 14), brassMat);
                gear.rotation.x = Math.PI / 2;
                gear.position.set(rx, -0.04, side * 1.09);
                headGroup.add(gear);

                // Shaft extending downward-back from side plate (classic classical tuner angle!)
                const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.34, 10), brassMat);
                shaft.position.set(rx, -0.22, side * 1.13);
                shaft.rotation.x = side * 0.22;
                headGroup.add(shaft);

                // Sculpted oval pearloid tuning button
                const btnGeo = new THREE.SphereGeometry(0.15, 14, 12);
                btnGeo.scale(1.25, 0.92, 0.38);
                const button = new THREE.Mesh(btnGeo, pearlButtonMat);
                button.position.set(rx, -0.42, side * 1.18);
                button.rotation.y = Math.PI / 2;
                button.castShadow = true;
                headGroup.add(button);
            });
        });
    }

    /**
     * Spanish Classical Guitar Body:
     * - Warm glossy bookmatched Western Red Cedar soundboard
     * - Dark Indian Rosewood sides + cream/ebony perimeter purfling
     * - Authentic Spanish Mosaic Rosette + interior luthier label
     * - Classical Rosewood Tie-Block Bridge with bone saddle
     */
    _buildClassicalBody() {
        const cedarTopTex = createWoodTexture({
            baseColor: '#c98849',
            grainColor: '#9c6028',
            highlightColor: '#dfa567',
            streaks: 160,
            bookmatch: true
        });
        const rosewoodSideTex = createWoodTexture({
            baseColor: '#452012',
            grainColor: '#260f07',
            highlightColor: '#63331e',
            streaks: 90
        });

        // Authentic Spanish Classical silhouette (joins neck cleanly at 12th fret X = 0.0)
        const shape = new THREE.Shape();
        shape.moveTo(0.0, 0.95);
        // Upper bout (rounder classical shoulders)
        shape.bezierCurveTo(0.8, 2.75, 2.5, 3.05, 3.3, 1.85);
        // Waist
        shape.bezierCurveTo(3.75, 1.25, 4.2, 1.35, 4.7, 2.35);
        // Lower bout
        shape.bezierCurveTo(5.5, 3.85, 8.6, 3.85, 9.8, 0.0);
        // Symmetric bottom half
        shape.bezierCurveTo(8.6, -3.85, 5.5, -3.85, 4.7, -2.35);
        shape.bezierCurveTo(4.2, -1.35, 3.75, -1.25, 3.3, -1.85);
        shape.bezierCurveTo(2.5, -3.05, 0.8, -2.75, 0.0, -0.95);
        shape.closePath();

        const bodyGeo = new THREE.ExtrudeGeometry(shape, {
            depth: 2.25,
            bevelEnabled: true,
            bevelSegments: 4,
            steps: 2,
            bevelSize: 0.12,
            bevelThickness: 0.07
        });

        const topMat = new THREE.MeshPhysicalMaterial({
            map: cedarTopTex,
            roughness: 0.22,
            metalness: 0.02,
            clearcoat: 0.72,
            clearcoatRoughness: 0.16
        });
        const sideMat = new THREE.MeshPhysicalMaterial({
            map: rosewoodSideTex,
            roughness: 0.26,
            metalness: 0.02,
            clearcoat: 0.65,
            clearcoatRoughness: 0.18
        });

        const bodyMesh = new THREE.Mesh(bodyGeo, [topMat, sideMat]);
        bodyMesh.rotation.x = Math.PI / 2;
        bodyMesh.position.y = -0.02;
        bodyMesh.receiveShadow = true;
        bodyMesh.castShadow = true;
        this.group.add(bodyMesh);

        // Soundhole (dark interior cavity) + Interior Luthier Label + Spanish Mosaic Rosette
        const holeCenterX = 3.38;
        const hole = new THREE.Mesh(
            new THREE.CircleGeometry(1.16, 40),
            new THREE.MeshStandardMaterial({ color: 0x0b0604, roughness: 1.0 })
        );
        hole.rotation.x = -Math.PI / 2;
        hole.position.set(holeCenterX, 0.055, 0);
        this.group.add(hole);

        // Subtle warm parchment luthier label visible inside the soundhole
        const label = new THREE.Mesh(
            new THREE.PlaneGeometry(0.95, 0.65),
            new THREE.MeshStandardMaterial({ color: 0x3b2c1d, roughness: 0.9 })
        );
        label.rotation.x = -Math.PI / 2;
        label.position.set(holeCenterX + 0.05, 0.057, 0);
        this.group.add(label);

        // Spanish Mosaic Rosette ring
        const rosette = new THREE.Mesh(
            new THREE.PlaneGeometry(3.32, 3.32),
            new THREE.MeshStandardMaterial({
                map: createSpanishRosetteTexture(),
                transparent: true,
                roughness: 0.30,
                depthWrite: false
            })
        );
        rosette.rotation.x = -Math.PI / 2;
        rosette.position.set(holeCenterX, 0.060, 0);
        this.group.add(rosette);

        // Classical Tie-Block Bridge (Puente clásico de palisandro)
        const bridgeWoodMat = new THREE.MeshPhysicalMaterial({
            color: 0x2c150c,
            roughness: 0.32,
            clearcoat: 0.45
        });

        // Bridge wings
        const bridgeBase = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.11, 3.35), bridgeWoodMat);
        bridgeBase.position.set(6.08, 0.095, 0);
        bridgeBase.castShadow = true;
        this.group.add(bridgeBase);

        // Raised center tie-block
        const tieBlock = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.21, 1.92), bridgeWoodMat);
        tieBlock.position.set(6.16, 0.15, 0);
        tieBlock.castShadow = true;
        this.group.add(tieBlock);

        // Decorative ivory/light-wood top strip on tie-block (classic Spanish luthier detail!)
        const tieTrim = new THREE.Mesh(
            new THREE.BoxGeometry(0.14, 0.02, 1.88),
            new THREE.MeshStandardMaterial({ color: 0xf0e1c4, roughness: 0.35 })
        );
        tieTrim.position.set(6.24, 0.258, 0);
        this.group.add(tieTrim);

        // Bone Saddle (Cejuela del puente)
        const saddle = new THREE.Mesh(
            new THREE.BoxGeometry(0.085, 0.25, 1.88),
            new THREE.MeshPhysicalMaterial({ color: 0xf8f3e3, roughness: 0.22, clearcoat: 0.4 })
        );
        saddle.position.set(5.96, 0.185, 0);
        this.group.add(saddle);
    }

    /**
     * Classical Nylon Strings:
     * - Bass strings (6 Low E, 5 A, 4 D): Silver-plated copper wound nylon (bright satin silver + wound bump)
     * - Treble strings (3 G, 2 B, 1 High e): Translucent clear/pearlescent nylon (thicker gauge than steel!)
     */
    _buildNylonStrings() {
        const woundBump = createWoundStringBump();

        // Classical nylon gauges are slightly fuller on trebles (G is thickest clear nylon!)
        const gauges = [
            0.031, // 6 Low E (wound)
            0.026, // 5 A (wound)
            0.022, // 4 D (wound)
            0.023, // 3 G (clear nylon - slightly thicker than wound D!)
            0.019, // 2 B (clear nylon)
            0.016  // 1 High e (clear nylon)
        ];

        const stringLength = this.scaleLength + 0.35;
        const centerX = this.nutX + this.scaleLength / 2;

        for (let i = 0; i < 6; i++) {
            const zPos = 0.70 - i * 0.28; // i=0 -> +0.70 (Low E), i=5 -> -0.70 (High e)
            const isBassWound = i < 3;

            const mat = isBassWound
                ? new THREE.MeshStandardMaterial({
                    color: 0xd9dde2, // Classic silver-plated copper winding
                    bumpMap: woundBump,
                    bumpScale: 0.008,
                    metalness: 0.82,
                    roughness: 0.30,
                    emissive: new THREE.Color(0x60a5fa),
                    emissiveIntensity: 0
                })
                : new THREE.MeshPhysicalMaterial({
                    color: 0xf4f2eb, // Clear/pearlescent classical nylon treble string
                    roughness: 0.14,
                    metalness: 0.0,
                    clearcoat: 0.9,
                    clearcoatRoughness: 0.12,
                    transparent: true,
                    opacity: 0.76,
                    emissive: new THREE.Color(0x93c5fd),
                    emissiveIntensity: 0
                });

            const geo = new THREE.CylinderGeometry(gauges[i], gauges[i], stringLength, 8, 96, true);
            geo.rotateZ(-Math.PI / 2);

            const posAttr = geo.attributes.position;
            const worldX = new Float32Array(posAttr.count);
            const baseY = new Float32Array(posAttr.count);
            const baseZ = new Float32Array(posAttr.count);
            for (let v = 0; v < posAttr.count; v++) {
                worldX[v] = posAttr.getX(v) + centerX;
                baseY[v] = posAttr.getY(v);
                baseZ[v] = posAttr.getZ(v);
            }

            const strMesh = new THREE.Mesh(geo, mat);
            strMesh.position.set(centerX, this.stringBaseY, zPos);
            strMesh.castShadow = true;
            this.group.add(strMesh);

            this.strings.push({
                mesh: strMesh,
                z: zPos,
                stringNum: 6 - i,
                gauge: gauges[i],
                worldX,
                baseY,
                baseZ
            });
        }
    }
}
