import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

import { OPEN_CHORDS } from './chords/open.js';
import { BARRE_CHORDS } from './chords/barre.js';
import { TRIAD_CHORDS } from './chords/triads.js';
import { TETRAD_CHORDS } from './chords/tetrads.js';

import { GuitarModel } from './guitar.js';
import { GuitarHand, FINGER_COLORS } from './hand.js';
import { SoundManager } from './audio.js';
import { renderChordSVG, getBeginnerTip } from './diagram.js';
import { CHROMATIC_NOTES, SCALES, getScaleDegrees, isChordInScale } from './theory.js';

// ==========================================
// TRANSLATION MANAGER
// ==========================================
const TranslationManager = {
    lang: 'es',
    dict: {
        en: {
            title: 'Chord Simulator',
            brand: 'Simulator',
            tab_chords: 'Chords',
            tab_demos: 'Demos',
            lbl_root: 'Root',
            lbl_quality: 'Quality',
            lbl_voicing: 'Position',
            demo_pachelbel_meta: '8 chords · Looped arpeggio',
            demo_porseguir_meta: '49 measures · Polyphonic guitar',
            beginner: 'Beginner',
            advanced: 'Advanced',
            strum: 'Strum',
            arpeggio: 'Arpeggio',
            demo_label: 'Demo · Pachelbel',
            demo_play: 'Play',
            demo_pause: 'Pause',
            demo_stop: 'Stop',
            view_lbl: 'View:',
            view_front: 'Front',
            view_pov: 'Player',
            view_thumb: 'Thumb',
            view_top: 'Chart',
            hand_solid: 'Solid',
            hand_ghost: 'X-Ray',
            hand_hidden: 'Hidden',
            key_all: 'Key: All (Free)',
            key_prefix: 'Key: ',
            f_index: 'Index',
            f_middle: 'Middle',
            f_ring: 'Ring',
            f_pinky: 'Pinky',
            f_thumb: 'Thumb',
            drag_hint: 'Drag to rotate · Scroll to zoom',
            All: 'All',
            Barre: 'Barre', Open: 'Open', Major: 'Major', Minor: 'Minor',
            'E-Shape': 'E-Shape', 'A-Shape': 'A-Shape', 'Em-Shape': 'Em-Shape', 'Am-Shape': 'Am-Shape',
            Triad: 'Triad', Tetrad: 'Tetrad',
            'Root-Pos': 'Root Pos', '1st-Inv': '1st Inv', '2nd-Inv': '2nd Inv', '3rd-Inv': '3rd Inv',
            m: 'm', '7': '7', Maj7: 'Maj7', mMaj7: 'mMaj7',
            dim: 'dim', dim7: 'dim7', aug: 'aug',
            m7: 'm7', m7b5: 'm7b5', '6': '6', m6: 'm6',
            sus2: 'sus2', sus4: 'sus4',
            'Em7-Shape': 'Em7-Shape', 'Am7-Shape': 'Am7-Shape',
            'EMaj7-Shape': 'EMaj7-Shape', 'AMaj7-Shape': 'AMaj7-Shape'
        },
        es: {
            title: 'Simulador de Acordes',
            brand: 'Simulador',
            tab_chords: 'Acordes',
            tab_demos: 'Demos',
            lbl_root: 'Tónica',
            lbl_quality: 'Calidad',
            lbl_voicing: 'Posición',
            demo_pachelbel_meta: '8 acordes · Arpegio en bucle',
            demo_porseguir_meta: '49 compases · Guitarra polifónica',
            beginner: 'Principiante',
            advanced: 'Avanzado',
            strum: 'Rasguear',
            arpeggio: 'Arpegio',
            demo_label: 'Demo · Pachelbel',
            demo_play: 'Play',
            demo_pause: 'Pausa',
            demo_stop: 'Stop',
            view_lbl: 'Vista:',
            view_front: 'Frontal',
            view_pov: 'Guitarrista',
            view_thumb: 'Pulgar',
            view_top: 'Diagrama',
            hand_solid: 'Sólida',
            hand_ghost: 'Rayos X',
            hand_hidden: 'Oculta',
            key_all: 'Tonalidad: Todas',
            key_prefix: 'Tonalidad: ',
            f_index: 'Índice',
            f_middle: 'Medio',
            f_ring: 'Anular',
            f_pinky: 'Meñique',
            f_thumb: 'Pulgar',
            drag_hint: 'Arrastrá para rotar · Rueda para zoom',
            All: 'Todos',
            Barre: 'Cejilla', Open: 'Abierto', Major: 'Mayor', Minor: 'Menor',
            'E-Shape': 'Forma-Mi', 'A-Shape': 'Forma-La', 'Em-Shape': 'Forma-Mim', 'Am-Shape': 'Forma-Lam',
            Triad: 'Tríada', Tetrad: 'Cuatríada',
            'Root-Pos': 'Pos-Raíz', '1st-Inv': '1ª Inv', '2nd-Inv': '2ª Inv', '3rd-Inv': '3ª Inv',
            '7th': '7ª', dim: 'Disminuido', aug: 'Aumentado', Maj7: 'Maj7', m7: 'm7',
            m: 'm', '7': '7', mMaj7: 'mMaj7',
            dim7: 'dim7', m7b5: 'm7b5', '6': '6', m6: 'm6',
            sus2: 'sus2', sus4: 'sus4',
            'Em7-Shape': 'Forma-Mim7', 'Am7-Shape': 'Forma-Lam7',
            'EMaj7-Shape': 'Forma-MiMaj7', 'AMaj7-Shape': 'Forma-LaMaj7'
        }
    },

    setLang(lang) {
        this.lang = lang;

        const btnEn = document.getElementById('lang-en');
        const btnEs = document.getElementById('lang-es');
        if (btnEn) btnEn.classList.toggle('active', lang === 'en');
        if (btnEs) btnEs.classList.toggle('active', lang === 'es');

        document.querySelectorAll('[data-i18n]').forEach(el => {
            const key = el.getAttribute('data-i18n');
            if (this.dict[lang][key]) {
                el.textContent = this.dict[lang][key];
            }
        });

        uiManager.refreshDynamicLabels();
        uiManager.renderKeyFilterControls();
        uiManager.renderSelectors();
        if (GuitarApp.currentChordName) {
            const monitor = document.getElementById('chord-monitor');
            if (monitor) monitor.textContent = this.translateChordName(GuitarApp.currentChordName);
            uiManager.renderDiagram(GuitarApp.currentChordName);
        }
    },

    t(key) {
        const val = this.dict[this.lang][key];
        if (val) return val;
        if (key === 'minor') return this.dict[this.lang]['Minor'] || 'minor';
        return key;
    },

    translateRoot(root) {
        if (this.lang === 'en') return root;
        const notes = { C: 'Do', D: 'Re', E: 'Mi', F: 'Fa', G: 'Sol', A: 'La', B: 'Si' };
        const note = root[0];
        const acc = root.length > 1 ? root.substring(1) : '';
        return notes[note] ? notes[note] + acc : root;
    },

    translateChordName(name) {
        if (this.lang === 'en') return name;
        let translated = name;
        const notes = { C: 'Do', D: 'Re', E: 'Mi', F: 'Fa', G: 'Sol', A: 'La', B: 'Si' };

        const first = translated[0];
        if (notes[first]) {
            const next = translated[1];
            const acc = (next === '#' || next === 'b') ? next : '';
            translated = notes[first] + acc + translated.substring(1 + acc.length);
        }

        translated = translated
            .replace('(Open)', '(Abierto)')
            .replace('Open', 'Abierto')
            .replace('Barre', 'Cejilla')
            .replace('Triad', 'Tríada')
            .replace('Tetrad', 'Cuatríada')
            .replace('Root', 'Raíz')
            .replace(/(\d+)fr/, '$1tr');

        return translated;
    }
};
window.TranslationManager = TranslationManager;

