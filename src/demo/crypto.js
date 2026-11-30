// Browser stand-in for the parts of node:crypto the server uses. The demo keeps
// everything in one browser, so this favours small and synchronous over strong.
class Bytes extends Uint8Array {
  toString(encoding) {
    if (encoding !== "hex") return new TextDecoder().decode(this);
    return Array.from(this, (b) => b.toString(16).padStart(2, "0")).join("");
  }
}
const fromHex = (hex) =>
  Bytes.from(String(hex).match(/../g) || [], (h) => parseInt(h, 16));
if (!globalThis.Buffer)
  globalThis.Buffer = {
    from: (v, enc) =>
      enc === "hex" ? fromHex(v) : Bytes.from(new TextEncoder().encode(v)),
  };
export function randomBytes(n) {
  return crypto.getRandomValues(new Bytes(n));
}
// Compact synchronous SHA-256.
const K = Uint32Array.from(
  Array.from({ length: 64 }, (_, i) => {
    let n = 2,
      found = -1;
    for (; found < i; n++) {
      let prime = true;
      for (let d = 2; d * d <= n; d++) if (n % d === 0) prime = false;
      if (prime) found++;
    }
    return (Math.cbrt(n - 1) % 1) * 2 ** 32;
  }),
);
function sha256(bytes) {
  const H = Uint32Array.of(
      0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
      0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
    ),
    len = bytes.length,
    total = Math.ceil((len + 9) / 64) * 64,
    m = new Uint8Array(total),
    w = new Uint32Array(64),
    r = (x, n) => (x >>> n) | (x << (32 - n));
  m.set(bytes);
  m[len] = 0x80;
  new DataView(m.buffer).setUint32(total - 4, len * 8);
  for (let o = 0; o < total; o += 64) {
    for (let i = 0; i < 16; i++)
      w[i] =
        (m[o + i * 4] << 24) | (m[o + i * 4 + 1] << 16) |
        (m[o + i * 4 + 2] << 8) | m[o + i * 4 + 3];
    for (let i = 16; i < 64; i++) {
      const a = w[i - 15],
        b = w[i - 2];
      w[i] =
        w[i - 16] + (r(a, 7) ^ r(a, 18) ^ (a >>> 3)) + w[i - 7] +
        (r(b, 17) ^ r(b, 19) ^ (b >>> 10));
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const t1 =
          h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i],
        t2 = (r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & b) ^ (a & c) ^ (b & c));
      h = g; g = f; f = e; e = (d + t1) | 0;
      d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    H[0] += a; H[1] += b; H[2] += c; H[3] += d;
    H[4] += e; H[5] += f; H[6] += g; H[7] += h;
  }
  const out = new Bytes(32);
  for (let i = 0; i < 8; i++) new DataView(out.buffer).setUint32(i * 4, H[i]);
  return out;
}
const enc = (v) => (typeof v === "string" ? new TextEncoder().encode(v) : v);
export function createHash() {
  let data = new Uint8Array();
  const h = {
    update(v) {
      const next = enc(v),
        joined = new Uint8Array(data.length + next.length);
      joined.set(data);
      joined.set(next, data.length);
      data = joined;
      return h;
    },
    digest: (encoding) => sha256(data).toString(encoding),
  };
  return h;
}
// Stretched salted SHA-256 in place of scrypt; keylen is fixed at 64 bytes.
export function scryptSync(pass, salt, keylen = 64) {
  let block = sha256(enc(salt + ":" + pass));
  for (let i = 0; i < 2000; i++) block = sha256(block);
  const out = new Bytes(keylen);
  for (let o = 0; o < keylen; o += 32) {
    out.set(block.subarray(0, Math.min(32, keylen - o)), o);
    block = sha256(block);
  }
  return out;
}
export function timingSafeEqual(a, b) {
  if (a.length !== b.length) throw RangeError("Input buffers must have the same length");
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}
