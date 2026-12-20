import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { config } from '../config/env.js';
import { AppError } from '../utils/http.js';

const TARGET_BYTES = 20 * 1024; // spec: about 10–20 KB WebP
const MAX_SIDE = 800;

/**
 * Convert an uploaded photo to a small WebP (longest side capped, quality
 * lowered step by step until it fits ~20 KB, metadata stripped).
 * The browser already resizes on a canvas; this is the backend safety net.
 * If `sharp` is unavailable the original is stored with its own extension.
 */
export async function processPhoto(file) {
  if (!file) return null;
  await fs.mkdir(config.uploadDir, { recursive: true });
  const name = `${randomUUID()}`;
  try {
    const sharpMod = await import('sharp');
    const sharp = sharpMod.default;
    let pipeline = sharp(file.buffer, { failOn: 'none' })
      .rotate()
      .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: 'inside', withoutEnlargement: true });
    let buffer = await pipeline.clone().webp({ quality: 72 }).toBuffer();
    for (const q of [55, 40, 28, 18]) {
      if (buffer.length <= TARGET_BYTES) break;
      buffer = await pipeline.clone().webp({ quality: q }).toBuffer();
    }
    const filename = `${name}.webp`;
    await fs.writeFile(path.join(config.uploadDir, filename), buffer);
    return { url: `/uploads/${filename}`, bytes: buffer.length, format: 'webp' };
  } catch (e) {
    if (e instanceof AppError) throw e;
    console.warn('[photo] sharp unavailable, storing original:', e.message);
    const ext = path.extname(file.originalname || '') || '.jpg';
    const filename = `${name}${ext}`;
    await fs.writeFile(path.join(config.uploadDir, filename), file.buffer);
    return { url: `/uploads/${filename}`, bytes: file.buffer.length, format: ext.slice(1) };
  }
}
