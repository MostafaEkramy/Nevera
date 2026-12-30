import { browserCheck } from '../preview/codec.mjs';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {randomFillSync} from 'node:crypto';
import {once} from 'node:events';
import {mkdtemp, readFile, rm} from 'node:fs/promises';
import {createServer} from 'node:http';
import {stripTypeScriptTypes} from 'node:module';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import test from 'node:test';
import {gzipSync} from 'node:zlib';
import {
  decodeVerificationFile, encodeVerificationFile, VERIFICATION_MAX_BYTES,
  VERIFICATION_MAX_PARTS, VERIFICATION_PART_CHARS, validateVerificationSignature,
} from '../../src/utils/verificationCodec.ts';

const asPdf = data => new File([data], 'sample.pdf', {type: 'application/pdf'});
const pdfHeader = '%PDF-1.7\n';
const pdfInfo = originalBytes => ({contentType: 'application/pdf', encoding: 'base64', originalBytes});

test('PDF gzip preserves the complete file when decoded', async () => {
  const input = asPdf(pdfHeader + 'a sample document\n'.repeat(5000) + '%%EOF\n');
  const {parts, ...meta} = await encodeVerificationFile(input);
  assert.equal(meta.encoding, 'gzip-base64');
  assert.equal(meta.originalBytes, input.size);
  const output = await decodeVerificationFile(meta, parts);
  assert.equal(output.type, input.type);
  assert.deepEqual(Buffer.from(await output.arrayBuffer()), Buffer.from(await input.arrayBuffer()));
});

test('the full 10 MiB input fits in 27 independently decodable documents', async () => {
  const bytes = randomFillSync(Buffer.alloc(VERIFICATION_MAX_BYTES));
  bytes.write(pdfHeader);
  bytes.write('%%EOF', bytes.length - 5);
  const {parts, ...meta} = await encodeVerificationFile(asPdf(bytes));
  assert.equal(meta.encoding, 'base64');
  assert.equal(parts.length, VERIFICATION_MAX_PARTS);
  assert.ok(parts.slice(0, -1).every(part => part.length === VERIFICATION_PART_CHARS));
  assert.ok(parts.every(part => part.length <= VERIFICATION_PART_CHARS && part.length % 4 === 0));
  const original = await decodeVerificationFile({...meta, partCount: parts.length}, parts);
  assert.deepEqual(Buffer.from(await original.arrayBuffer()), bytes);
});

test('old browsers without a gzip encoder can still upload PDFs', async t => {
  const original = globalThis.CompressionStream;
  globalThis.CompressionStream = undefined;
  t.after(() => { globalThis.CompressionStream = original; });
  const file = asPdf(pdfHeader + 'abc'.repeat(100) + '%%EOF');
  const {parts, ...meta} = await encodeVerificationFile(file);
  assert.equal(meta.encoding, 'base64');
  assert.equal(await (await decodeVerificationFile(meta, parts)).text(), await file.text());
});

test('empty, oversized, spoofed and unsupported uploads are rejected', async () => {
  await assert.rejects(encodeVerificationFile(asPdf('')));
  await assert.rejects(encodeVerificationFile(asPdf(new Uint8Array(VERIFICATION_MAX_BYTES + 1))));
  await assert.rejects(encodeVerificationFile(asPdf('<html>')));
  await assert.rejects(encodeVerificationFile(new File([pdfHeader], 'doc.png', {type: 'image/png'})));
  await assert.rejects(encodeVerificationFile(new File(['<svg/>'], 'doc.svg', {type: 'image/svg+xml'})));
});

test('stored data requires an allowed type, a matching signature, and all expected parts', async () => {
  const data = btoa(pdfHeader);
  const meta = pdfInfo(pdfHeader.length);
  for (const [metadata, parts] of [
    [{...meta, contentType: 'text/html'}, [data]],
    [{...meta, contentType: 'image/jpeg'}, [data]],
    [{...meta, encoding: 'br'}, [data]],
    [{...meta, originalBytes: 1}, [data]],
    [{...meta, originalBytes: VERIFICATION_MAX_BYTES + 1}, [data]],
    [{...meta, originalBytes: pdfHeader.length + 1}, [data]],
    [{...meta, originalBytes: 1.5}, [data]],
    [{...meta, partCount: 2}, [data]],
    [{...meta, contentType: 'image/png', encoding: 'gzip-base64'}, [data]],
    [meta, []], [meta, [null]], [meta, Array(28).fill(data)],
    [meta, ['AAAA=AAA']], [meta, ['!!!!']], [meta, ['VQ==    ']], [meta, ['VQ==', data]],
    [meta, ['A'.repeat(VERIFICATION_PART_CHARS + 4)]],
  ]) await assert.rejects(decodeVerificationFile(metadata, parts));
});

