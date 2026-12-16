// Mac-51 Studio — HC6800-EM3 V2.2 教学实板 3D 数字孪生与交互引擎
import * as THREE from '/static/three/three.module.min.js';
import { OrbitControls } from '/static/three/OrbitControls.js';
import { GLTFLoader } from '/static/three/GLTFLoader.js';

const WIRE_PALETTE = [
  0xe11d48, 0x2563eb, 0x16a34a, 0xd97706, 0x9333ea, 0x0891b2, 0xdb2777, 0x65a30d
];

const RIBBON_GROUPS = {
  // 真实板排线槽位 i ↔ 本网名（HC6800-EM3 V2.2 原理图/课堂指导书核对）：
  // JP8/JP9/JP10/JP11 均为 pin1=.7 .. pin8=.0；J12 1脚→D18/DP、8脚→D11/A；
  // 端到端直连映射：JP10→J12 为 P0.k→J12.k→段 bit k(A..DP)/D(11+k)；JP8→J16 为 P1.k→J16.k→DIG(k+1)
  JP8:  [0,1,2,3,4,5,6,7].map(i => `P1.${7 - i}`),
  JP9:  [0,1,2,3,4,5,6,7].map(i => `P3.${7 - i}`),
  JP10: [0,1,2,3,4,5,6,7].map(i => `P0.${7 - i}`),
  JP11: [0,1,2,3,4,5,6,7].map(i => `P2.${7 - i}`),
  J12:  [0,1,2,3,4,5,6,7].map(i => `J12.${7 - i}`),
  J16:  [0,1,2,3,4,5,6,7].map(i => `J16.${7 - i}`),
  // JP3 与 J12 同理按脚号倒序补偿：pin1 实为 DP 端、pin8 为 A 端，保证 P0.k→段 bit k
  JP3:  [0,1,2,3,4,5,6,7].map(i => `JP3.${7 - i}`),
  // JP5 独立按键脚序(V2.2 原理图): pin8=K1..pin1=K8，脚号序 [pin1..pin8]=[KEY8..KEY1]
  JP5:  [0,1,2,3,4,5,6,7].map(i => `KEY${8 - i}`),
  // JP4 矩阵键盘脚序(V2.2 原理图): pin1=P-10(列3)..pin8=P-17(行0)。
  // 直插排线 JP8.pin i↔JP4.pin i ⇒ P1.0~3=行0~3、P1.4~7=列0~3，
  // 与 crossbar 约定 MAT_0..3=行/MAT_4..7=列一致，故列表按脚号倒序：
  JP4:  [0,1,2,3,4,5,6,7].map(i => `MAT_${7 - i}`),
  J20:  [0,1,2,3,4,5,6,7].map(i => `DM_R${i}`),
  J19:  [0,1,2,3,4,5,6,7].map(i => `DM_C${i}`),
  JP1:  [0,1,2,3,4,5,6,7].map(i => `JP1.${i}`),
  J1602:[0,1,2,3,4,5,6,7].map(i => `LCD_D${i}`),
};

const PRESET_DEFS = {
  default: {
    ribbons: [['JP10', 'JP3'], ['JP8', 'J12']],
    singles: [['P3.2', 'KEY1'], ['P3.3', 'KEY2'], ['P1.5', 'BUZZ_IN']],
  },
  led_p1: {
    ribbons: [['JP8', 'J12']],
    singles: [],
  },
  pwm_dc: {
    // 实验八项目一：P1.0 一路两看——排线 JP8→J12 用 D11 观察占空比 + 单线 DCM_IN 驱动直流电机
    ribbons: [['JP8', 'J12']],
    singles: [['P1.0', 'DCM_IN']],
  },
  led_p2: {
    ribbons: [['JP11', 'J12']],
    singles: [],
  },
  led_traffic_p2: {
    ribbons: [['JP11', 'JP1']],
    singles: [],
  },
  led_flow: {
    ribbons: [['JP10', 'J12']],
    singles: [],
  },
  dyn_seg: {
    ribbons: [['JP10', 'J12']],
    singles: [
      ['P2.2', 'J6_A'], ['P2.3', 'J6_B'], ['P2.4', 'J6_C'],
      ['P3.2', 'KEY1'], ['P3.3', 'KEY2'], ['P1.5', 'BUZZ_IN'],
    ],
  },
  dyn_direct: {
    ribbons: [['JP10', 'J12'], ['JP8', 'J16']],
    singles: [],
  },
  static_seg: {
    ribbons: [['JP10', 'JP3']],
    singles: [],
  },
  int0_seg: {
    ribbons: [['JP10', 'JP3']],
    singles: [['P3.2', 'KEY1']],
  },
  buzzer_relay: {
    ribbons: [['JP10', 'J12']],
    singles: [['P1.5', 'BUZZ_IN'], ['P1.4', 'RELAY_IN'], ['P3.2', 'KEY1']],
  },
  buzzer_only: {
    ribbons: [],
    singles: [['P1.5', 'BUZZ_IN']],
  },
  uart_only: {
    ribbons: [],
    singles: [['P3.0', 'UART_TX'], ['P3.1', 'UART_RX']],
  },
  dot_matrix: {
    ribbons: [['JP10', 'J20'], ['JP8', 'J19']],
    singles: [['P3.2', 'KEY1']],
  },
  matrix_key: {
    ribbons: [['JP8', 'JP4'], ['JP10', 'JP3']],
    singles: [['P3.7', 'BUZZ_IN']],
  },
  stepper_p1: {
    ribbons: [['JP10', 'J12']],
    singles: [
      ['P1.0', 'STEP_A'], ['P1.1', 'STEP_B'], ['P1.2', 'STEP_C'], ['P1.3', 'STEP_D'],
      ['P3.2', 'KEY1'],
    ],
  },
  traffic_p2: {
    ribbons: [['JP10', 'JP3'], ['JP11', 'JP1']],
    singles: [
      ['P3.4', 'J22.0'], ['P3.5', 'J22.1'],
      ['P3.2', 'KEY1'],
    ],
  },
  lcd1602: {
    ribbons: [['JP10', 'J1602']],
    singles: [
      ['P2.6', 'LCD_RS'], ['P2.5', 'LCD_RW'], ['P2.7', 'LCD_E'],
    ],
  },
  int0_3084: {
    ribbons: [['JP10', 'JP3'], ['JP8', 'J12']],
    singles: [['P3.2', 'KEY1']],
  },
  int0_led: {
    ribbons: [['JP8', 'J12']],
    singles: [['P3.2', 'KEY1']],
  },
  clock_basic: {
    ribbons: [['JP10', 'J12'], ['JP8', 'J16']],
    singles: [],
  },
  clock_3084: {
    ribbons: [['JP10', 'J12'], ['JP8', 'J16']],
    singles: [
      ['P2.0', 'BUZZ_IN'],
    ],
  },
  clear: { ribbons: [], singles: [] },
};

const CALLOUT_LABEL_MAP = {
  J21:     { text: '① 短接 J21 (1-2)',    bg: 'rgba(6, 78, 59, 0.94)',  border: '#10b981', yOff: 1.30 },
  'P0.0':  { text: '② JP10 顶脚 P0.0(段a)', bg: 'rgba(15, 23, 42, 0.94)', border: '#38bdf8', yOff: 1.05 },
  'J12.0': { text: 'J12 段选 (a/D11)',    bg: 'rgba(67, 20, 7, 0.94)',   border: '#f59e0b', yOff: 1.15 },
  'P1.0':  { text: 'JP8 顶脚 P1.0',        bg: 'rgba(15, 23, 42, 0.94)', border: '#38bdf8', yOff: 1.05 },
  'J16.0': { text: 'J16 8位数码管位选',   bg: 'rgba(67, 20, 7, 0.94)',   border: '#f59e0b', yOff: 1.15 },
  'P2.0':  { text: '④ JP11 最底第8脚 P2.0', bg: 'rgba(124, 45, 18, 0.95)', border: '#fb923c', yOff: 1.10 },
  '!P2.7': { text: '✖ 勿插顶脚 P2.7(1脚)!', bg: 'rgba(127, 29, 29, 0.96)', border: '#ef4444', yOff: 1.85 },
  '!P1.5': { text: '✖ 勿插 P1.5(已被占)!', bg: 'rgba(127, 29, 29, 0.96)', border: '#ef4444', yOff: 1.85 },
  BUZZ_IN: { text: '④ J8 蜂鸣器输入',     bg: 'rgba(124, 45, 18, 0.95)', border: '#fb923c', yOff: 1.25 },
  DCM_IN:  { text: 'PWM输入 DCM_IN (接P1.0)', bg: 'rgba(67, 20, 7, 0.94)', border: '#f59e0b', yOff: 1.30 },
  STEP_A:  { text: '步进相序 STEP_A~D',    bg: 'rgba(67, 20, 7, 0.94)', border: '#f59e0b', yOff: 1.25 },
  KEY1:    { text: 'K1 正反转键(P3.2)',   bg: 'rgba(67, 20, 7, 0.94)',   border: '#f59e0b', yOff: 1.15 },
};

const PRESET_CALLOUT_PINS = {
  clock_basic: ['J21', 'P0.0', 'J12.0', 'P1.0', 'J16.0'],
  clock_3084:  ['J21', 'P0.0', 'J12.0', 'P1.0', 'J16.0', 'P2.0', 'BUZZ_IN', '!P2.7'],
  pwm_dc:      ['P1.0', 'J12.0', 'DCM_IN'],
  stepper_p1:  ['STEP_A', 'P1.0', 'J12.0', 'KEY1'],
};

class HardwareSoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.buzzOsc1 = null;
    this.buzzOsc2 = null;
    this.buzzFilter = null;
    this.buzzGain = null;
    this.buzzRunning = false;
    this._unlockBound = () => this.unlock();
    window.addEventListener('pointerdown', this._unlockBound, { passive: true });
    window.addEventListener('keydown', this._unlockBound, { passive: true });
  }

  unlock() {
    if (!this.enabled) return false;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      if (!this.ctx) this.ctx = new AC();
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return this.ctx.state === 'running';
    } catch (_) {
      return false;
    }
  }

  _ensureBuzzerChain() {
    if (!this.ctx) this.unlock();
    if (!this.ctx) return false;
    if (this.buzzGain) return true;
    try {
      const ctx = this.ctx;
      const g = ctx.createGain();
      g.gain.value = 0.0;
      const filt = ctx.createBiquadFilter();
      filt.type = 'peaking';
      filt.frequency.value = 2400;
      filt.Q.value = 2.6;
      filt.gain.value = 6.0;

      const osc1 = ctx.createOscillator();
      osc1.type = 'square';
      osc1.frequency.value = 2350;
      const osc2 = ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.value = 4700;
      const g2 = ctx.createGain();
      g2.gain.value = 0.25;

      osc1.connect(filt);
      osc2.connect(g2);
      g2.connect(filt);
      filt.connect(g);
      g.connect(ctx.destination);
      osc1.start();
      osc2.start();
      this.buzzOsc1 = osc1;
      this.buzzOsc2 = osc2;
      this.buzzFilter = filt;
      this.buzzGain = g;
      return true;
    } catch (_) {
      return false;
    }
  }

  updateBuzzer(active, freqHz = 2350, gainScale = 1.0) {
    if (!this.enabled || !active) {
      if (this.buzzGain && this.ctx) {
        try {
          this.buzzGain.gain.setTargetAtTime(0.0, this.ctx.currentTime, 0.012);
        } catch (_) {}
      }
      this.buzzRunning = false;
      return;
    }
    if (!this._ensureBuzzerChain()) return;
    try {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      const now = this.ctx.currentTime;
      const f = Math.max(120, Math.min(3800, Number(freqHz) || 2350));
      this.buzzOsc1.frequency.setTargetAtTime(f, now, 0.008);
      this.buzzOsc2.frequency.setTargetAtTime(Math.min(7600, f * 2), now, 0.008);
      this.buzzFilter.frequency.setTargetAtTime(Math.max(800, Math.min(3200, f * 1.15)), now, 0.015);
      const vol = 0.055 * Math.max(0.25, Math.min(1.0, gainScale));
      this.buzzGain.gain.setTargetAtTime(vol, now, 0.010);
      this.buzzRunning = true;
    } catch (_) {}
  }

  _playClick(freqStart, freqEnd, durSec, vol, noiseVol = 0.04) {
    if (!this.enabled) return;
    if (!this.ctx) this.unlock();
    if (!this.ctx || this.ctx.state === 'suspended') return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freqStart, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(60, freqEnd), now + durSec);
      g.gain.setValueAtTime(vol, now);
      g.gain.exponentialRampToValueAtTime(0.0005, now + durSec);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + durSec + 0.005);

      if (noiseVol > 0) {
        const len = Math.max(64, Math.floor(ctx.sampleRate * durSec));
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.25));
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = freqStart;
        bp.Q.value = 1.6;
        const ng = ctx.createGain();
        ng.gain.value = noiseVol;
        src.connect(bp);
        bp.connect(ng);
        ng.connect(ctx.destination);
        src.start(now);
      }
    } catch (_) {}
  }

  playRelayClick(energized) {
    if (energized) this._playClick(2100, 620, 0.024, 0.11, 0.14);
    else this._playClick(1250, 380, 0.020, 0.08, 0.10);
  }

  playTactileClick(down) {
    if (down) this._playClick(2900, 950, 0.011, 0.07, 0.06);
    else this._playClick(2200, 780, 0.009, 0.045, 0.04);
  }

  playPowerSwitchSnap(on) {
    if (on) this._playClick(1050, 280, 0.032, 0.12, 0.13);
    else this._playClick(780, 210, 0.028, 0.10, 0.10);
  }

  playWireSnap(plugged) {
    if (plugged) this._playClick(3400, 1400, 0.014, 0.05, 0.05);
    else this._playClick(2000, 900, 0.012, 0.04, 0.03);
  }
}

export class DigitalTwinBoard {
  constructor(opts) {
    this.mountEl = opts.mountEl;
    this.modelUrl = opts.modelUrl || '/assets/8051_dev_board.glb';
    this.anchorsUrl = opts.anchorsUrl || '/assets/board_anchors.json';
    this.onWiresChanged = opts.onWiresChanged || (() => {});
    this.onButtonToggled = opts.onButtonToggled || (() => {});
    this.onMatrixToggled = opts.onMatrixToggled || (() => {});
    this.onPinHover = opts.onPinHover || (() => {});
    this.onPinSelect = opts.onPinSelect || (() => {});
    this.onPowerToggled = opts.onPowerToggled || (() => {});
    this.onResetClicked = opts.onResetClicked || (() => {});
    this.onJ21Toggled = opts.onJ21Toggled || (() => {});
    this.onJumpersChanged = opts.onJumpersChanged || (() => {});
    this.onAudioStateChanged = opts.onAudioStateChanged || (() => {});

    this.powerOn = true;
    this.simRunning = true;
    this.ribbons = [];
    this.wires = [];
    this.looseSingles = [];
    this.pressedKeys = new Array(8).fill(false);
    this.pressedMat = Array.from({ length: 4 }, () => new Array(4).fill(false));
    this.ledHighActive = true;
    this.j21LatchEnabled = true;
    this.j15DecoderEnabled = true;
    this.uartTxdCap = true;
    this.uartRxdCap = true;
    this.logicProbeEnabled = false;
    this.jumpers = {};
    this._assemblyTargets = [];
    this._assemblyPreview = null;
    this.latch573 = 0x00; // Real U13 (74HC573) 8-bit transparent latch state
    this.latch573WiredMask = 0x00;
    this.sound = new HardwareSoundEngine();
    this.audioEnabled = true;
    this.buzzFreqHz = 0;
    this.buzzMode = 'off';
    this._prevRelayOn = false;
    this.selectedPin = null;
    this.hoveredPin = null;
    this.wireEditMode = false;
    this.dragWireStartPin = null;
    this._dragStartedFromIdle = false;
    this.snapPinId = null;
    this._wireHistory = [];
    this._camAnim = null;
    this.anchors = {};
    this.pinMeshes = {};
    this.wireGroup = new THREE.Group();
    this.wirePickMeshes = [];
    this.hoveredWireMesh = null;
    this.flyWireMesh = null;
    this.snapRing = null;
    this.ledBounceLight = null;
    this.boardPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.52);

