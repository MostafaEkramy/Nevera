export async function browserCheck() {
  const {encodeVerificationFile, decodeVerificationFile} = await import('/codec.js');
  for (const [type, width, height, pad] of [
    ['image/png', 3000, 500, true], ['image/jpeg', 3000, 500, true],
    ['image/webp', 3000, 500, true], ['image/png', 19, 11, true], ['image/png', 1, 1, false],
  ]) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    canvas.getContext('2d').fillText('SAMPLE', 8, 16);
    const image = await new Promise(done => canvas.toBlob(done, type));
    if (image.type !== type) throw new Error('Browser cannot generate the fixture');
    const file = new File(pad ? [image, new Uint8Array(100000)] : [image], 'fixture', {type});
    const {parts, ...meta} = await encodeVerificationFile(file);
    const result = await decodeVerificationFile(meta, parts);
    const bitmap = await createImageBitmap(result);
    if (bitmap.width !== Math.min(width, 2400) || bitmap.height !== Math.min(height, 400)) {
      throw new Error('Incorrect image dimensions');
    }
    bitmap.close();
    if (pad && (result.type !== 'image/jpeg' || result.size >= file.size)) throw new Error('Image was not reduced');
    if (!pad && (result.type !== type || result.size !== file.size)) throw new Error('Smaller original was replaced');
  }
  const content = 'q\n' + '0 0 m 5 5 l S\n'.repeat(400) + 'Q\n';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 40 40] /Resources << >> /Contents 4 0 R >>',
    `<< /Length ${content.length} >>\nstream\n${content}endstream`,
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = ['0000000000 65535 f \n'];
  objects.forEach((object, index) => {
    offsets.push(String(pdf.length).padStart(10, '0') + ' 00000 n \n');
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${offsets.length}\n${offsets.join('')}trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  const {parts, ...meta} = await encodeVerificationFile(new File([pdf], 'fixture.pdf', {type: 'application/pdf'}));
  const restored = await decodeVerificationFile({...meta, partCount: parts.length}, parts);
  if (meta.encoding !== 'gzip-base64' || restored.type !== 'application/pdf' || await restored.text() !== pdf) {
    throw new Error('PDF did not survive the browser compression and decoding roundtrip');
  }
}
