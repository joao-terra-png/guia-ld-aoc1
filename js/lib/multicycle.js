/*
 * Modelo ciclo a ciclo do processador multiciclo da disciplina (riscvmulti.sv, Lab 10).
 * Segue o Verilog linha a linha:
 *   estados FETCH_INSTR(0) WAIT_INSTR(1) FETCH_REGS(2) EXECUTE(3) LOAD(4) WAIT_DATA(5) STORE(6);
 *   memória síncrona (mem.sv): ReadData é registrado na borda, então o dado lido aparece
 *   um ciclo depois do endereço (por isso existem WAIT_INSTR e WAIT_DATA).
 * signals() calcula os fios combinacionais do estado atual; tick() é a borda de subida.
 */
(function (root) {
'use strict';
const LD = root.LDAOC = root.LDAOC || {};

const STATES = ['FETCH_INSTR', 'WAIT_INSTR', 'FETCH_REGS', 'EXECUTE', 'LOAD', 'WAIT_DATA', 'STORE'];
const S = { FETCH_INSTR: 0, WAIT_INSTR: 1, FETCH_REGS: 2, EXECUTE: 3, LOAD: 4, WAIT_DATA: 5, STORE: 6 };
const u32 = x => x >>> 0;
const s32 = x => x | 0;
const bit = (x, i) => (x >>> i) & 1;
const bits = (x, hi, lo) => (x >>> lo) & ((hi - lo === 31) ? 0xffffffff : ((1 << (hi - lo + 1)) - 1));

function decode(instr) {
  const op = instr & 0x7f;
  const d = {
    isALUreg: op === 0x33, isALUimm: op === 0x13, isBranch: op === 0x63, isJALR: op === 0x67,
    isJAL: op === 0x6f, isAUIPC: op === 0x17, isLUI: op === 0x37, isLoad: op === 0x03,
    isStore: op === 0x23, isSYSTEM: op === 0x73
  };
  d.isEBREAK = d.isSYSTEM && bits(instr, 14, 12) === 0;
  const sgn = bit(instr, 31);
  d.Uimm = u32(instr & 0xfffff000);
  d.Iimm = u32(s32(instr) >> 20);
  d.Simm = u32(((s32(instr) >> 25) << 5) | bits(instr, 11, 7));
  d.Bimm = u32((sgn ? 0xfffff000 : 0) | (bit(instr, 7) << 11) | (bits(instr, 30, 25) << 5) | (bits(instr, 11, 8) << 1));
  d.Jimm = u32((sgn ? 0xfff00000 : 0) | (bits(instr, 19, 12) << 12) | (bit(instr, 20) << 11) | (bits(instr, 30, 21) << 1));
  d.rs1Id = bits(instr, 19, 15); d.rs2Id = bits(instr, 24, 20); d.rdId = bits(instr, 11, 7);
  d.funct3 = bits(instr, 14, 12); d.funct7 = bits(instr, 31, 25);
  return d;
}

function createMulti(memBytes, opts) {
  opts = opts || {};
  const words = (opts.words || 256);
  const mem = new Uint8Array(words * 4);
  if (memBytes) mem.set(memBytes.subarray ? memBytes.subarray(0, mem.length) : memBytes.slice(0, mem.length));
  const cpu = {
    mem, regs: new Uint32Array(32), PC: 0, instr: 0, rs1: 0, rs2: 0, state: S.FETCH_INSTR,
    ReadData: 0, halt: false, cycle: 0, instrs: 0, instrStart: 0, lastWrite: null, lastRegWrite: null
  };
  const idx = a => ((a >>> 2) % words) * 4;
  const readWord = a => { const i = idx(a); return u32(mem[i] | mem[i + 1] << 8 | mem[i + 2] << 16 | mem[i + 3] << 24); };

  // ---------------------------------------------------------------- lógica combinacional
  cpu.signals = function () {
    const { instr, rs1, rs2, PC, state } = cpu;
    const d = decode(instr);
    const SrcA = rs1, SrcB = (d.isALUreg || d.isBranch) ? rs2 : d.Iimm;
    const aluPlus = u32(SrcA + SrcB);
    const aluMinus = u32(SrcA - SrcB);
    const LTU = SrcA < SrcB ? 1 : 0;
    const LT = (bit(SrcA, 31) ^ bit(SrcB, 31)) ? bit(SrcA, 31) : LTU;
    const EQ = aluMinus === 0 ? 1 : 0;
    const sh = SrcB & 31;
    let ALUResult;
    switch (d.funct3) {
      case 0: ALUResult = (bit(d.funct7, 5) & bit(instr, 5)) ? aluMinus : aluPlus; break;
      case 1: ALUResult = u32(SrcA << sh); break;
      case 2: ALUResult = LT; break;
      case 3: ALUResult = LTU; break;
      case 4: ALUResult = u32(SrcA ^ SrcB); break;
      case 5: ALUResult = bit(instr, 30) ? u32(s32(SrcA) >> sh) : u32(SrcA >>> sh); break;
      case 6: ALUResult = u32(SrcA | SrcB); break;
      case 7: ALUResult = u32(SrcA & SrcB); break;
    }
    let takeBranch;
    switch (d.funct3) {
      case 0: takeBranch = EQ; break; case 1: takeBranch = 1 - EQ; break;
      case 4: takeBranch = LT; break; case 5: takeBranch = 1 - LT; break;
      case 6: takeBranch = LTU; break; case 7: takeBranch = 1 - LTU; break;
      default: takeBranch = 0;
    }
    const PCplus4 = u32(PC + 4);
    const PCTarget = u32(PC + (d.isJAL ? d.Jimm : d.isAUIPC ? d.Uimm : d.Bimm));
    const PCNext = ((d.isBranch && takeBranch) || d.isJAL) ? PCTarget : d.isJALR ? u32(aluPlus & ~1) : PCplus4;
    const LoadStoreAddress = u32(rs1 + (d.isStore ? d.Simm : d.Iimm));
    const Address = (state === S.FETCH_INSTR || state === S.WAIT_INSTR) ? PC : LoadStoreAddress;
    const MemWrite = state === S.STORE ? 1 : 0;
    // load: escolhe byte/meia palavra dentro da palavra lida
    const byteAcc = (d.funct3 & 3) === 0, halfAcc = (d.funct3 & 3) === 1;
    const RD = cpu.ReadData;
    const LOAD_halfword = bit(LoadStoreAddress, 1) ? bits(RD, 31, 16) : bits(RD, 15, 0);
    const LOAD_byte = bit(LoadStoreAddress, 0) ? (LOAD_halfword >>> 8) & 0xff : LOAD_halfword & 0xff;
    const LOAD_sign = (1 - bit(d.funct3, 2)) & (byteAcc ? bit(LOAD_byte, 7) : bit(LOAD_halfword, 15));
    const LOAD_data = byteAcc ? u32((LOAD_sign ? 0xffffff00 : 0) | LOAD_byte)
      : halfAcc ? u32((LOAD_sign ? 0xffff0000 : 0) | LOAD_halfword) : RD;
    // store: replica o byte/meia palavra na posição certa
    const a0 = bit(LoadStoreAddress, 0), a1 = bit(LoadStoreAddress, 1);
    const b0 = rs2 & 0xff, b1 = (rs2 >>> 8) & 0xff, b2 = (rs2 >>> 16) & 0xff, b3 = (rs2 >>> 24) & 0xff;
    const WriteData = u32(b0 | ((a0 ? b0 : b1) << 8) | ((a1 ? b0 : b2) << 16) | ((a0 ? b0 : a1 ? b1 : b3) << 24));
    const STORE_wmask = byteAcc ? (a1 ? (a0 ? 8 : 4) : (a0 ? 2 : 1)) : halfAcc ? (a1 ? 12 : 3) : 15;
    const WriteMask = MemWrite ? STORE_wmask : 0;
    const writeBackEn = ((state === S.WAIT_DATA && d.isLoad) ||
      (state === S.EXECUTE && (d.isALUreg || d.isALUimm || d.isJALR || d.isJAL || d.isLUI || d.isAUIPC))) ? 1 : 0;
    const writeBackData = d.isLoad ? LOAD_data : (d.isJALR || d.isJAL) ? PCplus4 : d.isAUIPC ? PCTarget : d.isLUI ? d.Uimm : ALUResult;
    return Object.assign(d, {
      state, stateName: STATES[state], PC, instr, rs1, rs2, ReadData: RD,
      SrcA, SrcB, aluPlus, aluMinus, LT, LTU, EQ, ALUResult, takeBranch,
      PCplus4, PCTarget, PCNext, LoadStoreAddress, Address, MemWrite, WriteData, WriteMask,
      LOAD_data, writeBackEn, writeBackData
    });
  };

  // ---------------------------------------------------------------- borda de subida
  cpu.tick = function () {
    if (cpu.halt) return null;
    const sg = cpu.signals();
    const d = sg;
    cpu.lastRegWrite = null; cpu.lastWrite = null;
    // memória (mem.sv): escreve (com máscara) e registra a leitura do endereço atual
    const oldWord = readWord(sg.Address);
    if (sg.MemWrite) {
      const i = idx(sg.Address);
      for (let k = 0; k < 4; k++) if ((sg.WriteMask >> k) & 1) mem[i + k] = (sg.WriteData >>> (8 * k)) & 0xff;
      cpu.lastWrite = { addr: u32(sg.Address & ~3), mask: sg.WriteMask, value: readWord(sg.Address) };
    }
    const nextReadData = oldWord;
    // banco de registradores
    if (sg.writeBackEn && sg.rdId !== 0) {
      cpu.regs[sg.rdId] = sg.writeBackData;
      cpu.lastRegWrite = { reg: sg.rdId, value: sg.writeBackData };
    }
    let next = cpu.state, endsInstr = false;
    switch (cpu.state) {
      case S.FETCH_INSTR: next = S.WAIT_INSTR; break;
      case S.WAIT_INSTR: cpu.instr = cpu.ReadData; next = S.FETCH_REGS; break;
      case S.FETCH_REGS: {
        const dn = decode(cpu.instr);
        cpu.rs1 = dn.rs1Id ? cpu.regs[dn.rs1Id] : 0;
        cpu.rs2 = dn.rs2Id ? cpu.regs[dn.rs2Id] : 0;
        next = S.EXECUTE; break;
      }
      case S.EXECUTE:
        if (!d.isSYSTEM) cpu.PC = sg.PCNext;
        else { cpu.halt = d.isEBREAK ? 'ebreak: processador parado' : 'ecall/instrução de sistema: o processador do lab fica parado aqui'; }
        next = d.isLoad ? S.LOAD : d.isStore ? S.STORE : S.FETCH_INSTR;
        endsInstr = next === S.FETCH_INSTR;
        break;
      case S.LOAD: next = S.WAIT_DATA; break;
      case S.WAIT_DATA: next = S.FETCH_INSTR; endsInstr = true; break;
      case S.STORE: next = S.FETCH_INSTR; endsInstr = true; break;
    }
    cpu.ReadData = nextReadData;
    cpu.state = next;
    cpu.cycle++;
    if (endsInstr) { cpu.instrs++; cpu.instrStart = cpu.cycle; }
    return sg;
  };

  // executa até terminar a instrução atual (volta a FETCH_INSTR); devolve os sinais de cada ciclo
  cpu.stepInstr = function () {
    const out = [];
    do { const sg = cpu.tick(); if (!sg) break; out.push(sg); } while (cpu.state !== S.FETCH_INSTR && !cpu.halt);
    return out;
  };
  cpu.run = function (maxCycles) {
    maxCycles = maxCycles || 100000;
    while (!cpu.halt && cpu.cycle < maxCycles) cpu.tick();
    return cpu;
  };
  cpu.readWord = readWord;
  return cpu;
}

// ciclos por classe de instrução nos dois modelos (lab = riscvmulti.sv; slides = FSM S0–S10 do guia)
function cyclesFor(instr) {
  const d = decode(instr);
  return d.isLoad ? 6 : d.isStore ? 5 : 4;
}
const SLIDES_CYCLES = { lw: 5, sw: 4, R: 4, I: 4, jal: 4, beq: 3 };

LD.multi = { STATES, S, decode, createMulti, cyclesFor, SLIDES_CYCLES };
if (typeof module !== 'undefined' && module.exports) module.exports = LD.multi;
})(typeof window !== 'undefined' ? window : globalThis);
