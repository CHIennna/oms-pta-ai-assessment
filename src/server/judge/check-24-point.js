'use strict';
// Exact rational arithmetic and a restricted parser. Never executes contestant output.
module.exports = function check24Point(input, output, expected) {
  const tokens = String(input).trim().split(/\s+/);
  if (tokens.length !== 4 || tokens.some(t => !/^(?:[1-9]|1[0-3])$/.test(t))) return false;
  const text = String(output ?? '').replace(/\r\n?/g, '\n').trim();
  if (text === '-1') return String(expected).trim() === '-1';
  if (text.length > 4096 || /[\r\n]/.test(text)) return false;
  let at = 0, count = 0, operators = 0;
  const used = [];
  const skip = () => { while (at < text.length && /[ \t]/.test(text[at])) at++; };
  function gcd(a,b) { if (a < 0n) a = -a; if (b < 0n) b = -b; while (b) [a,b] = [b,a%b]; return a; }
  function rat(n,d) { if (!d) throw Error('division by zero'); if (d<0n) {n=-n;d=-d;} const g=gcd(n,d);return [n/g,d/g]; }
  function combine(a,b,op) {
    if (++operators > 3) throw Error('too many operators');
    const [x,y]=a,[u,v]=b;
    if(op==='+')return rat(x*v+y*u,y*v);
    if(op==='-')return rat(x*v-y*u,y*v);
    if(op==='*')return rat(x*u,y*v);
    return rat(x*v,y*u);
  }
  function atom(depth) {
    if(depth>256)throw Error('nesting limit');
    skip();
    if(text[at]==='('){at++;const a=expr(depth+1);skip();if(text[at]!==')')throw Error('missing )');at++;return a;}
    const start=at;
    while(at<text.length&&/[0-9]/.test(text[at]))at++;
    const s=text.slice(start,at);
    if(!/^(?:[1-9]|1[0-3])$/.test(s)||++count>4)throw Error('invalid operand');
    used.push(Number(s));return [BigInt(s),1n];
  }
  function term(depth){let a=atom(depth);skip();while(text[at]==='*'||text[at]==='/'){const op=text[at++];a=combine(a,atom(depth),op);skip();}return a;}
  function expr(depth){let a=term(depth);skip();while(text[at]==='+'||text[at]==='-'){const op=text[at++];a=combine(a,term(depth),op);skip();}return a;}
  try {const [n,d]=expr(0);skip();return at===text.length && count===4 && operators===3 && n===24n*d && used.sort((a,b)=>a-b).join(',')===tokens.map(Number).sort((a,b)=>a-b).join(',');}
  catch (_) {return false;}
};
