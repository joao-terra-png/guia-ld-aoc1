/*
 * Montador RV32I + máquina do "Simulador VGA RISC-V" (validados byte a byte contra
 * o riscv64-unknown-elf-as). Arquivo GERADO por tools/extract-rvasm.cjs: não edite o
 * trecho entre os marcadores; ele é cópia literal do simulador original.
 * Layout fixo do Lab 10: .text em 0x000, .data em 0x200, memória de 1 KB.
 *
 * Origem: Simulador DE0-CV, https://github.com/joao-terra-png/simulador-de0-cv
 * Este trecho veio de lá e segue a licença daquele projeto:
 *
 * MIT License
 *
 * Copyright (c) 2026 joao-terra-png e colaboradores
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */
(function (root) {
'use strict';
//@@INICIO@@
// ===================== montador (assembler) =====================
const REG={zero:0,ra:1,sp:2,gp:3,tp:4,t0:5,t1:6,t2:7,s0:8,fp:8,s1:9};
for(let i=0;i<8;i++)REG['a'+i]=10+i;
for(let i=2;i<12;i++)REG['s'+i]=16+i;
for(let i=3;i<7;i++)REG['t'+i]=25+i;
for(let i=0;i<32;i++)REG['x'+i]=i;
const ABI=['zero','ra','sp','gp','tp','t0','t1','t2','s0','s1','a0','a1','a2','a3','a4','a5','a6','a7','s2','s3','s4','s5','s6','s7','s8','s9','s10','s11','t3','t4','t5','t6'];
const TEXT0=0,DATA0=0x200,MEM=1024;
const R_={add:[0,0],sub:[0,32],sll:[1,0],slt:[2,0],sltu:[3,0],xor:[4,0],srl:[5,0],sra:[5,32],or:[6,0],and:[7,0]};
const I_={addi:0,slti:2,sltiu:3,xori:4,ori:6,andi:7};
const SH_={slli:[1,0],srli:[5,0],srai:[5,32]};
const L_={lb:0,lh:1,lw:2,lbu:4,lhu:5};
const S_={sb:0,sh:1,sw:2};
const B_={beq:0,bne:1,blt:4,bge:5,bltu:6,bgeu:7};

function AsmErr(msg){this.msg=msg}
const err=m=>{throw new AsmErr(m)};
function reg(s){const r=REG[String(s).trim().toLowerCase()];if(r===undefined)err(`registrador inválido: "${s}"`);return r}
function num(tok){
  tok=tok.trim();
  if(/^'.'$/.test(tok))return tok.charCodeAt(1);
  if(/^0x[0-9a-f]+$/i.test(tok))return parseInt(tok,16);
  if(/^0b[01]+$/i.test(tok))return parseInt(tok.slice(2),2);
  if(/^\d+$/.test(tok))return parseInt(tok,10);
  return null;
}
function evalx(e,labels,allowUndef){
  e=String(e).trim();if(!e)err('falta um valor');
  let m=e.match(/^%(hi|lo)\((.*)\)$/i);
  if(m){const v=evalx(m[2],labels,allowUndef);if(v===null)return null;return m[1].toLowerCase()==='hi'?((v+0x800)>>>12)&0xfffff:(v<<20)>>20}
  const parts=e.replace(/\s+/g,'').split(/(?=[+-])/);let sum=0;
  for(let p of parts){let sg=1;while(p[0]==='+'||p[0]==='-'){if(p[0]==='-')sg=-sg;p=p.slice(1)}
    if(!p)err(`expressão inválida: "${e}"`);
    let v=num(p);
    if(v===null){if(!/^[A-Za-z_.$][\w.$]*$/.test(p))err(`valor inválido: "${p}"`);
      if(labels[p]===undefined){if(allowUndef)return null;err(`rótulo não definido: "${p}"`)}v=labels[p]}
    sum+=sg*v}
  return sum|0;
}
function fits12(v){return v>=-2048&&v<=2047}
function imm12(v){if(!fits12(v))err(`imediato ${v} não cabe em 12 bits (-2048…2047)`);return v}
function memop(s,labels){const m=String(s).trim().match(/^(.*)\(\s*([\w]+)\s*\)$/);if(!m)err(`operando de memória inválido: "${s}" (use desloc(reg))`);return[m[1].trim()?evalx(m[1],labels):0,reg(m[2])]}
const enc={
  R:(f7,rs2,rs1,f3,rd,op)=>(f7<<25|rs2<<20|rs1<<15|f3<<12|rd<<7|op)>>>0,
  I:(imm,rs1,f3,rd,op)=>((imm&0xfff)<<20|rs1<<15|f3<<12|rd<<7|op)>>>0,
  S:(imm,rs2,rs1,f3,op)=>(((imm>>5)&0x7f)<<25|rs2<<20|rs1<<15|f3<<12|(imm&0x1f)<<7|op)>>>0,
  B:(imm,rs2,rs1,f3,op)=>(((imm>>12)&1)<<31|((imm>>5)&0x3f)<<25|rs2<<20|rs1<<15|f3<<12|((imm>>1)&0xf)<<8|((imm>>11)&1)<<7|op)>>>0,
  U:(imm20,rd,op)=>((imm20&0xfffff)<<12|rd<<7|op)>>>0,
  J:(imm,rd,op)=>(((imm>>20)&1)<<31|((imm>>1)&0x3ff)<<21|((imm>>11)&1)<<20|((imm>>12)&0xff)<<12|rd<<7|op)>>>0};
function liSeq(rd,v){v|=0;if(fits12(v))return[['addi',[rd,0,v]]];const lo=(v<<20)>>20,hi=((v-lo)>>>12)&0xfffff;return lo?[['lui',[rd,hi]],['addi',[rd,rd,lo]]]:[['lui',[rd,hi]]]}
function liSize(v){return v===null||fits12(v)?1:(((v<<20)>>20)?2:1)}

// expande pseudo-instruções em [op base, operandos numéricos]
function expand(op,a,pc,L){
  const n=k=>{if(a.length!==k)err(`${op} espera ${k} operando(s), recebeu ${a.length}`)};
  const br=(f3,r1,r2,t)=>[['B',[f3,r1,r2,evalx(t,L)-pc]]];
  if(R_[op]){n(3);return[['R',[R_[op][1],reg(a[2]),reg(a[1]),R_[op][0],reg(a[0])]]]}
  if(I_[op]!==undefined){n(3);return[['addiX',[I_[op],reg(a[0]),reg(a[1]),imm12(evalx(a[2],L))]]]}
  if(SH_[op]){n(3);const s=evalx(a[2],L);if(s<0||s>31)err('deslocamento deve ser 0…31');return[['R13',[SH_[op][1],s,reg(a[1]),SH_[op][0],reg(a[0])]]]}
  if(L_[op]!==undefined){n(2);const[o,b]=memop(a[1],L);return[['L',[imm12(o),b,L_[op],reg(a[0])]]]}
  if(S_[op]!==undefined){n(2);const[o,b]=memop(a[1],L);return[['S',[imm12(o),reg(a[0]),b,S_[op]]]]}
  if(B_[op]!==undefined){n(3);return br(B_[op],reg(a[0]),reg(a[1]),a[2])}
  switch(op){
    case 'lui':case 'auipc':{n(2);const v=evalx(a[1],L);if(v<0||v>0xfffff)err('imediato do lui/auipc deve ser 0…0xFFFFF');return[[op,[reg(a[0]),v]]]}
    case 'jal':if(a.length===1)return[['jal',[1,evalx(a[0],L)-pc]]];n(2);return[['jal',[reg(a[0]),evalx(a[1],L)-pc]]];
    case 'jalr':if(a.length===1)return[['jalr',[1,reg(a[0]),0]]];
      if(a.length===2){const[o,b]=memop(a[1],L);return[['jalr',[reg(a[0]),b,imm12(o)]]]}
      n(3);return[['jalr',[reg(a[0]),reg(a[1]),imm12(evalx(a[2],L))]]];
    case 'j':n(1);return[['jal',[0,evalx(a[0],L)-pc]]];
    case 'call':n(1);return[['jal',[1,evalx(a[0],L)-pc]]];
    case 'jr':n(1);return[['jalr',[0,reg(a[0]),0]]];
    case 'ret':n(0);return[['jalr',[0,1,0]]];
    case 'nop':n(0);return[['addiX',[0,0,0,0]]];
    case 'mv':n(2);return[['addiX',[0,reg(a[0]),reg(a[1]),0]]];
    case 'not':n(2);return[['addiX',[4,reg(a[0]),reg(a[1]),-1]]];
    case 'neg':n(2);return[['R',[32,reg(a[1]),0,0,reg(a[0])]]];
    case 'seqz':n(2);return[['addiX',[3,reg(a[0]),reg(a[1]),1]]];
    case 'snez':n(2);return[['R',[0,reg(a[1]),0,3,reg(a[0])]]];
    case 'li':case 'la':{n(2);return liSeq(reg(a[0]),evalx(a[1],L)).map(([o,x])=>o==='addi'?['addiX',[0,x[0],x[1],x[2]]]:[o,x])}
    case 'beqz':n(2);return br(0,reg(a[0]),0,a[1]);
    case 'bnez':n(2);return br(1,reg(a[0]),0,a[1]);
    case 'blez':n(2);return br(5,0,reg(a[0]),a[1]);
    case 'bgez':n(2);return br(5,reg(a[0]),0,a[1]);
    case 'bltz':n(2);return br(4,reg(a[0]),0,a[1]);
    case 'bgtz':n(2);return br(4,0,reg(a[0]),a[1]);
    case 'bgt':n(3);return br(4,reg(a[1]),reg(a[0]),a[2]);
    case 'ble':n(3);return br(5,reg(a[1]),reg(a[0]),a[2]);
    case 'bgtu':n(3);return br(6,reg(a[1]),reg(a[0]),a[2]);
    case 'bleu':n(3);return br(7,reg(a[1]),reg(a[0]),a[2]);
    case 'ebreak':n(0);return[['raw',[0x00100073]]];
    case 'ecall':n(0);return[['raw',[0x00000073]]];
  }
  err(`instrução desconhecida: "${op}"`);
}
function encode([k,x]){
  switch(k){
    case 'R':return enc.R(x[0],x[1],x[2],x[3],x[4],0x33);
    case 'R13':return enc.R(x[0],x[1],x[2],x[3],x[4],0x13);
    case 'addiX':return enc.I(x[3],x[2],x[0],x[1],0x13);
    case 'L':return enc.I(x[0],x[1],x[2],x[3],0x03);
    case 'S':return enc.S(x[0],x[1],x[2],x[3],0x23);
    case 'B':{const o=x[3];if(o&1||o<-4096||o>4094)err('destino do desvio fora do alcance');return enc.B(o,x[2],x[1],x[0],0x63)}
    case 'lui':return enc.U(x[1],x[0],0x37);
    case 'auipc':return enc.U(x[1],x[0],0x17);
    case 'jal':{const o=x[1];if(o&1||o<-(1<<20)||o>=(1<<20))err('destino do salto fora do alcance');return enc.J(o,x[0],0x6f)}
    case 'jalr':return enc.I(x[2],x[1],0,x[0],0x67);
    case 'raw':return x[0]>>>0;
  }
}
function splitArgs(s){const out=[];let d=0,cur='';for(const ch of s){if(ch==='('){d++}if(ch===')'){d--}if(ch===','&&d===0){out.push(cur);cur=''}else cur+=ch}if(cur.trim())out.push(cur);return out.map(t=>t.trim())}

function assemble(src){
  const lines=src.split('\n'),stmts=[],errors=[];
  lines.forEach((raw,i)=>{
    let s=raw.replace(/#.*$/,'').replace(/\/\/.*$/,'');let m;const labs=[];
    while((m=s.match(/^\s*([A-Za-z_.$][\w.$]*)\s*:/))){labs.push(m[1]);s=s.slice(m[0].length)}
    s=s.trim();let op='',args=[];
    if(s){const mm=s.match(/^(\S+)\s*(.*)$/);op=mm[1].toLowerCase();args=splitArgs(mm[2])}
    stmts.push({line:i+1,labs,op,args});
  });
  const L={};let sec='text',loc={text:TEXT0,data:DATA0};
  const dsize=(st)=>{const a=st.args;switch(st.op){
    case '.word':return 4*a.length;case '.half':case '.short':return 2*a.length;case '.byte':return a.length;
    case '.space':case '.zero':case '.skip':return evalx(a[0],L);
    case '.align':case '.p2align':{const al=1<<evalx(a[0],L);return(al-loc[sec]%al)%al}
    case '.balign':{const al=evalx(a[0],L);return(al-loc[sec]%al)%al}
    case '.ascii':case '.asciz':case '.string':{const t=JSON.parse(a.join(','));return t.length+(st.op==='.ascii'?0:1)}
    default:return 0}};
  // passo 1: endereços dos rótulos
  for(const st of stmts){try{
    for(const l of st.labs){if(L[l]!==undefined)err(`rótulo repetido: "${l}"`);L[l]=loc[sec]}
    st.sec=null;
    if(!st.op)continue;
    if(st.op==='.text'){sec='text';continue}
    if(st.op==='.data'||st.op==='.bss'||st.op==='.rodata'){sec='data';continue}
    if(st.op==='.section'){sec=/text/.test(st.args[0]||'')?'text':'data';continue}
    if(st.op==='.equ'||st.op==='.set'){L[st.args[0]]=evalx(st.args[1],L);continue}
    if(st.op[0]==='.'){st.sec=sec;st.addr=loc[sec];st.size=dsize(st);loc[sec]+=st.size;continue}
    st.sec=sec;st.addr=loc[sec];
    st.size=(st.op==='li'||st.op==='la')?liSize(st.args.length===2?evalx(st.args[1],L,true):null)*4:4;
    loc[sec]+=st.size;
  }catch(e){if(e instanceof AsmErr)errors.push({line:st.line,msg:e.msg});else throw e}}
  if(loc.text>DATA0)errors.push({line:0,msg:`código ocupa ${loc.text} bytes e passa de 0x200 (máx. 512 bytes)`});
  if(loc.data>MEM)errors.push({line:0,msg:`dados terminam em 0x${loc.data.toString(16)} e passam de 1 KB (0x400)`});
  // passo 2: codificar
  const mem=new Uint8Array(MEM),pcLine={};
  const put32=(ad,v)=>{for(let k=0;k<4;k++)if(ad+k<MEM)mem[ad+k]=(v>>>(8*k))&255};
  for(const st of stmts){if(st.sec===null||st.sec===undefined||!st.op)continue;try{
    if(st.op[0]==='.'){let ad=st.addr;const a=st.args;
      if(st.op==='.word')for(const x of a){put32(ad,evalx(x,L));ad+=4}
      else if(st.op==='.half'||st.op==='.short')for(const x of a){const v=evalx(x,L);if(ad<MEM)mem[ad]=v&255;if(ad+1<MEM)mem[ad+1]=(v>>8)&255;ad+=2}
      else if(st.op==='.byte')for(const x of a){if(ad<MEM)mem[ad]=evalx(x,L)&255;ad++}
      else if(/^\.(ascii|asciz|string)$/.test(st.op)){const t=JSON.parse(a.join(','));for(const c of t){if(ad<MEM)mem[ad]=c.charCodeAt(0)&255;ad++}}
      else if(!/^\.(space|zero|skip|align|p2align|balign|globl|global|type|size|file|option|attribute)$/.test(st.op))err(`diretiva desconhecida: "${st.op}"`);
      continue}
    const seq=expand(st.op,st.args,st.addr,L);
    if(seq.length*4!==st.size)err('tamanho inesperado (use li com um número)');
    seq.forEach((ins,k)=>{const ad=st.addr+4*k;put32(ad,encode(ins));pcLine[ad]=st.line});
  }catch(e){if(e instanceof AsmErr)errors.push({line:st.line,msg:e.msg});else throw e}}
  return{mem,errors,pcLine,textEnd:loc.text,dataEnd:loc.data};
}
function hexFile(r){
  const w=(ad)=>{let v=0;for(let k=3;k>=0;k--)v=v*256+r.mem[ad+k];return v.toString(16).toUpperCase().padStart(8,'0')};
  const blk=(a0,a1)=>{if(a1<=a0)return'';let s='@'+(a0>>>2).toString(16).toUpperCase().padStart(8,'0')+'\n';const ws=[];for(let a=a0;a<a1;a+=4)ws.push(w(a));for(let i=0;i<ws.length;i+=4)s+=ws.slice(i,i+4).join(' ')+'\n';return s};
  return blk(TEXT0,(r.textEnd+3)&~3)+blk(DATA0,(r.dataEnd+3)&~3);
}

// ===================== máquina (igual ao riscvmulti + top.sv do Lab 10) =====================
function Machine(mem){
  const M={mem:new Uint8Array(mem),x:new Int32Array(32),pc:0,cycles:0,instrs:0,halted:null,ledr:0,hexd:0};
  const word=a=>{const i=((a>>>2)&255)*4,m=M.mem;return(m[i]|m[i+1]<<8|m[i+2]<<16|m[i+3]<<24)};
  M.step=function(){
    const pc=M.pc,ins=word(pc),op=ins&0x7f,rd=(ins>>7)&31,f3=(ins>>12)&7,r1=(ins>>15)&31,r2=(ins>>20)&31,f7=ins>>>25;
    const a=M.x[r1],b=M.x[r2],iI=ins>>20;let nx=(pc+4)|0,wb=null,cyc=4;
    switch(op){
      case 0x33:case 0x13:{const B=op===0x33?b:iI,sh=B&31;let v;
        switch(f3){case 0:v=(op===0x33&&(f7&32))?a-B:a+B;break;case 1:v=a<<sh;break;case 2:v=a<B?1:0;break;case 3:v=(a>>>0)<(B>>>0)?1:0;break;
          case 4:v=a^B;break;case 5:v=(ins>>>30)&1?a>>sh:a>>>sh;break;case 6:v=a|B;break;case 7:v=a&B;break}
        wb=v|0;break}
      case 0x03:{const ad=(a+iI)|0,wd=word(ad);let v;
        if((f3&3)===0){v=(wd>>>(8*(ad&3)))&255;if(!(f3&4)&&v&128)v-=256}
        else if((f3&3)===1){v=(ad&2)?wd>>>16:wd&0xffff;if(!(f3&4)&&v&0x8000)v-=65536}
        else v=wd;
        wb=v|0;cyc=6;break}
      case 0x23:{const sI=((ins>>25)<<5)|((ins>>7)&31),ad=(a+sI)|0,i=((ad>>>2)&255)*4,b0=b&255,b1=(b>>8)&255;
        const wd=((ad&1?b0:(ad&2?(b>>>8)&255:(b>>>24)&255))<<24|(ad&2?b0:(b>>>16)&255)<<16|(ad&1?b0:b1)<<8|b0)>>>0;
        let mask=f3===0?1<<(ad&3):f3===1?(ad&2?12:3):15;
        for(let k=0;k<4;k++)if(mask>>k&1)M.mem[i+k]=(wd>>>(8*k))&255;
        if(ad&256){if(ad&4)M.ledr=wd&1023;if(ad&8)M.hexd=wd&0xffffff}
        cyc=5;break}
      case 0x63:{let t;switch(f3){case 0:t=a===b;break;case 1:t=a!==b;break;case 4:t=a<b;break;case 5:t=a>=b;break;case 6:t=(a>>>0)<(b>>>0);break;case 7:t=(a>>>0)>=(b>>>0);break;default:t=false}
        if(t){const o=((ins>>31)<<12)|(((ins>>7)&1)<<11)|(((ins>>25)&63)<<5)|(((ins>>8)&15)<<1);nx=(pc+o)|0}break}
      case 0x6f:{const o=((ins>>31)<<20)|(((ins>>12)&255)<<12)|(((ins>>20)&1)<<11)|(((ins>>21)&1023)<<1);wb=(pc+4)|0;nx=(pc+o)|0;break}
      case 0x67:wb=(pc+4)|0;nx=((a+iI)&~1)|0;break;
      case 0x37:wb=ins&0xfffff000;break;
      case 0x17:wb=(pc+(ins&0xfffff000))|0;break;
      case 0x73:M.halted=f3===0?'ebreak: processador parado':'instrução de sistema não suportada';M.cycles+=4;M.instrs++;return;
      default:M.halted=`instrução inválida 0x${(ins>>>0).toString(16).padStart(8,'0')} em PC=0x${(pc>>>0).toString(16)} (o programa saiu do código?)`;return;
    }
    if(wb!==null&&rd)M.x[rd]=wb;
    M.pc=nx;M.cycles+=cyc;M.instrs++;
  };
  return M;
}
//@@FIM@@
const api = { assemble, hexFile, Machine, REG, ABI, TEXT0, DATA0, MEM };
root.LDAOC = root.LDAOC || {};
root.LDAOC.rvasm = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
