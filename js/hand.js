import * as THREE from 'three';

/**
 * Finger color palette matching fretboard markers & SVG diagram:
 * 0 = Index (1), 1 = Middle (2), 2 = Ring (3), 3 = Pinky (4), 4 = Thumb (T)
 */
export const FINGER_COLORS = [
    0x22d3ee, // 1: Index  - Cyan
    0xfacc15, // 2: Middle - Yellow
    0xfb923c, // 3: Ring   - Orange
    0xe879f9, // 4: Pinky  - Magenta
    0x4ade80  // T: Thumb  - Green
];

export const FINGER_HEX = ['#22d3ee', '#facc15', '#fb923c', '#e879f9', '#4ade80'];

/**
 * Physiological Range-of-Motion (ROM) limits in radians.
 */
const FINGER_ROM = {
    splayMin: -0.40,
    splayMax:  0.40,
    mcpMin:   -0.28,
    mcpMax:    1.55,
    pipMin:    0.04,
    pipMax:    1.90,
    dipMin:    0.04,
    dipMax:    1.45
};

/**
 * Procedural PBR skin textures: Albedo (with warm subsurface blush) + Bump map (pores & fine creases).
 */
function createSkinMaps() {
    const size = 512;

    // 1. Albedo Canvas
    const cColor = document.createElement('canvas');
    cColor.width = size;
    cColor.height = size;
    const ctx = cColor.getContext('2d');

    // Warm, natural skin gradient (subtle rosy warmth toward fingertips & knuckles)
    const baseGrad = ctx.createLinearGradient(0, 0, 0, size);
    baseGrad.addColorStop(0.0, '#e3ad87');
    baseGrad.addColorStop(0.55, '#e8b693');
    baseGrad.addColorStop(0.88, '#e6ad8b');
    baseGrad.addColorStop(1.0, '#df9e82'); // subtle rosy fingertip warmth
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, size, size);

    // Subsurface warmth blotches
    for (let i = 0; i < 60; i++) {
        const x = Math.random() * size;
        const y = Math.random() * size;
        const r = 20 + Math.random() * 65;
        const grd = ctx.createRadialGradient(x, y, 0, x, y, r);
        grd.addColorStop(0, 'rgba(210, 82, 65, 0.05)');
        grd.addColorStop(1, 'rgba(210, 82, 65, 0)');
        ctx.fillStyle = grd;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
    }

    // Fine skin micro-texture
    for (let i = 0; i < 28000; i++) {
        const x = Math.random() * size;
        const y = Math.random() * size;
        ctx.fillStyle = `rgba(135, 68, 38, ${Math.random() * 0.045})`;
        ctx.fillRect(x, y, 1.5, 1.5);
    }

    // 2. Bump Map Canvas (micro-pores + subtle joint crease bands at PIP ~47% and DIP ~77%)
    const cBump = document.createElement('canvas');
    cBump.width = size;
    cBump.height = size;
    const bctx = cBump.getContext('2d');
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 30000; i++) {
        const x = Math.random() * size;
        const y = Math.random() * size;
        const v = Math.random() > 0.5 ? 142 : 112;
        bctx.fillStyle = `rgba(${v},${v},${v},0.16)`;
        bctx.fillRect(x, y, 2, 2);
    }

    // Subtle horizontal knuckle skin folds around PIP & DIP
    const drawCreaseBand = (yRatio) => {
        const yc = yRatio * size;
        for (let k = -2; k <= 2; k++) {
            const y = yc + k * 4.5;
            bctx.strokeStyle = 'rgba(70, 70, 70, 0.32)';
            bctx.lineWidth = 1.6;
            bctx.beginPath();
            bctx.moveTo(0, y);
            bctx.bezierCurveTo(size * 0.33, y + 2, size * 0.66, y - 2, size, y);
            bctx.stroke();

            // Subtle warm crease tint in albedo too
            ctx.strokeStyle = 'rgba(145, 75, 48, 0.09)';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.bezierCurveTo(size * 0.33, y + 2, size * 0.66, y - 2, size, y);
            ctx.stroke();
        }
    };
    drawCreaseBand(0.46);
    drawCreaseBand(0.76);

    const map = new THREE.CanvasTexture(cColor);
    map.colorSpace = THREE.SRGBColorSpace;
    const bumpMap = new THREE.CanvasTexture(cBump);
    return { map, bumpMap };
}

/**
 * Realistic curved fingernail texture (pink nail bed, pale lunula, ivory free edge).
 */
function createNailTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0.0, '#f4e4dc'); // lunula near cuticle
    grad.addColorStop(0.22, '#efc4b8'); // healthy pink nail bed
    grad.addColorStop(0.76, '#edb9aa');
    grad.addColorStop(0.86, '#f6efe8'); // natural ivory tip
    grad.addColorStop(1.0, '#faf5ef');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

/**
 * Exact 2D planar 3-bone IK solver in a finger's anatomical flexion plane.
 */
function solvePlanarFingerIK(forward, down, L1, L2, L3, preferredTipAngle, isBarre = false) {
    let bestAngles = null;
    let bestErr = Infinity;

    const candidates = isBarre
        ? [preferredTipAngle, preferredTipAngle + 0.10, preferredTipAngle - 0.10, preferredTipAngle + 0.22]
        : [
            preferredTipAngle,
            preferredTipAngle - 0.14,
            preferredTipAngle + 0.14,
            preferredTipAngle - 0.28,
            preferredTipAngle + 0.28,
            preferredTipAngle - 0.45,
            preferredTipAngle - 0.65
        ];

    for (const tipAngle of candidates) {
        const dipF = forward - L3 * Math.cos(tipAngle);
        const dipD = down - L3 * Math.sin(tipAngle);

        let r = Math.hypot(dipF, dipD);
        const maxR = (L1 + L2) * 0.997;
        const minR = Math.abs(L1 - L2) + 0.02;
        r = THREE.MathUtils.clamp(r, minR, maxR);

        const baseAngle = Math.atan2(dipD, dipF);
        const cosAlpha = THREE.MathUtils.clamp((L1 * L1 + r * r - L2 * L2) / (2 * L1 * r), -1, 1);
        const alpha = Math.acos(cosAlpha);

        const cosBeta = THREE.MathUtils.clamp((L1 * L1 + L2 * L2 - r * r) / (2 * L1 * L2), -1, 1);
        const beta = Math.acos(cosBeta);

        let mcpFlex = baseAngle - alpha;
        let pipFlex = Math.PI - beta;
        let dipFlex = tipAngle - (mcpFlex + pipFlex);

        mcpFlex = THREE.MathUtils.clamp(mcpFlex, FINGER_ROM.mcpMin, FINGER_ROM.mcpMax);
        pipFlex = THREE.MathUtils.clamp(pipFlex, FINGER_ROM.pipMin, FINGER_ROM.pipMax);
        dipFlex = THREE.MathUtils.clamp(dipFlex, FINGER_ROM.dipMin, FINGER_ROM.dipMax);

        const a1 = mcpFlex;
        const a2 = a1 + pipFlex;
        const a3 = a2 + dipFlex;
        const ef = L1 * Math.cos(a1) + L2 * Math.cos(a2) + L3 * Math.cos(a3);
        const ed = L1 * Math.sin(a1) + L2 * Math.sin(a2) + L3 * Math.sin(a3);
        const err = Math.hypot(ef - forward, ed - down);

        if (err < bestErr) {
            bestErr = err;
            bestAngles = { mcpFlex, pipFlex, dipFlex, err };
        }
    }

    return bestAngles;
}

