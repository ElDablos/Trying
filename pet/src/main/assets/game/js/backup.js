// Backup codes: the whole save, squeezed into text you can send to yourself. Nothing leaves the phone unless you send it.
(() => {
  const HEAD = 'BLIP1.', through = async (bytes, s) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(s)).arrayBuffer());
  async function pack(S) {
    const b = await through(new TextEncoder().encode(JSON.stringify(S)), new CompressionStream('gzip')); let t = ''; for (let i = 0; i < b.length; i += 8192) t += String.fromCharCode(...b.subarray(i, i + 8192)); return HEAD + btoa(t);
  }
  // A code may come from anywhere: strip markup, drop odd keys, undo any preview clock skew.
  function clean(v, skew, key) {
    if (typeof v === 'string') return v.replace(/[<>`]/g, '').replace(/"/g, '\u201d'); if (typeof v === 'number') return v > 1e12 && key !== 'skew' ? v - skew : v; if (Array.isArray(v)) return v.map(q => clean(q, skew));
    if (v && typeof v === 'object') { const o = {}; for (const k of Object.keys(v)) if (!/[<>"`]|^__proto__$|^constructor$/.test(k)) o[k] = clean(v[k], skew, k); return o; } return v;
  }
  async function unpack(text) {
    try {
      const code = String(text).replace(/\s+/g, ''), i = code.indexOf(HEAD); if (i < 0) return null; const raw = atob(code.slice(i + HEAD.length).match(/^[A-Za-z0-9+/=]*/)[0]), bytes = Uint8Array.from(raw, c => c.charCodeAt(0));
      const j = JSON.parse(new TextDecoder().decode(await through(bytes, new DecompressionStream('gzip')))), S = clean(j, +j.skew || 0); S.skew = 0;
      if (S.v !== 1 || !Number.isFinite(S.last) || !Number.isFinite(S.coins) || !S.inv || !S.own || !S.use || !S.set || !S.count || !S.brain && !S.pet && !S.egg || !Array.isArray(S.garden) || S.garden.length !== 4) return null;
      if (S.pet && (!DATA.SPECIES[S.pet.species] || !S.pet.brain || !S.pet.g || typeof S.pet.name !== 'string')) return null; if (S.mate && (!DATA.SPECIES[S.mate.species] || !S.mate.g || !Number.isFinite(S.mate.rel))) delete S.mate; SIM.upgrade(S); SIM.advance(JSON.parse(JSON.stringify(S)), S.last + SIM.HOUR); return S;   // if an hour can be lived, it is a working save
    } catch (e) { return null; }
  }
  globalThis.BACKUP = { pack, unpack };
})();