// ==========================================
// DATA & LIBRARY MANAGER
// ==========================================
const DEFAULTS = {
    chords: {
        ...OPEN_CHORDS,
        ...BARRE_CHORDS,
        ...TRIAD_CHORDS,
        ...TETRAD_CHORDS
    }
};

const LibraryManager = {
    data: { chords: {} },

    async init() {
        this.data.chords = JSON.parse(JSON.stringify(DEFAULTS.chords));
    }
};

// ==========================================
// 3D SCENE & ENGINE
// ==========================================
const GuitarApp = {
    scene: null,
    camera: null,
    renderer: null,
    controls: null,
    clock: new THREE.Clock(),

    guitar: null,
    hand: null,
    markerGroup: null,

    currentChordName: null,
    currentView: 'pov',

    // Smooth camera preset animation
    cameraAnim: null,

    init() {
        // Scene — dynamically matches hub light/dark paper/ebony palette
        this.scene = new THREE.Scene();
        this._themeMQ = window.matchMedia('(prefers-color-scheme: dark)');
        this.applyThemeBackground(this._themeMQ.matches);
        this._themeMQ.addEventListener('change', (e) => this.applyThemeBackground(e.matches));

        this.camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 100);

        // Renderer with modern physically-based tone mapping & soft shadows
        this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.08;
        document.body.appendChild(this.renderer.domElement);

        // Subtle studio environment reflections for metallic frets, strings & skin sheen
        const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
        this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
        this.scene.environmentIntensity = 0.42;
        pmremGenerator.dispose();

        // OrbitControls
        this.controls = new OrbitControls(this.camera, this.renderer.domElement);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.08;
        this.controls.minDistance = 2.6;
        this.controls.maxDistance = 16.0;
        this.controls.addEventListener('start', () => {
            // Cancel preset animation if user manually orbits
            this.cameraAnim = null;
        });

        this._addLights();

        // Build 3D Guitar & Anatomical Left Hand
        this.guitar = new GuitarModel(this.scene);
        this.hand = new GuitarHand(this.scene, this.guitar);

        this.markerGroup = new THREE.Group();
        this.scene.add(this.markerGroup);

        // Initial camera preset (Guitarist POV)
        this.setCameraView('pov', true);

        window.addEventListener('resize', () => this.onResize());
        this.animate();
    },

    applyThemeBackground(isDark) {
        const bgHex = isDark ? 0x12110f : 0xf7f3eb;
        this.scene.background = new THREE.Color(bgHex);
        this.scene.fog = new THREE.Fog(bgHex, 20, 46);
    },

    _addLights() {
        const hemi = new THREE.HemisphereLight(0xf1f5f9, 0x1e293b, 0.75);
        this.scene.add(hemi);

        // Warm key light from above-front-left
        const keyLight = new THREE.DirectionalLight(0xfff5e8, 1.55);
        keyLight.position.set(-2.5, 9.0, 5.5);
        keyLight.castShadow = true;
        keyLight.shadow.mapSize.set(2048, 2048);
        keyLight.shadow.camera.near = 1;
        keyLight.shadow.camera.far = 25;
        keyLight.shadow.camera.left = -8;
        keyLight.shadow.camera.right = 8;
        keyLight.shadow.camera.top = 6;
        keyLight.shadow.camera.bottom = -6;
        keyLight.shadow.bias = -0.0005;
        this.scene.add(keyLight);

        // Cool rim light from behind-above to separate fingers & neck from background
        const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.75);
        rimLight.position.set(-4.0, 4.5, -7.0);
        this.scene.add(rimLight);

        // Soft underside fill so the thumb on the back of the neck is clearly visible!
        const underFill = new THREE.DirectionalLight(0xffedd5, 0.65);
        underFill.position.set(-3.0, -6.0, 2.0);
        this.scene.add(underFill);
    },

    /**
     * Compute the X focal center of the currently active chord so camera presets
     * frame whatever fret region the chord is played in!
     */
    getChordFocusX() {
        let rawNotes = this.customPositions;
        if (!rawNotes) {
            if (!this.currentChordName || !LibraryManager.data.chords[this.currentChordName]) {
                return -4.5;
            }
            const chordObj = LibraryManager.data.chords[this.currentChordName];
            rawNotes = chordObj.positions || chordObj;
        }
        const notes = rawNotes.filter(n => n.fret > 0);
        if (!notes.length) return -4.5;

        let sumX = 0;
        notes.forEach(n => {
            sumX += this.guitar.getNotePosition(n.string, n.fret).x;
        });
        return sumX / notes.length;
    },

    /**
     * Smoothly transition camera to one of 4 pedagogical presets:
     * - 'front': Classic front-angled view of fretboard & hand
     * - 'pov':   Guitarist's own Point-of-View looking down over the bass edge
     * - 'thumb': Behind-the-neck view to inspect proper thumb placement
     * - 'top':   Overhead vertical view matching standard chord charts
     */
    setCameraView(viewName, immediate = false) {
        this.currentView = viewName;
        const fx = this.getChordFocusX();
        const isMobile = window.innerWidth <= 768;
        const distScale = isMobile ? 1.25 : 1.0;

        let targetPos, targetLook, targetUp;

        switch (viewName) {
            case 'pov':
                // True Over-The-Head Guitarist POV (matching real player looking down at their guitar):
                // Headstock on LEFT (-X), Body on RIGHT (+X), Low E (+Z) closest to chest (bottom),
                // High e (-Z) farthest (top), left arm passing UNDERNEATH the neck and fingers wrapping from top!
                targetPos = new THREE.Vector3(fx + 7.0 * distScale, 5.8 * distScale, 5.6 * distScale);
                targetLook = new THREE.Vector3(fx + 0.3, 0.15, -0.15);
                targetUp = new THREE.Vector3(0, 1, 0);
                break;
            case 'thumb':
                // Behind the neck looking up at the C-profile back & thumb pad
                targetPos = new THREE.Vector3(fx - 1.1 * distScale, -5.8 * distScale, 6.0 * distScale);
                targetLook = new THREE.Vector3(fx, -0.35, -0.1);
                targetUp = new THREE.Vector3(0, 1, 0);
                break;
            case 'top':
                // Straight overhead diagram view
                targetPos = new THREE.Vector3(fx, 7.6 * distScale, 0.01);
                targetLook = new THREE.Vector3(fx, 0.15, 0.0);
                targetUp = new THREE.Vector3(0, 1, 0);
                break;
            case 'front':
            default:
                // Audience / Front perspective (matching real frontal guitarist photos:
                // body on LEFT, headstock on RIGHT, Low E on TOP, High e on BOTTOM, left arm from BELOW!)
                targetPos = new THREE.Vector3(fx - 2.0 * distScale, 8.1 * distScale, -6.9 * distScale);
                targetLook = new THREE.Vector3(fx + 0.1, 0.15, -0.1);
                targetUp = new THREE.Vector3(0, 1, 0);
                break;
        }

        if (immediate) {
            this.camera.position.copy(targetPos);
            this.camera.up.copy(targetUp);
            this.controls.target.copy(targetLook);
            this.controls.update();
            this.cameraAnim = null;
        } else {
            this.cameraAnim = {
                startPos: this.camera.position.clone(),
                endPos: targetPos,
                startLook: this.controls.target.clone(),
                endLook: targetLook,
                targetUp,
                progress: 0
            };
        }

        document.querySelectorAll('.cam-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.view === viewName);
        });
    },

    setChord(name, { playAudio = true } = {}) {
        const chordData = LibraryManager.data.chords[name];
        if (!chordData) return;

        this.customPositions = null;
        this.currentChordName = name;

        uiManager.updateUIForChord(name);
        this.updatePositions();

        // Gently recenter camera target X if chord moved far up the neck
        if (this.currentView && !this.cameraAnim) {
            const fx = this.getChordFocusX();
            if (Math.abs(fx - this.controls.target.x) > 1.8) {
                this.setCameraView(this.currentView, false);
            }
        }

        if (playAudio) {
            this.playCurrentChord('strum');
        }
    },

    setCustomPose(displayTitle, positions, tags = []) {
        this.customPositions = positions;
        const monitor = document.getElementById('chord-monitor');
        if (monitor) monitor.textContent = displayTitle;

        uiManager.renderCustomDiagram(positions, tags);
        this.updatePositions(positions);

        if (this.currentView && !this.cameraAnim) {
            const fx = this.getChordFocusX();
            if (Math.abs(fx - this.controls.target.x) > 2.4) {
                this.setCameraView(this.currentView, false);
            }
        }
    },

    playCurrentChord(mode = 'strum') {
        if (this.customPositions) {
            SoundManager.playChord({ positions: this.customPositions }, {
                mode,
                onStringPluck: (stringNum) => this.guitar.pluckString(stringNum)
            });
            return;
        }
        const chordData = LibraryManager.data.chords[this.currentChordName];
        if (!chordData) return;
        SoundManager.playChord(chordData, {
            mode,
            onStringPluck: (stringNum) => this.guitar.pluckString(stringNum)
        });
    },

    updatePositions(customNotes = null) {
        let chordNotes = customNotes || this.customPositions;
        if (!chordNotes) {
            const name = this.currentChordName;
            if (!name || !LibraryManager.data.chords[name]) return;
            const chordObj = LibraryManager.data.chords[name];
            chordNotes = chordObj.positions || chordObj;
        }

        this.markerGroup.clear();

        // Track fretted notes per finger to draw barre highlight if needed
        const fingerGroups = [[], [], [], []];

        chordNotes.forEach(note => {
            const pos = this.guitar.getNotePosition(note.string, note.fret);

            if (note.fret > 0 && note.finger >= 0 && note.finger < 4) {
                fingerGroups[note.finger].push({ ...note, pos });

                const color = FINGER_COLORS[note.finger];

                // Glowing colored circle on fretboard directly under the string
                const dot = new THREE.Mesh(
                    new THREE.CircleGeometry(0.11, 20),
                    new THREE.MeshBasicMaterial({
                        color,
                        transparent: true,
                        opacity: 0.9,
                        side: THREE.DoubleSide
                    })
                );
                dot.rotation.x = -Math.PI / 2;
                dot.position.set(pos.x, 0.156, pos.z);
                this.markerGroup.add(dot);

                // Crisp white outer ring
                const ring = new THREE.Mesh(
                    new THREE.RingGeometry(0.115, 0.145, 24),
                    new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })
                );
                ring.rotation.x = -Math.PI / 2;
                ring.position.set(pos.x, 0.158, pos.z);
                this.markerGroup.add(ring);
            }
        });

        // Draw Open (green O) and Muted (red X) markers near the nut
        const nutMarkerX = this.guitar.nutX - 0.36;
        for (let s = 1; s <= 6; s++) {
            const z = this.guitar.getStringZ(s);
            const note = chordNotes.find(n => n.string === s);

            if (!note) {
                // Muted string red X
                const xMat = new THREE.MeshBasicMaterial({ color: 0xf87171, side: THREE.DoubleSide });
                const barGeo = new THREE.PlaneGeometry(0.18, 0.038);
                const b1 = new THREE.Mesh(barGeo, xMat);
                b1.rotation.set(-Math.PI / 2, 0, Math.PI / 4);
                b1.position.set(nutMarkerX, 0.24, z);
                const b2 = new THREE.Mesh(barGeo, xMat);
                b2.rotation.set(-Math.PI / 2, 0, -Math.PI / 4);
                b2.position.set(nutMarkerX, 0.24, z);
                this.markerGroup.add(b1, b2);
            } else if (note.fret === 0) {
                // Open string green ring
                const openRing = new THREE.Mesh(
                    new THREE.RingGeometry(0.065, 0.10, 20),
                    new THREE.MeshBasicMaterial({ color: 0x4ade80, side: THREE.DoubleSide })
                );
                openRing.rotation.x = -Math.PI / 2;
                openRing.position.set(nutMarkerX, 0.24, z);
                this.markerGroup.add(openRing);
            }
        }

        // Draw translucent barre bar on fretboard when a finger spans 2+ strings at same fret
        for (let i = 0; i < 4; i++) {
            const notes = fingerGroups[i];
            if (notes.length >= 2) {
                const frets = new Set(notes.map(n => n.fret));
                if (frets.size === 1) {
                    const zs = notes.map(n => n.pos.z);
                    const minZ = Math.min(...zs);
                    const maxZ = Math.max(...zs);
                    const zCenter = (minZ + maxZ) / 2;
                    const zSize = (maxZ - minZ) + 0.28;

                    const bar = new THREE.Mesh(
                        new THREE.BoxGeometry(0.24, 0.02, zSize),
                        new THREE.MeshBasicMaterial({
                            color: FINGER_COLORS[i],
                            transparent: true,
                            opacity: 0.35
                        })
                    );
                    bar.position.set(notes[0].pos.x, 0.155, zCenter);
                    this.markerGroup.add(bar);
                }
            }
        }

        // Pose the anatomical 3D hand & depress fretted strings!
        this.guitar.setPressedNotes(chordNotes);
        this.hand.poseForChord(chordNotes);
    },

    animate() {
        requestAnimationFrame(() => this.animate());
        const dt = Math.min(this.clock.getDelta(), 0.05);

        // Smooth camera preset interpolation
        if (this.cameraAnim) {
            this.cameraAnim.progress = Math.min(1, this.cameraAnim.progress + dt * 2.6);
            const t = 1 - Math.pow(1 - this.cameraAnim.progress, 3); // Ease-out cubic
            this.camera.position.lerpVectors(this.cameraAnim.startPos, this.cameraAnim.endPos, t);
            this.controls.target.lerpVectors(this.cameraAnim.startLook, this.cameraAnim.endLook, t);
            this.camera.up.lerp(this.cameraAnim.targetUp, t);
            if (this.cameraAnim.progress >= 1) {
                this.cameraAnim = null;
            }
        }

        this.hand.update(dt);
        this.guitar.update(dt);
        this.controls.update();
        this._updateCameraCoordsHUD();
        this.renderer.render(this.scene, this.camera);
    },

    _updateCameraCoordsHUD() {
        const el = document.getElementById('camera-coords');
        if (!el || this._coordsCopiedUntil > performance.now()) return;
        const fx = this.getChordFocusX();
        const fmt = (v) => (v >= 0 ? '+' : '') + v.toFixed(2);
        const p = this.camera.position;
        const t = this.controls.target;
        const text = `pos: (fx ${fmt(p.x - fx)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)}) · look: (fx ${fmt(t.x - fx)}, ${t.y.toFixed(2)}, ${t.z.toFixed(2)})`;
        if (this._lastCoordsText !== text) {
            this._lastCoordsText = text;
            el.textContent = text;
        }
        if (!el._boundCopy) {
            el._boundCopy = true;
            el.addEventListener('click', () => {
                if (navigator.clipboard) navigator.clipboard.writeText(el.textContent).catch(() => {});
                this._coordsCopiedUntil = performance.now() + 1200;
                el.textContent = UI.lang === 'es' ? 'Coordenadas copiadas' : 'Coordinates copied';
                this._lastCoordsText = '';
            });
        }
    },

    onResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }
};