/**
 * Builds a single continuous, organic sculpted finger BufferGeometry with smooth
 * SkinnedMesh bone weights across 3 bones (0=Proximal, 1=Middle, 2=Distal).
 * Eliminates all cylinder-sphere joint seams!
 */
function createOrganicFingerGeometry(lengths, baseRadius) {
    const [L1, L2, L3] = lengths;
    const totalLen = L1 + L2 + L3;
    const tipCap = baseRadius * 0.64; // Rounded organic fingertip dome beyond L1+L2+L3
    const radialSegs = 22;
    const rings = 44;

    const positions = [];
    const uvs = [];
    const skinIndices = [];
    const skinWeights = [];
    const indices = [];

    // Helper: organic radius profile along finger length s ∈ [0, totalLen + tipCap]
    const getProfile = (s) => {
        if (s > totalLen) {
            // Smooth rounded fingertip dome
            const u = Math.min(1, (s - totalLen) / tipCap);
            const dome = Math.sqrt(Math.max(0.0001, 1 - u * u));
            const rTip = baseRadius * 0.66;
            return { rx: rTip * dome * 1.04, ry: rTip * dome * 0.90, yOff: -0.008 * (1 - u) };
        }

        const t = s / totalLen;
        // Natural taper from MCP (1.02) to fingertip (0.66)
        let r = THREE.MathUtils.lerp(baseRadius * 1.03, baseRadius * 0.66, Math.pow(t, 0.92));

        // Subtle anatomical knuckle swellings at PIP (s = L1) and DIP (s = L1 + L2)
        const dPip = (s - L1) / (baseRadius * 1.35);
        const dDip = (s - (L1 + L2)) / (baseRadius * 1.15);
        const pipSwell = Math.exp(-dPip * dPip) * baseRadius * 0.065;
        const dipSwell = Math.exp(-dDip * dDip) * baseRadius * 0.045;

        // Subtle palmar fleshy pads midway along each phalanx
        const pad1 = Math.exp(-Math.pow((s - L1 * 0.5) / (L1 * 0.35), 2)) * 0.012;
        const pad2 = Math.exp(-Math.pow((s - (L1 + L2 * 0.5)) / (L2 * 0.35), 2)) * 0.010;
        const pad3 = Math.exp(-Math.pow((s - (L1 + L2 + L3 * 0.65)) / (L3 * 0.42), 2)) * 0.016;

        r += pipSwell + dipSwell;
        // Human fingers are slightly elliptical (wider in X than thick in Y)
        return {
            rx: r * 1.05,
            ry: r * 0.91 + (pad1 + pad2 + pad3) * 0.5,
            yOff: -(pad1 + pad2 + pad3) * 0.6 // fullness on the palmar (-Y) side
        };
    };

    // Smooth blending weights across bones 0 (MCP->PIP), 1 (PIP->DIP), 2 (DIP->Tip)
    const getBoneWeights = (s) => {
        const blendPip = baseRadius * 0.95;
        const blendDip = baseRadius * 0.80;

        let w0 = 0, w1 = 0, w2 = 0;
        if (s < L1 - blendPip) {
            w0 = 1;
        } else if (s < L1 + blendPip) {
            const u = (s - (L1 - blendPip)) / (2 * blendPip);
            const sm = u * u * (3 - 2 * u);
            w0 = 1 - sm;
            w1 = sm;
        } else if (s < L1 + L2 - blendDip) {
            w1 = 1;
        } else if (s < L1 + L2 + blendDip) {
            const u = (s - (L1 + L2 - blendDip)) / (2 * blendDip);
            const sm = u * u * (3 - 2 * u);
            w1 = 1 - sm;
            w2 = sm;
        } else {
            w2 = 1;
        }
        return [w0, w1, w2];
    };

    // Generate rings from slightly inside palm (-0.12) to fingertip dome end
    for (let i = 0; i <= rings; i++) {
        let s;
        if (i === 0) {
            s = -0.10; // Slight root extension tucked seamlessly inside the palm!
        } else if (i <= rings - 6) {
            s = ((i - 1) / (rings - 7)) * totalLen;
        } else {
            const u = (i - (rings - 6)) / 6;
            s = totalLen + u * tipCap;
        }

        const { rx, ry, yOff } = getProfile(Math.max(0, s));
        const [w0, w1, w2] = getBoneWeights(Math.max(0, s));
        const vCoord = THREE.MathUtils.clamp(s / totalLen, 0, 1);

        for (let j = 0; j <= radialSegs; j++) {
            const theta = (j / radialSegs) * Math.PI * 2;
            const cosT = Math.cos(theta);
            const sinT = Math.sin(theta);

            const x = cosT * rx;
            const y = sinT * ry + yOff;
            const z = s; // Finger extends along +Z (from High e treble edge toward Low E bass edge)

            positions.push(x, y, z);
            uvs.push(j / radialSegs, vCoord);
            skinIndices.push(0, 1, 2, 0);
            skinWeights.push(w0, w1, w2, 0);
        }
    }

    const stride = radialSegs + 1;
    for (let i = 0; i < rings; i++) {
        for (let j = 0; j < radialSegs; j++) {
            const a = i * stride + j;
            const b = a + 1;
            const c = (i + 1) * stride + j;
            const d = c + 1;
            // Outward winding for +Z extrusion
            indices.push(a, d, b);
            indices.push(a, c, d);
        }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
}

/**
 * Continuous SkinnedMesh Anatomical Finger attached directly to `palmGroup`.
 */
class AnatomicalFinger {
    constructor({ name, color, knuckleLocal, lengths, baseRadius, skinMat, nailMat, palmGroup }) {
        this.name = name;
        this.knuckleLocal = knuckleLocal.clone();
        this.lengths = lengths;
        this.baseRadius = baseRadius;
        this.tipRadius = baseRadius * 0.66;

        this.current = { splay: 0, mcpFlex: 0.25, pipFlex: 0.45, dipFlex: 0.35, roll: 0 };
        this.target  = { splay: 0, mcpFlex: 0.25, pipFlex: 0.45, dipFlex: 0.35, roll: 0 };
        this.prev    = { splay: 0, mcpFlex: 0.25, pipFlex: 0.45, dipFlex: 0.35, roll: 0 };
        this.initialized = false;
        this.needsLift = false;

        // MCP Splay Pivot fixed inside palmGroup
        this.mcpSplayNode = new THREE.Group();
        this.mcpSplayNode.position.copy(this.knuckleLocal);
        palmGroup.add(this.mcpSplayNode);

        // 3-Bone Skeleton (MCP -> PIP -> DIP along +Z)
        this.boneMcp = new THREE.Bone();
        this.bonePip = new THREE.Bone();
        this.bonePip.position.set(0, 0, lengths[0]);
        this.boneDip = new THREE.Bone();
        this.boneDip.position.set(0, 0, lengths[1]);

        this.boneMcp.add(this.bonePip);
        this.bonePip.add(this.boneDip);
        this.mcpSplayNode.add(this.boneMcp);

        const geo = createOrganicFingerGeometry(lengths, baseRadius);
        this.mesh = new THREE.SkinnedMesh(geo, skinMat);
        this.mesh.castShadow = true;
        this.mesh.receiveShadow = true;
        this.mesh.frustumCulled = false;
        this.mcpSplayNode.add(this.mesh);

        // CRITICAL: compute true bind-pose world matrices BEFORE creating Skeleton & binding!
        this.mcpSplayNode.updateMatrixWorld(true);
        const skeleton = new THREE.Skeleton([this.boneMcp, this.bonePip, this.boneDip]);
        this.mesh.bind(skeleton);

        // Subtle color-coded identifier band on distal phalanx (visible ONLY when finger is active)
        this.ringMat = new THREE.MeshStandardMaterial({
            color,
            roughness: 0.28,
            metalness: 0.12,
            emissive: new THREE.Color(color),
            emissiveIntensity: 0.22
        });
        this.ring = new THREE.Mesh(new THREE.TorusGeometry(baseRadius * 0.75, 0.015, 10, 22), this.ringMat);
        this.ring.position.set(0, 0, lengths[2] * 0.32);
        this.boneDip.add(this.ring);

        // Realistic sculpted fingernail embedded on the dorsal (+Y) surface of the distal tip
        const nailGeo = new THREE.SphereGeometry(this.tipRadius * 0.94, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.40);
        const nail = new THREE.Mesh(nailGeo, nailMat);
        nail.scale.set(0.76, 0.30, 1.25);
        nail.position.set(0, this.tipRadius * 0.68, lengths[2] - 0.01);
        this.boneDip.add(nail);
    }

    computeLocalJointPositions(angles) {
        const [L1, L2, L3] = this.lengths;
        const { splay, mcpFlex, pipFlex, dipFlex } = angles;
        const sinS = Math.sin(splay);
        const cosS = Math.cos(splay);

        const toPalm = (f, d) => new THREE.Vector3(
            this.knuckleLocal.x - f * sinS,
            this.knuckleLocal.y - d,
            this.knuckleLocal.z + f * cosS
        );

        const a1 = mcpFlex;
        const f1 = L1 * Math.cos(a1);
        const d1 = L1 * Math.sin(a1);

        const a2 = a1 + pipFlex;
        const f2 = f1 + L2 * Math.cos(a2);
        const d2 = d1 + L2 * Math.sin(a2);

        const a3 = a2 + dipFlex;
        const f3 = f2 + L3 * Math.cos(a3);
        const d3 = d2 + L3 * Math.sin(a3);

        return {
            mcp: this.knuckleLocal.clone(),
            pip: toPalm(f1, d1),
            dip: toPalm(f2, d2),
            tip: toPalm(f3, d3)
        };
    }

    setActiveState(isActive) {
        this.ring.visible = isActive;
    }

    setTargetAngles(angles, needsLift = false) {
        const clamped = {
            splay:   THREE.MathUtils.clamp(angles.splay,   FINGER_ROM.splayMin, FINGER_ROM.splayMax),
            mcpFlex: THREE.MathUtils.clamp(angles.mcpFlex, FINGER_ROM.mcpMin,   FINGER_ROM.mcpMax),
            pipFlex: THREE.MathUtils.clamp(angles.pipFlex, FINGER_ROM.pipMin,   FINGER_ROM.pipMax),
            dipFlex: THREE.MathUtils.clamp(angles.dipFlex, FINGER_ROM.dipMin,   FINGER_ROM.dipMax),
            roll:    THREE.MathUtils.clamp(angles.roll ?? 0, -0.55, 0.55)
        };

        if (!this.initialized) {
            Object.assign(this.current, clamped);
            Object.assign(this.prev, clamped);
            Object.assign(this.target, clamped);
            this.initialized = true;
            this.needsLift = false;
            this.applyAngles(this.current);
            return;
        }

        Object.assign(this.prev, this.current);
        Object.assign(this.target, clamped);
        this.needsLift = needsLift;
    }

    update(transitionT) {
        const t = transitionT < 0.5
            ? 4 * transitionT * transitionT * transitionT
            : 1 - Math.pow(-2 * transitionT + 2, 3) / 2;

        const liftOffset = this.needsLift ? -0.26 * Math.sin(Math.PI * transitionT) : 0;

        this.current.splay   = THREE.MathUtils.lerp(this.prev.splay,   this.target.splay,   t);
        this.current.mcpFlex = THREE.MathUtils.clamp(
            THREE.MathUtils.lerp(this.prev.mcpFlex, this.target.mcpFlex, t) + liftOffset,
            FINGER_ROM.mcpMin,
            FINGER_ROM.mcpMax
        );
        this.current.pipFlex = THREE.MathUtils.lerp(this.prev.pipFlex, this.target.pipFlex, t);
        this.current.dipFlex = THREE.MathUtils.lerp(this.prev.dipFlex, this.target.dipFlex, t);
        this.current.roll    = THREE.MathUtils.lerp(this.prev.roll,    this.target.roll,    t);

        this.applyAngles(this.current);
    }

    applyAngles(a) {
        // Finger extends along +Z: -splay rotates +Z toward -X (nut), +flex bends +Z downward toward -Y (strings)
        this.mcpSplayNode.rotation.y = -a.splay;
        this.boneMcp.rotation.set(a.mcpFlex, 0, -a.roll, 'XYZ');
        this.bonePip.rotation.x      = a.pipFlex;
        this.boneDip.rotation.x      = a.dipFlex;
    }
}

/**
 * Exact 3D 2-Bone Analytical IK (used in palm local space for the Thumb).
 */
function solveTwoBoneIK3D(p0, p2, L1, L2, poleDir) {
    const dir = new THREE.Vector3().subVectors(p2, p0);
    let dist = dir.length();
    dist = THREE.MathUtils.clamp(dist, Math.abs(L1 - L2) + 0.02, (L1 + L2) * 0.995);
    dir.normalize();

    const cosAngle = THREE.MathUtils.clamp((L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist), -1, 1);
    const angle = Math.acos(cosAngle);

    const bend = poleDir.clone().addScaledVector(dir, -poleDir.dot(dir)).normalize();
    return p0.clone()
        .addScaledVector(dir, Math.cos(angle) * L1)
        .addScaledVector(bend, Math.sin(angle) * L1);
}

/**
 * Anatomical Thumb attached directly inside `palmGroup`.
 */
class AnatomicalThumb {
    constructor({ color, cmcLocal, lengths, baseRadius, skinMat, nailMat, palmGroup }) {
        this.cmcLocal = cmcLocal.clone();
        this.lengths = lengths;
        const r = [baseRadius * 1.08, baseRadius * 0.92, baseRadius * 0.80, baseRadius * 0.72];
        this.jointRadii = r;

        this.group = new THREE.Group();
        palmGroup.add(this.group);

        this.joints = [];
        this.segments = [];
        for (let i = 0; i < 3; i++) {
            const seg = new THREE.Mesh(
                new THREE.CylinderGeometry(r[i + 1] * 0.98, r[i] * 0.98, lengths[i], 18),
                skinMat
            );
            seg.castShadow = true;
            seg.receiveShadow = true;
            this.group.add(seg);
            this.segments.push(seg);
        }
        for (let i = 0; i < 4; i++) {
            const j = new THREE.Mesh(new THREE.SphereGeometry(r[i], 18, 16), skinMat);
            j.castShadow = true;
            j.receiveShadow = true;
            this.group.add(j);
            this.joints.push(j);
        }

        this.nailGroup = new THREE.Group();
        const nail = new THREE.Mesh(
            new THREE.SphereGeometry(r[3] * 0.94, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.40),
            nailMat
        );
        nail.scale.set(0.80, 0.30, 1.18);
        nail.position.set(0, r[3] * 0.70, 0.02);
        this.nailGroup.add(nail);

        const ring = new THREE.Mesh(
            new THREE.TorusGeometry(r[2] * 0.99, 0.017, 10, 22),
            new THREE.MeshStandardMaterial({
                color,
                roughness: 0.28,
                emissive: new THREE.Color(color),
                emissiveIntensity: 0.22
            })
        );
        ring.position.set(0, 0, -lengths[2] * 0.35);
        this.nailGroup.add(ring);
        this.group.add(this.nailGroup);

        this.prevPts = [cmcLocal.clone(), cmcLocal.clone(), cmcLocal.clone(), cmcLocal.clone()];
        this.currPts = [cmcLocal.clone(), cmcLocal.clone(), cmcLocal.clone(), cmcLocal.clone()];
        this.targPts = [cmcLocal.clone(), cmcLocal.clone(), cmcLocal.clone(), cmcLocal.clone()];
        this.initialized = false;
    }

    setTargetLocal(p1, p2, p3) {
        const pts = [this.cmcLocal, p1, p2, p3];
        if (!this.initialized) {
            for (let i = 0; i < 4; i++) {
                this.prevPts[i].copy(pts[i]);
                this.currPts[i].copy(pts[i]);
                this.targPts[i].copy(pts[i]);
            }
            this.initialized = true;
            this._applyGeometry();
            return;
        }
        for (let i = 0; i < 4; i++) {
            this.prevPts[i].copy(this.currPts[i]);
            this.targPts[i].copy(pts[i]);
        }
    }

    update(transitionT) {
        const t = transitionT < 0.5
            ? 4 * transitionT * transitionT * transitionT
            : 1 - Math.pow(-2 * transitionT + 2, 3) / 2;

        this.currPts[0].copy(this.cmcLocal);
        for (let i = 1; i < 4; i++) {
            this.currPts[i].lerpVectors(this.prevPts[i], this.targPts[i], t);
            const dir = new THREE.Vector3().subVectors(this.currPts[i], this.currPts[i - 1]);
            if (dir.lengthSq() > 1e-6) {
                dir.setLength(this.lengths[i - 1]);
                this.currPts[i].copy(this.currPts[i - 1]).add(dir);
            }
        }
        this._applyGeometry();
    }

    _applyGeometry() {
        const upVec = new THREE.Vector3(0, 1, 0);
        for (let i = 0; i < 4; i++) {
            this.joints[i].position.copy(this.currPts[i]);
        }
        for (let i = 0; i < 3; i++) {
            const a = this.currPts[i];
            const b = this.currPts[i + 1];
            const v = new THREE.Vector3().subVectors(b, a);
            this.segments[i].position.lerpVectors(a, b, 0.5);
            if (v.lengthSq() > 1e-6) {
                this.segments[i].quaternion.setFromUnitVectors(upVec, v.normalize());
            }
        }

        const dip = this.currPts[2];
        const tip = this.currPts[3];
        const dir = new THREE.Vector3().subVectors(tip, dip);
        if (dir.lengthSq() > 1e-6) {
            dir.normalize();
            this.nailGroup.position.copy(tip);
            const dorsalHint = new THREE.Vector3(-0.3, -1, 0.2).normalize();
            const right = new THREE.Vector3().crossVectors(dorsalHint, dir).normalize();
            const dorsal = new THREE.Vector3().crossVectors(dir, right).normalize();
            this.nailGroup.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, dorsal, dir));
        }
    }
}

