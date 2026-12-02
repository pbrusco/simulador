import * as THREE from 'three';

/**
 * Procedural wood grain texture generator using HTML5 Canvas.
 */
function createWoodTexture({
    baseColor = '#4a2b18',
    grainColor = '#2c170b',
    highlightColor = '#663d24',
    streaks = 90,
    width = 512,
    height = 256,
    horizontal = true
} = {}) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, width, height);

    // Subtle organic wood grain streaks
    for (let i = 0; i < streaks; i++) {
        const isHighlight = i % 4 === 0;
        ctx.strokeStyle = isHighlight ? highlightColor : grainColor;
        ctx.globalAlpha = isHighlight ? 0.14 : (0.12 + Math.random() * 0.22);
        ctx.lineWidth = 1 + Math.random() * 3.5;

        ctx.beginPath();
        if (horizontal) {
            const y = Math.random() * height;
            const amp = 2 + Math.random() * 8;
            ctx.moveTo(0, y);
            ctx.bezierCurveTo(
                width * 0.33, y + (Math.random() - 0.5) * amp * 2,
                width * 0.66, y + (Math.random() - 0.5) * amp * 2,
                width, y + (Math.random() - 0.5) * amp
            );
        } else {
            const x = Math.random() * width;
            const amp = 2 + Math.random() * 8;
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
    ctx.globalAlpha = 0.08;
    ctx.fillStyle = grainColor;
    for (let i = 0; i < 2500; i++) {
        const x = Math.random() * width;
        const y = Math.random() * height;
        ctx.fillRect(x, y, horizontal ? 6 : 1.5, horizontal ? 1.5 : 6);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
}

/**
 * Guitar 3D Model
 *
 * Coordinate Convention (Standard Right-Handed Guitarist):
 *  - X axis: Along the neck. Nut at X = -6.0, Headstock toward -X, Body/Bridge toward +X (Bridge at X = +6.0).
 *  - Y axis: Normal to fretboard. Fretboard top surface at Y = +0.15. Strings at Y = +0.26. Back of neck curves down to Y = -0.58.
 *  - Z axis: Across fretboard width (-1.0 to +1.0).
 *      -Z = Bass side (Top edge from front/player view) -> String 6 (Low E) at Z = -0.70
 *      +Z = Treble side (Bottom edge from front/player view) -> String 1 (High e) at Z = +0.70
 */
export class GuitarModel {
    constructor(scene) {
        this.scene = scene;
        this.group = new THREE.Group();
        this.scene.add(this.group);

        this.fretPositions = [];
        this.strings = []; // Index 0 = String 6 (Low E), Index 5 = String 1 (High e)
        this.stringBaseY = 0.255;
        this.stringPressedY = 0.192; // Height of string when depressed onto the fret wire
        this.fretboardTopY = 0.15;
        this.neckBackY = -0.58;
        this.nutX = -6.0;
        this.scaleLength = 12.0;

        // Vibration & press-deflection state per string (indexed by string number 1..6)
        this.stringVibrations = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
        this.stringPressTargets = { 1: null, 2: null, 3: null, 4: null, 5: null, 6: null };
        this.stringPressCurrent = { 1: { amount: 0, x: -4.5, fretX: -4.3 }, 2: { amount: 0, x: -4.5, fretX: -4.3 }, 3: { amount: 0, x: -4.5, fretX: -4.3 }, 4: { amount: 0, x: -4.5, fretX: -4.3 }, 5: { amount: 0, x: -4.5, fretX: -4.3 }, 6: { amount: 0, x: -4.5, fretX: -4.3 } };
        this.stringGlowMeshes = {};

        this._buildNeckAndFretboard();
        this._buildHeadstock();
        this._buildBody();
        this._buildStrings();
    }

    /**
     * Get exact 3D world position on a string for a given string number (1..6) and fret (0..15).
     * For fretted notes, places finger slightly behind the fret wire (~62% toward the higher fret)
     * which is proper guitar technique!
     */
    getNotePosition(stringNum, fret) {
        const idx = 6 - stringNum; // string 6 -> idx 0, string 1 -> idx 5
        if (!this.strings[idx]) return new THREE.Vector3();

        const z = this.strings[idx].z;
        let x;
        if (fret <= 0) {
            x = this.fretPositions[0] - 0.35;
        } else {
            const prevFretX = this.fretPositions[fret - 1];
            const currFretX = this.fretPositions[fret];
            // Proper guitar technique: press just behind the fret wire (closer to currFretX)
            x = THREE.MathUtils.lerp(prevFretX, currFretX, 0.64);
        }

        return new THREE.Vector3(x, this.stringBaseY, z);
    }

    /**
     * Get the exact Z coordinate for a string number (1..6).
     */
    getStringZ(stringNum) {
        const idx = 6 - stringNum;
        return this.strings[idx] ? this.strings[idx].z : 0;
    }

    /**
     * Get the back-of-neck Y coordinate at a given Z across the C-profile.
     */
    getNeckBackY(z = 0) {
        const halfWidth = 0.98;
        const normalizedZ = THREE.MathUtils.clamp(z / halfWidth, -1, 1);
        // C-profile curve: deepest at center (z=0 -> -0.58), curving up to edges (z=±0.98 -> 0.0)
        const depth = Math.sqrt(Math.max(0, 1 - normalizedZ * normalizedZ));
        return -0.02 - depth * 0.56;
    }

    /**
     * Set which strings are currently being pressed down (fretted) by the hand.
     * Each pressed string curves smoothly downward under the fingertip and against the fret wire.
     */
    setPressedNotes(chordNotes) {
        for (let s = 1; s <= 6; s++) {
            this.stringPressTargets[s] = null;
        }
        if (!chordNotes) return;

        chordNotes.forEach(note => {
            if (note.fret > 0 && note.string >= 1 && note.string <= 6) {
                const pos = this.getNotePosition(note.string, note.fret);
                const fretX = this.fretPositions[note.fret] ?? pos.x;
                // Keep the highest fret pressed on each string (real guitar physics!)
                const existing = this.stringPressTargets[note.string];
                if (!existing || note.fret > existing.fret) {
                    this.stringPressTargets[note.string] = {
                        fret: note.fret,
                        x: pos.x,
                        fretX
                    };
                }
            }
        });
    }

    /**
     * Trigger visual vibration & subtle glow on a string when played.
     */
    pluckString(stringNum) {
        this.stringVibrations[stringNum] = 1.0;
    }

    update(dt = 0.016) {
        const time = performance.now() * 0.06;
        const pressLerp = 1 - Math.exp(-dt * 12);
        const nutX = this.nutX;
        const bridgeX = this.nutX + this.scaleLength;
        const maxDrop = this.stringBaseY - this.stringPressedY; // ~0.063 downward dip

        for (let s = 1; s <= 6; s++) {
            const idx = 6 - s;
            const strObj = this.strings[idx];
            if (!strObj) continue;

            // Smoothly animate string press depth & position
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

                // Vibrating segment runs from the active fret (or nut if open) to the bridge
                const vibStartX = curr.amount > 0.25 ? curr.fretX : nutX;
                const vibSpan = Math.max(0.5, bridgeX - vibStartX);
                const vibPhase = Math.sin(time * (1.2 + (7 - s) * 0.25)) * amp * 0.026;

                const px = curr.x;
                const drop = maxDrop * curr.amount;

                for (let v = 0; v < posAttr.count; v++) {
                    const wx = worldXArr[v];
                    let dy = 0;

                    if (drop > 0.0005 && wx > nutX && wx < bridgeX) {
                        // Piecewise tension curve from nut -> fingertip -> bridge,
                        // blended with a smooth localized Gaussian valley right under the fingertip!
                        let tent;
                        if (wx <= px) {
                            tent = (wx - nutX) / Math.max(0.1, px - nutX);
                        } else {
                            tent = (bridgeX - wx) / Math.max(0.1, bridgeX - px);
                        }
                        // Smooth curved dip around the fingertip (realistic elastic bend)
                        const distFromPress = wx - px;
                        const localCurve = Math.exp(-(distFromPress * distFromPress) / 0.22);
                        // Combine gentle long-span tension slope (35%) + pronounced curved dip near press (65%)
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
                strObj.mesh.material.emissiveIntensity = amp * 0.7;
                this.stringVibrations[s] *= Math.pow(0.18, dt);
            } else if (amp > 0) {
                strObj.mesh.material.emissiveIntensity = 0;
                this.stringVibrations[s] = 0;
            }
        }
    }

    _buildNeckAndFretboard() {
        const rosewoodTex = createWoodTexture({
            baseColor: '#3a2217',
            grainColor: '#1f1009',
            highlightColor: '#563424',
            streaks: 110
        });
        rosewoodTex.repeat.set(2, 1);

        const mapleTex = createWoodTexture({
            baseColor: '#c99762',
            grainColor: '#9c6c3b',
            highlightColor: '#e0b784',
            streaks: 80
        });
        mapleTex.repeat.set(2, 1);

        // 1. Fretboard (Rosewood slab on top of neck, Y from 0.0 to +0.15)
        const fretboardLength = 9.0; // From X = -6.0 (nut) to X = +3.0 (over soundboard)
        const fretboardGeo = new THREE.BoxGeometry(fretboardLength, 0.15, 1.98);
        const fretboardMat = new THREE.MeshStandardMaterial({
            map: rosewoodTex,
            roughness: 0.62,
            metalness: 0.04
        });
        const fretboard = new THREE.Mesh(fretboardGeo, fretboardMat);
        fretboard.position.set(this.nutX + fretboardLength / 2, 0.075, 0);
        fretboard.receiveShadow = true;
        fretboard.castShadow = true;
        this.group.add(fretboard);

        // Cream binding along fretboard edges (visual polish & helps beginners see edges)
        const bindingMat = new THREE.MeshStandardMaterial({ color: 0xf2ead7, roughness: 0.4 });
        [-1.0, 1.0].forEach(zSide => {
            const binding = new THREE.Mesh(
                new THREE.BoxGeometry(fretboardLength, 0.145, 0.04),
                bindingMat
            );
            binding.position.set(this.nutX + fretboardLength / 2, 0.075, zSide);
            this.group.add(binding);
        });

        // 2. Curved C-Profile Back of Neck (Extruded along X from X = -6.05 to X = +0.6)
        const neckCrossSection = new THREE.Shape();
        const halfW = 0.98;
        const neckDepth = 0.58;
        neckCrossSection.moveTo(-halfW, 0);
        const curveSteps = 20;
        for (let i = 0; i <= curveSteps; i++) {
            const t = i / curveSteps; // 0 to 1
            const angle = Math.PI * t; // 0 to PI
            const z = -Math.cos(angle) * halfW;
            const y = -Math.sin(angle) * neckDepth;
            neckCrossSection.lineTo(z, y);
        }
        neckCrossSection.lineTo(-halfW, 0);

        const neckLen = 6.7;
        const neckGeo = new THREE.ExtrudeGeometry(neckCrossSection, {
            depth: neckLen,
            bevelEnabled: false,
            steps: 1
        });
        // ExtrudeGeometry extrudes along +Z, with shape in XY.
        // Rotate around Y by +PI/2 so extrusion goes along +X, and shape X becomes -Z (symmetric!).
        neckGeo.rotateY(Math.PI / 2);

        const neckMat = new THREE.MeshStandardMaterial({
            map: mapleTex,
            roughness: 0.35,
            metalness: 0.02
        });
        const neckBack = new THREE.Mesh(neckGeo, neckMat);
        neckBack.position.set(this.nutX - 0.05, 0.0, 0);
        neckBack.castShadow = true;
        neckBack.receiveShadow = true;
        this.group.add(neckBack);

        // 3. Frets (0 = Bone Nut, 1..15 = Nickel-Silver Fret Wires)
        const fretMat = new THREE.MeshStandardMaterial({
            color: 0xd8dce0,
            metalness: 0.88,
            roughness: 0.18
        });
        const nutMat = new THREE.MeshStandardMaterial({
            color: 0xf7f1dc,
            roughness: 0.28,
            metalness: 0.02
        });
        const inlayMat = new THREE.MeshStandardMaterial({
            color: 0xf0eee6,
            roughness: 0.18,
            metalness: 0.15
        });

        for (let i = 0; i <= 15; i++) {
            const dist = this.scaleLength - (this.scaleLength / Math.pow(2, i / 12));
            const fretX = this.nutX + dist;
            this.fretPositions.push(fretX);

            if (i === 0) {
                // Bone Nut
                const nut = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 2.02), nutMat);
                nut.position.set(fretX - 0.08, 0.21, 0);
                nut.castShadow = true;
                this.group.add(nut);
            } else {
                // Rounded fret wire (half-cylinder crown)
                const wire = new THREE.Mesh(
                    new THREE.CylinderGeometry(0.032, 0.036, 1.96, 10),
                    fretMat
                );
                wire.rotation.x = Math.PI / 2;
                wire.position.set(fretX, 0.168, 0);
                wire.castShadow = true;
                this.group.add(wire);
            }

            // Pearloid fret inlays (front + side dots on top bass edge for player POV!)
            if ([3, 5, 7, 9, 12, 15].includes(i)) {
                const prevX = this.fretPositions[i - 1];
                const centerX = (fretX + prevX) / 2;

                if (i === 12) {
                    [-0.48, 0.48].forEach(zOff => {
                        const dot = new THREE.Mesh(new THREE.CircleGeometry(0.09, 20), inlayMat);
                        dot.rotation.x = -Math.PI / 2;
                        dot.position.set(centerX, 0.153, zOff);
                        this.group.add(dot);
                    });
                } else {
                    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.09, 20), inlayMat);
                    dot.rotation.x = -Math.PI / 2;
                    dot.position.set(centerX, 0.153, 0);
                    this.group.add(dot);
                }

                // Side dot on top (+Z bass) binding for player's view!
                const sideDot = new THREE.Mesh(new THREE.CircleGeometry(0.035, 12), new THREE.MeshBasicMaterial({ color: 0x1a1a1a }));
                sideDot.position.set(centerX, 0.08, 1.022);
                this.group.add(sideDot);
            }
        }
    }

    _buildHeadstock() {
        const headGroup = new THREE.Group();
        headGroup.position.set(this.nutX - 0.12, 0.04, 0);
        headGroup.rotation.z = 0.16; // Classic slight back-angle away from strings
        this.group.add(headGroup);

        const headMat = new THREE.MeshStandardMaterial({
            color: 0x26150c,
            roughness: 0.32,
            metalness: 0.05
        });

        const headstock = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.22, 2.25), headMat);
        headstock.position.set(-1.3, -0.05, 0);
        headstock.castShadow = true;
        headGroup.add(headstock);

        // 6 Tuning Pegs (3 per side)
        const chromeMat = new THREE.MeshStandardMaterial({
            color: 0xd9dee3,
            metalness: 0.9,
            roughness: 0.15
        });

        const pegXPositions = [-0.65, -1.35, -2.05];
        [-1, 1].forEach(side => {
            pegXPositions.forEach(px => {
                // Post
                const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.42, 12), chromeMat);
                post.position.set(px, 0.14, side * 0.62);
                headGroup.add(post);

                // Shaft + Tuning Button
                const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.35, 10), chromeMat);
                shaft.rotation.x = Math.PI / 2;
                shaft.position.set(px, -0.04, side * 1.25);
                headGroup.add(shaft);

                const button = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.28), chromeMat);
                button.position.set(px, -0.04, side * 1.48);
                headGroup.add(button);
            });
        });
    }

    _buildBody() {
        const spruceTex = createWoodTexture({
            baseColor: '#b5743c',
            grainColor: '#854e20',
            highlightColor: '#d49459',
            streaks: 120
        });

        const shape = new THREE.Shape();
        shape.moveTo(0.4, 0.95);
        shape.bezierCurveTo(1.4, 2.55, 3.0, 2.85, 3.5, 1.5);
        shape.bezierCurveTo(3.8, 0.9, 4.2, 0.9, 4.5, 1.85);
        shape.bezierCurveTo(5.1, 3.35, 8.1, 3.35, 9.6, 0);
        shape.bezierCurveTo(8.1, -3.35, 5.1, -3.35, 4.5, -1.85);
        shape.bezierCurveTo(4.2, -0.9, 3.8, -0.9, 3.5, -1.5);
        shape.bezierCurveTo(3.0, -2.85, 1.4, -2.55, 0.4, -0.95);
        shape.lineTo(0.4, 0.95);

        const bodyGeo = new THREE.ExtrudeGeometry(shape, {
            depth: 2.1,
            bevelEnabled: true,
            bevelSegments: 4,
            steps: 2,
            bevelSize: 0.14,
            bevelThickness: 0.08
        });

        const topMat = new THREE.MeshStandardMaterial({
            map: spruceTex,
            roughness: 0.28,
            metalness: 0.05
        });
        const sideMat = new THREE.MeshStandardMaterial({
            color: 0x4d2a16,
            roughness: 0.35,
            metalness: 0.05
        });

        const bodyMesh = new THREE.Mesh(bodyGeo, [topMat, sideMat]);
        bodyMesh.rotation.x = Math.PI / 2;
        bodyMesh.position.y = -0.04;
        bodyMesh.receiveShadow = true;
        bodyMesh.castShadow = true;
        this.group.add(bodyMesh);

        // Soundhole + Rosette
        const hole = new THREE.Mesh(
            new THREE.CircleGeometry(1.22, 36),
            new THREE.MeshStandardMaterial({ color: 0x0c0705, roughness: 1.0 })
        );
        hole.rotation.x = -Math.PI / 2;
        hole.position.set(3.55, 0.055, 0);
        this.group.add(hole);

        const rosette = new THREE.Mesh(
            new THREE.RingGeometry(1.26, 1.42, 40),
            new THREE.MeshStandardMaterial({ color: 0xe6d3b3, roughness: 0.4 })
        );
        rosette.rotation.x = -Math.PI / 2;
        rosette.position.set(3.55, 0.058, 0);
        this.group.add(rosette);

        // Bridge & Saddle
        const bridge = new THREE.Mesh(
            new THREE.BoxGeometry(0.95, 0.18, 2.7),
            new THREE.MeshStandardMaterial({ color: 0x26140b, roughness: 0.45 })
        );
        bridge.position.set(6.0, 0.11, 0);
        bridge.castShadow = true;
        this.group.add(bridge);

        const saddle = new THREE.Mesh(
            new THREE.BoxGeometry(0.11, 0.22, 2.2),
            new THREE.MeshStandardMaterial({ color: 0xf7f1dc, roughness: 0.25 })
        );
        saddle.position.set(5.95, 0.16, 0);
        saddle.rotation.y = -0.04;
        this.group.add(saddle);
    }

    _buildStrings() {
        // True Right-Handed 3D Guitar Geometry:
        // String 6 (Low E, bass) at Z = +0.70 (closest to player's chest / top from audience view)
        // String 1 (High e, treble) at Z = -0.70 (farthest from player's chest / bottom from audience view)
        const gauges = [0.030, 0.025, 0.020, 0.015, 0.012, 0.0095];
        const colors = [
            0xc89b6e, // String 6 Low E (phosphor bronze wound)
            0xcba074, // String 5 A
            0xd0a87e, // String 4 D
            0xd8dce0, // String 3 G
            0xe4e8ec, // String 2 B (steel)
            0xedf1f5  // String 1 High e (steel)
        ];

        const stringLength = this.scaleLength + 0.2;
        const centerX = this.nutX + this.scaleLength / 2;
        for (let i = 0; i < 6; i++) {
            const zPos = 0.70 - i * 0.28; // i=0 -> +0.70 (Low E), i=5 -> -0.70 (High e)
            const mat = new THREE.MeshStandardMaterial({
                color: colors[i],
                metalness: 0.88,
                roughness: i < 3 ? 0.34 : 0.16,
                emissive: new THREE.Color(0x60a5fa),
                emissiveIntensity: 0
            });

            // Subdivided along length (96 segments) and rotated into X so vertices deform smoothly in Y/Z!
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
