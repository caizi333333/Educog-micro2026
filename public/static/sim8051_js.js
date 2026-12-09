// Mac-51 Studio — Pure-Browser Cycle-Accurate Intel 8051 / 8052 CPU & Peripheral Simulator
// Zero backend required: executes compiled Intel HEX directly in mobile & desktop browsers at 60fps.
// Supports all 256 opcodes, 12T cycle timing, T0/T1 (Modes 0/1/2/3), INT0/INT1, UART SBUF,
// Latch-vs-Pin RMW semantics, external key pull-downs, and passive 4x4 crossbar matrix keypad.

export class Sim8051JS {
  constructor() {
    this.rom = new Uint8Array(65536);
    this.iram = new Uint8Array(256);
    this.xram = new Uint8Array(256);
    this.sfr = new Uint8Array(256); // indexed directly by 0x80..0xFF
    this.pc = 0;
    this.cycles = 0;      // 12T machine cycles (1 cycle = 12 oscillator clocks)
    this.insts = 0;
    this.xtalHz = 12000000;
    this.chipKey = 'stc90c516';
    this.loaded = false;
    this.hexText = '';

    this.extPins = { 0: 0xFF, 1: 0xFF, 2: 0xFF, 3: 0xFF };
    this.crossbars = [];
    this.uartLink = { tx: true, rx: true };
    this.uartTxBytes = [];
    this._uartTxCountdown = 0;
    this._uartRxQueue = [];
    this._prevP3 = 0xFF;
    this._intActive = [false, false]; // [lowPriActive, highPriActive]
    this._intStack = [];              // stack of priority levels (0 or 1)
    this._pinChanges = null;          // optional per-tick port transition recorder for cycle-exact LCD1602 EN edges
    this._resetState();
  }

  _resetState() {
    this.iram.fill(0);
    this.xram.fill(0);
    this.sfr.fill(0);
    this.sfr[0x81] = 0x07; // SP
    this.sfr[0x80] = 0xFF; // P0 latch
    this.sfr[0x90] = 0xFF; // P1 latch
    this.sfr[0xA0] = 0xFF; // P2 latch
    this.sfr[0xB0] = 0xFF; // P3 latch
    this.pc = 0;
    this.cycles = 0;
    this.insts = 0;
    this.uartTxBytes = [];
    this._uartTxCountdown = 0;
    this._prevP3 = 0xFF;
    this._intActive = [false, false];
    this._intStack = [];
  }