// ==========================================
// UI MANAGER
// ==========================================
const uiManager = {
    selectedSelectorRoot: 'C',
    selectedSelectorType: 'Major',
    selectedSelectorCategory: 'All',
    selectedSelectorBass: 'All',
    selectedSelectorInversion: 'All',
    selectedKeyRoot: 'All',
    selectedKeyScale: 'major',
    beginnerMode: false,

    renderKeyFilterControls() {
        const rootSel = document.getElementById('key-root-select');
        const scaleSel = document.getElementById('key-scale-select');
        if (!rootSel || !scaleSel) return;

        const isActive = this.selectedKeyRoot !== 'All';
        rootSel.innerHTML = '';

        const allOpt = document.createElement('option');
        allOpt.value = 'All';
        allOpt.textContent = TranslationManager.t('key_all');
        rootSel.appendChild(allOpt);

        CHROMATIC_NOTES.forEach(note => {
            const opt = document.createElement('option');
            opt.value = note;
            opt.textContent = `${TranslationManager.t('key_prefix')}${TranslationManager.translateRoot(note)}`;
            rootSel.appendChild(opt);
        });
        rootSel.value = this.selectedKeyRoot;
        rootSel.classList.toggle('active-filter', isActive);

        scaleSel.innerHTML = '';
        Object.entries(SCALES).forEach(([id, sc]) => {
            const opt = document.createElement('option');
            opt.value = id;
            opt.textContent = sc.label[TranslationManager.lang] || sc.label.es;
            scaleSel.appendChild(opt);
        });
        scaleSel.value = this.selectedKeyScale;
        scaleSel.disabled = !isActive;
        scaleSel.classList.toggle('active-filter', isActive);
    },

    setKeyFilter(keyRoot, scaleId) {
        if (keyRoot !== null) this.selectedKeyRoot = keyRoot;
        if (scaleId !== null) this.selectedKeyScale = scaleId;

        this.renderKeyFilterControls();

        // When activating a key, jump directly to its tonic root so user sees the scale's I chord immediately!
        if (this.selectedKeyRoot !== 'All') {
            this.selectedSelectorRoot = this.selectedKeyRoot;
            const degrees = getScaleDegrees(this.selectedKeyRoot, this.selectedKeyScale);
            const tonicRoman = degrees[0]?.roman || 'I';
            this.selectedSelectorType = tonicRoman === tonicRoman.toLowerCase() ? 'm' : 'Major';
        }

        this.renderSelectors();
        this.tryAutoSelectChord();
    },

    refreshDynamicLabels() {
        const bgBtn = document.getElementById('beginner-btn');
        if (bgBtn) {
            bgBtn.textContent = TranslationManager.t(this.beginnerMode ? 'beginner' : 'advanced');
            bgBtn.classList.toggle('advanced', !this.beginnerMode);
        }

        const handLabel = document.getElementById('hand-toggle-label');
        if (handLabel && GuitarApp.hand) {
            const modeKey = `hand_${GuitarApp.hand.visibilityMode}`;
            handLabel.textContent = TranslationManager.t(modeKey);
        }
    },

    toggleBeginnerMode() {
        this.beginnerMode = !this.beginnerMode;
        this.refreshDynamicLabels();

        if (this.beginnerMode) {
            this.selectedSelectorRoot = 'C';
            this.selectedSelectorType = 'Major';
            GuitarApp.setChord('C Open');
        }
        this.renderSelectors();
    },

    cycleHandVisibility() {
        if (!GuitarApp.hand) return;
        GuitarApp.hand.cycleVisibility();
        this.refreshDynamicLabels();
    },

    setCameraView(viewName) {
        GuitarApp.setCameraView(viewName, false);
    },

    playStrum() {
        GuitarApp.playCurrentChord('strum');
    },

    playArpeggio() {
        GuitarApp.playCurrentChord('arpeggio');
    },

    // --- DEMO CONTROLLER (Pachelbel & Por Seguir) ---
    demoProgression: [
        { key: 'D Open', degree: 'I' },
        { key: 'A Open', degree: 'V' },
        { key: 'Bm (Barre 2fr)', degree: 'vi' },
        { key: 'F#m (Barre 2fr)', degree: 'iii' },
        { key: 'G Open', degree: 'IV' },
        { key: 'D Open', degree: 'I' },
        { key: 'G Open', degree: 'IV' },
        { key: 'A Open', degree: 'V' },
    ],
    selectedDemo: 'por-seguir', // 'por-seguir' | 'pachelbel'
    demoSpeed: 1.0,
    demoSpeeds: [1.0, 0.75, 0.5],
    porSeguirData: null,
    demoState: 'stopped', // 'stopped' | 'playing' | 'paused'
    demoIndex: 0,
    _demoStepTimer: null,
    _demoAudioTimer: null,

    _clearDemoTimers() {
        if (this._demoStepTimer) {
            clearTimeout(this._demoStepTimer);
            this._demoStepTimer = null;
        }
        if (this._demoAudioTimer) {
            clearTimeout(this._demoAudioTimer);
            this._demoAudioTimer = null;
        }
    },

    selectDemo(demoId) {
        this.stopDemo();
        this.selectedDemo = demoId;
        this.demoIndex = 0;
        document.querySelectorAll('.demo-track-card').forEach(card => {
            card.classList.toggle('active', card.dataset.demo === demoId);
        });
        const nowTitle = document.getElementById('demo-now-title');
        if (nowTitle) {
            nowTitle.textContent = demoId === 'por-seguir' ? 'Por Seguir' : 'Canon de Pachelbel';
        }
        this._updateDemoUI();
    },

    switchSidebarTab(tab) {
        const isDemos = tab === 'demos';
        const tabChords = document.getElementById('tab-chords');
        const tabDemos = document.getElementById('tab-demos');
        const panelChords = document.getElementById('panel-chords');
        const panelDemos = document.getElementById('panel-demos');
        if (tabChords) {
            tabChords.classList.toggle('active', !isDemos);
            tabChords.setAttribute('aria-selected', String(!isDemos));
        }
        if (tabDemos) {
            tabDemos.classList.toggle('active', isDemos);
            tabDemos.setAttribute('aria-selected', String(isDemos));
        }
        if (panelChords) panelChords.classList.toggle('active', !isDemos);
        if (panelDemos) panelDemos.classList.toggle('active', isDemos);
    },

    setDemoSpeed(speed) {
        this.demoSpeed = speed;
        document.querySelectorAll('.speed-btn').forEach(btn => {
            btn.classList.toggle('active', Number(btn.dataset.speed) === speed);
        });
    },

    cycleDemoSpeed() {
        const idx = this.demoSpeeds.indexOf(this.demoSpeed);
        this.setDemoSpeed(this.demoSpeeds[(idx + 1) % this.demoSpeeds.length]);
    },

    async _ensurePorSeguirLoaded() {
        if (this.porSeguirData) return this.porSeguirData;
        const res = await fetch('./js/demos/por-seguir.json');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        this.porSeguirData = await res.json();
        return this.porSeguirData;
    },

    async toggleDemoPlay() {
        if (this.demoState === 'playing') {
            this.pauseDemo();
            return;
        }
        SoundManager.init();
        if (this.selectedDemo === 'por-seguir') {
            try {
                await this._ensurePorSeguirLoaded();
            } catch (err) {
                console.error('Failed to load Por Seguir demo:', err);
                return;
            }
            this.demoState = 'playing';
            this._runScoreEvent();
        } else {
            this.demoState = 'playing';
            this._runDemoStep();
        }
    },

    pauseDemo() {
        if (this.demoState !== 'playing') return;
        this._clearDemoTimers();
        this.demoState = 'paused';
        this._updateDemoUI();
    },

    stopDemo() {
        this._clearDemoTimers();
        SoundManager.cancelScheduled();
        const wasCustom = GuitarApp.customPositions !== null;
        this.demoState = 'stopped';
        this.demoIndex = 0;
        if (wasCustom && GuitarApp.currentChordName) {
            GuitarApp.setChord(GuitarApp.currentChordName, { playAudio: false });
        }
        this._updateDemoUI();
    },

    _runDemoStep() {
        if (this.demoState !== 'playing') return;
        const step = this.demoProgression[this.demoIndex];
        if (!step) return;

        GuitarApp.setChord(step.key, { playAudio: false });
        this._updateDemoUI();

        this._demoAudioTimer = setTimeout(() => {
            if (this.demoState === 'playing') {
                GuitarApp.playCurrentChord('arpeggio');
            }
        }, 160);

        this._demoStepTimer = setTimeout(() => {
            if (this.demoState !== 'playing') return;
            this.demoIndex = (this.demoIndex + 1) % this.demoProgression.length;
            this._runDemoStep();
        }, Math.round(2350 / this.demoSpeed));
    },

    _runScoreEvent() {
        if (this.demoState !== 'playing' || !this.porSeguirData) return;
        const events = this.porSeguirData.events;
        const ev = events[this.demoIndex];
        if (!ev) return;

        const chordLabel = TranslationManager.translateChordName(ev.chord);
        const measureLabel = TranslationManager.lang === 'es' ? `c.${ev.m}` : `m.${ev.m}`;
        GuitarApp.setCustomPose(
            `Por Seguir · ${chordLabel}`,
            ev.positions,
            ['6/8', `${measureLabel}/${this.porSeguirData.measures}`]
        );
        this._updateDemoUI();

        SoundManager.playNotes(ev.attack, {
            onStringPluck: (stringNum) => GuitarApp.guitar.pluckString(stringNum)
        });

        const nextIdx = (this.demoIndex + 1) % events.length;
        const deltaSec = nextIdx > this.demoIndex
            ? Math.max(0.08, events[nextIdx].t - ev.t)
            : Math.max(0.4, (this.porSeguirData.duration - ev.t));

        this._demoStepTimer = setTimeout(() => {
            if (this.demoState !== 'playing') return;
            this.demoIndex = nextIdx;
            this._runScoreEvent();
        }, Math.round((deltaSec * 1000) / this.demoSpeed));
    },

    _updateDemoUI() {
        const bar = document.getElementById('demo-bar');
        const label = document.getElementById('demo-status-label');
        const liveDot = document.getElementById('demo-live-dot');
        const progressFill = document.getElementById('demo-progress-fill');
        const playBtn = document.getElementById('demo-play-btn');
        const pauseBtn = document.getElementById('demo-pause-btn');
        const stopBtn = document.getElementById('demo-stop-btn');
        const isPlaying = this.demoState === 'playing';
        const isPaused = this.demoState === 'paused';

        if (bar) bar.classList.toggle('is-playing', isPlaying);
        if (liveDot) liveDot.classList.toggle('is-active', isPlaying);
        if (playBtn) {
            playBtn.classList.toggle('active', isPlaying);
            playBtn.disabled = isPlaying;
        }
        if (pauseBtn) {
            pauseBtn.classList.toggle('active', isPaused);
            pauseBtn.disabled = !isPlaying;
        }
        if (stopBtn) {
            stopBtn.disabled = this.demoState === 'stopped';
        }
        let pct = 0;
        if (label) {
            if (this.demoState === 'stopped') {
                label.textContent = TranslationManager.lang === 'es' ? 'Listo' : 'Ready';
            } else if (this.selectedDemo === 'por-seguir' && this.porSeguirData) {
                const ev = this.porSeguirData.events[this.demoIndex];
                const prefix = isPaused ? (TranslationManager.lang === 'es' ? 'Pausa · ' : 'Paused · ') : '';
                const mLbl = TranslationManager.lang === 'es' ? 'Compás ' : 'Measure ';
                label.textContent = `${prefix}${mLbl}${ev.m}/${this.porSeguirData.measures}`;
                pct = ((this.demoIndex + 1) / this.porSeguirData.events.length) * 100;
            } else {
                const step = this.demoProgression[this.demoIndex];
                const prefix = isPaused ? (TranslationManager.lang === 'es' ? 'Pausa · ' : 'Paused · ') : '';
                label.textContent = `${prefix}${step.degree} (${this.demoIndex + 1}/${this.demoProgression.length})`;
                pct = ((this.demoIndex + 1) / this.demoProgression.length) * 100;
            }
        }
        if (progressFill) {
            progressFill.style.width = `${pct.toFixed(1)}%`;
        }
    },

    toggleMute() {
        const muted = SoundManager.toggleMute();
        const btn = document.getElementById('mute-btn');
        const icon = document.getElementById('mute-icon');
        if (btn) {
            btn.style.opacity = muted ? '0.55' : '1';
        }
        if (icon) {
            icon.innerHTML = muted
                ? '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>'
                : '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>';
        }
    },

    toggleChordPanel() {
        const p = document.getElementById('chord-panel');
        const b = document.getElementById('toggle-chord-panel-btn');
        if (!p) return;
        const show = p.style.display === 'none';
        p.style.display = show ? 'flex' : 'none';
        if (b) b.classList.toggle('active', show);
    },

    updateUIForChord(name) {
        const monitor = document.getElementById('chord-monitor');
        if (monitor) monitor.textContent = TranslationManager.translateChordName(name);

        const notesOrder = ['C', 'C#', 'Db', 'D', 'D#', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'G#', 'Ab', 'A', 'A#', 'Bb', 'B'];
        const sortedNotes = [...notesOrder].sort((a, b) => b.length - a.length);
        let root = 'C';
        for (const n of sortedNotes) {
            if (name.startsWith(n)) {
                root = n;
                break;
            }
        }

        let suffix = name.substring(root.length);
        let type = 'Major';
        const parenIdx = suffix.indexOf(' (');
        if (parenIdx !== -1) {
            const t = suffix.substring(0, parenIdx).trim();
            if (t) type = t;
        } else if (suffix.trim()) {
            type = suffix.trim();
        }
        type = type.replace(/Open/g, '').trim();
        if (type === '') type = 'Major';

        this.selectedSelectorRoot = root;
        const norm = t => (t === '' || t === 'Major') ? 'Major' : t;
        this.selectedSelectorType = norm(type);

        const chordData = LibraryManager.data.chords[name];
        if (chordData && chordData.tags) {
            if (chordData.tags.includes('Open')) this.selectedSelectorCategory = 'Open';
            else if (chordData.tags.includes('Barre')) this.selectedSelectorCategory = 'Barre';
            else if (chordData.tags.includes('Triad')) this.selectedSelectorCategory = 'Triad';
            else if (chordData.tags.includes('Tetrad')) this.selectedSelectorCategory = 'Tetrad';

            const pos = chordData.positions || chordData;
            const b = (pos && Array.isArray(pos)) ? Math.max(...pos.map(p => p.string)) : 0;
            this.selectedSelectorBass = b > 0 ? b : 'All';

            if (this.selectedSelectorCategory === 'Triad' || this.selectedSelectorCategory === 'Tetrad') {
                const invTagList = ['Root-Pos', '1st-Inv', '2nd-Inv', '3rd-Inv', 'Drop2', 'Drop3'];
                let foundInv = 'All';
                for (const t of chordData.tags) {
                    if (invTagList.includes(t)) { foundInv = t; break; }
                }
                this.selectedSelectorInversion = foundInv;
            } else {
                this.selectedSelectorInversion = 'All';
            }
        }

        this.renderSelectors();
        this.renderDiagram(name);
    },

    selectSelectorRoot(root) {
        this.selectedSelectorRoot = root;
        this.renderSelectors();
        this.tryAutoSelectChord();
    },
    selectSelectorType(type) {
        this.selectedSelectorType = type;
        this.renderSelectors();
        this.tryAutoSelectChord();
    },
    selectSelectorCategory(cat) {
        this.selectedSelectorCategory = cat;
        this.selectedSelectorBass = 'All';
        this.selectedSelectorInversion = 'All';
        this.renderSelectors();
        this.tryAutoSelectChord();
    },
    selectSelectorBass(bass) {
        this.selectedSelectorBass = bass;
        this.renderSelectors();
        this.tryAutoSelectChord();
    },
    selectSelectorInversion(inv) {
        this.selectedSelectorInversion = inv;
        this.renderSelectors();
        this.tryAutoSelectChord();
    },

    tryAutoSelectChord() {
        const root = this.selectedSelectorRoot;
        const type = this.selectedSelectorType;
        const cat = this.selectedSelectorCategory;
        const inv = this.selectedSelectorInversion;
        if (!root || !type) return;

        const keys = Object.keys(LibraryManager.data.chords);
        const candidates = keys.filter(k => {
            if (this.selectedKeyRoot !== 'All' && !isChordInScale(k, this.selectedKeyRoot, this.selectedKeyScale)) {
                return false;
            }
            if (!k.startsWith(root)) return false;
            const afterRoot = k[root.length];
            if (afterRoot === '#' || afterRoot === 'b') return false;

            let suffix = k.substring(root.length);
            let kType = 'Major';
            const pIdx = suffix.indexOf(' (');
            if (pIdx !== -1) {
                const t = suffix.substring(0, pIdx).trim();
                if (t) kType = t;
            } else if (suffix.trim()) {
                kType = suffix.trim();
            }
            kType = kType.replace(/Open/g, '').trim();

            const norm = t => (t === '' || t === 'Major') ? 'Major' : t;
            if (norm(kType) !== norm(type)) return false;

            const cTags = LibraryManager.data.chords[k].tags || [];
            if (this.beginnerMode) {
                if (!cTags.includes('Open')) return false;
            } else {
                if (cat !== 'All' && !cTags.includes(cat)) return false;
                if (this.selectedSelectorBass !== 'All') {
                    const pos = LibraryManager.data.chords[k].positions || LibraryManager.data.chords[k];
                    const b = Array.isArray(pos) ? Math.max(...pos.map(p => p.string)) : 0;
                    if (String(b) !== String(this.selectedSelectorBass)) return false;
                }
                if (inv !== 'All' && (cat === 'Triad' || cat === 'Tetrad')) {
                    if (!cTags.includes(inv)) return false;
                }
            }
            return true;
        });

        if (candidates.length === 0) return;

        candidates.sort((a, b) => {
            const extract = s => { const m = s.match(/(\d+)fr/); return m ? parseInt(m[1], 10) : 0; };
            const fa = extract(a), fb = extract(b);
            return fa !== fb ? fa - fb : a.localeCompare(b);
        });

        GuitarApp.setChord(candidates[0]);
    },

    renderSelectors() {
        if (!LibraryManager.data || !LibraryManager.data.chords) return;
        const chords = LibraryManager.data.chords;
        let keys = Object.keys(chords);

        if (this.beginnerMode) {
            keys = keys.filter(k => chords[k].tags && chords[k].tags.includes('Open'));
            const catContainer = document.getElementById('category-selector');
            if (catContainer) catContainer.style.display = 'none';
        } else {
            const catContainer = document.getElementById('category-selector');
            if (catContainer) catContainer.style.display = 'flex';
        }

        // Apply diatonic key/mode filter when active
        const keyActive = this.selectedKeyRoot !== 'All';
        const degreeMap = {};
        let orderedScaleRoots = null;
        if (keyActive) {
            keys = keys.filter(k => isChordInScale(k, this.selectedKeyRoot, this.selectedKeyScale));
            const degrees = getScaleDegrees(this.selectedKeyRoot, this.selectedKeyScale);
            orderedScaleRoots = degrees.map(d => d.note);
            degrees.forEach(d => { degreeMap[d.note] = d.roman; });
        }

        const notesOrder = ['C', 'C#', 'Db', 'D', 'D#', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'G#', 'Ab', 'A', 'A#', 'Bb', 'B'];

        // 1. ROOTS
        const roots = new Set();
        keys.forEach(k => {
            for (const n of notesOrder) {
                if (k.startsWith(n)) {
                    const next = k[n.length];
                    if (next !== '#' && next !== 'b') { roots.add(n); break; }
                }
            }
        });

        const sortedRoots = orderedScaleRoots
            ? orderedScaleRoots.filter(n => roots.has(n))
            : notesOrder.filter(n => roots.has(n));

        let validRoot = this.selectedSelectorRoot;
        if (!roots.has(validRoot) && sortedRoots.length > 0) validRoot = sortedRoots[0];
        this.selectedSelectorRoot = validRoot;

        const rootContainer = document.getElementById('root-selector');
        if (rootContainer) {
            rootContainer.innerHTML = '';
            sortedRoots.forEach(r => {
                const btn = document.createElement('button');
                btn.className = `selector-btn ${r === validRoot ? 'selected' : ''}`;
                const rootLabel = TranslationManager.translateRoot(r);
                const roman = degreeMap[r];
                btn.innerHTML = roman
                    ? `${rootLabel}<span class="degree-tag">${roman}</span>`
                    : rootLabel;
                btn.onclick = () => this.selectSelectorRoot(r);
                rootContainer.appendChild(btn);
            });
        }

        const rootKeys = keys.filter(k => {
            if (!k.startsWith(validRoot)) return false;
            const rem = k.substring(validRoot.length);
            return !['#', 'b'].includes(rem[0]);
        });

        // 2. TYPES
        const types = new Set();
        const typeMap = {};
        rootKeys.forEach(k => {
            let suffix = k.substring(validRoot.length);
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
            types.add(type);
            if (!typeMap[type]) typeMap[type] = [];
            typeMap[type].push(k);
        });

        let validType = this.selectedSelectorType;
        if (!types.has(validType)) {
            if (types.has('Major')) validType = 'Major';
            else if (types.has('m')) validType = 'm';
            else if (types.size > 0) validType = Array.from(types)[0];
        }
        if (validType) this.selectedSelectorType = validType;

        const typeContainer = document.getElementById('type-selector');
        if (typeContainer) {
            typeContainer.innerHTML = '';
            const typeOrder = ['Major', 'm', '7', 'm7', 'Maj7', 'mMaj7', 'dim', 'dim7', 'aug', 'm7b5', '6', 'm6', 'sus2', 'sus4'];
            Array.from(types).sort((a, b) => {
                const ia = typeOrder.indexOf(a), ib = typeOrder.indexOf(b);
                if (ia !== -1 && ib !== -1) return ia - ib;
                if (ia !== -1) return -1;
                if (ib !== -1) return 1;
                return a.localeCompare(b);
            }).forEach(t => {
                const btn = document.createElement('button');
                btn.className = `selector-btn ${t === validType ? 'selected' : ''}`;
                btn.textContent = TranslationManager.t((t === 'Major' || t === '') ? 'Major' : t);
                btn.onclick = () => this.selectSelectorType(t);
                typeContainer.appendChild(btn);
            });
        }

        const typeKeys = typeMap[validType] || [];

        // 3. CATEGORIES
        const categories = new Set();
        typeKeys.forEach(k => {
            const tags = chords[k].tags || [];
            ['Open', 'Barre', 'Triad', 'Tetrad'].forEach(c => { if (tags.includes(c)) categories.add(c); });
        });

        const catOrder = ['Open', 'Barre', 'Triad', 'Tetrad'];
        const sortedCats = Array.from(categories).sort((a, b) => catOrder.indexOf(a) - catOrder.indexOf(b));
        let validCat = this.selectedSelectorCategory;
        if (!categories.has(validCat)) validCat = sortedCats.length > 0 ? sortedCats[0] : null;
        this.selectedSelectorCategory = validCat;

        const catContainer = document.getElementById('category-selector');
        if (catContainer) {
            catContainer.innerHTML = '';
            sortedCats.forEach(c => {
                const btn = document.createElement('button');
                btn.className = `selector-btn ${c === validCat ? 'selected' : ''}`;
                btn.textContent = TranslationManager.t(c);
                btn.onclick = () => this.selectSelectorCategory(c);
                catContainer.appendChild(btn);
            });
        }

        const catKeys = typeKeys.filter(k => validCat === 'All' || (chords[k].tags && chords[k].tags.includes(validCat)));

        // 4. BASS STRING
        let bassKeys = catKeys;
        const bassContainer = document.getElementById('bass-selector');
        if (this.beginnerMode) {
            if (bassContainer) bassContainer.style.display = 'none';
        } else {
            if (bassContainer) bassContainer.style.display = 'flex';
            const bassSet = new Set();
            catKeys.forEach(k => {
                const pos = chords[k].positions || chords[k];
                const b = Array.isArray(pos) ? Math.max(...pos.map(p => p.string)) : 0;
                if (b > 0) bassSet.add(b);
            });
            const sortedBass = Array.from(bassSet).sort((a, b) => b - a);
            let validBass = this.selectedSelectorBass;
            if (validBass !== 'All' && !bassSet.has(parseInt(validBass, 10))) {
                validBass = sortedBass.length > 0 ? sortedBass[0] : 'All';
            }
            if ((validBass === 'All' || validBass === undefined) && sortedBass.length > 0) {
                validBass = sortedBass[0];
            }
            this.selectedSelectorBass = validBass;

            if (bassContainer) {
                bassContainer.innerHTML = '';
                sortedBass.forEach(b => {
                    const btn = document.createElement('button');
                    btn.className = `selector-btn ${String(b) === String(validBass) ? 'selected' : ''}`;
                    btn.textContent = TranslationManager.lang === 'es' ? `Cuerda ${b}` : `Str ${b}`;
                    btn.onclick = () => this.selectSelectorBass(b);
                    bassContainer.appendChild(btn);
                });
            }

            if (validBass !== 'All') {
                bassKeys = catKeys.filter(k => {
                    const pos = chords[k].positions || chords[k];
                    const b = Array.isArray(pos) ? Math.max(...pos.map(p => p.string)) : 0;
                    return String(b) === String(validBass);
                });
            }
        }

        // 5. INVERSIONS
        const invContainer = document.getElementById('inversion-selector');
        let finalKeys = bassKeys;
        if (invContainer) {
            if (!this.beginnerMode && (validCat === 'Triad' || validCat === 'Tetrad')) {
                invContainer.style.display = 'flex';
                const invTagList = ['Root-Pos', '1st-Inv', '2nd-Inv', '3rd-Inv', 'Drop2', 'Drop3'];
                const inversions = new Set();
                bassKeys.forEach(k => {
                    (chords[k].tags || []).forEach(t => { if (invTagList.includes(t)) inversions.add(t); });
                });
                const sortedInvs = Array.from(inversions).sort((a, b) => invTagList.indexOf(a) - invTagList.indexOf(b));
                let validInv = this.selectedSelectorInversion;
                if (!inversions.has(validInv)) validInv = sortedInvs.length > 0 ? sortedInvs[0] : null;
                this.selectedSelectorInversion = validInv;

                invContainer.innerHTML = '';
                sortedInvs.forEach(inv => {
                    const btn = document.createElement('button');
                    btn.className = `selector-btn ${inv === validInv ? 'selected' : ''}`;
                    btn.textContent = TranslationManager.t(inv);
                    btn.onclick = () => this.selectSelectorInversion(inv);
                    invContainer.appendChild(btn);
                });

                if (validInv) {
                    finalKeys = bassKeys.filter(k => chords[k].tags && chords[k].tags.includes(validInv));
                }
            } else {
                invContainer.style.display = 'none';
            }
        }

        // 6. VARIATIONS
        const varContainer = document.getElementById('variation-selector');
        if (varContainer) {
            varContainer.style.display = finalKeys.length === 0 ? 'none' : '';
            varContainer.innerHTML = '';

            finalKeys.sort((a, b) => {
                const extract = s => { const m = s.match(/(\d+)fr/); return m ? parseInt(m[1], 10) : 0; };
                const fa = extract(a), fb = extract(b);
                return fa !== fb ? fa - fb : a.localeCompare(b);
            });

            finalKeys.forEach(k => {
                const pIdx = k.indexOf('(');
                let label = k;
                if (pIdx !== -1) {
                    label = k.substring(pIdx + 1, k.length - 1);
                    if (validCat && validCat !== 'All' && label.startsWith(validCat + ' ')) {
                        label = label.substring(validCat.length + 1);
                    }
                    const inv = this.selectedSelectorInversion;
                    if (inv && inv !== 'All') {
                        const remove = inv === 'Root-Pos' ? 'Root' : (inv === '1st-Inv' ? 'Inv 1' : (inv === '2nd-Inv' ? 'Inv 2' : ''));
                        if (remove) label = label.replace(remove, '').trim();
                    }
                } else {
                    label = TranslationManager.t('Open');
                }
                if (label.startsWith('Barre ')) label = label.substring(6);

                const tags = chords[k].tags || [];
                const shapeTag = tags.find(t => t.includes('Shape')) || '';

                const btn = document.createElement('div');
                btn.className = `variation-btn ${GuitarApp.currentChordName === k ? 'active' : ''}`;
                btn.onclick = () => GuitarApp.setChord(k);
                btn.innerHTML = `<span>${label}</span> <span class="variation-tag">${shapeTag ? TranslationManager.t(shapeTag) : ''}</span>`;
                varContainer.appendChild(btn);
            });
        }
    },

    renderDiagram(chordName) {
        const fullChord = LibraryManager.data.chords[chordName];
        if (!fullChord) return;
        const tags = fullChord.tags || [];

        const fingerList = document.getElementById('finger-list');
        if (fingerList) {
            fingerList.innerHTML = tags.map(t => `<span>${TranslationManager.t(t)}</span>`).join('');
        }

        const svgHost = document.getElementById('fretboard-svg');
        if (svgHost) {
            svgHost.innerHTML = renderChordSVG(fullChord);
        }

        const tipEl = document.getElementById('beginner-tip');
        if (tipEl) {
            tipEl.textContent = getBeginnerTip(fullChord, TranslationManager.lang);
        }
    },

    renderCustomDiagram(positions, tags = []) {
        const fakeChord = { positions, tags };
        const fingerList = document.getElementById('finger-list');
        if (fingerList) {
            fingerList.innerHTML = tags.map(t => `<span>${t}</span>`).join('');
        }
        const svgHost = document.getElementById('fretboard-svg');
        if (svgHost) {
            svgHost.innerHTML = renderChordSVG(fakeChord);
        }
        const tipEl = document.getElementById('beginner-tip');
        if (tipEl) {
            tipEl.textContent = getBeginnerTip(fakeChord, TranslationManager.lang);
        }
    }
};

