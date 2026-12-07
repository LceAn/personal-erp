/**
 * Zero-dependency Web Push: VAPID (ES256 JWT) signing and RFC 8291
 * aes128gcm payload encryption on top of node:crypto.
 */
import { createCipheriv, createECDH, createHash, createPrivateKey, createSign, generateKeyPairSync, hkdfSync, randomBytes } from "node:crypto";

const readPKCS8 = (base64url) => createPrivateKey({ key: Buffer.from(base64url, "base64url"), format: "der", type: "pkcs8" });

const b64u = (value) => Buffer.from(value).toString("base64url");

export function generateVAPIDKeys() {
  const { publicKey, privateKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  const jwk = publicKey.export({ format: "jwk" });
  const raw = Buffer.concat([Buffer.from([0x04]), Buffer.from(jwk.x, "base64url"), Buffer.from(jwk.y, "base64url")]);
  return {
    publicKey: raw.toString("base64url"),
    privateKey: privateKey.export({ type: "pkcs8", format: "der" }).toString("base64url"),
  };
}

// ES256 signatures are DER-encoded by OpenSSL but JWT expects raw r||s (64B).
export function derSignatureToRaw(der) {
  let index = 2;
  if (der[1] & 0x80) index = 2 + (der[1] & 0x7f);
  const read = () => {
    const length = der[index + 1];
    const value = der.subarray(index + 2, index + 2 + length);
    index += 2 + length;
    const out = Buffer.alloc(32);
    // DER integers may carry a leading 0x00 or sign bit; the low 32 bytes are
    // always the value itself.
    value.subarray(value.length - 32).copy(out, 0);
    return out;
  };
  const r = read();
  const s = read();
  return Buffer.concat([r, s]);
}

export function signVAPID(audience, keys, subject = "mailto:admin@personal-erp.local") {
  const header = b64u(JSON.stringify({ typ: "JWT", alg: "ES256" }));
  const payload = b64u(JSON.stringify({ aud: audience, exp: Math.floor(Date.now() / 1000) + 43_200, sub: subject }));
  const data = `${header}.${payload}`;
  const der = createSign("SHA256").update(data).sign(readPKCS8(keys.privateKey));
  return `${data}.${b64u(derSignatureToRaw(der))}`;
}

const hkdf = (ikm, salt, info, length) => Buffer.from(hkdfSync("sha256", ikm, salt, info, length));

/** RFC 8291 aes128gcm: returns the request body for the push service. */
export function encryptPayload(payload, p256dhB64u, authB64u) {
  const clientRaw = Buffer.from(p256dhB64u, "base64url");
  if (clientRaw.length !== 65 || clientRaw[0] !== 0x04) throw new Error("无效的推送公钥");
  const authSecret = Buffer.from(authB64u, "base64url");
  const ecdh = createECDH("prime256v1");
  ecdh.generateKeys();
  const sharedSecret = ecdh.computeSecret(clientRaw);
  const serverRaw = ecdh.getPublicKey();
  const ikm = hkdf(sharedSecret, authSecret, Buffer.concat([Buffer.from("WebPush: info\0"), clientRaw, serverRaw]), 32);
  const salt = randomBytes(16);
  const contentEncryptionKey = hkdf(ikm, salt, Buffer.from("Content-Encoding: aes128gcm\0"), 16);
  const nonce = hkdf(ikm, salt, Buffer.from("Content-Encoding: nonce\0"), 12);
  const cipher = createCipheriv("aes-128-gcm", contentEncryptionKey, nonce);
  const encrypted = Buffer.concat([
    cipher.update(Buffer.concat([Buffer.from(payload, "utf8"), Buffer.from([0x02])])),
    cipher.final(),
    cipher.getAuthTag(),
  ]);
  const recordSize = Buffer.from([0, 0, 16, 0]); // 4096-byte records
  const header = Buffer.concat([salt, recordSize, Buffer.from([serverRaw.length]), serverRaw]);
  return Buffer.concat([header, encrypted]);
}

export async function sendNotification(endpoint, payload, keys, subject) {
  const audience = new URL(endpoint).origin;
  const token = signVAPID(audience, keys, subject);
  const body = encryptPayload(payload, keys.p256dh, keys.auth);
  // sendNotification receives the full subscription via `keys`; callers pass
  // { publicKey, privateKey, p256dh, auth }.
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      authorization: `vapid t=${token}, k=${keys.publicKey}`,
      "content-encoding": "aes128gcm",
      "content-type": "application/octet-stream",
      ttl: "86400",
      "content-length": body.length,
    },
    body,
  });
  return response.status;
}

export function contentPayloadHash(payload) {
  return createHash("sha256").update(payload).digest("hex").slice(0, 32);
}

export function randomAuthSecret() {
  return randomBytes(16).toString("base64url");
}