test('gzip output is bounded during decompression and must match the original PDF size and signature', async () => {
  const bytes = Buffer.from(pdfHeader + 'x'.repeat(1024 * 1024));
  const packed = gzipSync(bytes);
  const meta = {...pdfInfo(bytes.length), encoding: 'gzip-base64'};
  await assert.rejects(decodeVerificationFile({...meta, originalBytes: packed.length + 1}, [packed.toString('base64')]));
  await assert.rejects(decodeVerificationFile({...meta, originalBytes: bytes.length + 1}, [packed.toString('base64')]));
  await assert.rejects(decodeVerificationFile(meta, [packed.subarray(0, -1).toString('base64')]));
  bytes.fill(65, 0, pdfHeader.length);
  await assert.rejects(decodeVerificationFile(meta, [gzipSync(bytes).toString('base64')]));
});

test('PNG, JPEG and WebP magic bytes are checked against the claimed type', () => {
  const types = {
    'image/jpeg': 'ffd8ffe0',
    'image/png': '89504e470d0a1a0a',
    'image/webp': '524946461000000057454250',
  };
  for (const [type, hex] of Object.entries(types)) {
    const bytes = Buffer.from(hex, 'hex');
    validateVerificationSignature(bytes, type);
    assert.throws(() => validateVerificationSignature(bytes, 'application/pdf'));
    assert.throws(() => validateVerificationSignature(bytes.subarray(0, 2), type));
  }
});

// Set VERIFICATION_TEST_BROWSER to a local Chrome/Edge executable to exercise real image codecs.
test('browser resizes real PNG, JPEG and WebP images and preserves every byte of a PDF document', {
  skip: !process.env.VERIFICATION_TEST_BROWSER,
}, async t => {
  const script = stripTypeScriptTypes(await readFile(new URL('../../src/utils/verificationCodec.ts', import.meta.url), 'utf8'));
  const html = '<script type="module">(' + browserCheck.toString() +
    ')().then(() => fetch("/pass")).catch(err => fetch("/fail", {method:"POST", body:String(err)}))</script>';
  const {promise, resolve: pass, reject: fail} = Promise.withResolvers();
  const server = createServer(async (req, res) => {
    if (req.url === '/fail') {
      let detail = '';
      for await (const chunk of req) detail += chunk;
      fail(new Error(detail));
    }
    if (req.url === '/pass') pass();
    const moduleRequest = req.url === '/codec.js';
    res.writeHead(200, {'Content-Type': moduleRequest ? 'text/javascript' : 'text/html'});
    res.end(moduleRequest ? script : html);
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => { server.closeAllConnections(); server.close(); });
  const temp = resolve(tmpdir());
  const profile = await mkdtemp(join(temp, 'nevera-codec-'));
  const browser = spawn(process.env.VERIFICATION_TEST_BROWSER, [
    '--headless', '--disable-background-networking', '--disable-extensions', '--no-first-run',
    '--user-data-dir=' + profile, 'http://127.0.0.1:' + server.address().port,
  ], {windowsHide: true, stdio: 'ignore'});
  browser.once('error', fail);
  browser.once('exit', code => fail(new Error('Browser exited with code ' + code)));
  const timer = setTimeout(() => fail(new Error('Browser verification timed out')), 30000);
  try {
    await promise;
  } finally {
    clearTimeout(timer);
    if (browser.pid && browser.exitCode === null && browser.signalCode === null) {
      const exit = once(browser, 'exit');
      browser.kill();
      await exit;
    }
    if (resolve(profile).startsWith(join(temp, 'nevera-codec-'))) {
      await rm(profile, {recursive: true, force: true, maxRetries: 6, retryDelay: 150});
    }
  }
});