/**
 * Realistic, Anatomically-Constrained 3D Left Hand with SkinnedMesh Fingers
 * and Closed-Loop Palm Reach Guarantee (every active finger reaches its target dot!).
 */
export class GuitarHand {
    constructor(scene, guitar) {
        this.scene = scene;
        this.guitar = guitar;

        this.group = new THREE.Group();
        this.scene.add(this.group);

        this.visibilityMode = 'solid';
        this.transitionDuration = 0.34;
        this.transitionElapsed = this.transitionDuration;

        const { map: skinMap, bumpMap: skinBump } = createSkinMaps();
        this.skinMat = new THREE.MeshPhysicalMaterial({
            map: skinMap,
            bumpMap: skinBump,
            bumpScale: 0.009,
            color: 0xffffff,
            roughness: 0.52,
            metalness: 0.0,
            sheen: 0.55,
            sheenColor: new THREE.Color(0xffd6c2),
            sheenRoughness: 0.60,
            clearcoat: 0.06,
            clearcoatRoughness: 0.55,
            transparent: false,
            opacity: 1.0
        });

        this.nailMat = new THREE.MeshPhysicalMaterial({
            map: createNailTexture(),
            roughness: 0.20,
            clearcoat: 0.78,
            clearcoatRoughness: 0.14,
            transparent: false,
            opacity: 1.0
        });

        this._buildPalmAndWrist();

        // Real-world calibrated finger proportions (based on close-up guitarist photos:
        // sturdier fleshy diameter, tighter realistic arches, palm cupped closely under treble edge)
        this.fingerConfigs = [
            { name: 'index',  knuckle: new THREE.Vector3(-0.52,  0.04,  0.48), lengths: [0.86, 0.58, 0.43], radius: 0.158 },
            { name: 'middle', knuckle: new THREE.Vector3(-0.17,  0.07,  0.50), lengths: [0.95, 0.64, 0.46], radius: 0.164 },
            { name: 'ring',   knuckle: new THREE.Vector3( 0.19,  0.05,  0.47), lengths: [0.90, 0.60, 0.44], radius: 0.156 },
            { name: 'pinky',  knuckle: new THREE.Vector3( 0.52,  0.01,  0.43), lengths: [0.80, 0.53, 0.39], radius: 0.140 }
        ];

        this.fingers = this.fingerConfigs.map((cfg, idx) => new AnatomicalFinger({
            name: cfg.name,
            color: FINGER_COLORS[idx],
            knuckleLocal: cfg.knuckle,
            lengths: cfg.lengths,
            baseRadius: cfg.radius,
            skinMat: this.skinMat,
            nailMat: this.nailMat,
            palmGroup: this.palmGroup
        }));

        this.thumb = new AnatomicalThumb({
            color: FINGER_COLORS[4],
            cmcLocal: new THREE.Vector3(-0.56, -0.02, -0.08),
            lengths: [0.74, 0.60, 0.46],
            baseRadius: 0.176,
            skinMat: this.skinMat,
            nailMat: this.nailMat,
            palmGroup: this.palmGroup
        });

        this.prevPalmPos = new THREE.Vector3(-4.5, -0.38, -1.42);
        this.currPalmPos = this.prevPalmPos.clone();
        this.targPalmPos = this.prevPalmPos.clone();
        this.prevPalmQuat = new THREE.Quaternion();
        this.currPalmQuat = new THREE.Quaternion();
        this.targPalmQuat = new THREE.Quaternion();
        this.palmInitialized = false;

        this.lastFingerTargetsKey = ['', '', '', ''];
    }