  loadHex(hexText, opts = {}) {
    this.rom.fill(0xFF);
    this.hexText = String(hexText || '');
    this.chipKey = opts.chip || 'stc90c516';
    this.xtalHz = Number(opts.xtal || 12000000);
    for (const rawLine of this.hexText.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line.startsWith(':') || line.length < 11) continue;
      const cnt = parseInt(line.slice(1, 3), 16);
      const addr = parseInt(line.slice(3, 7), 16);
      const rtype = parseInt(line.slice(7, 9), 16);
      if (rtype === 0) {
        for (let i = 0; i < cnt; i++) {
          const b = parseInt(line.slice(9 + i * 2, 11 + i * 2), 16);
          if (!Number.isNaN(b)) this.rom[(addr + i) & 0xFFFF] = b;
        }
      } else if (rtype === 1) {
        break;
      }
    }
    this._resetState();
    this.setExternalHw(opts.extPins, opts.crossbars, opts.uartLink);
    if (opts.uartIn) {
      this._uartRxQueue = Array.from(String(opts.uartIn)).map(ch => ch.charCodeAt(0) & 0xFF);
    } else {
      this._uartRxQueue = [];
    }
    this.loaded = true;
    return this.snapshot([], 0);
  }

  reset(opts = {}) {
    this._resetState();
    if (opts.extPins !== undefined || opts.crossbars !== undefined || opts.uartLink !== undefined) {
      this.setExternalHw(opts.extPins, opts.crossbars, opts.uartLink);
    }
    return this.snapshot([], 0);
  }

  setExternalHw(extPins, crossbars, uartLink) {
    if (extPins && typeof extPins === 'object') {
      for (let p = 0; p < 4; p++) {
        const v = extPins[p] !== undefined ? extPins[p] : extPins[String(p)];
        this.extPins[p] = v !== undefined ? (Number(v) & 0xFF) : 0xFF;
      }
    }
    if (Array.isArray(crossbars)) {
      this.crossbars = crossbars.map(c => {
        if (!c || typeof c !== 'object') return null;
        const p1 = c.p1 !== undefined ? c.p1 : c.pA;
        const b1 = c.b1 !== undefined ? c.b1 : c.bA;
        const p2 = c.p2 !== undefined ? c.p2 : c.pB;
        const b2 = c.b2 !== undefined ? c.b2 : c.bB;
        if (typeof p1 === 'number' && typeof b1 === 'number' && typeof p2 === 'number' && typeof b2 === 'number') {
          return { p1, b1, p2, b2 };
        }
        return null;
      }).filter(Boolean);
    }
    if (uartLink && typeof uartLink === 'object') {
      const tx = uartLink.txLinked !== undefined ? !!uartLink.txLinked : !!uartLink.tx;
      const rx = uartLink.rxLinked !== undefined ? !!uartLink.rxLinked : !!uartLink.rx;
      this.uartLink = { tx, rx };
    }
    this._checkExtEdge();
  }

  _computePhysicalPins() {
    const out = [
      (this.sfr[0x80] & this.extPins[0]) & 0xFF,
      (this.sfr[0x90] & this.extPins[1]) & 0xFF,
      (this.sfr[0xA0] & this.extPins[2]) & 0xFF,
      (this.sfr[0xB0] & this.extPins[3]) & 0xFF,
    ];
    // Passive bidirectional pull-down propagation for pressed 4x4 matrix crossbar switches
    if (this.crossbars.length) {
      for (let iter = 0; iter < 3; iter++) {
        let changed = false;
        for (let i = 0; i < this.crossbars.length; i++) {
          const cb = this.crossbars[i];
          const b1 = (out[cb.p1] >> cb.b1) & 1;
          const b2 = (out[cb.p2] >> cb.b2) & 1;
          if (b1 === 0 && b2 === 1) {
            out[cb.p2] &= ~(1 << cb.b2);
            changed = true;
          } else if (b2 === 0 && b1 === 1) {
            out[cb.p1] &= ~(1 << cb.b1);
            changed = true;
          }
        }
        if (!changed) break;
      }
    }
    return out;
  }

  _checkExtEdge() {
    const p3 = this._computePhysicalPins()[3];
    const tcon = this.sfr[0x88];
    // INT0 (P3.2): IT0 = TCON.0, IE0 = TCON.1
    if (tcon & 0x01) {
      if ((this._prevP3 & 0x04) && !(p3 & 0x04)) this.sfr[0x88] |= 0x02;
    } else {
      if (!(p3 & 0x04)) this.sfr[0x88] |= 0x02;
      else this.sfr[0x88] &= ~0x02;
    }
    // INT1 (P3.3): IT1 = TCON.2, IE1 = TCON.3
    if (tcon & 0x04) {
      if ((this._prevP3 & 0x08) && !(p3 & 0x08)) this.sfr[0x88] |= 0x08;
    } else {
      if (!(p3 & 0x08)) this.sfr[0x88] |= 0x08;
      else this.sfr[0x88] &= ~0x08;
    }
    this._prevP3 = p3;
  }

  _updateParity() {
    let a = this.sfr[0xE0];
    a ^= a >> 4;
    a ^= a >> 2;
    a ^= a >> 1;
    if (a & 1) this.sfr[0xD0] |= 0x01;
    else this.sfr[0xD0] &= ~0x01;
  }

  _regAddr(r) {
    return (this.sfr[0xD0] & 0x18) + (r & 7);
  }

  _readDirect(addr, isRmw = false) {
    addr &= 0xFF;
    if (addr < 0x80) return this.iram[addr];
    if (!isRmw) {
      if (addr === 0x80) return this._computePhysicalPins()[0];
      if (addr === 0x90) return this._computePhysicalPins()[1];
      if (addr === 0xA0) return this._computePhysicalPins()[2];
      if (addr === 0xB0) return this._computePhysicalPins()[3];
    }
    return this.sfr[addr];
  }

  _writeDirect(addr, val) {
    addr &= 0xFF;
    val &= 0xFF;
    if (addr < 0x80) {
      this.iram[addr] = val;
      return;
    }
    if (addr === 0x99) { // SBUF TX
      this.sfr[0x99] = val;
      if (this.uartLink.tx) {
        this.uartTxBytes.push(val);
        if (this.uartTxBytes.length > 4096) this.uartTxBytes.shift();
      }
      // Compute approximate 10-bit TX duration in 12T machine cycles from T1 Mode 2 reload (TH1)
      const tmod = this.sfr[0x89];
      const tr1 = (this.sfr[0x88] & 0x40) !== 0;
      const smod = (this.sfr[0x87] & 0x80) ? 1 : 2;
      if (tr1 && ((tmod >> 4) & 3) === 2) {
        const reload = 256 - this.sfr[0x8D];
        this._uartTxCountdown = Math.max(10, 10 * 16 * smod * reload);
      } else {
        this._uartTxCountdown = 100;
      }
      return;
    }
    this.sfr[addr] = val;
    if (addr === 0xE0) this._updateParity();
    if (addr === 0xB0) this._checkExtEdge();
    if (this._pinChanges && (addr === 0x80 || addr === 0x90 || addr === 0xA0 || addr === 0xB0) && this._pinChanges.length < 1024) {
      const p = this._computePhysicalPins();
      this._pinChanges.push({ p0: p[0], p1: p[1], p2: p[2], p3: p[3] });
    }
  }

  _readBit(bitAddr, isRmw = false) {
    bitAddr &= 0xFF;
    const byteAddr = bitAddr < 0x80 ? (0x20 + (bitAddr >> 3)) : (bitAddr & 0xF8);
    const bitMask = 1 << (bitAddr & 7);
    return (this._readDirect(byteAddr, isRmw) & bitMask) ? 1 : 0;
  }

  _writeBit(bitAddr, val) {
    bitAddr &= 0xFF;
    const byteAddr = bitAddr < 0x80 ? (0x20 + (bitAddr >> 3)) : (bitAddr & 0xF8);
    const bitMask = 1 << (bitAddr & 7);
    const cur = this._readDirect(byteAddr, true);
    const next = val ? (cur | bitMask) : (cur & ~bitMask);
    this._writeDirect(byteAddr, next);
  }

  _push(val) {
    const sp = (this.sfr[0x81] + 1) & 0xFF;
    this.sfr[0x81] = sp;
    this.iram[sp] = val & 0xFF;
  }

  _pop() {
    const sp = this.sfr[0x81];
    const v = this.iram[sp];
    this.sfr[0x81] = (sp - 1) & 0xFF;
    return v;
  }

  _fetch() {
    const b = this.rom[this.pc & 0xFFFF];
    this.pc = (this.pc + 1) & 0xFFFF;
    return b;
  }

  _relJump(rel) {
    const off = rel < 128 ? rel : rel - 256;
    this.pc = (this.pc + off) & 0xFFFF;
  }

  _add(b, carryIn) {
    const a = this.sfr[0xE0];
    const c = carryIn ? 1 : 0;
    const sum = a + b + c;
    const ac = ((a & 0x0F) + (b & 0x0F) + c) > 0x0F;
    const cy = sum > 0xFF;
    const ov = (~(a ^ b) & (a ^ sum) & 0x80) !== 0;
    let psw = this.sfr[0xD0] & ~0xC4;
    if (cy) psw |= 0x80;
    if (ac) psw |= 0x40;
    if (ov) psw |= 0x04;
    this.sfr[0xD0] = psw;
    this.sfr[0xE0] = sum & 0xFF;
    this._updateParity();
  }

  _subb(b) {
    const a = this.sfr[0xE0];
    const c = (this.sfr[0xD0] & 0x80) ? 1 : 0;
    const diff = a - b - c;
    const cy = diff < 0;
    const ac = ((a & 0x0F) - (b & 0x0F) - c) < 0;
    const ov = (((a ^ b) & (a ^ diff)) & 0x80) !== 0;
    let psw = this.sfr[0xD0] & ~0xC4;
    if (cy) psw |= 0x80;
    if (ac) psw |= 0x40;
    if (ov) psw |= 0x04;
    this.sfr[0xD0] = psw;
    this.sfr[0xE0] = diff & 0xFF;
    this._updateParity();
  }

  _tickPeripherals(cyc) {
    const tcon = this.sfr[0x88];
    const tmod = this.sfr[0x89];
    // Timer 0 (TR0 = TCON.4, TF0 = TCON.5)
    if ((tcon & 0x10) && !(tmod & 0x04)) {
      const m0 = tmod & 0x03;
      if (m0 === 1) { // 16-bit
        let v = ((this.sfr[0x8C] << 8) | this.sfr[0x8A]) + cyc;
        if (v >= 0x10000) {
          this.sfr[0x88] |= 0x20; // TF0
          v &= 0xFFFF;
        }
        this.sfr[0x8C] = (v >> 8) & 0xFF;
        this.sfr[0x8A] = v & 0xFF;
      } else if (m0 === 2) { // 8-bit auto-reload
        let tl = this.sfr[0x8A] + cyc;
        if (tl >= 256) {
          this.sfr[0x88] |= 0x20;
          const th = this.sfr[0x8C];
          const span = Math.max(1, 256 - th);
          tl = th + ((tl - 256) % span);
        }
        this.sfr[0x8A] = tl & 0xFF;
      } else if (m0 === 0) { // 13-bit
        let v = ((this.sfr[0x8C] << 5) | (this.sfr[0x8A] & 0x1F)) + cyc;
        if (v >= 8192) {
          this.sfr[0x88] |= 0x20;
          v &= 8191;
        }
        this.sfr[0x8C] = (v >> 5) & 0xFF;
        this.sfr[0x8A] = v & 0x1F;
      } else { // Mode 3: TL0 8-bit
        let tl = this.sfr[0x8A] + cyc;
        if (tl >= 256) {
          this.sfr[0x88] |= 0x20;
          tl &= 0xFF;
        }
        this.sfr[0x8A] = tl;
      }
    }
    // Timer 1 (TR1 = TCON.6, TF1 = TCON.7)
    if ((tcon & 0x40) && !(tmod & 0x40)) {
      const m1 = (tmod >> 4) & 0x03;
      if (m1 === 1) {
        let v = ((this.sfr[0x8D] << 8) | this.sfr[0x8B]) + cyc;
        if (v >= 0x10000) {
          this.sfr[0x88] |= 0x80; // TF1
          v &= 0xFFFF;
        }
        this.sfr[0x8D] = (v >> 8) & 0xFF;
        this.sfr[0x8B] = v & 0xFF;
      } else if (m1 === 2) {
        let tl = this.sfr[0x8B] + cyc;
        if (tl >= 256) {
          this.sfr[0x88] |= 0x80;
          const th = this.sfr[0x8D];
          const span = Math.max(1, 256 - th);
          tl = th + ((tl - 256) % span);
        }
        this.sfr[0x8B] = tl & 0xFF;
      } else if (m1 === 0) {
        let v = ((this.sfr[0x8D] << 5) | (this.sfr[0x8B] & 0x1F)) + cyc;
        if (v >= 8192) {
          this.sfr[0x88] |= 0x80;
          v &= 8191;
        }
        this.sfr[0x8D] = (v >> 5) & 0xFF;
        this.sfr[0x8B] = v & 0x1F;
      }
    }
    // UART TX completion -> TI (SCON.1)
    if (this._uartTxCountdown > 0) {
      this._uartTxCountdown -= cyc;
      if (this._uartTxCountdown <= 0) {
        this._uartTxCountdown = 0;
        this.sfr[0x98] |= 0x02; // TI = 1
      }
    }
    // UART RX injection -> RI (SCON.0) when REN=1 and RI=0
    if (this.uartLink.rx && this._uartRxQueue.length && (this.sfr[0x98] & 0x10) && !(this.sfr[0x98] & 0x01)) {
      this.sfr[0x99] = this._uartRxQueue.shift();
      this.sfr[0x98] |= 0x01; // RI = 1
    }
  }

  _serviceInterrupts() {
    const ie = this.sfr[0xA8];
    if (!(ie & 0x80)) return 0; // EA = 0
    if (this._intActive[1]) return 0; // already inside high-priority ISR
    const ip = this.sfr[0xB8];
    const tcon = this.sfr[0x88];
    const scon = this.sfr[0x98];
    const sources = [
      { req: (ie & 0x01) && (tcon & 0x02), pri: (ip & 0x01) ? 1 : 0, vec: 0x0003, clr: () => { if (this.sfr[0x88] & 0x01) this.sfr[0x88] &= ~0x02; } },
      { req: (ie & 0x02) && (tcon & 0x20), pri: (ip & 0x02) ? 1 : 0, vec: 0x000B, clr: () => { this.sfr[0x88] &= ~0x20; } },
      { req: (ie & 0x04) && (tcon & 0x08), pri: (ip & 0x04) ? 1 : 0, vec: 0x0013, clr: () => { if (this.sfr[0x88] & 0x04) this.sfr[0x88] &= ~0x08; } },
      { req: (ie & 0x08) && (tcon & 0x80), pri: (ip & 0x08) ? 1 : 0, vec: 0x001B, clr: () => { this.sfr[0x88] &= ~0x80; } },
      { req: (ie & 0x10) && (scon & 0x03), pri: (ip & 0x10) ? 1 : 0, vec: 0x0023, clr: null },
    ];
    for (let targetPri = 1; targetPri >= 0; targetPri--) {
      if (targetPri === 0 && this._intActive[0]) continue;
      for (let i = 0; i < sources.length; i++) {
        const s = sources[i];
        if (s.req && s.pri === targetPri) {
          this._push(this.pc & 0xFF);
          this._push((this.pc >> 8) & 0xFF);
          this.pc = s.vec;
          if (s.clr) s.clr();
          this._intActive[targetPri] = true;
          this._intStack.push(targetPri);
          return 2;
        }
      }
    }
    return 0;
  }

  stepOne() {
    const ic = this._serviceInterrupts();
    if (ic > 0) {
      this.cycles += ic;
      this._tickPeripherals(ic);
      return ic;
    }
    const op = this._fetch();
    let cyc = 1;
    const lo = op & 0x0F;

    if (op === 0x00) {
      // NOP
    } else if ((op & 0x1F) === 0x01) { // AJMP addr11
      const b2 = this._fetch();
      this.pc = (this.pc & 0xF800) | ((op & 0xE0) << 3) | b2;
      cyc = 2;
    } else if ((op & 0x1F) === 0x11) { // ACALL addr11
      const b2 = this._fetch();
      this._push(this.pc & 0xFF);
      this._push((this.pc >> 8) & 0xFF);
      this.pc = (this.pc & 0xF800) | ((op & 0xE0) << 3) | b2;
      cyc = 2;
    } else if (op === 0x02) { // LJMP addr16
      const hi = this._fetch(), l = this._fetch();
      this.pc = (hi << 8) | l;
      cyc = 2;
    } else if (op === 0x12) { // LCALL addr16
      const hi = this._fetch(), l = this._fetch();
      this._push(this.pc & 0xFF);
      this._push((this.pc >> 8) & 0xFF);
      this.pc = (hi << 8) | l;
      cyc = 2;
    } else if (op === 0x22) { // RET
      const hi = this._pop(), l = this._pop();
      this.pc = (hi << 8) | l;
      cyc = 2;
    } else if (op === 0x32) { // RETI
      const hi = this._pop(), l = this._pop();
      this.pc = (hi << 8) | l;
      if (this._intStack.length) {
        const lvl = this._intStack.pop();
        this._intActive[lvl] = this._intStack.includes(lvl);
      }
      cyc = 2;
    } else if (op === 0x80) { // SJMP rel
      this._relJump(this._fetch());
      cyc = 2;
    } else if (op === 0x73) { // JMP @A+DPTR
      const dptr = (this.sfr[0x83] << 8) | this.sfr[0x82];
      this.pc = (dptr + this.sfr[0xE0]) & 0xFFFF;
      cyc = 2;
    } else if (op === 0x03) { // RR A
      const a = this.sfr[0xE0];
      this.sfr[0xE0] = ((a >> 1) | ((a & 1) << 7)) & 0xFF;
    } else if (op === 0x13) { // RRC A
      const a = this.sfr[0xE0], c = (this.sfr[0xD0] & 0x80) ? 0x80 : 0;
      if (a & 1) this.sfr[0xD0] |= 0x80; else this.sfr[0xD0] &= ~0x80;
      this.sfr[0xE0] = (a >> 1) | c;
      this._updateParity();
    } else if (op === 0x23) { // RL A
      const a = this.sfr[0xE0];
      this.sfr[0xE0] = ((a << 1) | (a >> 7)) & 0xFF;
    } else if (op === 0x33) { // RLC A
      const a = this.sfr[0xE0], c = (this.sfr[0xD0] & 0x80) ? 1 : 0;
      if (a & 0x80) this.sfr[0xD0] |= 0x80; else this.sfr[0xD0] &= ~0x80;
      this.sfr[0xE0] = ((a << 1) | c) & 0xFF;
      this._updateParity();
    } else if (op === 0xC4) { // SWAP A
      const a = this.sfr[0xE0];
      this.sfr[0xE0] = ((a & 0x0F) << 4) | (a >> 4);
    } else if (op === 0xE4) { // CLR A
      this.sfr[0xE0] = 0;
      this._updateParity();
    } else if (op === 0xF4) { // CPL A
      this.sfr[0xE0] = (~this.sfr[0xE0]) & 0xFF;
      this._updateParity();
    } else if (op === 0xD4) { // DA A
      let a = this.sfr[0xE0];
      let cy = (this.sfr[0xD0] & 0x80) !== 0;
      const ac = (this.sfr[0xD0] & 0x40) !== 0;
      if (((a & 0x0F) > 9) || ac) {
        const s = a + 6;
        if (s > 0xFF) cy = true;
        a = s & 0xFF;
      }
      if (((a >> 4) > 9) || cy) {
        const s = a + 0x60;
        if (s > 0xFF) cy = true;
        a = s & 0xFF;
      }
      if (cy) this.sfr[0xD0] |= 0x80; else this.sfr[0xD0] &= ~0x80;
      this.sfr[0xE0] = a;
      this._updateParity();
    } else if (op === 0xA4) { // MUL AB
      const prod = this.sfr[0xE0] * this.sfr[0xF0];
      this.sfr[0xE0] = prod & 0xFF;
      this.sfr[0xF0] = (prod >> 8) & 0xFF;
      this.sfr[0xD0] &= ~0x84;
      if (prod > 255) this.sfr[0xD0] |= 0x04;
      this._updateParity();
      cyc = 4;
    } else if (op === 0x84) { // DIV AB
      const a = this.sfr[0xE0], b = this.sfr[0xF0];
      this.sfr[0xD0] &= ~0x84;
      if (b === 0) {
        this.sfr[0xD0] |= 0x04;
      } else {
        this.sfr[0xE0] = Math.floor(a / b);
        this.sfr[0xF0] = a % b;
      }
      this._updateParity();
      cyc = 4;
    } else if (op === 0x04) { // INC A
      this.sfr[0xE0] = (this.sfr[0xE0] + 1) & 0xFF; this._updateParity();
    } else if (op === 0x05) { // INC direct
      const d = this._fetch();
      this._writeDirect(d, (this._readDirect(d, true) + 1) & 0xFF);
    } else if (op === 0x06 || op === 0x07) { // INC @Ri
      const p = this.iram[this._regAddr(op & 1)];
      this.iram[p] = (this.iram[p] + 1) & 0xFF;
    } else if (op >= 0x08 && op <= 0x0F) { // INC Rn
      const ra = this._regAddr(op & 7);
      this.iram[ra] = (this.iram[ra] + 1) & 0xFF;
    } else if (op === 0xA3) { // INC DPTR
      const dptr = (((this.sfr[0x83] << 8) | this.sfr[0x82]) + 1) & 0xFFFF;
      this.sfr[0x83] = dptr >> 8;
      this.sfr[0x82] = dptr & 0xFF;
      cyc = 2;
    } else if (op === 0x14) { // DEC A
      this.sfr[0xE0] = (this.sfr[0xE0] - 1) & 0xFF; this._updateParity();
    } else if (op === 0x15) { // DEC direct
      const d = this._fetch();
      this._writeDirect(d, (this._readDirect(d, true) - 1) & 0xFF);
    } else if (op === 0x16 || op === 0x17) { // DEC @Ri
      const p = this.iram[this._regAddr(op & 1)];
      this.iram[p] = (this.iram[p] - 1) & 0xFF;
    } else if (op >= 0x18 && op <= 0x1F) { // DEC Rn
      const ra = this._regAddr(op & 7);
      this.iram[ra] = (this.iram[ra] - 1) & 0xFF;
    } else if (op >= 0x24 && op <= 0x2F) { // ADD A, src
      this._add(this._readSrc(lo), false);
    } else if (op >= 0x34 && op <= 0x3F) { // ADDC A, src
      this._add(this._readSrc(lo), (this.sfr[0xD0] & 0x80) !== 0);
    } else if (op >= 0x94 && op <= 0x9F) { // SUBB A, src
      this._subb(this._readSrc(lo));
    } else if (op >= 0x42 && op <= 0x4F) { // ORL
      if (op === 0x42) { const d = this._fetch(); this._writeDirect(d, this._readDirect(d, true) | this.sfr[0xE0]); }
      else if (op === 0x43) { const d = this._fetch(), imm = this._fetch(); this._writeDirect(d, this._readDirect(d, true) | imm); cyc = 2; }
      else { this.sfr[0xE0] |= this._readSrc(lo); this._updateParity(); }
    } else if (op >= 0x52 && op <= 0x5F) { // ANL
      if (op === 0x52) { const d = this._fetch(); this._writeDirect(d, this._readDirect(d, true) & this.sfr[0xE0]); }
      else if (op === 0x53) { const d = this._fetch(), imm = this._fetch(); this._writeDirect(d, this._readDirect(d, true) & imm); cyc = 2; }
      else { this.sfr[0xE0] &= this._readSrc(lo); this._updateParity(); }
    } else if (op >= 0x62 && op <= 0x6F) { // XRL
      if (op === 0x62) { const d = this._fetch(); this._writeDirect(d, this._readDirect(d, true) ^ this.sfr[0xE0]); }
      else if (op === 0x63) { const d = this._fetch(), imm = this._fetch(); this._writeDirect(d, this._readDirect(d, true) ^ imm); cyc = 2; }
      else { this.sfr[0xE0] ^= this._readSrc(lo); this._updateParity(); }
    } else if (op === 0x74) { // MOV A, #imm
      this.sfr[0xE0] = this._fetch(); this._updateParity();
    } else if (op === 0x75) { // MOV direct, #imm
      const d = this._fetch(), imm = this._fetch();
      this._writeDirect(d, imm);
      cyc = 2;
    } else if (op === 0x76 || op === 0x77) { // MOV @Ri, #imm
      this.iram[this.iram[this._regAddr(op & 1)]] = this._fetch();
    } else if (op >= 0x78 && op <= 0x7F) { // MOV Rn, #imm
      this.iram[this._regAddr(op & 7)] = this._fetch();
    } else if (op === 0x85) { // MOV dest_direct, src_direct (NOTE: 8051 opcode order is src then dest!)
      const src = this._fetch(), dst = this._fetch();
      this._writeDirect(dst, this._readDirect(src, false));
      cyc = 2;
    } else if (op === 0x86 || op === 0x87) { // MOV direct, @Ri
      const d = this._fetch();
      this._writeDirect(d, this.iram[this.iram[this._regAddr(op & 1)]]);
      cyc = 2;
    } else if (op >= 0x88 && op <= 0x8F) { // MOV direct, Rn
      const d = this._fetch();
      this._writeDirect(d, this.iram[this._regAddr(op & 7)]);
      cyc = 2;
    } else if (op === 0x90) { // MOV DPTR, #data16
      this.sfr[0x83] = this._fetch();
      this.sfr[0x82] = this._fetch();
      cyc = 2;
    } else if (op === 0xA6 || op === 0xA7) { // MOV @Ri, direct
      const d = this._fetch();
      this.iram[this.iram[this._regAddr(op & 1)]] = this._readDirect(d, false);
      cyc = 2;
    } else if (op >= 0xA8 && op <= 0xAF) { // MOV Rn, direct
      const d = this._fetch();
      this.iram[this._regAddr(op & 7)] = this._readDirect(d, false);
      cyc = 2;
    } else if (op === 0xE5) { // MOV A, direct
      this.sfr[0xE0] = this._readDirect(this._fetch(), false); this._updateParity();
    } else if (op === 0xE6 || op === 0xE7) { // MOV A, @Ri
      this.sfr[0xE0] = this.iram[this.iram[this._regAddr(op & 1)]]; this._updateParity();
    } else if (op >= 0xE8 && op <= 0xEF) { // MOV A, Rn
      this.sfr[0xE0] = this.iram[this._regAddr(op & 7)]; this._updateParity();
    } else if (op === 0xF5) { // MOV direct, A
      this._writeDirect(this._fetch(), this.sfr[0xE0]);
    } else if (op === 0xF6 || op === 0xF7) { // MOV @Ri, A
      this.iram[this.iram[this._regAddr(op & 1)]] = this.sfr[0xE0];
    } else if (op >= 0xF8 && op <= 0xFF) { // MOV Rn, A
      this.iram[this._regAddr(op & 7)] = this.sfr[0xE0];
    } else if (op === 0x93) { // MOVC A, @A+DPTR
      const dptr = (this.sfr[0x83] << 8) | this.sfr[0x82];
      this.sfr[0xE0] = this.rom[(dptr + this.sfr[0xE0]) & 0xFFFF];
      this._updateParity();
      cyc = 2;
    } else if (op === 0x83) { // MOVC A, @A+PC
      this.sfr[0xE0] = this.rom[(this.pc + this.sfr[0xE0]) & 0xFFFF];
      this._updateParity();
      cyc = 2;
    } else if (op === 0xE0) { // MOVX A, @DPTR
      const dptr = (this.sfr[0x83] << 8) | this.sfr[0x82];
      this.sfr[0xE0] = this.xram[dptr & 0xFF];
      this._updateParity();
      cyc = 2;
    } else if (op === 0xE2 || op === 0xE3) { // MOVX A, @Ri
      this.sfr[0xE0] = this.xram[this.iram[this._regAddr(op & 1)]];
      this._updateParity();
      cyc = 2;
    } else if (op === 0xF0) { // MOVX @DPTR, A
      const dptr = (this.sfr[0x83] << 8) | this.sfr[0x82];
      this.xram[dptr & 0xFF] = this.sfr[0xE0];
      cyc = 2;
    } else if (op === 0xF2 || op === 0xF3) { // MOVX @Ri, A
      this.xram[this.iram[this._regAddr(op & 1)]] = this.sfr[0xE0];
      cyc = 2;
    } else if (op === 0xC0) { // PUSH direct
      this._push(this._readDirect(this._fetch(), false));
      cyc = 2;
    } else if (op === 0xD0) { // POP direct
      this._writeDirect(this._fetch(), this._pop());
      cyc = 2;
    } else if (op === 0xC5) { // XCH A, direct
      const d = this._fetch(), t = this.sfr[0xE0];
      this.sfr[0xE0] = this._readDirect(d, false);
      this._writeDirect(d, t);
      this._updateParity();
    } else if (op === 0xC6 || op === 0xC7) { // XCH A, @Ri
      const p = this.iram[this._regAddr(op & 1)], t = this.sfr[0xE0];
      this.sfr[0xE0] = this.iram[p];
      this.iram[p] = t;
      this._updateParity();
    } else if (op >= 0xC8 && op <= 0xCF) { // XCH A, Rn
      const ra = this._regAddr(op & 7), t = this.sfr[0xE0];
      this.sfr[0xE0] = this.iram[ra];
      this.iram[ra] = t;
      this._updateParity();
    } else if (op === 0xD6 || op === 0xD7) { // XCHD A, @Ri
      const p = this.iram[this._regAddr(op & 1)];
      const al = this.sfr[0xE0] & 0x0F, ml = this.iram[p] & 0x0F;
      this.sfr[0xE0] = (this.sfr[0xE0] & 0xF0) | ml;
      this.iram[p] = (this.iram[p] & 0xF0) | al;
      this._updateParity();
    } else if (op === 0xC3) { // CLR C
      this.sfr[0xD0] &= ~0x80;
    } else if (op === 0xD3) { // SETB C
      this.sfr[0xD0] |= 0x80;
    } else if (op === 0xB3) { // CPL C
      this.sfr[0xD0] ^= 0x80;
    } else if (op === 0xC2) { // CLR bit
      this._writeBit(this._fetch(), 0);
    } else if (op === 0xD2) { // SETB bit
      this._writeBit(this._fetch(), 1);
    } else if (op === 0xB2) { // CPL bit
      const b = this._fetch();
      this._writeBit(b, this._readBit(b, true) ? 0 : 1);
    } else if (op === 0xA2) { // MOV C, bit
      const v = this._readBit(this._fetch(), false);
      if (v) this.sfr[0xD0] |= 0x80; else this.sfr[0xD0] &= ~0x80;
    } else if (op === 0x92) { // MOV bit, C
      this._writeBit(this._fetch(), (this.sfr[0xD0] & 0x80) ? 1 : 0);
      cyc = 2;
    } else if (op === 0x82) { // ANL C, bit
      if (!this._readBit(this._fetch(), false)) this.sfr[0xD0] &= ~0x80;
      cyc = 2;
    } else if (op === 0xB0) { // ANL C, /bit
      if (this._readBit(this._fetch(), false)) this.sfr[0xD0] &= ~0x80;
      cyc = 2;
    } else if (op === 0x72) { // ORL C, bit
      if (this._readBit(this._fetch(), false)) this.sfr[0xD0] |= 0x80;
      cyc = 2;
    } else if (op === 0xA0) { // ORL C, /bit
      if (!this._readBit(this._fetch(), false)) this.sfr[0xD0] |= 0x80;
      cyc = 2;
    } else if (op === 0x10) { // JBC bit, rel
      const b = this._fetch(), rel = this._fetch();
      if (this._readBit(b, true)) { this._writeBit(b, 0); this._relJump(rel); }
      cyc = 2;
    } else if (op === 0x20) { // JB bit, rel
      const b = this._fetch(), rel = this._fetch();
      if (this._readBit(b, false)) this._relJump(rel);
      cyc = 2;
    } else if (op === 0x30) { // JNB bit, rel
      const b = this._fetch(), rel = this._fetch();
      if (!this._readBit(b, false)) this._relJump(rel);
      cyc = 2;
    } else if (op === 0x40) { // JC rel
      const rel = this._fetch();
      if (this.sfr[0xD0] & 0x80) this._relJump(rel);
      cyc = 2;
    } else if (op === 0x50) { // JNC rel
      const rel = this._fetch();
      if (!(this.sfr[0xD0] & 0x80)) this._relJump(rel);
      cyc = 2;
    } else if (op === 0x60) { // JZ rel
      const rel = this._fetch();
      if (this.sfr[0xE0] === 0) this._relJump(rel);
      cyc = 2;
    } else if (op === 0x70) { // JNZ rel
      const rel = this._fetch();
      if (this.sfr[0xE0] !== 0) this._relJump(rel);
      cyc = 2;
    } else if (op === 0xD5) { // DJNZ direct, rel
      const d = this._fetch(), rel = this._fetch();
      const nv = (this._readDirect(d, true) - 1) & 0xFF;
      this._writeDirect(d, nv);
      if (nv !== 0) this._relJump(rel);
      cyc = 2;
    } else if (op >= 0xD8 && op <= 0xDF) { // DJNZ Rn, rel
      const rel = this._fetch();
      const ra = this._regAddr(op & 7);
      const nv = (this.iram[ra] - 1) & 0xFF;
      this.iram[ra] = nv;
      if (nv !== 0) this._relJump(rel);
      cyc = 2;
    } else if (op >= 0xB4 && op <= 0xBF) { // CJNE
      let lhs = 0, rhs = 0;
      if (op === 0xB4) { lhs = this.sfr[0xE0]; rhs = this._fetch(); }
      else if (op === 0xB5) { lhs = this.sfr[0xE0]; rhs = this._readDirect(this._fetch(), false); }
      else if (op === 0xB6 || op === 0xB7) { lhs = this.iram[this.iram[this._regAddr(op & 1)]]; rhs = this._fetch(); }
      else { lhs = this.iram[this._regAddr(op & 7)]; rhs = this._fetch(); }
      const rel = this._fetch();
      if (lhs < rhs) this.sfr[0xD0] |= 0x80; else this.sfr[0xD0] &= ~0x80;
      if (lhs !== rhs) this._relJump(rel);
      cyc = 2;
    }

    this.cycles += cyc;
    this.insts += 1;
    this._tickPeripherals(cyc);
    return cyc;
  }

  _readSrc(lo) {
    if (lo === 4) return this._fetch();
    if (lo === 5) return this._readDirect(this._fetch(), false);
    if (lo === 6 || lo === 7) return this.iram[this.iram[this._regAddr(lo & 1)]];
    return this.iram[this._regAddr(lo & 7)];
  }

  tickMs(dtMs = 25.0, subSamples = 24, extPins, crossbars, uartLink) {
    const t0 = (typeof performance !== 'undefined') ? performance.now() : Date.now();
    this.setExternalHw(extPins, crossbars, uartLink);
    const totalCycles = Math.max(1, Math.round((dtMs / 1000.0) * (this.xtalHz / 12.0)));
    const steps = Math.max(1, Math.min(60, Number(subSamples) || 24));
    const perSample = Math.max(1, Math.floor(totalCycles / steps));
    const wave = [];
    const pinChanges = [];
    this._pinChanges = pinChanges;
    try {
      for (let s = 0; s < steps; s++) {
        const target = this.cycles + perSample;
        while (this.cycles < target) {
          this.stepOne();
        }
        const p = this._computePhysicalPins();
        wave.push({
          t_ms: Number(((this.cycles * 12.0 / this.xtalHz) * 1000.0).toFixed(3)),
          p0: p[0], p1: p[1], p2: p[2], p3: p[3],
        });
      }
    } finally {
      this._pinChanges = null;
    }
    const wallMs = Math.max(0.1, ((typeof performance !== 'undefined') ? performance.now() : Date.now()) - t0);
    const snap = this.snapshot(wave, wallMs, dtMs);
    snap.pinChanges = pinChanges;
    return snap;
  }

  stepInst(count = 1, extPins, crossbars, uartLink) {
    this.setExternalHw(extPins, crossbars, uartLink);
    const n = Math.max(1, Math.min(1000, Number(count) || 1));
    for (let i = 0; i < n; i++) this.stepOne();
    const p = this._computePhysicalPins();
    const wave = [{
      t_ms: Number(((this.cycles * 12.0 / this.xtalHz) * 1000.0).toFixed(3)),
      p0: p[0], p1: p[1], p2: p[2], p3: p[3],
    }];
    return this.snapshot(wave, 0.2, 0.01);
  }

  snapshot(wave = [], wallMs = 0.2, dtMs = 25.0) {
    const p = this._computePhysicalPins();
    const simSec = (this.cycles * 12.0) / this.xtalHz;
    const rtRatio = wallMs > 0 ? Number((dtMs / wallMs).toFixed(2)) : 1.0;
    const uartText = this.uartTxBytes.map(b => (b >= 32 && b < 127) || b === 10 || b === 13 ? String.fromCharCode(b) : '.').join('');
    return {
      ok: true,
      s51_cpu: 'JS-8051',
      xtal_hz: this.xtalHz,
      state: {
        pc: this.pc,
        insts: this.insts,
        sim_sec: simSec,
        wall_ms: Number(wallMs.toFixed(1)),
        rt_ratio: Math.min(99, rtRatio),
        s51_stalled: false,
      },
      sfrs: {
        A: this.sfr[0xE0], B: this.sfr[0xF0], PSW: this.sfr[0xD0], SP: this.sfr[0x81],
        DPL: this.sfr[0x82], DPH: this.sfr[0x83],
        P0: this.sfr[0x80], P1: this.sfr[0x90], P2: this.sfr[0xA0], P3: this.sfr[0xB0],
        TCON: this.sfr[0x88], TMOD: this.sfr[0x89], TL0: this.sfr[0x8A], TH0: this.sfr[0x8C],
        TL1: this.sfr[0x8B], TH1: this.sfr[0x8D], IE: this.sfr[0xA8], IP: this.sfr[0xB8],
        SCON: this.sfr[0x98], SBUF: this.sfr[0x99], PCON: this.sfr[0x87],
      },
      pins: { P0: p[0], P1: p[1], P2: p[2], P3: p[3] },
      wave,
      uart_tx_bytes: this.uartTxBytes.slice(-512),
      uart_tx_text: uartText.slice(-512),
      uart_wired: this.uartLink.tx,
    };
  }
}