window.libraryManager = LibraryManager;
window.uiManager = uiManager;
window.auditDemo = async function (demoId = 'por-seguir') {
    const res = await fetch(`./js/demos/${demoId}.json`);
    const data = await res.json();
    const failed = [];
    for (let i = 0; i < data.events.length; i++) {
        const ev = data.events[i];
        GuitarApp.hand.poseForChord(ev.positions);
        const violations = GuitarApp.hand.auditCurrentPose(ev.positions);
        if (violations.length > 0) {
            failed.push({ idx: i, measure: ev.m, chord: ev.chord, violations });
        }
    }
    return { total: data.events.length, failedCount: failed.length, sample: failed.slice(0, 15) };
};
window.auditAllChords = function () {
    const prevChord = GuitarApp.currentChordName;
    const failed = [];
    const keys = Object.keys(LibraryManager.data.chords);
    for (const k of keys) {
        const chordObj = LibraryManager.data.chords[k];
        const notes = chordObj.positions || chordObj;
        GuitarApp.hand.poseForChord(notes);
        const violations = GuitarApp.hand.auditCurrentPose(notes);
        if (violations.length > 0) {
            failed.push({ chord: k, violations });
        }
    }
    if (prevChord) GuitarApp.setChord(prevChord, { playAudio: false });
    return { total: keys.length, failedCount: failed.length, sample: failed.slice(0, 20) };
};