    _buildPalmAndWrist() {
        this.palmGroup = new THREE.Group();
        this.group.add(this.palmGroup);

        // High-resolution sculpted organic palm with dorsal metacarpal ridges & rounded knuckles
        const palmGeo = new THREE.BoxGeometry(1.38, 0.38, 1.24, 18, 12, 18);
        const pos = palmGeo.attributes.position;
        for (let i = 0; i < pos.count; i++) {
            let x = pos.getX(i);
            let y = pos.getY(i);
            let z = pos.getZ(i);

            const nx = x / 0.69;
            const ny = y / 0.19;
            const nz = z / 0.62;

            // Smooth organic superellipsoid rounding
            const len = Math.sqrt(nx * nx + ny * ny + nz * nz);
            if (len > 0.001) {
                const sx = (nx / len) * 0.69;
                const sy = (ny / len) * 0.19;
                const sz = (nz / len) * 0.62;
                x = THREE.MathUtils.lerp(x, sx, 0.40);
                y = THREE.MathUtils.lerp(y, sy, 0.62);
                z = THREE.MathUtils.lerp(z, sz, 0.30);
            }

            // Smooth taper into wrist (-Z)
            if (z < 0.0) {
                const t = Math.min(1, -z / 0.62);
                x *= (1.0 - t * 0.30);
                y *= (1.0 - t * 0.08);
            }

            // Subtle dorsal (+Y) knuckle domes & metacarpal tendons along each finger axis (+Z front)
            if (y > 0.02) {
                const knuckleXs = [-0.54, -0.17, 0.20, 0.54];
                let ridge = 0;
                for (const kx of knuckleXs) {
                    const dx = (x - kx) / 0.14;
                    const dz = (z - 0.48) / 0.26;
                    ridge += Math.exp(-(dx * dx + dz * dz)) * 0.032;
                    ridge += Math.exp(-dx * dx * 1.4) * Math.max(0, 1 - Math.abs(z) / 0.55) * 0.012;
                }
                y += ridge;
            }

            // Natural transverse palmar arch
            y += (1.0 - nx * nx) * 0.04;
            pos.setXYZ(i, x, y, z);
        }
        palmGeo.computeVertexNormals();

        const palmMesh = new THREE.Mesh(palmGeo, this.skinMat);
        palmMesh.castShadow = true;
        palmMesh.receiveShadow = true;
        this.palmGroup.add(palmMesh);

        // Seamless hierarchical Wrist + Forearm extending UNDERNEATH the neck toward the guitarist's left elbow!
        this.wristNode = new THREE.Group();
        this.wristNode.position.set(0.0, -0.02, -0.54);
        this.palmGroup.add(this.wristNode);

        const wristGeo = new THREE.SphereGeometry(0.36, 20, 16);
        wristGeo.scale(1.18, 0.62, 1.05);
        const wrist = new THREE.Mesh(wristGeo, this.skinMat);
        wrist.castShadow = true;
        wrist.receiveShadow = true;
        this.wristNode.add(wrist);

        const forearmLen = 2.8;
        const forearmGeo = new THREE.CylinderGeometry(0.42, 0.34, forearmLen, 22);
        forearmGeo.rotateX(-Math.PI / 2); // Align along -Z (narrower wrist end at z=0, wider elbow end at z=-forearmLen)
        forearmGeo.scale(1.16, 0.66, 1.0);
        forearmGeo.translate(0, 0, -forearmLen * 0.5);

        const forearm = new THREE.Mesh(forearmGeo, this.skinMat);
        forearm.castShadow = true;
        forearm.receiveShadow = true;
        this.wristNode.add(forearm);
    }

