// node dev/sheet.mjs <out.jpg> <columns> <img...>   Contact sheet, for review only. Needs sharp in ../tools.
import { createRequire } from 'node:module'; import path from 'node:path';
const sharp = createRequire(path.resolve('../tools/x.js'))('sharp'), [, , out, cols, ...f] = process.argv, W = 960, H = 540, c = +cols;
const t = await Promise.all(f.map(x => sharp(x).resize(W, H).toBuffer()));
await sharp({ create: { width: W * c, height: H * Math.ceil(f.length / c), channels: 3, background: '#000' } }).composite(t.map((input, i) => ({ input, left: (i % c) * W, top: Math.floor(i / c) * H }))).jpeg({ quality: 88 }).toFile(out);