    this.boardMeshes = {
      leds: [],
      ledHalos: [],
      trafficLeds: [],
      trafficHalos: [],
      stepperLeds: [],
      stepperRotor: null,
      statSegs: {},
      dynSegs: [],
      dots: Array.from({ length: 8 }, () => new Array(8).fill(null)),
      keys: [],
      matCaps: Array.from({ length: 4 }, () => new Array(4).fill(null)),
      buzz: null,
      relayDk: null,
      pwrLed: null,
      pwrSwCap: null,
      rstkCap: null,
      j21Cap: null,
      j21Base: null,
      jumperCaps: {},
      jumperBases: {},
    };
    this.stepperPhaseIdx = -1;
    this.stepperSteps = 0;
    this.stepperAngleDeg = 0;
    this.lcdState = {
      ddram: new Uint8Array(128).fill(0x20),
      cursor: 0,
      dispOn: true,
      inc: true,
      prevE: 0,
      initialized: false,
      lastSimSec: -1,
      dirty: true,
    };
    this.lcd3d = null;
    this.lastDbg = null;
    this.buzzActive = false;
    this.audioCtx = null;
    this.buzzRing = null;
    this.pwrPointLight = null;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x090d14);
    this.scene.fog = new THREE.FogExp2(0x090d14, 0.0072);
    this.camera = new THREE.PerspectiveCamera(40, 1.5, 0.1, 130);
    this.camera.position.set(0.0, 25.9, 14.9);

    this.isTouchMobile = (typeof window !== 'undefined') && (
      (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
      /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent || '') ||
      (document.body && document.body.classList.contains('mobile-mode'))
    );
    this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isTouchMobile;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.mountEl.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = Math.PI / 2.04;
    this.controls.minDistance = 6.2;
    this.controls.maxDistance = 48;
    this.controls.target.set(0.0, -0.1, 0.15);
    this._needsRender = true;
    this._idleRenderFrames = 4;
    this.controls.addEventListener('change', () => { this._needsRender = true; this._idleRenderFrames = Math.max(this._idleRenderFrames, 3); });

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.interactiveObjs = [];
    this.loaded = false;

    this._setupStudioEnv();
    this._setupLights();
    this._setupDesk();
    this._bindEvents();
    if (typeof ResizeObserver !== 'undefined') {
      this._ro = new ResizeObserver(() => this.resize());
      this._ro.observe(this.mountEl);
    }
    this._animate();
  }

  _setupStudioEnv() {
    // Procedural studio softbox environment so gold pins, silver cans & glossy LEDs catch crisp PBR reflections
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const envScene = new THREE.Scene();
      envScene.background = new THREE.Color(0x0b1220);
      const mkBox = (col, pos, scl) => {
        const m = new THREE.Mesh(
          new THREE.BoxGeometry(1, 1, 1),
          new THREE.MeshBasicMaterial({ color: col })
        );
        m.position.set(pos[0], pos[1], pos[2]);
        m.scale.set(scl[0], scl[1], scl[2]);
        envScene.add(m);
      };
      mkBox(0xffffff, [0, 12, 2], [18, 0.5, 12]);      // overhead softbox
      mkBox(0xbae6fd, [-14, 7, -6], [0.6, 8, 14]);     // cool cyan studio strip
      mkBox(0xfde68a, [14, 6, 8], [0.6, 7, 12]);       // warm industrial amber rim strip
      mkBox(0x1e293b, [0, -8, 0], [26, 0.5, 26]);      // dark bounce floor
      const rt = pmrem.fromScene(envScene, 0.04);
      this.scene.environment = rt.texture;
      pmrem.dispose();
    } catch (_) {}
  }

  _setupLights() {
    this.scene.add(new THREE.AmbientLight(0xdbeafe, 0.42));
    const hemi = new THREE.HemisphereLight(0xf8fafc, 0x101928, 0.62);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfffaf2, 1.55);
    key.position.set(-8.5, 21.5, 10.5);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = -16;
    key.shadow.camera.right = 16;
    key.shadow.camera.top = 13;
    key.shadow.camera.bottom = -13;
    key.shadow.camera.near = 2;
    key.shadow.camera.far = 48;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.02;
    this.scene.add(key);

    const fill = new THREE.DirectionalLight(0x93c5fd, 0.58);
    fill.position.set(12.5, 11.0, -9.0);
    this.scene.add(fill);

    const rim = new THREE.DirectionalLight(0xfcd34d, 0.36);
    rim.position.set(6.0, 8.5, 14.0);
    this.scene.add(rim);

    // Real-world blue DP power LED pool glow near PWR_LED_Dome (-9.15, 0.55, +4.05)
    this.pwrPointLight = new THREE.PointLight(0x38bdf8, 1.65, 4.8, 1.7);
    this.pwrPointLight.position.set(-9.15, 0.55, 4.05);
    this.scene.add(this.pwrPointLight);

    // Dynamic warm red ambient bounce light near D11~D18 LED strip
    this.ledBounceLight = new THREE.PointLight(0xff3b30, 0.0, 5.5, 1.8);
    this.ledBounceLight.position.set(3.5, 0.75, -3.9);
    this.scene.add(this.ledBounceLight);
  }

  _setupDesk() {
    const matGeo = new THREE.PlaneGeometry(66, 48);
    const matMtl = new THREE.MeshStandardMaterial({ color: 0x0f151f, roughness: 0.84, metalness: 0.08 });
    const matMesh = new THREE.Mesh(matGeo, matMtl);
    matMesh.rotation.x = -Math.PI / 2;
    matMesh.position.y = -0.92;
    matMesh.receiveShadow = true;
    this.scene.add(matMesh);

    const grid = new THREE.GridHelper(60, 60, 0x2a394f, 0x172130);
    grid.position.y = -0.91;
    this.scene.add(grid);

    const ringGeo = new THREE.RingGeometry(0.55, 0.74, 32);
    const ringMtl = new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide, transparent: true, opacity: 0.0 });
    this.buzzRing = new THREE.Mesh(ringGeo, ringMtl);
    this.buzzRing.rotation.x = -Math.PI / 2;
    this.buzzRing.position.set(-6.35, 0.85, 1.7);
    this.scene.add(this.buzzRing);

    // Magnetic snap target ring for intuitive drag-to-wire editing
    const snapGeo = new THREE.RingGeometry(0.18, 0.30, 28);
    const snapMtl = new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide, transparent: true, opacity: 0.92 });
    this.snapRing = new THREE.Mesh(snapGeo, snapMtl);
    this.snapRing.rotation.x = -Math.PI / 2;
    this.snapRing.visible = false;
    this.scene.add(this.snapRing);

    // Director-mode pulsing highlight rings & flying wire spark animations
    this.guideBeaconGroup = new THREE.Group();
    this.guideBeacons = [];
    this.scene.add(this.guideBeaconGroup);
    this.wireSparkGroup = new THREE.Group();
    this._wireAnims = [];
    this._pendingWireAnimKeys = null;
    this.scene.add(this.wireSparkGroup);

    this.scene.add(this.wireGroup);
  }

  async init() {
    for (let i = 0; i < 8; i++) this.boardMeshes.dynSegs[i] = {};
    const [anchResp, gltf] = await Promise.all([
      fetch(this.anchorsUrl || '/assets/board_anchors.json').then(r => r.json()),
      new Promise((resolve, reject) => new GLTFLoader().load(this.modelUrl || '/assets/8051_dev_board.glb', resolve, undefined, reject)),
    ]);
    this.anchors = anchResp.pins || {};
    this.jumpers = anchResp.jumpers || {
      J21:   { id: 'J21',   name: 'J21 (74HC573 LE)',  desc: '短接 1-2(VCC) 放行 J12→D11~D18 与数码管段选', pos: [-3.15, 0.36, -3.35] },
      J15:   { id: 'J15',   name: 'J15 (138 位选排帽)', desc: '短接 74LS138 输出 Y0~Y7→动态数码管位选',      pos: [-4.45, 0.36, 0.10] },
      J_TXD: { id: 'J_TXD', name: 'J-TXD (串口发送)',   desc: '短接 CH340/MAX232 发送通道到 P3.1(TXD)',     pos: [-6.25, 0.36, 3.95] },
      J_RXD: { id: 'J_RXD', name: 'J-RXD (串口接收)',   desc: '短接 CH340/MAX232 接收通道到 P3.0(RXD)',     pos: [-5.65, 0.36, 3.95] },
    };
    const root = gltf.scene;
    root.traverse(obj => {
      if (!obj.isMesh) return;
      const nm = obj.name || '';
      // Smart shadow budget: skip shadow casting on tiny SMD pads, 64 dots, 72 seg bars & pin metals (~70% less shadow GPU cost)
      const isTinyPart = nm.startsWith('Dot_') || nm.startsWith('DYN_') || nm.startsWith('STAT_') ||
        nm.startsWith('LED_Pad') || nm.startsWith('Pin_') || nm.startsWith('MCU_Pin');
      obj.castShadow = !isTinyPart;
      obj.receiveShadow = true;
      obj.userData.origX = obj.position.x;
      obj.userData.origY = obj.position.y;
      if (nm.startsWith('LED_Dome_')) {
        const lIdx = Number(nm.replace('LED_Dome_', ''));
        if (obj.material) obj.material = obj.material.clone();
        this.boardMeshes.leds[lIdx] = obj;
      } else if (/^STAT_(A|B|C|D|E|F|G|DP)$/.test(nm)) {
        this.boardMeshes.statSegs[nm.replace('STAT_', '')] = obj;
      } else {
        const mdyn = /^DYN_([0-7])_(A|B|C|D|E|F|G|DP)$/.exec(nm);
        if (mdyn) {
          this.boardMeshes.dynSegs[Number(mdyn[1])][mdyn[2]] = obj;
          return;
        }
        const mdot = /^Dot_([0-7])_([0-7])$/.exec(nm);
        if (mdot) {
          obj.material = obj.material.clone();
          this.boardMeshes.dots[Number(mdot[1])][Number(mdot[2])] = obj;
          return;
        }
        const mmat = /^MAT_Cap_([0-3])_([0-3])$/.exec(nm);
        if (mmat) {
          const mr = Number(mmat[1]), mc = Number(mmat[2]);
          obj.userData.matPos = [mr, mc];
          this.boardMeshes.matCaps[mr][mc] = obj;
          this.interactiveObjs.push(obj);
          return;
        }
        if (nm.startsWith('KEY_CAP_')) {
          const idx = Number(nm.replace('KEY_CAP_', ''));
          obj.userData.keyIdx = idx;
          this.boardMeshes.keys[idx] = obj;
          this.interactiveObjs.push(obj);
        } else if (nm === 'BUZZ_Body') {
          this.boardMeshes.buzz = obj;
        } else if (nm === 'LED_Relay_DK') {
          this.boardMeshes.relayDk = obj;
        } else if (nm === 'PWR_LED_Dome') {
          this.boardMeshes.pwrLed = obj;
        } else if (nm === 'PWR_Sw_WhiteCap') {
          obj.userData.actionType = 'power';
          this.boardMeshes.pwrSwCap = obj;
          this.interactiveObjs.push(obj);
        } else if (nm === 'RSTK_Cap') {
          obj.userData.actionType = 'reset';
          this.boardMeshes.rstkCap = obj;
          this.interactiveObjs.push(obj);
        } else if (nm === 'J21_Jumper_Cap' || nm === 'J21_Base') {
          obj.userData.actionType = 'jumper';
          obj.userData.jumperId = 'J21';
          if (nm === 'J21_Jumper_Cap') {
            if (obj.material) obj.material = obj.material.clone();
            this.boardMeshes.j21Cap = obj;
            this.boardMeshes.jumperCaps.J21 = obj;
          } else {
            this.boardMeshes.j21Base = obj;
            this.boardMeshes.jumperBases.J21 = obj;
          }
          this.interactiveObjs.push(obj);
        } else if (nm === 'J15_Jumper_Cap' || nm === 'J15_Base') {
          obj.userData.actionType = 'jumper';
          obj.userData.jumperId = 'J15';
          if (nm === 'J15_Jumper_Cap') {
            if (obj.material) obj.material = obj.material.clone();
            this.boardMeshes.jumperCaps.J15 = obj;
          } else {
            this.boardMeshes.jumperBases.J15 = obj;
          }
          this.interactiveObjs.push(obj);
        } else if (nm === 'JTXD_Jumper_Cap' || nm === 'Base_UART_TX') {
          obj.userData.actionType = 'jumper';
          obj.userData.jumperId = 'J_TXD';
          if (nm === 'JTXD_Jumper_Cap') {
            if (obj.material) obj.material = obj.material.clone();
            this.boardMeshes.jumperCaps.J_TXD = obj;
          } else {
            this.boardMeshes.jumperBases.J_TXD = obj;
          }
          this.interactiveObjs.push(obj);
        } else if (nm === 'JRXD_Jumper_Cap' || nm === 'Base_UART_RX') {
          obj.userData.actionType = 'jumper';
          obj.userData.jumperId = 'J_RXD';
          if (nm === 'JRXD_Jumper_Cap') {
            if (obj.material) obj.material = obj.material.clone();
            this.boardMeshes.jumperCaps.J_RXD = obj;
          } else {
            this.boardMeshes.jumperBases.J_RXD = obj;
          }
          this.interactiveObjs.push(obj);
        } else if (nm.startsWith('Traffic_LED_')) {
          const tIdx = Number(nm.replace('Traffic_LED_', ''));
          if (obj.material) obj.material = obj.material.clone();
          this.boardMeshes.trafficLeds[tIdx] = obj;
        }
      }
    });
    this.scene.add(root);
    // Add bright red optical glow halos around LED_Dome_0..7 so lit LEDs pop unmistakably
    root.updateMatrixWorld(true);
    const haloGeo = new THREE.SphereGeometry(0.24, 14, 12);
    for (let i = 0; i < 8; i++) {
      const dome = this.boardMeshes.leds[i];
      if (!dome) continue;
      const wp = new THREE.Vector3();
      dome.getWorldPosition(wp);
      const haloMat = new THREE.MeshBasicMaterial({
        color: 0xff3b30, transparent: true, opacity: 0.0, depthWrite: false
      });
      const halo = new THREE.Mesh(haloGeo, haloMat);
      halo.position.set(wp.x, wp.y + 0.04, wp.z);
      this.scene.add(halo);
      this.boardMeshes.ledHalos[i] = halo;
    }
    // Add matching Red/Yellow/Green optical glow halos around Traffic_LED_0..9 for sharp lit-vs-off realism
    const trafHaloGeo = new THREE.SphereGeometry(0.28, 14, 12);
    const trafHaloCols = [0xff2e43, 0xffc400, 0x00e676, 0xff2e43, 0xffc400, 0x00e676, 0xff2e43, 0x00e676, 0xffc400, 0x00e676];
    for (let ti = 0; ti < 10; ti++) {
      const td = this.boardMeshes.trafficLeds[ti];
      if (!td) continue;
      const wp = new THREE.Vector3();
      td.getWorldPosition(wp);
      const thMat = new THREE.MeshBasicMaterial({
        color: trafHaloCols[ti], transparent: true, opacity: 0.0, depthWrite: false
      });
      const th = new THREE.Mesh(trafHaloGeo, thMat);
      th.position.set(wp.x, wp.y + 0.03, wp.z);
      this.scene.add(th);
      this.boardMeshes.trafficHalos[ti] = th;
    }
    this._createPinHotspots();
    this._createLiveStepper3D();
    this._createLiveDcMotor3D();
    this._createLiveLcd16023D();
    this.loadPreset('default');
    this.resize();
    this.loaded = true;
  }

  _createLiveStepper3D() {
    // Physical 28BYJ-48 / bipolar stepper motor housing + 360° protractor dial + pointer arm + 4x phase LEDs
    const grp = new THREE.Group();
    grp.position.set(-9.45, 0.34, -1.20);

    // 360° compass/protractor dial plate under stator can for crystal-clear step angle reading
    const dialCv = document.createElement('canvas');
    dialCv.width = 512;
    dialCv.height = 512;
    const dctx = dialCv.getContext('2d');
    dctx.fillStyle = '#0f172a';
    dctx.fillRect(0, 0, 512, 512);
    dctx.beginPath();
    dctx.arc(256, 256, 246, 0, Math.PI * 2);
    dctx.fillStyle = '#111827';
    dctx.fill();
    dctx.lineWidth = 6;
    dctx.strokeStyle = '#38bdf8';
    dctx.stroke();
    for (let deg = 0; deg < 360; deg += 15) {
      const rad = (deg * Math.PI) / 180;
      const major = deg % 90 === 0;
      const med = deg % 30 === 0;
      const rIn = major ? 186 : (med ? 202 : 216);
      const rOut = 236;
      dctx.beginPath();
      dctx.moveTo(256 + Math.cos(rad) * rIn, 256 + Math.sin(rad) * rIn);
      dctx.lineTo(256 + Math.cos(rad) * rOut, 256 + Math.sin(rad) * rOut);
      dctx.lineWidth = major ? 6 : (med ? 3.5 : 2);
      dctx.strokeStyle = major ? '#fbbf24' : (med ? '#94a3b8' : '#475569');
      dctx.stroke();
    }
    dctx.fillStyle = '#fef08a';
    dctx.font = 'bold 28px monospace';
    dctx.textAlign = 'center';
    dctx.textBaseline = 'middle';
    dctx.fillText('0°', 256, 86);
    dctx.fillText('90°', 426, 256);
    dctx.fillText('180°', 256, 428);
    dctx.fillText('270°', 86, 256);
    dctx.fillStyle = '#7dd3fc';
    dctx.font = 'bold 20px sans-serif';
    dctx.fillText('STEPPER 360°', 256, 355);
    const dialTex = new THREE.CanvasTexture(dialCv);
    dialTex.needsUpdate = true;
    const dialPlate = new THREE.Mesh(
      new THREE.CylinderGeometry(1.18, 1.18, 0.04, 36),
      new THREE.MeshStandardMaterial({ map: dialTex, roughness: 0.48, metalness: 0.15 })
    );
    dialPlate.position.y = 0.03;
    dialPlate.receiveShadow = true;
    grp.add(dialPlate);

    // Metallic stator can
    const canMat = new THREE.MeshStandardMaterial({ color: 0xb0bac6, roughness: 0.28, metalness: 0.85 });
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 0.42, 28), canMat);
    can.position.y = 0.24;
    can.castShadow = true;
    can.receiveShadow = true;
    grp.add(can);

    // Blue plastic connector block on stator
    const bluMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45 });
    const blu = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.34, 0.56), bluMat);
    blu.position.set(-0.68, 0.22, 0);
    grp.add(blu);

    // Brass mounting ears
    const earMat = new THREE.MeshStandardMaterial({ color: 0xd4a348, roughness: 0.32, metalness: 0.82 });
    [-0.90, 0.90].forEach(ez => {
      const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 14), earMat);
      ear.position.set(0, 0.07, ez);
      grp.add(ear);
    });

    // Rotating rotor hub + enlarged high-visibility safety-orange directional pointer arm
    const rotor = new THREE.Group();
    rotor.position.set(0, 0.47, 0);
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.16, 18),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.88 })
    );
    rotor.add(hub);
    const arm = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.08, 0.17),
      new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xc2410c, emissiveIntensity: 0.55, roughness: 0.30 })
    );
    arm.position.set(0.40, 0.06, 0);
    rotor.add(arm);
    const tip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.10, 0.10, 0.10, 14),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 1.1 })
    );
    tip.position.set(0.84, 0.07, 0);
    rotor.add(tip);
    grp.add(rotor);
    this.boardMeshes.stepperRotor = rotor;

    // 4x Enlarged Stepper Phase LEDs (A+..B-) + silkscreen strip right next to STEP_A..STEP_D pins
    const labelCv = document.createElement('canvas');
    labelCv.width = 256;
    labelCv.height = 64;
    const lctx = labelCv.getContext('2d');
    lctx.fillStyle = '#0f172a';
    lctx.fillRect(0, 0, 256, 64);
    lctx.strokeStyle = '#334155';
    lctx.lineWidth = 3;
    lctx.strokeRect(2, 2, 252, 60);
    lctx.font = 'bold 24px monospace';
    lctx.fillStyle = '#7dd3fc';
    lctx.textAlign = 'center';
    lctx.textBaseline = 'middle';
    ['A+', 'A-', 'B+', 'B-'].forEach((t, idx) => {
      lctx.fillText(t, 32 + idx * 64, 34);
    });
    const labelTex = new THREE.CanvasTexture(labelCv);
    labelTex.needsUpdate = true;
    const labelStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.04, 1.24),
      new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.55 })
    );
    labelStrip.rotation.y = Math.PI / 2;
    labelStrip.position.set(-1.32, 0.05, 0.0);
    grp.add(labelStrip);

    this.boardMeshes.stepperLeds = [];
    const ledBaseGeo = new THREE.CylinderGeometry(0.13, 0.14, 0.06, 12);
    const ledBaseMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 });
    const ledGeo = new THREE.SphereGeometry(0.11, 12, 10);
    for (let i = 0; i < 4; i++) {
      const zOff = -0.42 + i * 0.28;
      const lb = new THREE.Mesh(ledBaseGeo, ledBaseMat);
      lb.position.set(-1.04, 0.08, zOff);
      grp.add(lb);
      const lmat = new THREE.MeshStandardMaterial({
        color: 0x475569, emissive: 0x000000, emissiveIntensity: 0.0, roughness: 0.22
      });
      const lm = new THREE.Mesh(ledGeo, lmat);
      lm.position.set(-1.04, 0.13, zOff);
      grp.add(lm);
      this.boardMeshes.stepperLeds.push(lm);
    }

    this.scene.add(grp);
    this.lastStepperNib = 0;
  }

  _createLiveDcMotor3D() {
    // 直流电机 PWM 外接驱动模块：PCB 丝印明确标注 +5V / GND / IN(PWM) 与续流二极管 D1，
    // 红/黑永久供电线连主板电源 + 4 叶高对比螺旋桨 + 光环 + 实时 3D 转速标签
    const grp = new THREE.Group();
    grp.position.set(-2.6, 0.0, 8.55);

    // 512x512 PCB top silkscreen texture
    const pcbCv = document.createElement('canvas');
    pcbCv.width = 512;
    pcbCv.height = 512;
    const pctx = pcbCv.getContext('2d');
    pctx.fillStyle = '#14532d';
    pctx.fillRect(0, 0, 512, 512);
    pctx.strokeStyle = '#e2e8f0';
    pctx.lineWidth = 6;
    pctx.strokeRect(10, 10, 492, 492);
    // North header labels aligned along top (negative Z in world)
    pctx.font = 'bold 26px monospace';
    pctx.textAlign = 'center';
    pctx.fillStyle = '#fca5a5';
    pctx.fillText('+5V', 142, 48);
    pctx.fillStyle = '#cbd5e1';
    pctx.fillText('GND', 202, 48);
    pctx.fillStyle = '#fde047';
    pctx.fillText('IN(PWM)', 276, 48);
    // Title & circuit flow
    pctx.fillStyle = '#f8fafc';
    pctx.font = 'bold 28px sans-serif';
    pctx.fillText('直流电机 PWM 驱动模块', 256, 428);
    pctx.fillStyle = '#86efac';
    pctx.font = 'bold 21px monospace';
    pctx.fillText('IN(PWM) → R1 → Q1(开关) → M', 256, 462);
    pctx.fillStyle = '#fde68a';
    pctx.font = 'bold 20px sans-serif';
    pctx.fillText('D1 续流二极管 (反并护管)', 256, 490);
    const pcbTex = new THREE.CanvasTexture(pcbCv);
    pcbTex.needsUpdate = true;

    const edge = new THREE.Mesh(
      new THREE.BoxGeometry(3.48, 0.06, 3.48),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.6 })
    );
    edge.position.y = 0.22;
    grp.add(edge);
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(3.40, 0.16, 3.40),
      new THREE.MeshStandardMaterial({ map: pcbTex, roughness: 0.52 })
    );
    base.position.y = 0.28;
    base.castShadow = true;
    grp.add(base);

    // 3-pin header along north edge (z = -1.55 => world z = 7.00; DCM_IN at x = -0.03 => world x = -2.63)
    const hdrBlock = new THREE.Mesh(
      new THREE.BoxGeometry(1.36, 0.16, 0.30),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 })
    );
    hdrBlock.position.set(-0.42, 0.42, -1.55);
    grp.add(hdrBlock);
    const pinSpecs = [
      { x: -0.78, color: 0xef4444 }, // +5V
      { x: -0.40, color: 0x94a3b8 }, // GND
      { x: -0.03, color: 0xfacc15 }, // DCM_IN (PWM)
    ];
    pinSpecs.forEach(ps => {
      const pin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.058, 0.058, 0.52, 8),
        new THREE.MeshStandardMaterial({ color: ps.color, metalness: 0.78, roughness: 0.28 })
      );
      pin.position.set(ps.x, 0.56, -1.55);
      grp.add(pin);
    });

    // Permanent 3D Red (+5V) and Black (GND) power feed cables from mainboard south edge into module pins
    const pwrFeeds = [
      { from: new THREE.Vector3(-3.65, 0.35, 6.20), to: new THREE.Vector3(-3.38, 0.72, 7.00), color: 0xef4444 },
      { from: new THREE.Vector3(-3.15, 0.35, 6.20), to: new THREE.Vector3(-3.00, 0.72, 7.00), color: 0x1e293b },
    ];
    pwrFeeds.forEach(pf => {
      const mid1 = pf.from.clone().lerp(pf.to, 0.32).add(new THREE.Vector3(0, 0.48, 0));
      const mid2 = pf.from.clone().lerp(pf.to, 0.68).add(new THREE.Vector3(0, 0.48, 0));
      const curve = new THREE.CatmullRomCurve3([pf.from, mid1, mid2, pf.to]);
      const pTube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 16, 0.048, 8, false),
        new THREE.MeshStandardMaterial({ color: pf.color, roughness: 0.40 })
      );
      this.scene.add(pTube);
    });

    // Q1 driver transistor (TO-220 dark body + metal heatsink tab) & D1 flyback diode (cylindrical + silver band)
    const q1Body = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.38, 0.22),
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.45 })
    );
    q1Body.position.set(-0.92, 0.54, -0.58);
    grp.add(q1Body);
    const q1Tab = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.26, 0.06),
      new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.85, roughness: 0.25 })
    );
    q1Tab.position.set(-0.92, 0.74, -0.66);
    grp.add(q1Tab);

    const d1Body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.10, 0.10, 0.42, 12),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 })
    );
    d1Body.rotation.z = Math.PI / 2;
    d1Body.position.set(-0.88, 0.45, 0.05);
    grp.add(d1Body);
    const d1Band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.105, 0.105, 0.08, 12),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.6, roughness: 0.25 })
    );
    d1Band.rotation.z = Math.PI / 2;
    d1Band.position.set(-0.74, 0.45, 0.05);
    grp.add(d1Band);

    // Upright cylindrical DC motor housing
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.56, 0.56, 0.72, 24),
      new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.34, metalness: 0.58 })
    );
    body.position.set(0.42, 0.72, 0.12);
    body.castShadow = true;
    grp.add(body);
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.57, 0.57, 0.08, 24),
      new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.28, metalness: 0.82 })
    );
    cap.position.set(0.42, 0.38, 0.12);
    grp.add(cap);

    // Glowing LED speed collar ring around top of DC motor housing
    const speedRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.64, 0.06, 10, 32),
      new THREE.MeshStandardMaterial({ color: 0x334155, emissive: 0x000000, emissiveIntensity: 0.0, roughness: 0.3 })
    );
    speedRing.rotation.x = Math.PI / 2;
    speedRing.position.set(0.42, 1.07, 0.12);
    grp.add(speedRing);
    this.boardMeshes.dcSpeedRing = speedRing;

    // Motion-blur translucent wind disc at high duty cycles
    const blurMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false
    });
    const blurDisc = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.96, 32), blurMat);
    blurDisc.rotation.x = -Math.PI / 2;
    blurDisc.position.set(0.42, 1.21, 0.12);
    grp.add(blurDisc);
    this.boardMeshes.dcBlurDisc = blurDisc;

    // 4-blade anti-alias propeller: 1 safety-red reference blade (with white tip) + 3 clean silver/white blades
    const fan = new THREE.Group();
    fan.position.set(0.42, 1.15, 0.12);
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.07, 0.24, 12),
      new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.88, roughness: 0.22 })
    );
    shaft.position.y = -0.05;
    fan.add(shaft);
    const hubCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.20, 0.14, 18),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.55, roughness: 0.25 })
    );
    hubCap.position.y = 0.08;
    fan.add(hubCap);

    const redBladeMat = new THREE.MeshStandardMaterial({
      color: 0xef4444, emissive: 0x991b1b, emissiveIntensity: 0.45, roughness: 0.30
    });
    const whtBladeMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9, emissive: 0x334155, emissiveIntensity: 0.18, roughness: 0.35
    });
    for (let i = 0; i < 4; i++) {
      const ag = (i * Math.PI) / 2;
      const armGrp = new THREE.Group();
      armGrp.rotation.y = ag;
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.76, 0.04, 0.24),
        i === 0 ? redBladeMat : whtBladeMat
      );
      blade.position.set(0.48, 0.08, 0);
      blade.rotation.x = 0.24;
      armGrp.add(blade);
      if (i === 0) {
        const tipStripe = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, 0.046, 0.25),
          new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.5 })
        );
        tipStripe.position.set(0.78, 0.08, 0);
        tipStripe.rotation.x = 0.24;
        armGrp.add(tipStripe);
      }
      fan.add(armGrp);
    }
    grp.add(fan);
    this.boardMeshes.dcFan = fan;

    // Input PWM indicator LED (green)
    const lm = new THREE.Mesh(
      new THREE.BoxGeometry(0.20, 0.11, 0.16),
      new THREE.MeshStandardMaterial({ color: 0x475569, emissive: 0x000000, emissiveIntensity: 0.0 })
    );
    lm.position.set(-0.92, 0.42, 0.68);
    grp.add(lm);
    this.boardMeshes.dcLed = lm;

    // Live floating 3D tachometer sprite (cached 360x76 canvas)
    const rpmCv = document.createElement('canvas');
    rpmCv.width = 360;
    rpmCv.height = 76;
    this._dcRpmCv = rpmCv;
    this._dcRpmCtx = rpmCv.getContext('2d');
    const rpmTex = new THREE.CanvasTexture(rpmCv);
    rpmTex.needsUpdate = true;
    this._dcRpmTex = rpmTex;
    this._dcRpmLastKey = '';
    const rpmSp = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: rpmTex, transparent: true, depthTest: false, depthWrite: false })
    );
    rpmSp.position.set(0.0, 2.25, 1.00);
    rpmSp.scale.set(3.8, 0.80, 1);
    rpmSp.renderOrder = 26;
    grp.add(rpmSp);
    this.boardMeshes.dcRpmSprite = rpmSp;
    this._updateDcRpmSprite(0, false, false);

    this.scene.add(grp);
    this.dcmAngle = 0;
    this.dcmDuty = 0;
  }

  _updateDcRpmSprite(dutyFrac, wired, powerOn) {
    const ctx = this._dcRpmCtx;
    const cv = this._dcRpmCv;
    if (!ctx || !cv || !this._dcRpmTex) return;
    const pct = Math.round((dutyFrac || 0) * 100);
    const key = `${wired ? 1 : 0}:${powerOn ? 1 : 0}:${pct}`;
    if (key === this._dcRpmLastKey) return;
    this._dcRpmLastKey = key;

    let label = '未接 DCM_IN';
    let bg = 'rgba(30, 41, 59, 0.92)';
    let border = '#64748b';
    let fg = '#cbd5e1';
    if (!powerOn) {
      label = '电源关闭 · 0 RPM';
      bg = 'rgba(15, 23, 42, 0.90)';
      border = '#475569';
      fg = '#94a3b8';
    } else if (!wired) {
      label = '未接 DCM_IN (请接P1.0)';
      bg = 'rgba(127, 29, 29, 0.92)';
      border = '#ef4444';
      fg = '#fecaca';
    } else if (pct <= 1) {
      label = 'D=0% · 0.00V · 停转';
      bg = 'rgba(15, 23, 42, 0.92)';
      border = '#64748b';
      fg = '#cbd5e1';
    } else {
      const ud = (5.0 * (pct / 100)).toFixed(2);
      const rpm = Math.round(30 * pct);
      label = `D=${pct}% · ${ud}V · ${rpm} RPM`;
      if (pct <= 45) {
        bg = 'rgba(8, 51, 68, 0.94)';
        border = '#38bdf8';
        fg = '#bae6fd';
      } else if (pct <= 85) {
        bg = 'rgba(120, 53, 15, 0.94)';
        border = '#f59e0b';
        fg = '#fef08a';
      } else {
        bg = 'rgba(127, 29, 29, 0.94)';
        border = '#fb7185';
        fg = '#ffe4e6';
      }
    }

    const r = 16, x = 6, y = 8, w = cv.width - 12, h = cv.height - 16;
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = border;
    ctx.stroke();

    ctx.font = '700 23px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, cv.width / 2, cv.height / 2 + 1, cv.width - 28);
    this._dcRpmTex.needsUpdate = true;
  }

  _createLiveLcd16023D() {
    // Authentic plug-in HD44780 16x2 backlit green LCD module mounted cleanly above LCD1602_16P_Socket
    // Auto-plugs in whenever any LCD_* wire is connected (so it never obscures 7-seg/LEDs on non-LCD labs!).
    const grp = new THREE.Group();
    // Centered above LCD1602_16P_Socket (Three.js x=3.65, z=-4.75) tilted 16° toward the viewer for crisp readability
    grp.position.set(3.65, 1.38, -4.85);
    grp.rotation.x = 0.28;

    // Green FR4 daughterboard PCB + 4 brass mounting holes
    const pcb = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 0.14, 3.0),
      new THREE.MeshStandardMaterial({ color: 0x0f5c35, roughness: 0.42, metalness: 0.12 })
    );
    grp.add(pcb);
    const holeMat = new THREE.MeshStandardMaterial({ color: 0xd9b24c, roughness: 0.28, metalness: 0.85 });
    const holeGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.16, 14);
    [[-3.12, -1.22], [3.12, -1.22], [-3.12, 1.22], [3.12, 1.22]].forEach(([hx, hz]) => {
      const hm = new THREE.Mesh(holeGeo, holeMat);
      hm.position.set(hx, 0.01, hz);
      grp.add(hm);
    });
    // 2 vertical black support header posts dropping cleanly into LCD1602_16P_Socket
    const postMat = new THREE.MeshStandardMaterial({ color: 0x161a20, roughness: 0.5 });
    const post = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.92, 0.34), postMat);
    post.position.set(0, -0.45, 1.32);
    grp.add(post);

    // Black metal LCD bezel frame
    const bezel = new THREE.Mesh(
      new THREE.BoxGeometry(6.05, 0.34, 2.28),
      new THREE.MeshStandardMaterial({ color: 0x11151b, roughness: 0.32, metalness: 0.45 })
    );
    bezel.position.set(0, 0.22, -0.02);
    grp.add(bezel);

    // Dynamic 512x160 16x2 HD44780 yellow-green backlit LCD CanvasTexture
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 160;
    const ctx = canvas.getContext('2d');
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const screenMat = new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: new THREE.Color(0xc8f542),
      emissiveIntensity: 0.48,
      roughness: 0.22,
      metalness: 0.05,
    });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(5.55, 1.80), screenMat);
    screen.rotation.x = -Math.PI / 2;
    screen.position.set(0, 0.40, -0.02);
    grp.add(screen);

    grp.visible = false;
    this.scene.add(grp);
    this.lcd3d = { grp, canvas, ctx, tex, screenMat };
    this._redrawLcdCanvas(false);
  }

  _resetLcdState() {
    this.lcdState.ddram.fill(0x20);
    this.lcdState.cursor = 0;
    this.lcdState.dispOn = true;
    this.lcdState.inc = true;
    this.lcdState.prevE = 0;
    this.lcdState.initialized = false;
    this.lcdState.dirty = true;
  }

  getLcdLines() {
    const readRow = base => {
      let s = '';
      for (let i = 0; i < 16; i++) {
        const ch = this.lcdState.ddram[base + i];
        s += (ch >= 0x20 && ch <= 0x7E) ? String.fromCharCode(ch) : ' ';
      }
      return s;
    };
    return [readRow(0x00), readRow(0x40)];
  }

  _redrawLcdCanvas(powered) {
    if (!this.lcd3d) return;
    const { canvas, ctx, tex, screenMat } = this.lcd3d;
    const W = canvas.width, H = canvas.height;
    if (!powered) {
      ctx.fillStyle = '#2d3b1e';
      ctx.fillRect(0, 0, W, H);
      screenMat.emissiveIntensity = 0.0;
      tex.needsUpdate = true;
      return;
    }
    // Authentic yellow-green HD44780 backlight gradient
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#9bd638');
    g.addColorStop(0.5, '#8bc92c');
    g.addColorStop(1, '#79b522');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    screenMat.emissiveIntensity = 0.52;

    // Subtle 16x2 character cell grid boxes (just like real LCD1602 glass!)
    const padX = 16, padY = 18;
    const cellW = (W - padX * 2) / 16;
    const cellH = (H - padY * 2 - 12) / 2;
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 16; c++) {
        ctx.fillStyle = 'rgba(20, 48, 8, 0.11)';
        ctx.fillRect(padX + c * cellW + 2, padY + r * (cellH + 12) + 2, cellW - 4, cellH - 4);
      }
    }

    if (!this.lcdState.initialized) {
      // Uninitialized HD44780 signature: top row of dark 5x7 contrast blocks!
      ctx.fillStyle = 'rgba(18, 42, 8, 0.72)';
      for (let c = 0; c < 16; c++) {
        ctx.fillRect(padX + c * cellW + 4, padY + 5, cellW - 8, cellH - 10);
      }
    } else if (this.lcdState.dispOn) {
      const [line0, line1] = this.getLcdLines();
      ctx.fillStyle = '#0d2306';
      ctx.font = 'bold 34px "SF Mono", "Menlo", "Consolas", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      [line0, line1].forEach((rowStr, r) => {
        const cy = padY + r * (cellH + 12) + cellH * 0.53;
        for (let c = 0; c < 16; c++) {
          const ch = rowStr[c];
          if (ch && ch !== ' ') {
            ctx.fillText(ch, padX + c * cellW + cellW * 0.5, cy);
          }
        }
      });
    }
    tex.needsUpdate = true;
    this.lcdState.dirty = false;
  }

  _processLcdFrame(pb) {
    const eSig = this._evalPinAtFrame('LCD_E', pb);
    const rsSig = this._evalPinAtFrame('LCD_RS', pb);
    const rwSig = this._evalPinAtFrame('LCD_RW', pb);
    if (!eSig.wired || !rsSig.wired) {
      this.lcdState.prevE = 0;
      return;
    }
    const curE = eSig.level;
    const prevE = this.lcdState.prevE;
    this.lcdState.prevE = curE;
    // Latch strictly on falling edge (1 -> 0) when RW = 0 (or RW unwired = GND)
    if (!(prevE === 1 && curE === 0)) return;
    if (rwSig.wired && rwSig.level === 1) return;

    let dataByte = 0;
    for (let bi = 0; bi < 8; bi++) {
      const dSig = this._evalPinAtFrame(`LCD_D${bi}`, pb);
      if (dSig.wired && dSig.level === 1) dataByte |= (1 << bi);
    }
    this.lcdState.initialized = true;
    if (rsSig.level === 0) {
      // HD44780 Command
      if (dataByte === 0x01) {
        this.lcdState.ddram.fill(0x20);
        this.lcdState.cursor = 0;
      } else if (dataByte === 0x02) {
        this.lcdState.cursor = 0;
      } else if ((dataByte & 0xFC) === 0x04) {
        this.lcdState.inc = !!(dataByte & 0x02);
      } else if ((dataByte & 0xF8) === 0x08) {
        this.lcdState.dispOn = !!(dataByte & 0x04);
      } else if (dataByte & 0x80) {
        this.lcdState.cursor = dataByte & 0x7F;
      }
      this.lcdState.dirty = true;
    } else {
      // HD44780 Data byte write to DDRAM
      this.lcdState.ddram[this.lcdState.cursor & 0x7F] = dataByte;
      this.lcdState.cursor = (this.lcdState.cursor + (this.lcdState.inc ? 1 : -1)) & 0x7F;
      this.lcdState.dirty = true;
    }
  }

  _createPinHotspots() {
    const pinRadius = this.isTouchMobile ? 0.165 : 0.115;
    const geo = new THREE.SphereGeometry(pinRadius, 12, 10);
    Object.values(this.anchors).forEach(pin => {
      const mat = new THREE.MeshStandardMaterial({
        color: 0xfacc15, emissive: 0x000000, emissiveIntensity: 0.4, roughness: 0.25, metalness: 0.7
      });
      const m = new THREE.Mesh(geo, mat);
      m.position.set(pin.pos[0], pin.pos[1] + 0.10, pin.pos[2]);
      m.userData.pinId = pin.id;
      this.pinMeshes[pin.id] = m;
      this.interactiveObjs.push(m);
      this.scene.add(m);
    });
  }

  setCameraPreset(preset) {
    let toPos, toTgt;
    if (preset === 'top') {
      toPos = new THREE.Vector3(0.0, 29.2, 1.15);
      toTgt = new THREE.Vector3(0.0, 0.0, 0.0);
    } else if (preset === 'periph') {
      toPos = new THREE.Vector3(3.2, 11.2, 4.2);
      toTgt = new THREE.Vector3(3.2, 0.2, -5.0);
    } else {
      toPos = new THREE.Vector3(0.0, 24.4, 13.8);
      toTgt = new THREE.Vector3(0.0, -0.1, 0.15);
    }
    this._camAnim = {
      startTime: performance.now(),
      dur: 340,
      fromPos: this.camera.position.clone(),
      toPos,
      fromTgt: this.controls.target.clone(),
      toTgt,
    };
  }

  flyToCamera(posArr, tgtArr, durMs = 680) {
    if (!Array.isArray(posArr) || !Array.isArray(tgtArr)) return;
    this._camAnim = {
      startTime: performance.now(),
      dur: Math.max(120, Number(durMs) || 680),
      fromPos: this.camera.position.clone(),
      toPos: new THREE.Vector3(posArr[0], posArr[1], posArr[2]),
      fromTgt: this.controls.target.clone(),
      toTgt: new THREE.Vector3(tgtArr[0], tgtArr[1], tgtArr[2]),
    };
    this._needsRender = true;
  }

  _makeCalloutSprite(text, bgColor, borderColor, textColor = '#f8fafc') {
    const cv = document.createElement('canvas');
    cv.width = 360;
    cv.height = 76;
    const ctx = cv.getContext('2d');
    const r = 16;
    const x = 6, y = 8, w = cv.width - 12, h = cv.height - 16;
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fillStyle = bgColor;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = borderColor;
    ctx.stroke();

    ctx.font = '700 24px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillStyle = textColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, cv.width / 2, cv.height / 2 + 1, cv.width - 28);

    const tex = new THREE.CanvasTexture(cv);
    tex.needsUpdate = true;
    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(3.6, 0.76, 1);
    sp.renderOrder = 25;
    return sp;
  }

  setGuideHighlightPins(pinIds = []) {
    while (this.guideBeaconGroup.children.length) {
      const ch = this.guideBeaconGroup.children.pop();
      if (ch.geometry) ch.geometry.dispose();
      if (ch.material) {
        if (ch.material.map) ch.material.map.dispose();
        ch.material.dispose();
      }
    }
    this.guideBeacons = [];
    if (!Array.isArray(pinIds) || !pinIds.length) {
      this._needsRender = true;
      return;
    }
    const seen = new Set();
    pinIds.forEach((rawPid, idx) => {
      if (!rawPid || seen.has(rawPid)) return;
      seen.add(rawPid);
      const isWarn = rawPid.startsWith('!');
      const pid = isWarn ? rawPid.slice(1) : rawPid;
      const anc = this.anchors[pid] || (this.jumpers && this.jumpers[pid]);
      if (!anc || !anc.pos) return;
      const geo = new THREE.RingGeometry(0.26, 0.44, 28);
      const isJumper = !this.anchors[pid] && !!(this.jumpers && this.jumpers[pid]);
      const isMcu = /^P[0-3]\.[0-7]$/.test(pid);
      const ringColor = isWarn ? 0xef4444 : (isJumper ? 0x10b981 : (isMcu ? 0x38bdf8 : 0xf59e0b));
      const mtl = new THREE.MeshBasicMaterial({
        color: ringColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.94,
      });
      const mesh = new THREE.Mesh(geo, mtl);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(anc.pos[0], anc.pos[1] + 0.19, anc.pos[2]);
      mesh.userData.phaseOff = idx * 0.45;
      this.guideBeaconGroup.add(mesh);
      this.guideBeacons.push(mesh);

      const calloutSpec = CALLOUT_LABEL_MAP[rawPid] || CALLOUT_LABEL_MAP[pid];
      if (calloutSpec) {
        const sp = this._makeCalloutSprite(
          calloutSpec.text,
          calloutSpec.bg,
          calloutSpec.border,
          isWarn ? '#fecaca' : '#f8fafc'
        );
        sp.position.set(anc.pos[0], anc.pos[1] + calloutSpec.yOff, anc.pos[2]);
        this.guideBeaconGroup.add(sp);
      }
    });
    this._needsRender = true;
  }

  applyGuideWiring(wiringSpec, opts = {}) {
    const prevRibKeys = new Set(this.ribbons.map(r => `R:${r.fromGroup}->${r.toGroup}`));
    const prevSinKeys = new Set(this.looseSingles.map(w => `S:${w.from}->${w.to}`));

    if (wiringSpec === 'clear') {
      this.ribbons = [];
      this.looseSingles = [];
      this.currentPreset = 'clear';
      this._pendingWireAnimKeys = null;
    } else if (typeof wiringSpec === 'string') {
      this._pendingWireAnimKeys = null;
      this.loadPreset(wiringSpec, { silent: true });
      if (opts.playSound) this.sound.playWireSnap(true);
      this.onWiresChanged(this.wires, this.ribbons, { action: 'guide', preset: wiringSpec });
      return;
    } else if (wiringSpec && typeof wiringSpec === 'object') {
      const nextR = (wiringSpec.ribbons || []).map(r => ({ fromGroup: r[0], toGroup: r[1] }));
      const nextS = (wiringSpec.singles || []).map((pr, i) => ({
        from: pr[0], to: pr[1], color: WIRE_PALETTE[i % WIRE_PALETTE.length],
      }));
      // Build staggered 3D plug-in animations for newly added ribbons & single wires
      const animMap = new Map();
      let staggerIdx = 0;
      const now = performance.now();
      nextR.forEach(r => {
        const k = `R:${r.fromGroup}->${r.toGroup}`;
        if (!prevRibKeys.has(k)) {
          animMap.set(k, { startMs: now + staggerIdx * 420, durMs: 760, playSound: !!opts.playSound });
          staggerIdx++;
        }
      });
      nextS.forEach(w => {
        const k = `S:${w.from}->${w.to}`;
        if (!prevSinKeys.has(k)) {
          animMap.set(k, { startMs: now + staggerIdx * 360, durMs: 680, playSound: !!opts.playSound });
          staggerIdx++;
        }
      });
      this._pendingWireAnimKeys = animMap.size ? animMap : null;
      this.ribbons = nextR;
      this.looseSingles = nextS;
      this.currentPreset = 'guide_step';
    } else {
      return;
    }
    this.latch573 = 0x00;
    this.latch573WiredMask = 0x00;
    this._syncExpandedWires();
    this._rebuildWires3D();
    this._pendingWireAnimKeys = null;
    this._refreshVisualStates();
    this.onWiresChanged(this.wires, this.ribbons, { action: 'guide' });
  }

  setWireEditMode(enabled) {
    this.wireEditMode = !!enabled;
    if (!this.wireEditMode) {
      this.dragWireStartPin = null;
      this._dragStartedFromIdle = false;
      this.snapPinId = null;
      this.controls.enabled = true;
      if (this.snapRing) this.snapRing.visible = false;
    }
    this._refreshVisualStates();
    this.renderer.domElement.style.cursor = this.wireEditMode ? 'crosshair' : 'grab';
    return this.wireEditMode;
  }

  _pushWireHistory() {
    this._wireHistory.push({
      ribbons: this.ribbons.map(r => ({ ...r })),
      looseSingles: this.looseSingles.map(w => ({ ...w })),
      currentPreset: this.currentPreset,
    });
    if (this._wireHistory.length > 25) this._wireHistory.shift();
  }

  undoWire() {
    if (!this._wireHistory.length) return false;
    const prev = this._wireHistory.pop();
    this.ribbons = prev.ribbons;
    this.looseSingles = prev.looseSingles;
    this.currentPreset = prev.currentPreset || 'custom';
    this.selectedPin = null;
    this.dragWireStartPin = null;
    this.snapPinId = null;
    this._updateFlyWire(null);
    if (this.snapRing) this.snapRing.visible = false;
    this.sound.playWireSnap(false);
    this._syncExpandedWires();
    this._rebuildWires3D();
    this._refreshVisualStates();
    this.onWiresChanged(this.wires, this.ribbons, { action: 'undo' });
    return true;
  }

  _findNearestPin(worldPt, excludeId = null, maxDist = 0.85) {
    let bestId = null, bestD = maxDist;
    Object.values(this.anchors).forEach(pin => {
      if (pin.id === excludeId) return;
      const d = Math.hypot(pin.pos[0] - worldPt.x, pin.pos[2] - worldPt.z);
      if (d < bestD) { bestD = d; bestId = pin.id; }
    });
    return bestId;
  }

  _updateFlyWire(endPtWorld, snapped = false) {
    if (this.flyWireMesh) {
      this.scene.remove(this.flyWireMesh);
      if (this.flyWireMesh.geometry) this.flyWireMesh.geometry.dispose();
      this.flyWireMesh = null;
      this._needsRender = true;
    }
    if (!this.selectedPin || !endPtWorld) return;
    const a = this.anchors[this.selectedPin];
    if (!a) return;
    const p1 = new THREE.Vector3(a.pos[0], a.pos[1] + 0.14, a.pos[2]);
    const p2 = endPtWorld.clone();
    const dist = p1.distanceTo(p2);
    const archH = Math.min(2.6, 0.55 + dist * 0.16);
    const mid1 = p1.clone().lerp(p2, 0.30).add(new THREE.Vector3(0, archH, 0));
    const mid2 = p1.clone().lerp(p2, 0.70).add(new THREE.Vector3(0, archH, 0));
    const curve = new THREE.CatmullRomCurve3([p1, mid1, mid2, p2]);
    const geo = new THREE.TubeGeometry(curve, 24, snapped ? 0.068 : 0.056, 8, false);
    const mat = new THREE.MeshBasicMaterial({ color: snapped ? 0xf59e0b : 0x22d3ee, transparent: true, opacity: 0.92 });
    this.flyWireMesh = new THREE.Mesh(geo, mat);
    this.scene.add(this.flyWireMesh);
    this._needsRender = true;
  }

  _bindEvents() {
    const dom = this.renderer.domElement;
    let downPt = null;
    dom.addEventListener('contextmenu', e => {
      if (this.selectedPin || this.wireEditMode) {
        e.preventDefault();
        if (this.selectedPin) {
          this.selectedPin = null;
          this.dragWireStartPin = null;
          this.snapPinId = null;
          this.controls.enabled = true;
          this._updateFlyWire(null);
          if (this.snapRing) this.snapRing.visible = false;
          this.onPinSelect(null);
          this._refreshVisualStates();
        }
      }
    });
    dom.addEventListener('pointerdown', e => {
      downPt = { x: e.clientX, y: e.clientY };
      this._dragStartedFromIdle = false;
      // On touch devices keep OrbitControls enabled so single-finger drag always orbits; wire edit uses crisp two-tap selection!
      if (e.pointerType !== 'touch' && e.button === 0 && this.wireEditMode) {
        this._updatePointer(e);
        const hit = this._pickTarget();
        if (hit && hit.userData.pinId && !this.selectedPin) {
          // Support BOTH Drag-to-Wire (drag > 6px) AND Click-A -> Click-B inside wireEditMode!
          this.dragWireStartPin = hit.userData.pinId;
          this._dragStartedFromIdle = true;
          this.selectedPin = hit.userData.pinId;
          this.controls.enabled = false;
          this.onPinSelect(this.anchors[hit.userData.pinId] || { id: hit.userData.pinId });
          this._refreshVisualStates();
        }
      }
    });
    window.addEventListener('pointerup', e => {
      // Safety net: if user dragged a fly-wire off the canvas and released outside dom, restore OrbitControls
      if (this.dragWireStartPin && e.target !== dom) {
        this.dragWireStartPin = null;
        this._dragStartedFromIdle = false;
        this.selectedPin = null;
        this.snapPinId = null;
        this.controls.enabled = true;
        this._updateFlyWire(null);
        if (this.snapRing) this.snapRing.visible = false;
        this.onPinSelect(null);
        this._refreshVisualStates();
      }
    });
    dom.addEventListener('pointerleave', () => {
      this.hoveredPin = null;
      this.snapPinId = null;
      this.onPinHover(null, 0, 0);
      if (this.snapRing) this.snapRing.visible = false;
      if (!this.dragWireStartPin) this._updateFlyWire(null);
    });
    window.addEventListener('keydown', e => {
      if (e.key === 'Escape' && (this.selectedPin || this.dragWireStartPin)) {
        this.selectedPin = null;
        this.dragWireStartPin = null;
        this.snapPinId = null;
        this.controls.enabled = true;
        this._updateFlyWire(null);
        if (this.snapRing) this.snapRing.visible = false;
        this.onPinSelect(null);
        this._refreshVisualStates();
      }
    });
    dom.addEventListener('pointermove', e => {
      this._updatePointer(e);
      const hit = this._pickTarget();
      const hadWireHover = !!this.hoveredWireMesh;
      if (this.hoveredWireMesh && this.hoveredWireMesh !== hit) {
        if (this.hoveredWireMesh.material && this.hoveredWireMesh.material.emissive) {
          this.hoveredWireMesh.material.emissive.setHex(0x000000);
          this.hoveredWireMesh.material.emissiveIntensity = 0.0;
        }
        this.hoveredWireMesh = null;
      }

      if (this.selectedPin) {
        let targetPinId = (hit && hit.userData.pinId && hit.userData.pinId !== this.selectedPin) ? hit.userData.pinId : null;
        const pt = new THREE.Vector3();
        this.raycaster.setFromCamera(this.pointer, this.camera);
        const onPlane = this.raycaster.ray.intersectPlane(this.boardPlane, pt);
        if (!targetPinId && onPlane) {
          targetPinId = this._findNearestPin(pt, this.selectedPin, this.wireEditMode ? 0.95 : 0.65);
        }
        this.snapPinId = targetPinId;
        if (targetPinId && this.anchors[targetPinId]) {
          const hp = this.anchors[targetPinId];
          this._updateFlyWire(new THREE.Vector3(hp.pos[0], hp.pos[1] + 0.14, hp.pos[2]), true);
          if (this.snapRing) {
            this.snapRing.position.set(hp.pos[0], hp.pos[1] + 0.16, hp.pos[2]);
            this.snapRing.visible = true;
          }
          dom.style.cursor = 'crosshair';
          this.onPinHover(hp, e.clientX, e.clientY);
          return;
        } else {
          if (this.snapRing) this.snapRing.visible = false;
          if (onPlane) this._updateFlyWire(pt, false);
        }
      } else if (this.snapRing) {
        this.snapRing.visible = false;
      }

      if (hit && hit.userData.pinId) {
        const pid = hit.userData.pinId;
        this.hoveredPin = pid;
        dom.style.cursor = this.wireEditMode ? 'crosshair' : 'pointer';
        this.onPinHover(this.anchors[pid] || null, e.clientX, e.clientY);
      } else if (hit && hit.userData.keyIdx !== undefined) {
        this.hoveredPin = null;
        dom.style.cursor = 'pointer';
        this.onPinHover({ id: `KEY${hit.userData.keyIdx + 1}`, label: `点击按下/松开独立按键 K${hit.userData.keyIdx + 1}` }, e.clientX, e.clientY);
      } else if (hit && hit.userData.matPos) {
        const [mr, mc] = hit.userData.matPos;
        this.hoveredPin = null;
        dom.style.cursor = 'pointer';
        this.onPinHover({ id: `S${mr * 4 + mc + 1}`, label: `点击按下/松开 4×4 矩阵键 S${mr * 4 + mc + 1}` }, e.clientX, e.clientY);
      } else if (hit && hit.userData.actionType) {
        this.hoveredPin = null;
        dom.style.cursor = 'pointer';
        if (hit.userData.actionType === 'jumper' && hit.userData.jumperId) {
          const jid = hit.userData.jumperId;
          const jm = this.jumpers[jid] || { name: jid, desc: '' };
          const on = this.getJumperStates()[jid];
          this.onPinHover({
            id: `${jm.name} 短路帽`,
            label: on ? `已短接（${jm.desc}）· 单击拔除` : `已拔出断开 · 单击扣回或从左侧装配台拖入黄色短路帽`,
          }, e.clientX, e.clientY);
        } else {
          const mapLabel = {
            power: { id: '电源开关 ARM/51', label: this.powerOn ? '点击关闭开发板电源' : '点击开启电源 (冷启动)' },
            reset: { id: 'RSTK 复位键', label: '点击物理复位 CPU (PC=0x0000)' },
          };
          this.onPinHover(mapLabel[hit.userData.actionType], e.clientX, e.clientY);
        }
      } else if (hit && (hit.userData.wirePair || hit.userData.ribbonPair)) {
        this.hoveredPin = null;
        dom.style.cursor = 'pointer';
        this.hoveredWireMesh = hit;
        if (hit.material && hit.material.emissive) {
          hit.material.emissive.setHex(0xffffff);
          hit.material.emissiveIntensity = 0.42;
        }
        if (hit.userData.wirePair) {
          const [fa, fb] = hit.userData.wirePair;
          this.onPinHover({ id: `${fa}↔${fb}`, label: `3D 单根杜邦线：单击直接拔除`, isWireHover: true }, e.clientX, e.clientY);
        } else {
          const [ga, gb] = hit.userData.ribbonPair;
          this.onPinHover({ id: `${ga}══${gb}`, label: `3D 8P 扁平排线：单击直接拔除`, isWireHover: true }, e.clientX, e.clientY);
        }
      } else if (this.hoveredPin || hadWireHover) {
        this.hoveredPin = null;
        dom.style.cursor = this.wireEditMode ? 'crosshair' : 'grab';
        this.onPinHover(null, e.clientX, e.clientY);
      } else {
        dom.style.cursor = this.wireEditMode ? 'crosshair' : 'grab';
        if (this.selectedPin) this.onPinHover(null, e.clientX, e.clientY);
      }
    });
    dom.addEventListener('pointerup', e => {
      const wasDragPin = this.dragWireStartPin;
      const startedFromIdle = this._dragStartedFromIdle;
      this.dragWireStartPin = null;
      this._dragStartedFromIdle = false;
      this.controls.enabled = true;
      if (!downPt) return;
      const dist = Math.hypot(e.clientX - downPt.x, e.clientY - downPt.y);
      const isTouch = e.pointerType === 'touch';
      const tapLimit = isTouch ? 16 : 6;
      downPt = null;
      // Complete Drag-to-Wire drop onto target or magnetically snapped pin!
      if (wasDragPin && dist > tapLimit) {
        const dropTarget = this.snapPinId;
        this.selectedPin = null;
        this.snapPinId = null;
        this._updateFlyWire(null);
        if (this.snapRing) this.snapRing.visible = false;
        this.onPinSelect(null);
        if (dropTarget && dropTarget !== wasDragPin) {
          this.addOrToggleWire(wasDragPin, dropTarget);
        } else {
          this._refreshVisualStates();
        }
        return;
      }
      if (dist > tapLimit) return;
      // Short click on Pin A in wireEditMode: keep Pin A selected so user can click Pin B next!
      if (wasDragPin && startedFromIdle) {
        return;
      }
      this._updatePointer(e);
      const hit = this._pickTarget();
      if (!hit) {
        // On touch devices in wireEditMode, magnetically snap finger taps to the nearest pin within 1.25 units!
        if (isTouch && (this.wireEditMode || this.selectedPin)) {
          const pt = new THREE.Vector3();
          this.raycaster.setFromCamera(this.pointer, this.camera);
          if (this.raycaster.ray.intersectPlane(this.boardPlane, pt)) {
            const nearPin = this._findNearestPin(pt, null, 1.25);
            if (nearPin) {
              this._handlePinClick(nearPin);
              return;
            }
          }
        }
        if (this.selectedPin) {
          if (this.snapPinId && this.snapPinId !== this.selectedPin) {
            const sp = this.selectedPin, tp = this.snapPinId;
            this.selectedPin = null;
            this.snapPinId = null;
            this._updateFlyWire(null);
            if (this.snapRing) this.snapRing.visible = false;
            this.onPinSelect(null);
            this.addOrToggleWire(sp, tp);
            return;
          }
          this.selectedPin = null;
          this.snapPinId = null;
          this._updateFlyWire(null);
          if (this.snapRing) this.snapRing.visible = false;
          this.onPinSelect(null);
          this._refreshVisualStates();
        }
        return;
      }
      if (hit.userData.keyIdx !== undefined) {
        this.toggleKey(hit.userData.keyIdx);
        return;
      }
      if (hit.userData.matPos) {
        this.toggleMatrixKey(hit.userData.matPos[0], hit.userData.matPos[1]);
        return;
      }
      if (hit.userData.actionType === 'power') {
        this.togglePower();
        return;
      }
      if (hit.userData.actionType === 'reset') {
        this.triggerResetButton();
        return;
      }
      if (hit.userData.actionType === 'jumper' && hit.userData.jumperId) {
        this.toggleJumper(hit.userData.jumperId);
        return;
      }
      if (hit.userData.pinId) {
        this._handlePinClick(hit.userData.pinId);
        return;
      }
      if (hit.userData.wirePair) {
        const [fa, fb] = hit.userData.wirePair;
        this.removeLooseWire(fa, fb);
        return;
      }
      if (hit.userData.ribbonPair) {
        const [ga, gb] = hit.userData.ribbonPair;
        this.toggleRibbon(ga, gb);
      }
    });
    window.addEventListener('resize', () => this.resize());
  }

  _updatePointer(e) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  _pickTarget() {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const pinOrKeyHits = this.raycaster.intersectObjects(this.interactiveObjs, false);
    if (pinOrKeyHits.length) return pinOrKeyHits[0].object;
    const wireHits = this.raycaster.intersectObjects(this.wirePickMeshes, false);
    return wireHits.length ? wireHits[0].object : null;
  }

  _handlePinClick(pid) {
    if (!this.selectedPin) {
      this.selectedPin = pid;
      this.onPinSelect(this.anchors[pid] || { id: pid });
      this._refreshVisualStates();
      return;
    }
    if (this.selectedPin === pid) {
      this.selectedPin = null;
      this._updateFlyWire(null);
      this.onPinSelect(null);
      this._refreshVisualStates();
      return;
    }
    const startPin = this.selectedPin;
    this.selectedPin = null;
    this._updateFlyWire(null);
    this.addOrToggleWire(startPin, pid);
    this.onPinSelect(null);
  }

  _syncExpandedWires() {
    const expanded = [];
    this.ribbons.forEach(rb => {
      const a = RIBBON_GROUPS[rb.fromGroup] || [];
      const b = RIBBON_GROUPS[rb.toGroup] || [];
      for (let i = 0; i < Math.min(a.length, b.length); i++) {
        expanded.push({ from: a[i], to: b[i], isRibbon: true, ribbonLabel: `${rb.fromGroup}══${rb.toGroup}`, color: 0xf1f5f9 });
      }
    });
    this.looseSingles.forEach(w => expanded.push({ ...w, isRibbon: false }));
    this.wires = expanded;
  }

  toggleRibbon(gA, gB) {
    this._pushWireHistory();
    const idx = this.ribbons.findIndex(r => (r.fromGroup === gA && r.toGroup === gB) || (r.fromGroup === gB && r.toGroup === gA));
    const removed = idx >= 0;
    if (removed) this.ribbons.splice(idx, 1);
    else this.ribbons.push({ fromGroup: gA, toGroup: gB });
    this.sound.playWireSnap(!removed);
    this._syncExpandedWires();
    this._rebuildWires3D();
    this._refreshVisualStates();
    this.onWiresChanged(this.wires, this.ribbons, { action: removed ? 'remove' : 'add', isRibbon: true, from: gA, to: gB });
  }

  addOrToggleWire(a, b, colorHex = null) {
    this._pushWireHistory();
    const idx = this.looseSingles.findIndex(w => (w.from === a && w.to === b) || (w.from === b && w.to === a));
    const removed = idx >= 0;
    if (removed) this.looseSingles.splice(idx, 1);
    else this.looseSingles.push({ from: a, to: b, color: colorHex != null ? colorHex : WIRE_PALETTE[this.looseSingles.length % WIRE_PALETTE.length] });
    this.sound.playWireSnap(!removed);
    this._syncExpandedWires();
    this._rebuildWires3D();
    this._refreshVisualStates();
    this.onWiresChanged(this.wires, this.ribbons, { action: removed ? 'remove' : 'add', isRibbon: false, from: a, to: b });
  }

  removeLooseWire(fromPin, toPin) {
    const idx = this.looseSingles.findIndex(w => (w.from === fromPin && w.to === toPin) || (w.from === toPin && w.to === fromPin));
    if (idx >= 0) {
      this._pushWireHistory();
      this.looseSingles.splice(idx, 1);
      this.sound.playWireSnap(false);
      this._syncExpandedWires();
      this._rebuildWires3D();
      this._refreshVisualStates();
      this.onWiresChanged(this.wires, this.ribbons, { action: 'remove', isRibbon: false, from: fromPin, to: toPin });
    }
  }

  loadPreset(name, opts = {}) {
    if (!opts.silent && (this.ribbons.length || this.looseSingles.length)) this._pushWireHistory();
    if (this._calloutTimer) {
      clearTimeout(this._calloutTimer);
      this._calloutTimer = null;
    }
    this.currentPreset = name || 'default';
    const def = PRESET_DEFS[name] || PRESET_DEFS.default;
    this.ribbons = def.ribbons.map(r => ({ fromGroup: r[0], toGroup: r[1] }));
    this.looseSingles = def.singles.map((pr, i) => ({
      from: pr[0], to: pr[1], color: WIRE_PALETTE[i % WIRE_PALETTE.length]
    }));
    this.selectedPin = null;
    this.dragWireStartPin = null;
    this._dragStartedFromIdle = false;
    this.snapPinId = null;
    this.latch573 = 0x00;
    this.latch573WiredMask = 0x00;
    this._updateFlyWire(null);
    if (this.snapRing) this.snapRing.visible = false;
    this.onPinSelect(null);
    this._syncExpandedWires();
    if (opts.animate) {
      const animMap = new Map();
      let staggerIdx = 0;
      const now = performance.now();
      this.ribbons.forEach(r => {
        animMap.set(`R:${r.fromGroup}->${r.toGroup}`, { startMs: now + staggerIdx * 420, durMs: 760, playSound: !opts.silent });
        staggerIdx++;
      });
      this.looseSingles.forEach(w => {
        animMap.set(`S:${w.from}->${w.to}`, { startMs: now + staggerIdx * 360, durMs: 680, playSound: !opts.silent });
        staggerIdx++;
      });
      this._pendingWireAnimKeys = animMap.size ? animMap : null;
    }
    this._rebuildWires3D();
    this._pendingWireAnimKeys = null;
    if (opts.showCallouts && PRESET_CALLOUT_PINS[name]) {
      this.setGuideHighlightPins(PRESET_CALLOUT_PINS[name]);
      if (opts.calloutDurationMs) {
        this._calloutTimer = setTimeout(() => {
          this.setGuideHighlightPins([]);
          this._calloutTimer = null;
        }, opts.calloutDurationMs);
      }
    } else if (!opts.keepBeacons) {
      this.setGuideHighlightPins([]);
    }
    this._refreshVisualStates();
    if (!opts.silent) {
      this.onWiresChanged(this.wires, this.ribbons, { action: 'preset', preset: name });
    }
  }

  playPresetWiringDemo(name) {
    const preset = PRESET_DEFS[name] ? name : (this.currentPreset || 'default');
    if (['clock_basic', 'clock_3084', 'pwm_dc', 'stepper_p1'].includes(preset)) {
      this.setJ21Latch(true);
    }
    this.loadPreset('clear', { silent: true });
    this.loadPreset(preset, { animate: true, showCallouts: true });
    if (preset === 'clock_3084' || preset === 'clock_basic') {
      this.flyToCamera([0.2, 23.5, 14.2], [-0.4, 0.2, 0.2], 620);
    } else if (preset === 'pwm_dc') {
      this.flyToCamera([-2.4, 14.5, 16.5], [-2.4, 0.3, 3.2], 620);
    } else if (preset === 'stepper_p1') {
      this.flyToCamera([-5.8, 17.8, 12.2], [-6.4, 0.3, -1.0], 620);
    }
  }

  setAudioEnabled(enabled) {
    this.audioEnabled = !!enabled;
    this.sound.enabled = this.audioEnabled;
    if (!this.audioEnabled) this.sound.updateBuzzer(false);
    else this.sound.unlock();
    this._refreshVisualStates();
  }

  setSimulationRunning(running) {
    this.simRunning = !!running;
    if (!this.simRunning) {
      this.sound.updateBuzzer(false);
      this.onAudioStateChanged({ buzzActive: false, buzzFreqHz: 0, buzzMode: 'off', relayOn: this._prevRelayOn });
    }
  }

  getJumperStates() {
    return {
      J21: !!this.j21LatchEnabled,
      J15: !!this.j15DecoderEnabled,
      J_TXD: !!this.uartTxdCap,
      J_RXD: !!this.uartRxdCap,
    };
  }

  setJumperState(id, enabled, opts = {}) {
    const val = !!enabled;
    if (id === 'J21') this.j21LatchEnabled = val;
    else if (id === 'J15') this.j15DecoderEnabled = val;
    else if (id === 'J_TXD') this.uartTxdCap = val;
    else if (id === 'J_RXD') this.uartRxdCap = val;
    else return;

    if (!opts.silent) this.sound.playWireSnap(val);
    const cap = this.boardMeshes.jumperCaps[id];
    if (cap) {
      cap.visible = val;
      if (cap.userData.origX !== undefined) cap.position.x = cap.userData.origX;
      if (cap.userData.origY !== undefined) cap.position.y = cap.userData.origY;
    }
    this._refreshVisualStates();
    if (!opts.silent) {
      if (id === 'J21') this.onJ21Toggled(this.j21LatchEnabled);
      this.onJumpersChanged(this.getJumperStates(), { id, enabled: val });
      this.onWiresChanged(this.wires, this.ribbons, { action: val ? 'jumper_on' : 'jumper_off', isJumper: true, jumperId: id, from: id, to: val ? '短接导通' : '断开' });
    }
  }

  toggleJumper(id) {
    const cur = this.getJumperStates()[id];
    this.setJumperState(id, !cur);
  }

  setJ21Latch(enabled) {
    this.setJumperState('J21', enabled);
  }

  setLogicProbe(enabled) {
    this.logicProbeEnabled = !!enabled;
    this._refreshVisualStates();
    return this.logicProbeEnabled;
  }

  setPowerState(on, opts = {}) {
    const next = !!on;
    if (this.powerOn === next) return;
    this.powerOn = next;
    if (!opts.silent) this.sound.playPowerSwitchSnap(this.powerOn);
    if (!this.powerOn) this.sound.updateBuzzer(false);
    const cap = this.boardMeshes.pwrSwCap;
    if (cap) {
      const by = cap.userData.origY ?? 0.64;
      cap.position.y = this.powerOn ? by : by - 0.10;
    }
    const pwr = this.boardMeshes.pwrLed;
    if (pwr && pwr.material) {
      pwr.material.emissiveIntensity = this.powerOn ? 4.5 : 0.0;
    }
    if (this.pwrPointLight) this.pwrPointLight.intensity = this.powerOn ? 1.5 : 0.0;
    this._refreshVisualStates();
    if (!opts.silent) this.onPowerToggled(this.powerOn);
  }

  togglePower() {
    this.setPowerState(!this.powerOn, { silent: false });
  }

  resetAllInputs() {
    for (let i = 0; i < 8; i++) {
      this.pressedKeys[i] = false;
      const cap = this.boardMeshes.keys[i];
      if (cap) {
        cap.position.y = cap.userData.origY ?? 0.33;
        if (cap.material) {
          cap.material.emissive.setHex(0x000000);
          cap.material.emissiveIntensity = 0.0;
        }
      }
    }
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        this.pressedMat[r][c] = false;
        const mcap = (this.boardMeshes.matCaps[r] || [])[c];
        if (mcap) {
          mcap.position.y = mcap.userData.origY ?? 0.32;
          if (mcap.material) mcap.material.emissiveIntensity = 0.0;
        }
      }
    }
    this.latch573 = 0x00;
    this.latch573WiredMask = 0x00;
    this.stepperPhaseIdx = -1;
    this.stepperSteps = 0;
    this.stepperAngleDeg = 0;
    if (this.boardMeshes.stepperRotor) this.boardMeshes.stepperRotor.rotation.y = 0;
    return this.computeExtPins();
  }

  triggerResetButton() {
    this.sound.playTactileClick(true);
    const cap = this.boardMeshes.rstkCap;
    if (cap) {
      const by = cap.userData.origY ?? 0.32;
      cap.position.y = by - 0.08;
      this._needsRender = true;
      setTimeout(() => { if (cap) { cap.position.y = by; this._needsRender = true; } }, 160);
    }
    this.onResetClicked();
  }

  setKeyPressed(idx, down) {
    const next = !!down;
    if (idx < 0 || idx >= 8 || this.pressedKeys[idx] === next) return;
    this.pressedKeys[idx] = next;
    this.sound.playTactileClick(next);
    const cap = this.boardMeshes.keys[idx];
    if (cap) {
      const base = cap.userData.origY ?? 0.33;
      cap.position.y = next ? base - 0.08 : base;
      if (cap.material) {
        cap.material.emissive.setHex(next ? 0x3b82f6 : 0x000000);
        cap.material.emissiveIntensity = next ? 2.4 : 0.0;
      }
    }
    this._needsRender = true;
    this.onButtonToggled(idx, next, this.computeExtPins());
  }

  toggleKey(idx) {
    this.pressedKeys[idx] = !this.pressedKeys[idx];
    this.sound.playTactileClick(this.pressedKeys[idx]);
    const cap = this.boardMeshes.keys[idx];
    if (cap) {
      const base = cap.userData.origY ?? 0.33;
      cap.position.y = this.pressedKeys[idx] ? base - 0.08 : base;
      if (cap.material) {
        cap.material.emissive.setHex(this.pressedKeys[idx] ? 0x3b82f6 : 0x000000);
        cap.material.emissiveIntensity = this.pressedKeys[idx] ? 2.4 : 0.0;
      }
    }
    this._needsRender = true;
    this.onButtonToggled(idx, this.pressedKeys[idx], this.computeExtPins());
  }

  toggleMatrixKey(r, c) {
    const nextState = !this.pressedMat[r][c];
    // Single-key radio release: clear other latched matrix keys so clicking S1->S6->S16 never sticks
    for (let rr = 0; rr < 4; rr++) {
      for (let cc = 0; cc < 4; cc++) {
        if ((rr !== r || cc !== c) && this.pressedMat[rr][cc]) {
          this.pressedMat[rr][cc] = false;
          const ocap = (this.boardMeshes.matCaps[rr] || [])[cc];
          if (ocap) {
            ocap.position.y = ocap.userData.origY ?? 0.32;
            if (ocap.material) ocap.material.emissiveIntensity = 0.0;
          }
        }
      }
    }
    this.pressedMat[r][c] = nextState;
    this.sound.playTactileClick(nextState);
    const cap = (this.boardMeshes.matCaps[r] || [])[c];
    if (cap) {
      const base = cap.userData.origY ?? 0.32;
      cap.position.y = nextState ? base - 0.08 : base;
      if (cap.material) {
        cap.material.emissiveIntensity = nextState ? 2.4 : 0.0;
      }
    }
    this._needsRender = true;
    this.onMatrixToggled(r, c, nextState, this.computeExtPins());
  }

  computeExtPins() {
    // Only true grounded switches (K1~K8 -> GND) pull pins unconditionally LOW!
    // 4x4 Matrix Keypad (S1~S16) uses true passive row-column crossbar switches via computeCrossbars()!
    const ext = { 0: 0xFF, 1: 0xFF, 2: 0xFF, 3: 0xFF };
    const groundPeer = srcPinId => {
      this.wires.forEach(w => {
        const peer = w.from === srcPinId ? w.to : (w.to === srcPinId ? w.from : null);
        if (!peer) return;
        const m = /^P([0-3])\.([0-7])$/.exec(peer);
        if (m) ext[Number(m[1])] &= (~(1 << Number(m[2]))) & 0xFF;
      });
    };
    this.pressedKeys.forEach((down, idx) => {
      if (down) groundPeer(`KEY${idx + 1}`);
    });
    return ext;
  }

  computeCrossbars() {
    // Real passive crossbar model: pressing S(r,c) electrically shorts MAT_r <-> MAT_{4+c} (NO direct GND!)
    const links = [];
    const resolveMcuPins = srcPinId => {
      const out = [];
      this.wires.forEach(w => {
        const peer = w.from === srcPinId ? w.to : (w.to === srcPinId ? w.from : null);
        if (!peer) return;
        const m = /^P([0-3])\.([0-7])$/.exec(peer);
        if (m) out.push([Number(m[1]), Number(m[2])]);
      });
      return out;
    };
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        if (!this.pressedMat[r][c]) continue;
        const rowPins = resolveMcuPins(`MAT_${r}`);
        const colPins = resolveMcuPins(`MAT_${4 + c}`);
        rowPins.forEach(([pA, bA]) => {
          colPins.forEach(([pB, bB]) => {
            if (pA !== pB || bA !== bB) links.push({ pA, bA, pB, bB });
          });
        });
      }
    }
    return links;
  }

  computeUartLinkState() {
    const hasPair = (a, b) => this.wires.some(w => (w.from === a && w.to === b) || (w.from === b && w.to === a));
    const txCross = hasPair('P3.1', 'UART_RX');
    const rxCross = hasPair('P3.0', 'UART_TX');
    const badStraight = hasPair('P3.1', 'UART_TX') || hasPair('P3.0', 'UART_RX');
    // Real EM3 board routes P3.0/P3.1 via onboard J-TXD/J-RXD shorting caps (or explicit cross wires)
    return {
      txLinked: (this.uartTxdCap || txCross) && !badStraight,
      rxLinked: (this.uartRxdCap || rxCross) && !badStraight,
      badStraight,
    };
  }

  _rebuildWires3D() {
    while (this.wireGroup.children.length) {
      const c = this.wireGroup.children.pop();
      if (c.geometry) c.geometry.dispose();
    }
    while (this.wireSparkGroup && this.wireSparkGroup.children.length) {
      const sp = this.wireSparkGroup.children.pop();
      if (sp.geometry) sp.geometry.dispose();
      if (sp.material) sp.material.dispose();
    }
    this._wireAnims = [];
    this.wirePickMeshes = [];
    this.hoveredWireMesh = null;

    const animMap = this._pendingWireAnimKeys;
    const plugMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.40 });
    const slotMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.70 });

    // Lifelike 8-strand parallel white cylindrical cables with wire #0 red-striped edge
    this.ribbons.forEach((rb, rIdx) => {
      const aPins = RIBBON_GROUPS[rb.fromGroup] || [];
      const bPins = RIBBON_GROUPS[rb.toGroup] || [];
      if (aPins.length < 8 || bPins.length < 8) return;
      const aMid = this._midAnchor(aPins), bMid = this._midAnchor(bPins);
      if (!aMid || !bMid) return;

      const a0 = this.anchors[aPins[0]].pos, a7 = this.anchors[aPins[7]].pos;
      const b0 = this.anchors[bPins[0]].pos, b7 = this.anchors[bPins[7]].pos;
      const pA0 = new THREE.Vector3(a0[0], a0[1] + 0.14, a0[2]);
      const pA7 = new THREE.Vector3(a7[0], a7[1] + 0.14, a7[2]);
      const pB0 = new THREE.Vector3(b0[0], b0[1] + 0.14, b0[2]);
      const pB7 = new THREE.Vector3(b7[0], b7[1] + 0.14, b7[2]);

      const dist = pA0.distanceTo(pB0);
      const archH = Math.min(3.1, 1.15 + dist * 0.14 + rIdx * 0.52);
      const lateralBias = rb.fromGroup === 'JP10' ? 0.95 : (rb.fromGroup === 'JP8' ? -0.95 : 0.0);
      const midLiftA = new THREE.Vector3(lateralBias, archH, 0);
      const midLiftB = new THREE.Vector3(lateralBias * 0.45, archH, 0);

      const ribAnim = animMap ? animMap.get(`R:${rb.fromGroup}->${rb.toGroup}`) : null;
      const animGeos = [];
      let midCurve = null;

      for (let s = 0; s < 8; s++) {
        const sA = this.anchors[aPins[s]].pos;
        const sB = this.anchors[bPins[s]].pos;
        const vA = new THREE.Vector3(sA[0], sA[1] + 0.16, sA[2]);
        const vB = new THREE.Vector3(sB[0], sB[1] + 0.16, sB[2]);
        const curve = new THREE.CatmullRomCurve3([
          vA,
          vA.clone().lerp(vB, 0.27).add(midLiftA),
          vA.clone().lerp(vB, 0.73).add(midLiftB),
          vB,
        ]);
        if (s === 4) midCurve = curve;
        const tubeGeo = new THREE.TubeGeometry(curve, 22, 0.036, 6, false);
        if (ribAnim && tubeGeo.index) {
          tubeGeo.setDrawRange(0, 0);
          animGeos.push({ geo: tubeGeo, total: tubeGeo.index.count });
        }
        const strandMat = new THREE.MeshStandardMaterial({
          color: s === 0 ? 0xef4444 : 0xf1f5f9,
          roughness: 0.36,
        });
        const strand = new THREE.Mesh(tubeGeo, strandMat);
        strand.castShadow = true;
        strand.userData.ribbonPair = [rb.fromGroup, rb.toGroup];
        this.wirePickMeshes.push(strand);
        this.wireGroup.add(strand);
      }

      const endPlugs = [];
      [ [pA0, pA7, aMid], [pB0, pB7, bMid] ].forEach(([e0, e7, m], endIdx) => {
        const horiz = Math.abs(e0.x - e7.x) > Math.abs(e0.z - e7.z);
        const pGeo = horiz ? new THREE.BoxGeometry(2.34, 0.30, 0.40) : new THREE.BoxGeometry(0.40, 0.30, 2.34);
        const plug = new THREE.Mesh(pGeo, plugMat);
        plug.position.set(m.x, m.y, m.z);
        plug.userData.ribbonPair = [rb.fromGroup, rb.toGroup];
        if (ribAnim && endIdx === 1) plug.visible = false;
        this.wirePickMeshes.push(plug);
        this.wireGroup.add(plug);

        const sGeo = horiz ? new THREE.BoxGeometry(2.26, 0.04, 0.14) : new THREE.BoxGeometry(0.14, 0.04, 2.26);
        const keySlot = new THREE.Mesh(sGeo, slotMat);
        keySlot.position.set(m.x, m.y + 0.15, m.z);
        if (ribAnim && endIdx === 1) keySlot.visible = false;
        this.wireGroup.add(keySlot);
        if (endIdx === 1) endPlugs.push(plug, keySlot);
      });

      if (ribAnim && animGeos.length && midCurve) {
        const spark = new THREE.Mesh(
          new THREE.SphereGeometry(0.20, 14, 14),
          new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.95 })
        );
        spark.visible = false;
        this.wireSparkGroup.add(spark);
        this._wireAnims.push({
          startMs: ribAnim.startMs,
          durMs: ribAnim.durMs,
          playSound: ribAnim.playSound,
          geos: animGeos,
          curve: midCurve,
          spark,
          revealObjs: endPlugs,
          done: false,
        });
      }
    });

    const dupGeo = new THREE.BoxGeometry(0.15, 0.26, 0.15);
    const dupMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.65 });
    this.looseSingles.forEach((w, idx) => {
      const a = this.anchors[w.from], b = this.anchors[w.to];
      if (!a || !b) return;
      const p1 = new THREE.Vector3(a.pos[0], a.pos[1] + 0.15, a.pos[2]);
      const p2 = new THREE.Vector3(b.pos[0], b.pos[1] + 0.15, b.pos[2]);
      const dist = p1.distanceTo(p2);
      const archH = Math.min(2.3, 0.50 + dist * 0.14 + (idx % 4) * 0.10);
      const mid1 = p1.clone().lerp(p2, 0.28).add(new THREE.Vector3(0, archH, 0));
      const mid2 = p1.clone().lerp(p2, 0.72).add(new THREE.Vector3(0, archH, 0));
      const curve = new THREE.CatmullRomCurve3([p1, mid1, mid2, p2]);
      const isBuzz = w.from === 'BUZZ_IN' || w.to === 'BUZZ_IN';
      const isMotorLead = isBuzz || w.from === 'DCM_IN' || w.to === 'DCM_IN';
      const tubeRadius = isMotorLead ? 0.068 : 0.056;
      const tubeGeo = new THREE.TubeGeometry(curve, 24, tubeRadius, 8, false);
      const sinAnim = animMap ? animMap.get(`S:${w.from}->${w.to}`) : null;
      if (sinAnim && tubeGeo.index) tubeGeo.setDrawRange(0, 0);
      const wireColor = isBuzz ? 0xff6b00 : w.color;
      const tubeMat = new THREE.MeshStandardMaterial({ color: wireColor, roughness: 0.34 });
      const tube = new THREE.Mesh(tubeGeo, tubeMat);
      tube.castShadow = true;
      tube.userData.wirePair = [w.from, w.to];
      this.wirePickMeshes.push(tube);
      this.wireGroup.add(tube);

      const caps = [p1, p2].map((pt, endIdx) => {
        const cap = new THREE.Mesh(dupGeo, dupMat);
        cap.position.set(pt.x, pt.y - 0.14, pt.z);
        if (sinAnim && endIdx === 1) cap.visible = false;
        this.wireGroup.add(cap);
        return cap;
      });

      if (sinAnim && tubeGeo.index) {
        const spark = new THREE.Mesh(
          new THREE.SphereGeometry(0.16, 14, 14),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.95 })
        );
        spark.visible = false;
        this.wireSparkGroup.add(spark);
        this._wireAnims.push({
          startMs: sinAnim.startMs,
          durMs: sinAnim.durMs,
          playSound: sinAnim.playSound,
          geos: [{ geo: tubeGeo, total: tubeGeo.index.count }],
          curve,
          spark,
          revealObjs: [caps[1]],
          done: false,
        });
      }
    });
  }

  _midAnchor(pinIds) {
    const a = this.anchors[pinIds[0]], b = this.anchors[pinIds[pinIds.length - 1]];
    if (!a || !b) return null;
    return new THREE.Vector3((a.pos[0] + b.pos[0]) * 0.5, (a.pos[1] + b.pos[1]) * 0.5, (a.pos[2] + b.pos[2]) * 0.5);
  }

  _resolveMcuSourcesForTarget(targetPinId) {
    const out = [];
    this.wires.forEach(w => {
      const peer = w.from === targetPinId ? w.to : (w.to === targetPinId ? w.from : null);
      if (peer && /^P[0-3]\.[0-7]$/.test(peer)) out.push(peer);
    });
    return out;
  }

  _evalPinAtFrame(targetPinId, pinBytes) {
    const srcs = this._resolveMcuSourcesForTarget(targetPinId);
    if (!srcs.length) return { wired: false, level: null };
    let val = 1;
    srcs.forEach(sp => {
      const m = /^P([0-3])\.([0-7])$/.exec(sp);
      val &= ((Number(pinBytes['P' + m[1]] ?? 0xFF) >> Number(m[2])) & 1);
    });
    return { wired: true, level: val };
  }

  triggerColdStart() {
    if (!this.powerOn) return;
    const pwr = this.boardMeshes.pwrLed;
    if (pwr && pwr.material) {
      pwr.material.emissiveIntensity = 0.0;
      if (this.pwrPointLight) this.pwrPointLight.intensity = 0.0;
      setTimeout(() => {
        if (pwr.material && this.powerOn) {
          pwr.material.emissive.setHex(0x38bdf8);
          pwr.material.emissiveIntensity = 6.2;
          if (this.pwrPointLight) this.pwrPointLight.intensity = 2.1;
        }
      }, 140);
      setTimeout(() => {
        if (pwr.material && this.powerOn) {
          pwr.material.emissive.setHex(0x1f94ff);
          pwr.material.emissiveIntensity = 4.5;
          if (this.pwrPointLight) this.pwrPointLight.intensity = 1.5;
        }
      }, 420);
    }
  }

  applyDebugSnapshot(dbg, frameIdx = null) {
    this.lastDbg = dbg;
    if (!dbg) {
      this.latch573 = 0x00;
      this.latch573WiredMask = 0x00;
    }
    this._refreshVisualStates(frameIdx);
  }

  _refreshVisualStates(frameIdx = null) {
    const poweredDbg = this.powerOn ? this.lastDbg : null;
    const dbg = poweredDbg;
    if (!this.powerOn) {
      this.latch573 = 0x00;
      this.latch573WiredMask = 0x00;
    }
    const wave = dbg ? (dbg.wave || []) : [];
    const liveWave = dbg ? ((dbg.tick_wave && dbg.tick_wave.length) ? dbg.tick_wave : wave) : [];
    let pinBytes = dbg ? (dbg.pins || dbg.sfrs || { P0: 0xFF, P1: 0xFF, P2: 0xFF, P3: 0xFF }) : { P0: 0xFF, P1: 0xFF, P2: 0xFF, P3: 0xFF };
    if (frameIdx !== null && wave[frameIdx]) {
      const f = wave[frameIdx];
      pinBytes = { P0: f.p0, P1: f.p1, P2: f.p2, P3: f.p3 };
    }

    const sampleList = (frameIdx === null && liveWave.length > 1)
      ? liveWave.map(f => ({ P0: f.p0, P1: f.p1, P2: f.p2, P3: f.p3 }))
      : [pinBytes];
    const sampleN = Math.max(1, sampleList.length);

    // 1. Pin hotspot colors & Wire Edit Mode / Logic Probe prominence
    const editScale = (this.wireEditMode || this.logicProbeEnabled) ? 1.38 : 1.0;
    const probePulse = (pid) => {
      if (!this.logicProbeEnabled || !sampleList.length) return null;
      const m = /^P([0-3])\.([0-7])$/.exec(pid);
      if (!m) return null;
      let highs = 0;
      const pKey = 'P' + m[1], bIdx = Number(m[2]);
      sampleList.forEach(pb => { if ((Number(pb[pKey] ?? 0xFF) >> bIdx) & 1) highs++; });
      if (highs > 0 && highs < sampleList.length) return 'pulse';
      return highs > 0 ? 'high' : 'low';
    };
    Object.entries(this.pinMeshes).forEach(([pid, mesh]) => {
      if (this.selectedPin === pid) {
        mesh.material.color.setHex(0xf59e0b);
        mesh.material.emissive.setHex(0xf59e0b);
        mesh.material.emissiveIntensity = 2.8;
        mesh.scale.setScalar(1.75);
      } else if (!this.powerOn) {
        mesh.material.color.setHex(0x64748b);
        mesh.material.emissive.setHex(0x000000);
        mesh.material.emissiveIntensity = 0.0;
        mesh.scale.setScalar(0.95 * editScale);
      } else if (/^P[0-3]\.[0-7]$/.test(pid)) {
        const st = probePulse(pid);
        if (st) {
          const col = st === 'pulse' ? 0xc084fc : (st === 'high' ? 0xff3b4e : 0x38bdf8);
          mesh.material.color.setHex(col);
          mesh.material.emissive.setHex(col);
          mesh.material.emissiveIntensity = st === 'pulse' ? 2.4 : 1.6;
          mesh.scale.setScalar(1.45);
        } else {
          const m = /^P([0-3])\.([0-7])$/.exec(pid);
          const bit = (Number(pinBytes['P' + m[1]] ?? 0xFF) >> Number(m[2])) & 1;
          mesh.material.color.setHex(bit ? 0x22c55e : 0x64748b);
          mesh.material.emissive.setHex(bit ? 0x15803d : (this.wireEditMode ? 0x0e7490 : 0x000000));
          mesh.material.emissiveIntensity = bit ? 0.72 : (this.wireEditMode ? 0.45 : 0.0);
          mesh.scale.setScalar(editScale);
        }
      } else {
        mesh.material.color.setHex(0xfacc15);
        mesh.material.emissive.setHex(this.wireEditMode ? 0xb45309 : 0x000000);
        mesh.material.emissiveIntensity = this.wireEditMode ? 0.55 : 0.0;
        mesh.scale.setScalar(editScale);
      }
    });

    // Optional Logic Probe live wire coloring
    if (this.wirePickMeshes && this.wirePickMeshes.length) {
      this.wirePickMeshes.forEach(wm => {
        if (!wm.userData.wirePair || wm === this.hoveredWireMesh) return;
        if (!this.logicProbeEnabled || !this.powerOn) {
          if (wm.material && wm.material.emissive) {
            wm.material.emissive.setHex(0x000000);
            wm.material.emissiveIntensity = 0.0;
          }
          return;
        }
        const [fa, fb] = wm.userData.wirePair;
        const mcuPin = /^P[0-3]\.[0-7]$/.test(fa) ? fa : (/^P[0-3]\.[0-7]$/.test(fb) ? fb : null);
        const st = mcuPin ? probePulse(mcuPin) : null;
        if (st && wm.material && wm.material.emissive) {
          const col = st === 'pulse' ? 0xc084fc : (st === 'high' ? 0xff3b4e : 0x38bdf8);
          wm.material.emissive.setHex(col);
          wm.material.emissiveIntensity = st === 'pulse' ? 1.15 : 0.72;
        }
      });
    }

    // Real U13 (74HC573) 8-bit Latch Evaluation per sample:
    // LE=1 (J21 shorted): transparent pass-through from J12 -> Q; LE=0 (J21 open): holds previous Q!
    const evalJ12LatchedByte = (pb) => {
      if (this.j21LatchEnabled) {
        let q = 0, wmask = 0;
        for (let i = 0; i < 8; i++) {
          const sig = this._evalPinAtFrame(`J12.${i}`, pb);
          if (sig.wired) {
            wmask |= (1 << i);
            if (sig.level === 1) q |= (1 << i);
          }
        }
        this.latch573 = q;
        this.latch573WiredMask = wmask;
      }
      return { q: this.latch573, wmask: this.latch573WiredMask };
    };

    // 2. 8x LEDs D11..D18 via J12 -> U13 (74HC573) + Duty-Cycle Dynamic 7-Segment (ZERO ghosting!)
    const ledHits = new Array(8).fill(0);
    const digitSelectHits = new Array(8).fill(0);
    const digitSegHits = Array.from({ length: 8 }, () => new Array(8).fill(0));
    const segNames = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'DP'];
    const anyJ16Wired = [0,1,2,3,4,5,6,7].some(d => this._resolveMcuSourcesForTarget(`J16.${d}`).length > 0);
    const anyJ6Wired = ['J6_A', 'J6_B', 'J6_C'].some(j => this._resolveMcuSourcesForTarget(j).length > 0);

    if (dbg) {
      sampleList.forEach(pb => {
        const { q, wmask } = evalJ12LatchedByte(pb);
        for (let i = 0; i < 8; i++) {
          if (!((wmask >> i) & 1)) continue;
          const bit = (q >> i) & 1;
          if (this.ledHighActive ? bit === 1 : bit === 0) ledHits[i]++;
        }
        if (wmask !== 0) {
          const activeDigits = [];
          if (anyJ16Wired) {
            for (let d = 0; d < 8; d++) {
              const sd = this._evalPinAtFrame(`J16.${d}`, pb);
              if (sd.wired && sd.level === 0) activeDigits.push(d);
            }
          } else if (anyJ6Wired && this.j15DecoderEnabled) {
            const sA = this._evalPinAtFrame('J6_A', pb);
            const sB = this._evalPinAtFrame('J6_B', pb);
            const sC = this._evalPinAtFrame('J6_C', pb);
            const sel = ((sC.wired ? sC.level : 0) << 2) | ((sB.wired ? sB.level : 0) << 1) | (sA.wired ? sA.level : 0);
            activeDigits.push(sel);
          }
          activeDigits.forEach(dIdx => {
            digitSelectHits[dIdx]++;
            for (let si = 0; si < 8; si++) {
              if (((wmask >> si) & 1) && ((q >> si) & 1)) digitSegHits[dIdx][si]++;
            }
          });
        }
      });
    }

    for (let i = 0; i < 8; i++) {
      const dome = this.boardMeshes.leds[i];
      const halo = this.boardMeshes.ledHalos[i];
      if (!dome || !dome.material) continue;
      const litFrac = ledHits[i] / sampleN;
      const lit = ledHits[i] > 0;
      dome.material.emissive.setHex(lit ? 0xff2222 : 0x000000);
      dome.material.emissiveIntensity = lit ? (2.4 + 3.2 * litFrac) : 0.0;
      dome.material.color.setHex(lit ? 0xff6b6b : 0x524b42);
      if (halo && halo.material) {
        halo.material.opacity = lit ? (0.30 + 0.32 * litFrac) : 0.0;
      }
    }

    // 3. Static Common-Anode CL5611BH via JP3 (dark charcoal unlit segments for sharp contrast)
    segNames.forEach((sn, idx) => {
      const m = this.boardMeshes.statSegs[sn];
      if (!m || !m.material) return;
      let litHits = 0;
      if (dbg && this._resolveMcuSourcesForTarget(`JP3.${idx}`).length > 0) {
        sampleList.forEach(pb => {
          const sig = this._evalPinAtFrame(`JP3.${idx}`, pb);
          if (sig.wired && sig.level === 0) litHits++;
        });
      }
      const litFrac = litHits / sampleN;
      const lit = litFrac >= 0.40;
      m.material.emissive.setHex(lit ? 0xff1e1e : 0x000000);
      m.material.emissiveIntensity = lit ? (1.6 + 2.5 * litFrac) : 0.0;
      m.material.color.setHex(lit ? 0xff5555 : 0x2a313c);
    });

    // 4. Apply 8-Digit Dynamic 7-Segment (2x3641AS Common-Cathode) with Duty-Cycle Anti-Ghosting!
    for (let d = 0; d < 8; d++) {
      const selN = digitSelectHits[d];
      segNames.forEach((sn, si) => {
        const m = (this.boardMeshes.dynSegs[d] || {})[sn];
        if (!m || !m.material) return;
        const duty = selN > 0 ? (digitSegHits[d][si] / selN) : 0;
        // Suppress <25% transition glitches during bit-by-bit 74LS138 switching while preserving full brightness on real digits
        const lit = duty >= 0.25;
        m.material.emissive.setHex(lit ? 0xff1e1e : 0x000000);
        m.material.emissiveIntensity = lit ? (1.6 + 2.4 * duty) : 0.0;
        m.material.color.setHex(lit ? 0xff5555 : 0x2a313c);
      });
    }

    // 4b. 8x8 Dual-Color Dot Matrix (Anti-Ghosting Dual-Channel Scan:
    //     Red Column-Scan: exactly 1 col low (C=0), R=1 lights RED on that column;
    //     Green Row-Scan:  exactly 1 row low (R=0), C=1 lights GREEN on that row;
    //     Both in same persistence window -> YELLOW!)
    const anyRowWired = [0,1,2,3,4,5,6,7].some(r => this._resolveMcuSourcesForTarget(`DM_R${r}`).length > 0);
    const anyColWired = [0,1,2,3,4,5,6,7].some(c => this._resolveMcuSourcesForTarget(`DM_C${c}`).length > 0);
    const redMat = Array.from({ length: 8 }, () => new Array(8).fill(0));
    const grnMat = Array.from({ length: 8 }, () => new Array(8).fill(0));
    if (dbg && (anyRowWired || anyColWired)) {
      sampleList.forEach(pb => {
        const rLv = new Array(8), cLv = new Array(8);
        let rZeros = 0, cZeros = 0;
        for (let i = 0; i < 8; i++) {
          const sr = this._evalPinAtFrame(`DM_R${i}`, pb);
          const sc = this._evalPinAtFrame(`DM_C${i}`, pb);
          rLv[i] = sr.wired ? sr.level : null;
          cLv[i] = sc.wired ? sc.level : null;
          if (rLv[i] === 0) rZeros++;
          if (cLv[i] === 0) cZeros++;
        }
        if (anyRowWired && anyColWired) {
          const isGreenRowScan = (rZeros === 1 && cZeros !== 1);
          const isRedColScan = !isGreenRowScan;
          for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
              if (rLv[r] === null || cLv[c] === null) continue;
              if (isRedColScan && rLv[r] === 1 && cLv[c] === 0) redMat[r][c]++;
              else if (isGreenRowScan && rLv[r] === 0 && cLv[c] === 1) grnMat[r][c]++;
            }
          }
        } else if (anyRowWired) {
          for (let r = 0; r < 8; r++) if (rLv[r] === 1) for (let c = 0; c < 8; c++) redMat[r][c]++;
        } else if (anyColWired) {
          for (let c = 0; c < 8; c++) if (cLv[c] === 1) for (let r = 0; r < 8; r++) grnMat[r][c]++;
        }
      });
    }
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const dm = (this.boardMeshes.dots[r] || [])[c];
        if (!dm || !dm.material) continue;
        const redHits = redMat[r][c], grnHits = grnMat[r][c];
        if (redHits > 0 && grnHits > 0) {
          const frac = Math.min(1, (redHits + grnHits) / sampleN);
          dm.material.color.setHex(0xfde047);
          dm.material.emissive.setHex(0xeab308);
          dm.material.emissiveIntensity = 2.5 + 2.6 * frac;
        } else if (redHits > 0) {
          const frac = redHits / sampleN;
          dm.material.color.setHex(0xff5555);
          dm.material.emissive.setHex(0xff1e1e);
          dm.material.emissiveIntensity = 2.4 + 2.8 * frac;
        } else if (grnHits > 0) {
          const frac = grnHits / sampleN;
          dm.material.color.setHex(0x4ade80);
          dm.material.emissive.setHex(0x16a34a);
          dm.material.emissiveIntensity = 2.4 + 2.8 * frac;
        } else {
          dm.material.color.setHex(0x363e4a);
          dm.material.emissive.setHex(0x000000);
          dm.material.emissiveIntensity = 0.0;
        }
      }
    }

    // 5. Real 1:1 Buzzer Acoustic Physics (J8 via PNP Q2 = 2TY):
    // Tracks real s51 PWM toggle frequency for musical notes OR resonant 2350 Hz active-buzzer tone!
    const bSig = this._evalPinAtFrame('BUZZ_IN', pinBytes);
    let bFlips = 0, bLowHits = 0;
    if (dbg && bSig.wired && liveWave.length > 1) {
      const bSrcs = this._resolveMcuSourcesForTarget('BUZZ_IN');
      const bBits = liveWave.map(f => {
        let v = 1;
        bSrcs.forEach(mp => {
          const m = /^P([0-3])\.([0-7])$/.exec(mp);
          v &= ((f['p' + m[1]] >> Number(m[2])) & 1);
        });
        return v;
      });
      for (let i = 0; i < bBits.length; i++) {
        if (bBits[i] === 0) bLowHits++;
        if (i > 0 && bBits[i] !== bBits[i - 1]) bFlips++;
      }
    } else if (dbg && bSig.wired && bSig.level === 0) {
      bLowHits = 1;
    }

    const dtSpanSec = (liveWave.length > 1)
      ? Math.max(0.001, (Number(liveWave[liveWave.length - 1].t_ms || 0) - Number(liveWave[0].t_ms || 0)) / 1000.0)
      : 0.025;
    let freqHz = 0;
    let mode = 'off';
    if (dbg && bSig.wired && (frameIdx !== null ? bSig.level === 0 : (bLowHits > 0 || bFlips > 0))) {
      if (frameIdx === null && bFlips >= 2) {
        freqHz = Math.max(140, Math.min(3600, Math.round(bFlips / (2.0 * dtSpanSec))));
        mode = 'pwm';
      } else {
        freqHz = 2350;
        mode = 'active';
      }
    }
    this.buzzActive = mode !== 'off';
    this.buzzFreqHz = freqHz;
    this.buzzMode = mode;

    if (this.boardMeshes.buzz && this.boardMeshes.buzz.material) {
      this.boardMeshes.buzz.material.emissive.setHex(this.buzzActive ? 0xf59e0b : 0x000000);
      this.boardMeshes.buzz.material.emissiveIntensity = this.buzzActive ? 1.8 : 0.0;
    }
    const shouldSound = this.buzzActive && this.powerOn && this.audioEnabled && (this.simRunning || frameIdx !== null);
    const dutyGain = mode === 'pwm' ? 0.9 : Math.max(0.35, bLowHits / Math.max(1, liveWave.length));
    this.sound.updateBuzzer(shouldSound, freqHz, dutyGain);

    // 6. Relay indicator LED DK + Real Electromechanical Click-Clack Sound (J2 via Q1: LOW=0 energized)
    const rSig = this._evalPinAtFrame('RELAY_IN', pinBytes);
    const relayOn = !!(dbg && rSig.wired && rSig.level === 0);
    if (relayOn !== this._prevRelayOn) {
      if (this.powerOn && dbg) this.sound.playRelayClick(relayOn);
      this._prevRelayOn = relayOn;
    }
    if (this.boardMeshes.relayDk && this.boardMeshes.relayDk.material) {
      this.boardMeshes.relayDk.material.emissive.setHex(relayOn ? 0xef4444 : 0x000000);
      this.boardMeshes.relayDk.material.emissiveIntensity = relayOn ? 3.4 : 0.0;
    }

    // 7. V2.2 10-LED Crossroads Traffic Light (JP1.0..7 + J22.0..1)
    // Crossroads demo (JP1 + J22 wired): Common-Anode Active-LOW; standalone JP1 flowing-light substitute: honors ledHighActive!
    const trafPins = ['JP1.0', 'JP1.1', 'JP1.2', 'JP1.3', 'JP1.4', 'JP1.5', 'JP1.6', 'JP1.7', 'J22.0', 'J22.1'];
    const anyJ22Wired = ['J22.0', 'J22.1'].some(jp => this._resolveMcuSourcesForTarget(jp).length > 0);
    const trafEmissive = [0xff1f3a, 0xffbb00, 0x00e676, 0xff1f3a, 0xffbb00, 0x00e676, 0xff1f3a, 0x00e676, 0xffbb00, 0x00e676];
    const trafOnCore   = [0xff6b7a, 0xfef08a, 0x69f0ae, 0xff6b7a, 0xfef08a, 0x69f0ae, 0xff6b7a, 0x69f0ae, 0xfef08a, 0x69f0ae];
    const trafOffLens  = [0x331015, 0x33280a, 0x0d2b18, 0x331015, 0x33280a, 0x0d2b18, 0x331015, 0x0d2b18, 0x33280a, 0x0d2b18];
    for (let ti = 0; ti < trafPins.length; ti++) {
      const tm = this.boardMeshes.trafficLeds[ti];
      if (!tm || !tm.material) continue;
      const tSig = this._evalPinAtFrame(trafPins[ti], pinBytes);
      const tActive = anyJ22Wired ? (tSig.level === 0) : (this.ledHighActive ? tSig.level === 1 : tSig.level === 0);
      const tOn = !!(dbg && tSig.wired && tActive);
      tm.material.color.setHex(tOn ? trafOnCore[ti] : trafOffLens[ti]);
      tm.material.emissive.setHex(tOn ? trafEmissive[ti] : 0x000000);
      tm.material.emissiveIntensity = tOn ? 4.6 : 0.0;
      const th = this.boardMeshes.trafficHalos[ti];
      if (th && th.material) th.material.opacity = tOn ? 0.44 : 0.0;
    }

    // 8. 28BYJ-48 (8-step unipolar) & 3084 Lab 8 (4-step bipolar 09->0A->06->05) Stepper Motor + 4x Phase LEDs!
    const STEP_SEQ_8 = [0x01, 0x03, 0x02, 0x06, 0x04, 0x0C, 0x08, 0x09];
    const STEP_SEQ_BIPOLAR = [0x09, 0x0A, 0x06, 0x05];
    const stepPins = ['STEP_A', 'STEP_B', 'STEP_C', 'STEP_D'];
    const anyStepWired = stepPins.some(sp => this._resolveMcuSourcesForTarget(sp).length > 0);
    let lastCoilNib = 0;
    if (dbg && anyStepWired) {
      sampleList.forEach(pb => {
        let nib = 0;
        for (let si = 0; si < 4; si++) {
          const ss = this._evalPinAtFrame(stepPins[si], pb);
          if (ss.wired && ss.level === 1) nib |= (1 << si);
        }
        lastCoilNib = nib;
        const bIdx = STEP_SEQ_BIPOLAR.indexOf(nib);
        if (bIdx >= 0 && (this._stepperBipolarIdx !== undefined || nib === 0x0A || nib === 0x05)) {
          if (this._stepperBipolarIdx !== undefined && bIdx !== this._stepperBipolarIdx) {
            const diff = (bIdx - this._stepperBipolarIdx + 4) % 4;
            if (diff === 1) {
              this.stepperSteps += 1;
              this.stepperAngleDeg = (this.stepperAngleDeg + 30) % 360;
            } else if (diff === 3) {
              this.stepperSteps -= 1;
              this.stepperAngleDeg = (this.stepperAngleDeg - 30 + 360) % 360;
            }
          }
          this._stepperBipolarIdx = bIdx;
          return;
        }
        const pIdx = STEP_SEQ_8.indexOf(nib);
        if (pIdx >= 0) {
          this._stepperBipolarIdx = undefined;
          if (this.stepperPhaseIdx >= 0 && pIdx !== this.stepperPhaseIdx) {
            const diff = (pIdx - this.stepperPhaseIdx + 8) % 8;
            if (diff <= 3) {
              this.stepperSteps += diff;
              this.stepperAngleDeg = (this.stepperAngleDeg + diff * 15) % 360;
            } else if (diff >= 5) {
              const back = 8 - diff;
              this.stepperSteps -= back;
              this.stepperAngleDeg = (this.stepperAngleDeg - back * 15 + 360) % 360;
            }
          }
          this.stepperPhaseIdx = pIdx;
        }
      });
    }
    for (let si = 0; si < 4; si++) {
      const lm = this.boardMeshes.stepperLeds[si];
      if (!lm || !lm.material) continue;
      const on = !!(dbg && anyStepWired && ((lastCoilNib >> si) & 1));
      lm.material.color.setHex(on ? 0x38bdf8 : 0x475569);
      lm.material.emissive.setHex(on ? 0x0ea5e9 : 0x000000);
      lm.material.emissiveIntensity = on ? 3.4 : 0.0;
    }
    if (this.boardMeshes.stepperRotor) {
      this.boardMeshes.stepperRotor.rotation.y = -(this.stepperAngleDeg * Math.PI) / 180.0;
    }
    this.lastStepperNib = lastCoilNib;
    // 8b. DC Motor: PWM duty on DCM_IN -> live speed collar, tachometer sprite & smooth velocity target
    const dcmWired = this._resolveMcuSourcesForTarget('DCM_IN').length > 0;
    let dcmHi = 0, dcmN = 0, dcmLvl = 0;
    if (dbg && dcmWired && this.powerOn) {
      sampleList.forEach(pb => {
        const sd = this._evalPinAtFrame('DCM_IN', pb);
        if (sd.wired) { dcmN++; if (sd.level === 1) dcmHi++; }
      });
    }
    if (dcmN > 0) {
      this.dcmDuty = dcmHi / dcmN;
      dcmLvl = this.dcmDuty;
    } else {
      this.dcmDuty = 0;
    }
    this._dcmVel = (this._dcmVel || 0) + (dcmLvl - (this._dcmVel || 0)) * 0.14;
    if (dcmLvl === 0 && this._dcmVel < 0.01) this._dcmVel = 0;
    if (this.boardMeshes.dcSpeedRing && this.boardMeshes.dcSpeedRing.material) {
      const pct = Math.round(this.dcmDuty * 100);
      const rm = this.boardMeshes.dcSpeedRing.material;
      if (!this.powerOn || !dcmWired || pct <= 1) {
        rm.color.setHex(0x334155);
        rm.emissive.setHex(0x000000);
        rm.emissiveIntensity = 0.0;
      } else if (pct <= 45) {
        rm.color.setHex(0x38bdf8);
        rm.emissive.setHex(0x0284c7);
        rm.emissiveIntensity = 1.6;
      } else if (pct <= 85) {
        rm.color.setHex(0xf59e0b);
        rm.emissive.setHex(0xd97706);
        rm.emissiveIntensity = 2.4;
      } else {
        rm.color.setHex(0xf43f5e);
        rm.emissive.setHex(0xe11d48);
        rm.emissiveIntensity = 3.2;
      }
    }
    if (this.boardMeshes.dcBlurDisc && (!this.powerOn || !dcmWired || (this._dcmVel || 0) <= 0.45)) {
      this.boardMeshes.dcBlurDisc.material.opacity = 0.0;
    }
    this._updateDcRpmSprite(this.dcmDuty, dcmWired, this.powerOn);
    if (this.boardMeshes.dcLed && this.boardMeshes.dcLed.material) {
      const on = dbg && dcmWired && this.powerOn && dcmLvl > 0.02;
      this.boardMeshes.dcLed.material.color.setHex(on ? 0x4ade80 : 0x475569);
      this.boardMeshes.dcLed.material.emissive.setHex(on ? 0x16a34a : 0x000000);
      this.boardMeshes.dcLed.material.emissiveIntensity = on ? 2.8 : 0.0;
    }

    if (this.ledBounceLight) {
      const litCnt = this.boardMeshes.leds.filter(m => m && m.material && m.material.emissiveIntensity > 1.2).length;
      this.ledBounceLight.intensity = (this.powerOn && litCnt > 0) ? Math.min(2.2, 0.55 + litCnt * 0.25) : 0.0;
    }

    // 9. Plug-in HD44780 LCD1602 Character Display (auto-mounts when any LCD_* wire is attached!)
    const lcdPinsAll = ['LCD_RS', 'LCD_RW', 'LCD_E', 'LCD_D0', 'LCD_D1', 'LCD_D2', 'LCD_D3', 'LCD_D4', 'LCD_D5', 'LCD_D6', 'LCD_D7'];
    const lcdWiredCnt = lcdPinsAll.filter(lp => this._resolveMcuSourcesForTarget(lp).length > 0).length;
    if (this.lcd3d) {
      this.lcd3d.grp.visible = lcdWiredCnt > 0;
      if (!dbg || !this.powerOn || lcdWiredCnt === 0) {
        if (!this.powerOn || !dbg) this._resetLcdState();
        this._redrawLcdCanvas(false);
      } else {
        const curSimSec = Number((dbg.state && dbg.state.sim_sec) || 0);
        if (this.lcdState.lastSimSec > curSimSec + 0.0005) {
          this._resetLcdState();
        }
        this.lcdState.lastSimSec = curSimSec;
        const stream = (Array.isArray(dbg.pinChanges) && dbg.pinChanges.length)
          ? dbg.pinChanges.map(f => ({ P0: f.p0, P1: f.p1, P2: f.p2, P3: f.p3 }))
          : sampleList;
        for (let fi = 0; fi < stream.length; fi++) {
          this._processLcdFrame(stream[fi]);
        }
        if (this.lcdState.dirty || this.lcd3d.screenMat.emissiveIntensity === 0) {
          this._redrawLcdCanvas(true);
        }
      }
    }

    this.onAudioStateChanged({
      buzzActive: this.buzzActive,
      buzzFreqHz: this.buzzFreqHz,
      buzzMode: this.buzzMode,
      relayOn: relayOn,
    });
    this._needsRender = true;
  }

  describePinLiveState(pid) {
    const dbg = this.lastDbg;
    if (!this.powerOn) return '电源已关闭 (0V)';
    if (!dbg || !/^P[0-3]\.[0-7]$/.test(pid)) return '';
    const m = /^P([0-3])\.([0-7])$/.exec(pid);
    const bit = (Number((dbg.pins || dbg.sfrs || {})['P' + m[1]] ?? 0xFF) >> Number(m[2])) & 1;
    const wave = dbg.wave || [];
    let flips = 0;
    const lk = 'p' + m[1], b = Number(m[2]);
    for (let i = 1; i < wave.length; i++) {
      if (((wave[i - 1][lk] >> b) & 1) !== ((wave[i][lk] >> b) & 1)) flips++;
    }
    if (flips > 0) return `脉冲跳变 (${flips}次)`;
    return bit ? '高电平 1 (5V)' : '低电平 0 (0V)';
  }

  describeWireAction(info) {
    if (!info) return '';
    if (info.action === 'undo') return '↩ 已撤销上一步连线操作 ｜ 外设状态已实时同步';
    if (info.action === 'preset') return '';
    const act = info.action === 'remove' ? '已拔除' : '已连接';
    const link = info.isRibbon ? `[8P排线] ${info.from} ══▶ ${info.to}` : `${info.from} ──▶ ${info.to}`;
    const dbg = this.lastDbg;
    if (!dbg) return `${act} ${link}，正在自动运行 s51 仿真同步...`;
    const mcuPin = [info.from, info.to].find(x => /^P[0-3]\.[0-7]$/.test(x));
    const periphPin = [info.from, info.to].find(x => x && !/^P[0-3]\.[0-7]$/.test(x));
    let hint = '外设状态已实时刷新';
    if (mcuPin && !info.isRibbon) {
      const m = /^P([0-3])\.([0-7])$/.exec(mcuPin);
      const lk = 'p' + m[1], bit = Number(m[2]);
      const wave = dbg.wave || [];
      let flips = 0, hiCount = 0;
      wave.forEach((f, idx) => {
        const b = (f[lk] >> bit) & 1;
        hiCount += b;
        if (idx > 0 && (((wave[idx - 1][lk] >> bit) & 1) !== b)) flips++;
      });
      const pinBytes = dbg.pins || dbg.sfrs || {};
      const lastBit = (Number(pinBytes['P' + m[1]] ?? 0xFF) >> bit) & 1;
      if (periphPin && (periphPin.startsWith('KEY') || periphPin.startsWith('MAT_'))) {
        hint = `${mcuPin} 已与 ${periphPin} 联动（按下该按键会向 s51 注入低电平）`;
      } else if (flips > 0) {
        hint = `${mcuPin} 当前有脉冲跳变（${flips} 次，高电平占比 ${Math.round(100 * hiCount / Math.max(1, wave.length))}%）`;
      } else {
        hint = `${mcuPin} 在当前程序中恒为 ${lastBit ? '高电平 1 (未翻转)' : '低电平 0'}`;
      }
    } else if (info.isRibbon) {
      hint = info.action === 'remove' ? '整组 8 位排线已断开，外设已灭灯/失选' : '8 位总线已接通到对应外设';
    }
    return `${act} ${link} ｜ ${hint}`;
  }

  diagnoseWiring(chipKey, dbg) {
    const out = [];
    if (!this.powerOn) {
      out.push({ level: 'bad', text: '开发板电源开关处于断开状态：请单击左侧白色「电源开关」恢复供电并冷启动。' });
      return out;
    }
    const wave = dbg ? (dbg.wave || []) : [];
    const srcsByPeriph = {};
    this.wires.forEach(w => {
      [[w.from, w.to], [w.to, w.from]].forEach(([mcu, p]) => {
        if (/^P[0-3]\.[0-7]$/.test(mcu) && !/^P[0-3]\.[0-7]$/.test(p)) {
          (srcsByPeriph[p] = srcsByPeriph[p] || []).push(mcu);
        }
      });
    });
    Object.entries(srcsByPeriph).forEach(([p, srcs]) => {
      if (srcs.length > 1) out.push({ level: 'bad', text: `冲突：排针 ${p} 被多路短接 (${srcs.join(', ')})！` });
    });

    const txCross = this.wires.some(w => (w.from === 'P3.1' && w.to === 'UART_RX') || (w.to === 'P3.1' && w.from === 'UART_RX'));
    const rxCross = this.wires.some(w => (w.from === 'P3.0' && w.to === 'UART_TX') || (w.to === 'P3.0' && w.from === 'UART_TX'));
    const badStraight = this.wires.some(w =>
      (w.from === 'P3.1' && w.to === 'UART_TX') || (w.to === 'P3.1' && w.from === 'UART_TX') ||
      (w.from === 'P3.0' && w.to === 'UART_RX') || (w.to === 'P3.0' && w.from === 'UART_RX')
    );
    if (badStraight) {
      out.push({ level: 'bad', text: '串口误接：TX↔TX 或 RX↔RX 直连错误！请交叉接入 P3.1(TXD)→UART_RX 与 P3.0(RXD)→UART_TX。' });
    } else if (txCross && rxCross) {
      out.push({ level: 'ok', text: 'CH340 串口交叉连线正确：JP9 P3.1(TXD)↔J-RXD，P3.0(RXD)↔J-TXD。' });
    } else if (!this.uartTxdCap || !this.uartRxdCap) {
      const miss = [!this.uartTxdCap ? 'J-TXD' : '', !this.uartRxdCap ? 'J-RXD' : ''].filter(Boolean).join(' / ');
      out.push({ level: 'warn', text: `串口短路帽 ${miss} 已拔出：CH340/MAX232 串口通路断开，可从左侧装配台拖入黄色短路帽扣回。` });
    } else {
      out.push({ level: 'info', text: '串口默认通路：CH340G/MAX232 通过板载 J-TXD/J-RXD 短路帽直通 P3.0/P3.1，非串口实验无需外接飞线。' });
    }

    const j12Rib = this.ribbons.find(r => r.fromGroup === 'J12' || r.toGroup === 'J12');
    if (j12Rib && !this.j21LatchEnabled) {
      out.push({ level: 'bad', text: '74HC573 锁存器 J21(1-2) 未短接：LE 未接 VCC，J12 数据无法进入 D11~D18 与数码管！请从左侧装配台拖入黄色短路帽扣合 J21。' });
    } else if (j12Rib) {
      const mcuG = j12Rib.fromGroup === 'J12' ? j12Rib.toGroup : j12Rib.fromGroup;
      out.push({ level: 'ok', text: `段选/LED 通路：${mcuG} ══8P排线══▶ J12（经 74HC573 U13 驱动 D11~D18 与 3641AS）。` });
    }

    const anyJ6WiredDiag = ['J6_A', 'J6_B', 'J6_C'].some(j => this._resolveMcuSourcesForTarget(j).length > 0);
    if (anyJ6WiredDiag && !this.j15DecoderEnabled) {
      out.push({ level: 'bad', text: '74LS138 位选排帽 J15 未短接：译码器输出 Y0~Y7 未接通动态数码管，请从左侧装配台拖入黄色短路帽扣合 J15！' });
    }

    const j16Rib = this.ribbons.find(r => r.fromGroup === 'J16' || r.toGroup === 'J16');
    if (j16Rib) {
      const mcuG = j16Rib.fromGroup === 'J16' ? j16Rib.toGroup : j16Rib.fromGroup;
      out.push({ level: 'ok', text: `动态位选直连：${mcuG} ══8P排线══▶ J16 (DIG1~DIG8 低电平选中)。` });
    }

    const dmRib = this.ribbons.some(r => r.fromGroup === 'J20' || r.toGroup === 'J20');
    if (dmRib) {
      out.push({ level: 'ok', text: '8×8 双色点阵已接通：J20(行正极) + J19(列负极) 扫描驱动就绪。' });
    }
    const matRib = this.ribbons.some(r => r.fromGroup === 'JP4' || r.toGroup === 'JP4');
    if (matRib) {
      out.push({ level: 'ok', text: '4×4 矩阵键盘已接通：JP8(P1) ══▶ JP4，支持点击 S1~S16 实时行列扫描。' });
    }
    const stepWiredCnt = ['STEP_A', 'STEP_B', 'STEP_C', 'STEP_D'].filter(sp => this._resolveMcuSourcesForTarget(sp).length > 0).length;
    if (stepWiredCnt > 0) {
      out.push({
        level: stepWiredCnt === 4 ? 'ok' : 'warn',
        text: stepWiredCnt === 4
          ? '步进电机已接通：4 路相序线 (STEP_A~D) 驱动转子（驱动芯片以实板丝印为准，如单极 ULN2003D / 双极 H 桥）。'
          : `步进电机仅接通 ${stepWiredCnt}/4 相输入 (STEP_A~D)，缺相将导致步进抖动或停转。`
      });
    }
    const trafAllPins = ['JP1.0', 'JP1.1', 'JP1.2', 'JP1.3', 'JP1.4', 'JP1.5', 'JP1.6', 'JP1.7', 'J22.0', 'J22.1'];
    const trafWiredCnt = trafAllPins.filter(tp => this._resolveMcuSourcesForTarget(tp).length > 0).length;
    if (trafWiredCnt > 0) {
      out.push({
        level: trafWiredCnt >= 8 ? 'ok' : 'warn',
        text: trafWiredCnt >= 8
          ? `V2.2 十字路口 10 灯交通灯已接通（${trafWiredCnt}/10 路：JP1 8P 排线 + J22 2P，共阳低电平亮）。`
          : `交通灯仅接入 ${trafWiredCnt}/10 路信号线 (JP1.0~7 + J22.0~1)。`
      });
    }
    const lcdCtrlWired = ['LCD_RS', 'LCD_E'].filter(p => this._resolveMcuSourcesForTarget(p).length > 0).length;
    const lcdDataWired = [0,1,2,3,4,5,6,7].filter(i => this._resolveMcuSourcesForTarget(`LCD_D${i}`).length > 0).length;
    if (lcdCtrlWired > 0 || lcdDataWired > 0) {
      const okLcd = lcdCtrlWired === 2 && lcdDataWired === 8;
      out.push({
        level: okLcd ? 'ok' : 'warn',
        text: okLcd
          ? 'HD44780 LCD1602 液晶屏已就绪：8 位数据总线 (J1602) 与 RS/E 控制线全部接通，下降沿锁存指令与字符。'
          : `LCD1602 接线不完整（数据线 ${lcdDataWired}/8，RS/E 控制线 ${lcdCtrlWired}/2），请检查 J1602 与 LCD_RS/LCD_E。`
      });
    }

    if (wave.length > 1) {
      const unwired = [];
      for (let p = 0; p < 4; p++) {
        for (let b = 0; b < 8; b++) {
          let fl = 0;
          for (let i = 1; i < wave.length; i++) {
            if (((wave[i - 1]['p' + p] >> b) & 1) !== ((wave[i]['p' + p] >> b) & 1)) fl++;
          }
          if (fl > 0) {
            const pid = `P${p}.${b}`;
            if (!this.wires.some(w => w.from === pid || w.to === pid)) unwired.push(pid);
          }
        }
      }
      if (unwired.length) {
        const hasP2 = unwired.some(u => u.startsWith('P2.'));
        const extra = hasP2 ? '（若是实验二 LSD1.asm 驱动 P2 口，请点上方「实验二：P2流水灯 (JP11→J12)」！）' : '';
        out.push({ level: 'warn', text: `悬空信号：${unwired.join(', ')} 正在输出波形脉冲，尚未接入 J12/J16/JP3/J20/蜂鸣器。${extra}` });
      }
    }

    if (chipKey === 'at89c51' || chipKey === 'at89c52') {
      out.push({ level: 'info', text: `${chipKey.toUpperCase()} 芯片需使用 TL866/T48 编程器；板上 STC90C516/STC89C52 支持 USB-B 直插冷启动烧录。` });
    }
    if (!out.length) out.push({ level: 'ok', text: 'HC6800-EM3 V2.2 原理图接线体检通过。' });
    return out;
  }

  resize() {
    const w = this.mountEl.clientWidth || 640;
    const h = this.mountEl.clientHeight || 420;
    const aspect = w / h;
    this.camera.aspect = aspect;
    // Widen vertical FOV on narrow/portrait phone viewports so the full board width (left dot-matrix to right 10-LED traffic light) fits cleanly!
    this.camera.fov = aspect < 1.25 ? Math.min(64, Math.round(40 * (1.36 / Math.max(0.76, aspect)))) : 40;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this._needsRender = true;
  }

  _animate() {
    requestAnimationFrame(() => this._animate());
    const nowMs = performance.now();
    const dtSec = Math.min(0.05, Math.max(0.001, (nowMs - (this._lastAnimMs || nowMs)) / 1000));
    this._lastAnimMs = nowMs;
    // Power-saving idle/hidden gating: zero GPU work when browser tab or 3D pane is hidden!
    if (document.hidden || !this.mountEl || this.mountEl.clientWidth === 0 || this.mountEl.clientHeight === 0) {
      return;
    }
    let activeAnim = false;
    if (this.boardMeshes.dcFan && this.powerOn && (this._dcmVel || 0) > 0.005) {
      activeAnim = true;
      const v = Math.min(1, Math.max(0, this._dcmVel));
      const omega = 2.0 * v + 23.0 * v * v;
      this.dcmAngle = (this.dcmAngle + omega * dtSec) % (Math.PI * 2);
      this.boardMeshes.dcFan.rotation.y = -this.dcmAngle;
      if (this.boardMeshes.dcBlurDisc && this.boardMeshes.dcBlurDisc.material) {
        this.boardMeshes.dcBlurDisc.material.opacity = v > 0.45 ? Math.min(0.36, (v - 0.45) * 0.65) : 0.0;
      }
    }
    if (this._camAnim) {
      activeAnim = true;
      const p = Math.min(1, (performance.now() - this._camAnim.startTime) / this._camAnim.dur);
      const ease = 1 - Math.pow(1 - p, 3);
      this.camera.position.lerpVectors(this._camAnim.fromPos, this._camAnim.toPos, ease);
      this.controls.target.lerpVectors(this._camAnim.fromTgt, this._camAnim.toTgt, ease);
      if (p >= 1) this._camAnim = null;
    }
    const ctrlChanged = this.controls.update();
    if (ctrlChanged) activeAnim = true;
    if (this.snapRing && this.snapRing.visible) {
      activeAnim = true;
      const s = 1.0 + 0.16 * Math.sin(performance.now() * 0.012);
      this.snapRing.scale.setScalar(s);
    }
    if (this.guideBeacons && this.guideBeacons.length) {
      activeAnim = true;
      const now = performance.now() * 0.008;
      this.guideBeacons.forEach(b => {
        const ph = now + (b.userData.phaseOff || 0);
        const s = 1.0 + 0.28 * Math.sin(ph);
        b.scale.setScalar(s);
        b.material.opacity = 0.58 + 0.38 * (0.5 + 0.5 * Math.cos(ph));
      });
    }
    if (this._wireAnims && this._wireAnims.length) {
      const nowMs = performance.now();
      let stillRunning = false;
      this._wireAnims.forEach(a => {
        if (a.done) return;
        stillRunning = true;
        if (nowMs < a.startMs) return;
        const p = Math.min(1, (nowMs - a.startMs) / a.durMs);
        const ease = 1 - Math.pow(1 - p, 3);
        a.geos.forEach(g => {
          const cnt = Math.floor((g.total / 3) * ease) * 3;
          g.geo.setDrawRange(0, p >= 1 ? Infinity : cnt);
        });
        if (a.spark) {
          a.spark.visible = p < 1;
          if (p < 1) {
            const pt = a.curve.getPoint(Math.min(0.999, ease));
            a.spark.position.copy(pt);
            const sc = 0.9 + 0.35 * Math.sin(nowMs * 0.025);
            a.spark.scale.setScalar(sc);
          }
        }
        if (p >= 1) {
          a.done = true;
          (a.revealObjs || []).forEach(o => { o.visible = true; });
          if (a.playSound) this.sound.playWireSnap(true);
        }
      });
      if (stillRunning) activeAnim = true;
      else this._wireAnims = [];
    }
    if (this.buzzRing) {
      if (this.buzzActive && this.powerOn) {
        activeAnim = true;
        const phase = (performance.now() % 650) / 650;
        this.buzzRing.scale.setScalar(0.8 + phase * 1.4);
        this.buzzRing.material.opacity = 0.85 * (1.0 - phase);
      } else if (this.buzzRing.material.opacity !== 0.0) {
        this.buzzRing.material.opacity = 0.0;
        this._needsRender = true;
      }
    }
    if (this._assemblyTargets && this._assemblyTargets.length) {
      activeAnim = true;
      const t = performance.now() * 0.009;
      this._assemblyTargets.forEach((m, idx) => {
        const s = (m.userData.snapped ? 1.24 : 1.0) + 0.14 * Math.sin(t + idx * 0.6);
        m.scale.setScalar(s);
      });
    }
    if (this._needsRender || activeAnim || this._idleRenderFrames > 0) {
      this.renderer.render(this.scene, this.camera);
      this._needsRender = false;
      if (this._idleRenderFrames > 0) this._idleRenderFrames--;
    }
  }

  // =========================================================================
  // Physical Workbench Drag-to-Assemble Engine (Ribbons, DuPont Wires, Caps)
  // =========================================================================
  getRibbonGroupMeta() {
    const labels = {
      JP10: 'JP10 (P0 8P口)', JP8: 'JP8 (P1 8P口)', JP11: 'JP11 (P2 8P口)', JP9: 'JP9 (P3 8P口)',
      J12: 'J12 (573段选/LED)', JP3: 'JP3 (静态数码管)', J16: 'J16 (动态位选)',
      JP1: 'JP1 (交通灯8路LED)', J20: 'J20 (点阵红行)', J19: 'J19 (点阵列)',
      JP5: 'JP5 (独立按键)', JP4: 'JP4 (4×4矩阵键)', J1602: 'J1602 (LCD1602)',
    };
    const mcuSet = new Set(['JP10', 'JP8', 'JP11', 'JP9']);
    const out = {};
    Object.entries(RIBBON_GROUPS).forEach(([g, pins]) => {
      const mid = this._midAnchor(pins);
      if (!mid) return;
      const a0 = this.anchors[pins[0]]?.pos, a7 = this.anchors[pins[pins.length - 1]]?.pos;
      const horiz = a0 && a7 ? Math.abs(a0[0] - a7[0]) > Math.abs(a0[2] - a7[2]) : false;
      out[g] = { group: g, label: labels[g] || g, isMcu: mcuSet.has(g), center: mid, horiz };
    });
    return out;
  }

  _projectClientToBoardPlane(clientX, clientY) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const inside = clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom;
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
      -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1
    );
    const pt = new THREE.Vector3();
    this.raycaster.setFromCamera(ndc, this.camera);
    const hit = this.raycaster.ray.intersectPlane(this.boardPlane, pt);
    return { inside, worldPt: hit ? pt : null };
  }

  clearAssemblyPreview() {
    if (this._assemblyOverlayGroup) {
      while (this._assemblyOverlayGroup.children.length) {
        const c = this._assemblyOverlayGroup.children.pop();
        if (c.geometry) c.geometry.dispose();
        if (c.material) c.material.dispose();
      }
    }
    this._assemblyTargets = [];
    this._assemblyPreview = null;
    if (this.snapRing) this.snapRing.visible = false;
    this.controls.enabled = true;
    this._needsRender = true;
  }

  _ensureAssemblyGroup() {
    if (!this._assemblyOverlayGroup) {
      this._assemblyOverlayGroup = new THREE.Group();
      this.scene.add(this._assemblyOverlayGroup);
    }
    while (this._assemblyOverlayGroup.children.length) {
      const c = this._assemblyOverlayGroup.children.pop();
      if (c.geometry) c.geometry.dispose();
      if (c.material) c.material.dispose();
    }
    this._assemblyTargets = [];
    return this._assemblyOverlayGroup;
  }

  setAssemblyDropPreview(mode, clientX, clientY, opts = {}) {
    if (!mode) {
      this.clearAssemblyPreview();
      return { snapped: false };
    }
    this.controls.enabled = false;
    const grp = this._ensureAssemblyGroup();
    const { inside, worldPt } = this._projectClientToBoardPlane(clientX, clientY);
    const res = { inside, snapped: false };

    if (mode === 'jumper') {
      const states = this.getJumperStates();
      let bestId = null, bestDist = 1.85;
      if (inside && worldPt) {
        Object.values(this.jumpers).forEach(jm => {
          const d = Math.hypot(worldPt.x - jm.pos[0], worldPt.z - jm.pos[2]);
          if (d < bestDist) { bestDist = d; bestId = jm.id; }
        });
      }
      Object.values(this.jumpers).forEach(jm => {
        const isSnap = jm.id === bestId;
        const isOn = !!states[jm.id];
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.32, 0.56, 24),
          new THREE.MeshBasicMaterial({
            color: isSnap ? 0xfbbf24 : (isOn ? 0x22c55e : 0xf59e0b),
            side: THREE.DoubleSide, transparent: true, opacity: isSnap ? 0.96 : 0.72,
          })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(jm.pos[0], jm.pos[1] + 0.16, jm.pos[2]);
        ring.userData.snapped = isSnap;
        grp.add(ring);
        this._assemblyTargets.push(ring);
      });
      if (bestId) {
        const jm = this.jumpers[bestId];
        res.snapped = true;
        res.targetId = bestId;
        res.label = jm.name;
        res.installed = !!states[bestId];
      }
    } else if (mode === 'ribbon') {
      const meta = this.getRibbonGroupMeta();
      const fromG = opts.fromGroup || null;
      const fromIsMcu = fromG ? (meta[fromG]?.isMcu ?? true) : null;
      let bestG = null, bestDist = 2.05;
      const candidates = Object.values(meta).filter(m => {
        if (!fromG) return true;
        if (m.group === fromG) return false;
        return m.isMcu !== fromIsMcu;
      });
      if (inside && worldPt) {
        candidates.forEach(m => {
          const d = Math.hypot(worldPt.x - m.center.x, worldPt.z - m.center.z);
          if (d < bestDist) { bestDist = d; bestG = m.group; }
        });
      }
      candidates.forEach(m => {
        const isSnap = m.group === bestG;
        const box = new THREE.Mesh(
          new THREE.BoxGeometry(m.horiz ? 2.48 : 0.62, 0.12, m.horiz ? 0.62 : 2.48),
          new THREE.MeshBasicMaterial({
            color: isSnap ? 0xfbbf24 : (m.isMcu ? 0x38bdf8 : 0x22c55e),
            transparent: true, opacity: isSnap ? 0.78 : 0.38,
          })
        );
        box.position.set(m.center.x, m.center.y + 0.18, m.center.z);
        box.userData.snapped = isSnap;
        grp.add(box);
        this._assemblyTargets.push(box);
      });
      // Anchor badge + live 3D 8P ribbon preview arc when Step 2 (fromGroup already picked)
      if (fromG && meta[fromG]) {
        const startC = meta[fromG].center.clone().add(new THREE.Vector3(0, 0.22, 0));
        const endC = (bestG && meta[bestG])
          ? meta[bestG].center.clone().add(new THREE.Vector3(0, 0.22, 0))
          : (worldPt ? new THREE.Vector3(worldPt.x, 0.78, worldPt.z) : null);
        if (endC) {
          const lift = Math.min(2.8, 1.1 + startC.distanceTo(endC) * 0.14);
          const curve = new THREE.CatmullRomCurve3([
            startC,
            startC.clone().lerp(endC, 0.3).add(new THREE.Vector3(0, lift, 0)),
            startC.clone().lerp(endC, 0.7).add(new THREE.Vector3(0, lift, 0)),
            endC,
          ]);
          const previewMesh = new THREE.Mesh(
            new THREE.TubeGeometry(curve, 24, 0.16, 8, false),
            new THREE.MeshBasicMaterial({ color: bestG ? 0xfbbf24 : 0x7dd3fc, transparent: true, opacity: 0.85 })
          );
          grp.add(previewMesh);
        }
      }
      if (bestG) {
        res.snapped = true;
        res.targetGroup = bestG;
        res.label = meta[bestG].label;
      }
    } else if (mode === 'wire') {
      const fromPin = opts.fromPin || null;
      const colorHex = opts.colorHex ?? 0xef4444;
      let bestPin = null;
      if (inside && worldPt) {
        bestPin = this._findNearestPin(worldPt, fromPin, 1.15);
      }
      if (bestPin && this.anchors[bestPin]) {
        const hp = this.anchors[bestPin];
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.16, 0.34, 20),
          new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide, transparent: true, opacity: 0.95 })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(hp.pos[0], hp.pos[1] + 0.18, hp.pos[2]);
        ring.userData.snapped = true;
        grp.add(ring);
        this._assemblyTargets.push(ring);
        res.snapped = true;
        res.targetPin = bestPin;
        res.label = `${bestPin} · ${hp.label || ''}`;
      }
      if (fromPin && this.anchors[fromPin]) {
        const a = this.anchors[fromPin].pos;
        const p1 = new THREE.Vector3(a[0], a[1] + 0.18, a[2]);
        const p2 = (bestPin && this.anchors[bestPin])
          ? new THREE.Vector3(this.anchors[bestPin].pos[0], this.anchors[bestPin].pos[1] + 0.18, this.anchors[bestPin].pos[2])
          : (worldPt ? new THREE.Vector3(worldPt.x, 0.72, worldPt.z) : null);
        if (p2) {
          const lift = Math.min(2.2, 0.75 + p1.distanceTo(p2) * 0.14);
          const curve = new THREE.CatmullRomCurve3([
            p1,
            p1.clone().lerp(p2, 0.3).add(new THREE.Vector3(0, lift, 0)),
            p1.clone().lerp(p2, 0.7).add(new THREE.Vector3(0, lift, 0)),
            p2,
          ]);
          const wireMesh = new THREE.Mesh(
            new THREE.TubeGeometry(curve, 22, 0.068, 8, false),
            new THREE.MeshBasicMaterial({ color: bestPin ? 0xfbbf24 : colorHex, transparent: true, opacity: 0.92 })
          );
          grp.add(wireMesh);
        }
      }
    }
    this._needsRender = true;
    return res;
  }

  commitAssemblyDrop(mode, payload = {}) {
    this.clearAssemblyPreview();
    if (mode === 'jumper' && payload.targetId) {
      const cur = this.getJumperStates()[payload.targetId];
      // Dropping a cap from the tray installs it if open, or toggles if user drops on an already-shorted socket
      this.setJumperState(payload.targetId, cur ? false : true);
      return { ok: true, id: payload.targetId, enabled: !cur };
    }
    if (mode === 'ribbon' && payload.fromGroup && payload.toGroup && payload.fromGroup !== payload.toGroup) {
      const exists = this.ribbons.some(r =>
        (r.fromGroup === payload.fromGroup && r.toGroup === payload.toGroup) ||
        (r.fromGroup === payload.toGroup && r.toGroup === payload.fromGroup)
      );
      if (!exists) this.toggleRibbon(payload.fromGroup, payload.toGroup);
      else this.sound.playWireSnap(true);
      return { ok: true, from: payload.fromGroup, to: payload.toGroup };
    }
    if (mode === 'wire' && payload.fromPin && payload.toPin && payload.fromPin !== payload.toPin) {
      const exists = this.looseSingles.some(w =>
        (w.from === payload.fromPin && w.to === payload.toPin) ||
        (w.from === payload.toPin && w.to === payload.fromPin)
      );
      if (!exists) this.addOrToggleWire(payload.fromPin, payload.toPin, payload.colorHex);
      else this.sound.playWireSnap(true);
      return { ok: true, from: payload.fromPin, to: payload.toPin };
    }
    return { ok: false };
  }
}