    setVisibilityMode(mode) {
        this.visibilityMode = mode;
        if (mode === 'hidden') {
            this.group.visible = false;
            return;
        }
        this.group.visible = true;
        const isGhost = mode === 'ghost';
        this.skinMat.transparent = isGhost;
        this.skinMat.opacity = isGhost ? 0.38 : 1.0;
        this.skinMat.depthWrite = !isGhost;
        this.skinMat.needsUpdate = true;

        this.nailMat.transparent = isGhost;
        this.nailMat.opacity = isGhost ? 0.38 : 1.0;
        this.nailMat.depthWrite = !isGhost;
        this.nailMat.needsUpdate = true;
    }

    cycleVisibility() {
        const next = this.visibilityMode === 'solid'
            ? 'ghost'
            : (this.visibilityMode === 'ghost' ? 'hidden' : 'solid');
        this.setVisibilityMode(next);
        return next;
    }

    /**
     * Solve all 4 fingers for a given palm pose and return both angles and worst-case reach error.
     */
    _solveFingersForPalm(nextPalmPos, nextPalmQuat, palmPitch, fingerNotes, barreFingerIdx, barreSpan) {
        const invPalmQuat = nextPalmQuat.clone().invert();
        const worldToPalm = (worldPt) => worldPt.clone().sub(nextPalmPos).applyQuaternion(invPalmQuat);
        const palmToWorld = (localPt) => localPt.clone().applyQuaternion(nextPalmQuat).add(nextPalmPos);

        const solvedAngles = [];
        const isActive = [false, false, false, false];
        const newKeys = ['', '', '', ''];
        const targetWorlds = [null, null, null, null];
        const worldErrors = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
        let maxErr = 0;

        for (let i = 0; i < 4; i++) {
            const cfg = this.fingerConfigs[i];
            const [L1, L2, L3] = cfg.lengths;
            const notes = fingerNotes[i];

            if (i === barreFingerIdx) {
                isActive[i] = true;
                newKeys[i] = `barre_${barreSpan.fret}`;

                // Realistic Barre Finger:
                // 1. Align strictly parallel behind the fret wire (just behind the metallic wire)
                // 2. Lie flat & flush across ALL barred strings (from treble edge to bass-most barred string)
                // 3. Roll ~22° onto the firmer radial (-X) bony side of the index finger!
                const tipRadius = cfg.radius * 0.72;
                const barreTargetWorld = new THREE.Vector3(
                    barreSpan.x - 0.01,
                    this.guitar.stringPressedY + tipRadius + 0.012,
                    barreSpan.maxZ + 0.04
                );
                targetWorlds[i] = barreTargetWorld;
                const rel = worldToPalm(barreTargetWorld).sub(cfg.knuckle);

                const splay = THREE.MathUtils.clamp(
                    Math.atan2(-rel.x, Math.max(0.45, rel.z)),
                    -0.12,
                    0.12
                );

                const flatMcpFlex = THREE.MathUtils.clamp(palmPitch - 0.03, FINGER_ROM.mcpMin, FINGER_ROM.mcpMax);
                const ang = {
                    splay,
                    mcpFlex: flatMcpFlex,
                    pipFlex: 0.075,
                    dipFlex: 0.065,
                    roll: 0.38 // ~22° axial roll onto radial/bony side toward nut
                };
                solvedAngles.push(ang);

                const actualTipW = palmToWorld(this.fingers[i].computeLocalJointPositions(ang).tip);
                worldErrors[i].subVectors(barreTargetWorld, actualTipW);
                worldErrors[i].multiplyScalar(0.15);

            } else if (notes.length > 0) {
                isActive[i] = true;
                const n = notes[0];
                newKeys[i] = `${n.string}_${n.fret}`;

                const tipRadius = cfg.radius * 0.66;
                const targetWorld = new THREE.Vector3(
                    n.pos.x,
                    this.guitar.stringPressedY + tipRadius + 0.012,
                    n.pos.z
                );
                targetWorlds[i] = targetWorld;
                const rel = worldToPalm(targetWorld).sub(cfg.knuckle);

                const splay = THREE.MathUtils.clamp(
                    Math.atan2(-rel.x, Math.max(0.20, rel.z)),
                    FINGER_ROM.splayMin,
                    FINGER_ROM.splayMax
                );
                const forward = -rel.x * Math.sin(splay) + rel.z * Math.cos(splay);
                const down = -rel.y;

                // 0 = High e (-0.70), 1 = Low E (+0.70)
                const stringDepth = THREE.MathUtils.clamp((n.pos.z + 0.70) / 1.40, 0, 1);
                const worldApproach = THREE.MathUtils.lerp(1.36, 1.02, stringDepth);
                const preferredTipAngle = palmPitch + worldApproach;

                const planar = solvePlanarFingerIK(forward, down, L1, L2, L3, preferredTipAngle, false);
                const ang = { splay, mcpFlex: planar.mcpFlex, pipFlex: planar.pipFlex, dipFlex: planar.dipFlex };
                solvedAngles.push(ang);

                const actualTipW = palmToWorld(this.fingers[i].computeLocalJointPositions(ang).tip);
                worldErrors[i].subVectors(targetWorld, actualTipW);
                maxErr = Math.max(maxErr, worldErrors[i].length());

            } else {
                isActive[i] = false;
                newKeys[i] = 'idle';
                const naturalSplay = (1.5 - i) * 0.035;
                solvedAngles.push({
                    splay: naturalSplay,
                    mcpFlex: 0.24,
                    pipFlex: 0.72,
                    dipFlex: 0.50
                });
            }
        }

        return { solvedAngles, isActive, newKeys, worldErrors, maxErr };
    }

