// Imita, na memória, os comandos do Upstash Redis que o site usa.
module.exports = () => {
  const d = new Map();
  const l = k => { if (!d.has(k)) d.set(k, []); return d.get(k); };
  const rodar = ([cmd, ...a]) => {
    switch (cmd) {
      case 'LRANGE': return l(a[0]).slice(a[1], a[2] + 1);
      case 'LLEN': return l(a[0]).length;
      case 'LPUSH': return l(a[0]).unshift(a[1]);
      case 'LREM': { const i = l(a[0]).indexOf(a[2]); if (i < 0) return 0; l(a[0]).splice(i, 1); return 1; }
      case 'SET': if (a.includes('NX') && d.has(a[0])) return null; d.set(a[0], a[1]); return 'OK';
      case 'INCR': d.set(a[0], Number(d.get(a[0]) || 0) + 1); return d.get(a[0]);
      case 'DEL': return d.delete(a[0]) ? 1 : 0;
      case 'EVAL': { // só o script de aprovar: tira da fila e põe no mural
        const [, , fila, mural, bruto] = a;
        if (!rodar(['LREM', fila, 1, bruto])) return 0;
        rodar(['LPUSH', mural, bruto]);
        return 1;
      }
      default: throw new Error('comando não imitado: ' + cmd);
    }
  };
  return { dados: d, rodar };
};
