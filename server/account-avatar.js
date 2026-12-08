import { AVATAR_PRESETS } from '../Web/avatar-presets.js';

const invalidAvatar = () => Object.assign(new Error('请选择内置头像，或上传由页面处理的 JPG 图片'), { statusCode: 422 });

export function validateAccountAvatar(value) {
  if (value === '' || typeof value === 'string' && Object.hasOwn(AVATAR_PRESETS, value)) return value;
  if (typeof value !== 'string' || value.length > 120_000 || !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value)) throw invalidAvatar();
  const encoded = value.slice('data:image/jpeg;base64,'.length);
  const image = Buffer.from(encoded, 'base64');
  if (image.toString('base64') !== encoded || image[0] !== 255 || image[1] !== 216 || image.at(-2) !== 255 || image.at(-1) !== 217) throw invalidAvatar();

  // The browser writes a 256×256 JPEG. Inspect its frame dimensions before storing it.
  for (let offset = 2; offset + 8 < image.length;) {
    if (image[offset++] !== 255) break;
    while (image[offset] === 255) offset += 1;
    const marker = image[offset++];
    if (marker === 0xda || offset + 1 >= image.length) break;
    const length = image.readUInt16BE(offset);
    if (length < 2 || offset + length > image.length) break;
    if (marker === 0xc0 || marker === 0xc2) {
      if (length >= 8 && image[offset + 2] === 8 && image.readUInt16BE(offset + 3) === 256 && image.readUInt16BE(offset + 5) === 256) return value;
      break;
    }
    offset += length;
  }
  throw invalidAvatar();
}