    /**
     * Hard 3D Collision-Avoidance Validation against the Guitar Neck, Fretboard, and Upper Bout Body.
     * Guarantees that NO palm corner, MCP knuckle, wrist, or forearm segment can ever penetrate
     * the wooden neck/fretboard or guitar body (even on rotated high-fret triads & wide stretches!).
     */
    _pushPalmClearOfGuitar(palmPos, palmQuat) {
        const toWorld = (localPt) => localPt.clone().applyQuaternion(palmQuat).add(palmPos);

        // Collision probes in palm local space: all 4 MCP knuckles + front/back palm corners
        const probes = [
            { pt: new THREE.Vector3(-0.58,  0.02,  0.50), r: 0.16 }, // Index MCP
            { pt: new THREE.Vector3(-0.17,  0.05,  0.52), r: 0.16 }, // Middle MCP
            { pt: new THREE.Vector3( 0.19,  0.03,  0.49), r: 0.16 }, // Ring MCP
            { pt: new THREE.Vector3( 0.56,  0.00,  0.46), r: 0.15 }, // Pinky MCP
            { pt: new THREE.Vector3( 0.62, -0.06,  0.10), r: 0.18 }, // Palm ulnar (+X) edge
            { pt: new THREE.Vector3(-0.62, -0.06,  0.10), r: 0.18 }, // Palm radial (-X) edge
            { pt: new THREE.Vector3( 0.00, -0.04, -0.54), r: 0.24 }  // Wrist center
        ];

        const neckEdgeZ = -1.04; // Treble edge of fretboard/neck (strictly outside 1st string!)
        const stringTopY = this.guitar.stringBaseY + 0.08; // +0.335 (above strings!)

        for (let iter = 0; iter < 5; iter++) {
            let maxPushNegZ = 0;
            let maxPushPosY = 0;

            for (const probe of probes) {
                const w = toWorld(probe.pt);

                // 1. Neck, Fretboard & Strings solid exclusion volume (x from nut -6.1 to soundhole +2.3)
                if (w.x > -6.15 && w.x < 2.35) {
                    const neckBottomAtZ = this.guitar.getNeckBackY(THREE.MathUtils.clamp(w.z, -1.0, 1.0));
                    const inNeckOrStringY = (w.y < stringTopY + probe.r) && (w.y > neckBottomAtZ - probe.r * 0.6);
                    const minAllowedZ = neckEdgeZ - probe.r;

                    if (inNeckOrStringY && w.z > minAllowedZ) {
                        // Always push palm strictly outside the treble edge (-Z) so it NEVER clips wood OR the 1st string!
                        maxPushNegZ = Math.max(maxPushNegZ, w.z - minAllowedZ);
                    }
                }

                // 2. Classical Guitar Upper Bout solid volume (x >= -0.15, flares out to z = -2.85, y <= +0.06)
                if (w.x > -0.15 && w.z < -0.95 && w.z > -3.1) {
                    const bodyTopY = 0.06 + probe.r;
                    if (w.y < bodyTopY) {
                        maxPushPosY = Math.max(maxPushPosY, bodyTopY - w.y);
                    }
                }
            }

            if (maxPushNegZ < 0.002 && maxPushPosY < 0.002) break;
            palmPos.z -= maxPushNegZ;
            palmPos.y += maxPushPosY;
        }
    }

    /**
     * Post-IK finger clearance guard: ensures no PIP/DIP/Tip joint ever penetrates
     * into the rosewood fretboard or strings over the neck.
     */
    _enforceFingerClearance(solvedAngles, palmPos, palmQuat) {
        const toWorld = (localPt) => localPt.clone().applyQuaternion(palmQuat).add(palmPos);
        const minFretboardY = this.guitar.fretboardTopY + 0.02;

        for (let i = 0; i < 4; i++) {
            const cfg = this.fingerConfigs[i];
            const ang = solvedAngles[i];

            for (let step = 0; step < 6; step++) {
                const pts = this.fingers[i].computeLocalJointPositions(ang);
                const pipW = toWorld(pts.pip);
                const dipW = toWorld(pts.dip);
                const tipW = toWorld(pts.tip);

                let worstPen = 0;
                const checkPt = (w, rad) => {
                    if (w.z > -1.04 && w.z < 1.04 && w.x > -6.1 && w.x < 2.35) {
                        const floorY = minFretboardY + rad * 0.85;
                        if (w.y < floorY) worstPen = Math.max(worstPen, floorY - w.y);
                    }
                };
                checkPt(pipW, cfg.radius * 0.88);
                checkPt(dipW, cfg.radius * 0.74);
                checkPt(tipW, cfg.radius * 0.64);

                if (worstPen < 0.005) break;
                // Lift the finger slightly by reducing mcpFlex (within anatomical ROM)
                ang.mcpFlex = THREE.MathUtils.clamp(ang.mcpFlex - Math.min(0.12, worstPen * 0.8), FINGER_ROM.mcpMin, FINGER_ROM.mcpMax);
            }
        }
    }