/**
 * Resolve an optional ?chord= URL parameter (e.g. ?chord=G, ?chord=Am7, ?chord=Dm, ?chord=Solm, ?chord=C%20Open)
 * into the closest chord key in LibraryManager.data.chords.
 */
function resolveChordQuery(rawQuery) {
    if (!rawQuery) return null;
    const chords = LibraryManager.data.chords;
    const keys = Object.keys(chords);
    const trimmed = rawQuery.trim();
    if (!trimmed) return null;

    // 1. Exact case-insensitive match
    const exact = keys.find(k => k.toLowerCase() === trimmed.toLowerCase());
    if (exact) return exact;

    // 2. Parse root (Spanish or English) + accidental + quality
    let normalized = trimmed
        .replace(/^(Do|Re|Mi|Fa|Sol|La|Si)/i, (m) => ({
            do: 'C', re: 'D', mi: 'E', fa: 'F', sol: 'G', la: 'A', si: 'B'
        }[m.toLowerCase()]))
        .replace(/\u266f/g, '#')
        .replace(/\u266d/g, 'b');

    const match = normalized.match(/^([A-Ga-g])([#b])?(.*)$/);
    if (!match) return null;

    let root = match[1].toUpperCase() + (match[2] || '');
    const ENHARMONIC = { Db: 'C#', Eb: 'D#', Gb: 'F#', Ab: 'G#', Bb: 'A#' };
    if (ENHARMONIC[root]) root = ENHARMONIC[root];

    let qual = (match[3] || '').trim();
    // Strip trailing "(Open)" or "Open"
    const wantOpen = /\b(open|abierto)\b/i.test(qual);
    qual = qual.replace(/\b(open|abierto)\b/gi, '').trim();

    const qualLower = qual.toLowerCase();
    let targetType = 'Major';
    if (qualLower === '' || qualLower === 'maj' || qualLower === 'mayor') targetType = 'Major';
    else if (qualLower === 'm' || qualLower === 'min' || qualLower === 'menor' || qualLower === '-') targetType = 'm';
    else if (qualLower === 'maj7' || qualLower === 'Δ' || qualLower === 'Δ7') targetType = 'Maj7';
    else if (qualLower === 'mmaj7' || qualLower === 'minmaj7') targetType = 'mMaj7';
    else if (qualLower === 'm7' || qualLower === 'min7') targetType = 'm7';
    else if (qualLower === '7' || qualLower === 'dom7') targetType = '7';
    else if (qualLower === 'm7b5' || qualLower === 'ø' || qualLower === 'ø7') targetType = 'm7b5';
    else if (qualLower === 'dim7' || qualLower === '°7') targetType = 'dim7';
    else if (qualLower === 'dim' || qualLower === '°' || qualLower === 'disminuido') targetType = 'dim';
    else if (qualLower === 'aug' || qualLower === '+' || qualLower === 'aumentado') targetType = 'aug';
    else if (qualLower === 'sus4' || qualLower === 'sus') targetType = 'sus4';
    else if (qualLower === 'sus2') targetType = 'sus2';
    else if (qualLower === '6') targetType = '6';
    else if (qualLower === 'm6' || qualLower === 'min6') targetType = 'm6';

    const prefix = targetType === 'Major' ? `${root} ` : `${root}${targetType} `;
    const candidates = keys.filter(k => k.startsWith(prefix));
    if (!candidates.length) return null;

    // Prefer Open, then lowest Barre, then Tetrad/Triad
    const openMatch = candidates.find(k => k.includes('Open'));
    if (openMatch && (wantOpen || true)) return openMatch;
    const barreMatch = candidates.find(k => k.includes('Barre'));
    if (barreMatch) return barreMatch;
    return candidates[0];
}

// --- BOOTSTRAP ---
(async function bootstrap() {
    try {
        await LibraryManager.init();
        GuitarApp.init();
        TranslationManager.setLang('es');
        uiManager.refreshDynamicLabels();
        uiManager.renderKeyFilterControls();
        uiManager.renderSelectors();

        const params = new URLSearchParams(window.location.search);
        const initialChord = resolveChordQuery(params.get('chord')) || 'C Open';
        GuitarApp.setChord(initialChord, { playAudio: false });
        GuitarApp.setCameraView('pov', true);
    } catch (e) {
        console.error('Bootstrap failed:', e);
    }
})();
