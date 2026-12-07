import test from "node:test";
import assert from "node:assert/strict";
import { createDecipheriv, createECDH, createPublicKey, createVerify, hkdfSync } from "node:crypto";
import { encryptPayload, generateVAPIDKeys, sendNotification, signVAPID } from "../server/push.js";

const hkdf = (ikm, salt, info, length) => Buffer.from(hkdfSync("sha256", ikm, salt, info, length));

// Decrypt-side mirror of RFC 8291, acting as the browser's push service.
function decryptPayload(body, clientECDH, authSecret) {
  const salt = body.subarray(0, 16);
  const idLength = body[20];
  const serverRaw = body.subarray(21, 21 + idLength);
  const ciphertext = body.subarray(21 + idLength);
  const clientRaw = clientECDH.getPublicKey();
  const sharedSecret = clientECDH.computeSecret(serverRaw);
  const ikm = hkdf(sharedSecret, authSecret, Buffer.concat([Buffer.from("WebPush: info\0"), clientRaw, serverRaw]), 32);
  const cek = hkdf(ikm, salt, Buffer.from("Content-Encoding: aes128gcm\0"), 16);
  const nonce = hkdf(ikm, salt, Buffer.from("Content-Encoding: nonce\0"), 12);
  const decipher = createDecipheriv("aes-128-gcm", cek, nonce);
  decipher.setAuthTag(ciphertext.subarray(ciphertext.length - 16));
  const plaintext = Buffer.concat([decipher.update(ciphertext.subarray(0, ciphertext.length - 16)), decipher.final()]);
  assert.equal(plaintext[plaintext.length - 1], 0x02, "padding delimiter");
  return plaintext.subarray(0, plaintext.length - 1).toString("utf8");
}

function rawSignatureToDER(raw) {
  const trim = (bytes) => {
    let start = 0;
    while (start < bytes.length - 1 && bytes[start] === 0) start += 1;
    const value = bytes.subarray(start);
    return value[0] & 0x80 ? Buffer.concat([Buffer.from([0]), value]) : value;
  };
  const r = trim(raw.subarray(0, 32));
  const s = trim(raw.subarray(32));
  const body = Buffer.concat([Buffer.from([0x02, r.length]), r, Buffer.from([0x02, s.length]), s]);
  return Buffer.concat([Buffer.from([0x30, body.length]), body]);
}

test("VAPID keys and signed JWTs verify against the public key", () => {
  const keys = generateVAPIDKeys();
  assert.equal(Buffer.from(keys.publicKey, "base64url").length, 65);
  const token = signVAPID("https://fcm.googleapis.com", keys);
  const [header, payload, signature] = token.split(".");
  // JWT ES256 carries a raw r||s signature; OpenSSL verify wants DER.
  const der = rawSignatureToDER(Buffer.from(signature, "base64url"));
  const verified = createVerify("SHA256").update(`${header}.${payload}`).verify(
    createPublicKey({ key: { kty: "EC", crv: "P-256", x: Buffer.from(keys.publicKey, "base64url").subarray(1, 33).toString("base64url"), y: Buffer.from(keys.publicKey, "base64url").subarray(33, 65).toString("base64url") }, format: "jwk" }),
    der
  );
  assert.equal(verified, true);
  const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  assert.equal(claims.aud, "https://fcm.googleapis.com");
});

test("aes128gcm payloads round-trip with the browser-side decryption", () => {
  const clientECDH = createECDH("prime256v1");
  clientECDH.generateKeys();
  const authSecret = Buffer.from("test-auth-secret-16b!".slice(0, 16));
  const body = encryptPayload("提醒：房贷还款日", clientECDH.getPublicKey().toString("base64url"), authSecret.toString("base64url"));
  const plaintext = decryptPayload(body, clientECDH, authSecret);
  assert.equal(plaintext, "提醒：房贷还款日");
});

test("sendNotification posts a signed encrypted request (local mock)", async () => {
  const keys = generateVAPIDKeys();
  const clientECDH = createECDH("prime256v1");
  clientECDH.generateKeys();
  const authSecret = Buffer.from("another-secret-16!");
  const { createServer } = await import("node:http");
  const received = {};
  const server = createServer((request, response) => {
    const chunks = [];
    request.on("data", (chunk) => chunks.push(chunk));
    request.on("end", () => {
      received.authorization = request.headers.authorization;
      received.encoding = request.headers["content-encoding"];
      received.body = Buffer.concat(chunks);
      response.writeHead(201).end();
    });
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const endpoint = `http://127.0.0.1:${server.address().port}/push/send`;
  const status = await sendNotification(endpoint, "推送内容", { ...keys, p256dh: clientECDH.getPublicKey().toString("base64url"), auth: authSecret.toString("base64url") });
  assert.equal(status, 201);
  assert.match(received.authorization, /^vapid t=/);
  assert.equal(received.encoding, "aes128gcm");
  const decrypted = decryptPayload(received.body, clientECDH, authSecret);
  assert.equal(decrypted, "推送内容");
  server.close();
});