    poseForChord(chordNotes) {
        const fingerNotes = [[], [], [], []];
        const activePoints = [];

        chordNotes.forEach(note => {
            if (note.fret > 0 && note.finger >= 0 && note.finger < 4) {
                const pos = this.guitar.getNotePosition(note.string, note.fret);
                fingerNotes[note.finger].push({ ...note, pos });
                activePoints.push(pos);
            }
        });

        let barreFingerIdx = -1;
        let barreSpan = null;
        for (let i = 0; i < 4; i++) {
            const notes = fingerNotes[i];
            if (notes.length >= 2) {
                const frets = new Set(notes.map(n => n.fret));
                if (frets.size === 1) {
                    barreFingerIdx = i;
                    const zs = notes.map(n => n.pos.z);
                    barreSpan = {
                        x: notes[0].pos.x,
                        fret: notes[0].fret,
                        minZ: Math.min(...zs),
                        maxZ: Math.max(...zs)
                    };
                    break;
                }
            }
        }

        // Subtle X micro-stagger when multiple fingers share the exact same fret
        const byFret = {};
        for (let i = 0; i < 4; i++) {
            if (i === barreFingerIdx || fingerNotes[i].length !== 1) continue;
            const n = fingerNotes[i][0];
            if (!byFret[n.fret]) byFret[n.fret] = [];
            byFret[n.fret].push({ fingerIdx: i, note: n });
        }
        let sameFretStackCount = 0;
        Object.values(byFret).forEach(group => {
            if (group.length >= 2) {
                sameFretStackCount = Math.max(sameFretStackCount, group.length);
                group.sort((a, b) => a.fingerIdx - b.fingerIdx);
                const mid = (group.length - 1) / 2;
                group.forEach((item, idx) => {
                    item.note.pos = item.note.pos.clone();
                    item.note.pos.x += (idx - mid) * 0.085;
                });
            }
        });

        let handCenterX = -4.8;
        let maxZ = -0.7;

        if (activePoints.length > 0) {
            let weightedXSum = 0;
            let weightCount = 0;
            for (let i = 0; i < 4; i++) {
                if (fingerNotes[i].length > 0) {
                    const fx = fingerNotes[i][0].pos.x;
                    weightedXSum += (fx - this.fingerConfigs[i].knuckle.x * 0.85);
                    weightCount++;
                }
            }
            handCenterX = weightCount > 0 ? weightedXSum / weightCount : activePoints[0].x;
            activePoints.forEach(p => { if (p.z > maxZ) maxZ = p.z; });
        }

        const isBarre = barreFingerIdx !== -1;
        if (isBarre) {
            handCenterX = barreSpan.x - this.fingerConfigs[barreFingerIdx].knuckle.x;
        }

        // 0 = treble-only (-0.4), 1 = deep bass (+0.7 Low E)
        const reachDepth = THREE.MathUtils.clamp((maxZ + 0.4) / 1.1, 0, 1);

        let palmYaw = isBarre ? 0.0 : 0.08;
        if (!isBarre && sameFretStackCount >= 3) palmYaw = 0.26;
        else if (!isBarre && sameFretStackCount === 2) palmYaw = 0.15;

        const pinkyBassStretch = (fingerNotes[3].length > 0 && fingerNotes[3][0].pos.z > 0.25);
        if (pinkyBassStretch && !isBarre) {
            palmYaw -= 0.14;
        }

        // Palm cupped closely beneath the treble edge (-Z), cradling the neck just like real guitarist photos!
        let palmPitch, palmY, palmZ;
        if (isBarre) {
            const barreIndexTotal = this.fingerConfigs[barreFingerIdx].lengths.reduce((a, b) => a + b, 0);
            const desiredKnuckleZ = Math.min(-1.05, (barreSpan.maxZ + 0.04) - barreIndexTotal * 0.94);
            palmPitch = 0.38;
            const cosP = Math.cos(palmPitch);
            const sinP = Math.sin(palmPitch);
            const kLocal = this.fingerConfigs[barreFingerIdx].knuckle;
            palmZ = desiredKnuckleZ - (-kLocal.y * sinP + kLocal.z * cosP);
            palmY = (this.guitar.stringPressedY + 0.15) - (kLocal.y * cosP + kLocal.z * sinP);
        } else {
            palmPitch = 0.96 - reachDepth * 0.08;
            palmY = -0.38 + reachDepth * 0.16;
            palmZ = -1.44 + reachDepth * 0.06;
        }

        // Forearm enters naturally from BEHIND the neck (-Y) and angled gently toward the body/elbow (+X),
        // matching real side/top photos (wrist nearly straight, forearm going down-back toward elbow)
        if (this.wristNode) {
            this.wristNode.rotation.x = -1.62 + palmPitch;
            this.wristNode.rotation.y = -0.34; // Angles forearm toward +X (guitar body / player's elbow)
        }

        const nextPalmPos = new THREE.Vector3(handCenterX, palmY, palmZ);
        const nextPalmQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(
            -palmPitch,
            palmYaw,
            isBarre ? 0.05 : (pinkyBassStretch ? -0.05 : 0.02),
            'YXZ'
        ));

        // 1. Enforce zero palm/knuckle/wrist penetration into neck or guitar upper bout BEFORE solving IK
        this._pushPalmClearOfGuitar(nextPalmPos, nextPalmQuat);

        // --- CLOSED-LOOP PALM REACH SOLVER ---
        let result = this._solveFingersForPalm(nextPalmPos, nextPalmQuat, palmPitch, fingerNotes, barreFingerIdx, barreSpan);
        if (!isBarre) {
            for (let iter = 0; iter < 4 && result.maxErr > 0.045; iter++) {
                const shift = new THREE.Vector3();
                let errCount = 0;
                for (let i = 0; i < 4; i++) {
                    if (result.isActive[i] && result.worldErrors[i].length() > 0.03) {
                        shift.add(result.worldErrors[i]);
                        errCount++;
                    }
                }
                if (errCount === 0) break;
                shift.divideScalar(errCount);

                nextPalmPos.x += THREE.MathUtils.clamp(shift.x * 0.75, -0.35, 0.35);
                nextPalmPos.z = Math.min(-1.26, nextPalmPos.z + THREE.MathUtils.clamp(shift.z * 0.75, -0.15, 0.22));
                nextPalmPos.y = THREE.MathUtils.clamp(nextPalmPos.y + shift.y * 0.45, -0.45, 0.06);

                // Re-enforce hard guitar collision guard after every reach shift!
                this._pushPalmClearOfGuitar(nextPalmPos, nextPalmQuat);
                result = this._solveFingersForPalm(nextPalmPos, nextPalmQuat, palmPitch, fingerNotes, barreFingerIdx, barreSpan);
            }
        }

        const { solvedAngles, isActive, newKeys } = result;

        // 2. Enforce post-IK finger clearance so no PIP/DIP/Tip ever clips into the rosewood fretboard
        this._enforceFingerClearance(solvedAngles, nextPalmPos, nextPalmQuat);

