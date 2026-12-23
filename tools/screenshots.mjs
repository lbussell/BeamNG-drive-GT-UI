import { mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createCanvas, loadImage } from '@napi-rs/canvas'

// Reuse the in-game selector images. Only the large gameplay captures need JPEGs.
export async function writeScreenshots(folder, gallery) {
  const apps = join(folder, 'apps')
  mkdirSync(apps, { recursive: true })
  for (const [name, png] of Object.entries(gallery)) {
    writeFileSync(join(apps, name + '.png'), png)
  }

  const width = 960
  for (const file of readdirSync(folder)) {
    if (!file.endsWith('.png')) continue
    const image = await loadImage(join(folder, file))
    if (image.width <= width) continue
    const canvas = createCanvas(width, Math.round(image.height * width / image.width))
    const ctx = canvas.getContext('2d')
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(image, 0, 0, width, canvas.height)
    writeFileSync(join(folder, file.replace(/\.png$/, '.jpg')), canvas.toBuffer('image/jpeg', 87))
  }
}
