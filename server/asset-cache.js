// Distinct representation keys keep compressed and plain sizes accountable.
// Concurrent readers of a cold asset share the same read or compression job.
export class AssetCache {
  #entries = new Map();
  #loading = new Map();
  #bytes = 0;
  constructor({maxBytes = 24 * 1024 * 1024, maxEntries = 768} = {}) {
    this.maxBytes = maxBytes;
    this.maxEntries = maxEntries;
  }
  get bytes() { return this.#bytes; }

  #forget(key) {
    const hit = this.#entries.get(key);
    if (hit) {
      this.#bytes -= hit.value.byteLength;
      this.#entries.delete(key);
    }
  }

  async get(key, version, load) {
    const hit = this.#entries.get(key);
    if (hit?.version === version) {
      this.#entries.delete(key);
      this.#entries.set(key, hit);
      return hit.value;
    }
    this.#forget(key);
    const pending = this.#loading.get(key);
    if (pending?.version === version) return pending.promise;
    const job = {version, promise: Promise.resolve().then(load)};
    this.#loading.set(key, job);
    try {
      const value = await job.promise;
      // If a new version arrived first, only the original caller gets these bytes.
      if (this.#loading.get(key) === job && value.byteLength <= this.maxBytes && this.maxEntries > 0) {
        while (this.#entries.size >= this.maxEntries || this.#bytes + value.byteLength > this.maxBytes) {
          this.#forget(this.#entries.keys().next().value);
        }
        this.#entries.set(key, {version, value});
        this.#bytes += value.byteLength;
      }
      return value;
    } finally {
      if (this.#loading.get(key) === job) this.#loading.delete(key);
    }
  }
}

export function gzipAccepted(header) {
  if (!header) return false;
  let fallback = false;
  for (const entry of header.toLowerCase().split(',')) {
    const [name, ...options] = entry.split(';').map(part => part.trim());
    if (name !== 'gzip' && name !== '*') continue;
    const weight = options.find(part => /^q\s*=/.test(part));
    const q = weight === undefined ? 1 : Number(weight.slice(weight.indexOf('=') + 1));
    const accepted = q > 0 && q <= 1;
    if (name === 'gzip') return accepted;
    fallback = accepted;
  }
  return fallback;
}

export function matchesValidator(header, etag) {
  const target = etag.replace(/^W\//, '');
  return Boolean(header?.split(',').some(token => {
    const tag = token.trim();
    return tag === '*' || tag.replace(/^W\//, '') === target;
  }));
}