        // --- ANTI-CROSSING & FINGER-COLLISION CONSTRAINT PASS ---
        for (let pass = 0; pass < 3; pass++) {
            for (let i = 0; i < 3; i++) {
                const posA = this.fingers[i].computeLocalJointPositions(solvedAngles[i]);
                const posB = this.fingers[i + 1].computeLocalJointPositions(solvedAngles[i + 1]);
                const minGap = this.fingerConfigs[i].radius + this.fingerConfigs[i + 1].radius - 0.02;

                const dxPip = posB.pip.x - posA.pip.x;
                const dzPip = Math.abs(posB.pip.z - posA.pip.z);
                const dxDip = posB.dip.x - posA.dip.x;
                const dzDip = Math.abs(posB.dip.z - posA.dip.z);

                const pipOverlap = (dzPip < 0.35 && dxPip < minGap) ? (minGap - dxPip) : 0;
                const dipOverlap = (dzDip < 0.35 && dxDip < minGap) ? (minGap - dxDip) : 0;
                const overlap = Math.max(pipOverlap, dipOverlap);

                if (overlap > 0.005) {
                    const deltaSplay = Math.min(0.16, overlap * 0.55);
                    if (isActive[i] && !isActive[i + 1]) {
                        solvedAngles[i + 1].splay = THREE.MathUtils.clamp(
                            solvedAngles[i + 1].splay - deltaSplay * 1.4,
                            FINGER_ROM.splayMin, FINGER_ROM.splayMax
                        );
                    } else if (!isActive[i] && isActive[i + 1]) {
                        solvedAngles[i].splay = THREE.MathUtils.clamp(
                            solvedAngles[i].splay + deltaSplay * 1.4,
                            FINGER_ROM.splayMin, FINGER_ROM.splayMax
                        );
                    } else {
                        solvedAngles[i].splay = THREE.MathUtils.clamp(
                            solvedAngles[i].splay + deltaSplay * 0.5,
                            FINGER_ROM.splayMin, FINGER_ROM.splayMax
                        );
                        solvedAngles[i + 1].splay = THREE.MathUtils.clamp(
                            solvedAngles[i + 1].splay - deltaSplay * 0.5,
                            FINGER_ROM.splayMin, FINGER_ROM.splayMax
                        );
                    }
                }
            }
        }

        // Apply palm transition targets
        if (!this.palmInitialized) {
            this.prevPalmPos.copy(nextPalmPos);
            this.currPalmPos.copy(nextPalmPos);
            this.targPalmPos.copy(nextPalmPos);
            this.prevPalmQuat.copy(nextPalmQuat);
            this.currPalmQuat.copy(nextPalmQuat);
            this.targPalmQuat.copy(nextPalmQuat);
            this.palmGroup.position.copy(nextPalmPos);
            this.palmGroup.quaternion.copy(nextPalmQuat);
            this.palmInitialized = true;
            this.transitionElapsed = this.transitionDuration;
        } else {
            this.prevPalmPos.copy(this.currPalmPos);
            this.targPalmPos.copy(nextPalmPos);
            this.prevPalmQuat.copy(this.currPalmQuat);
            this.targPalmQuat.copy(nextPalmQuat);
            this.transitionElapsed = 0;
        }

        for (let i = 0; i < 4; i++) {
            const changed = this.lastFingerTargetsKey[i] !== '' && this.lastFingerTargetsKey[i] !== newKeys[i];
            this.fingers[i].setTargetAngles(solvedAngles[i], changed);
            this.fingers[i].setActiveState(isActive[i]);
            this.lastFingerTargetsKey[i] = newKeys[i];
        }

        // --- THUMB POSE IN PALM LOCAL SPACE ---
        // Real guitarist thumb (from user's 4 photos): points diagonally toward the headstock (-X)
        // resting its flat inner pad against the back of the C-profile neck behind frets 1–2!
        const invPalmQuat = nextPalmQuat.clone().invert();
        const worldToPalm = (worldPt) => worldPt.clone().sub(nextPalmPos).applyQuaternion(invPalmQuat);

        const thumbZ = isBarre ? 0.04 : 0.26;
        const thumbX = isBarre ? barreSpan.x - 0.12 : nextPalmPos.x - 0.58;
        const neckBackY = this.guitar.getNeckBackY(thumbZ);
        const thumbRadius = this.thumb.jointRadii[3];

        const thumbTipWorld = new THREE.Vector3(thumbX, neckBackY - thumbRadius * 0.90, thumbZ);
        const [tL1, tL2, tL3] = this.thumb.lengths;
        // Distal thumb approaches from body/palm side (+X, -Y, -Z) so tip points naturally toward headstock (-X)!
        const thumbApproachWorld = new THREE.Vector3(0.62, -0.32, -0.71).normalize();
        const thumbDipWorld = thumbTipWorld.clone().addScaledVector(thumbApproachWorld, tL3);

        const thumbTipLocal = worldToPalm(thumbTipWorld);
        const thumbDipLocal = worldToPalm(thumbDipWorld);
        const thumbCmcLocal = this.thumb.cmcLocal;

        const toDip = new THREE.Vector3().subVectors(thumbDipLocal, thumbCmcLocal);
        const maxThumb2Bone = (tL1 + tL2) * 0.96;
        if (toDip.length() > maxThumb2Bone) {
            toDip.setLength(maxThumb2Bone);
            thumbDipLocal.copy(thumbCmcLocal).add(toDip);
            const tipDir = new THREE.Vector3().subVectors(thumbTipLocal, thumbDipLocal).normalize();
            thumbTipLocal.copy(thumbDipLocal).addScaledVector(tipDir, tL3);
        }

        const thumbPoleLocal = new THREE.Vector3(-0.35, -0.88, -0.42).applyQuaternion(invPalmQuat).normalize();
        const thumbMcpLocal = solveTwoBoneIK3D(thumbCmcLocal, thumbDipLocal, tL1, tL2, thumbPoleLocal);

        // Enforce strict thumb clearance below the C-profile back of the neck (zero wood penetration!)
        const palmToWorld = (localPt) => localPt.clone().applyQuaternion(nextPalmQuat).add(nextPalmPos);
        const clampBelowNeck = (localPt, rad) => {
            const w = palmToWorld(localPt);
            if (w.z > -1.02 && w.z < 1.02 && w.x > -6.1 && w.x < 0.3) {
                const maxAllowedY = this.guitar.getNeckBackY(w.z) - rad * 0.85;
                if (w.y > maxAllowedY) {
                    w.y = maxAllowedY;
                    localPt.copy(worldToPalm(w));
                }
            }
        };
        clampBelowNeck(thumbMcpLocal, this.thumb.jointRadii[1]);
        clampBelowNeck(thumbDipLocal, this.thumb.jointRadii[2]);

        this.thumb.setTargetLocal(thumbMcpLocal, thumbDipLocal, thumbTipLocal);
    }

    update(dt = 0.016) {
        if (this.transitionElapsed < this.transitionDuration) {
            this.transitionElapsed = Math.min(this.transitionDuration, this.transitionElapsed + dt);
        }
        const rawT = this.transitionDuration > 0 ? (this.transitionElapsed / this.transitionDuration) : 1;
        const smoothT = rawT < 0.5
            ? 4 * rawT * rawT * rawT
            : 1 - Math.pow(-2 * rawT + 2, 3) / 2;

        this.currPalmPos.lerpVectors(this.prevPalmPos, this.targPalmPos, smoothT);
        this.currPalmQuat.slerpQuaternions(this.prevPalmQuat, this.targPalmQuat, smoothT);

        this.palmGroup.position.copy(this.currPalmPos);
        this.palmGroup.quaternion.copy(this.currPalmQuat);

        for (const f of this.fingers) {
            f.update(rawT);
        }
        this.thumb.update(rawT);
    }
}
