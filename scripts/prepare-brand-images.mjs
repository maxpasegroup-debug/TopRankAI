import sharp from 'sharp';
import { readdir, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
const root = 'public/brand';
const files = ['about-learning.webp', 'future-campus.webp'];
for (const dir of ['exams', 'journeys']) for (const file of await readdir(join(root,dir))) if(file.endsWith('.webp')) files.push(`${dir}/${file}`);
let total = 0;
for (const file of files) {
 const source = join(root,file);
 const directory = join(root,'responsive',file.replace(/\.webp$/, ''));
 await mkdir(directory,{recursive:true});
 for (const width of [480,768,1280,1672]) {
  const buffer = await sharp(source).resize({width,withoutEnlargement:true}).webp({quality:85,effort:6}).toBuffer();
  await writeFile(join(directory,`${width}.webp`),buffer);
  total += buffer.length;
 }
}
console.log(`Prepared ${files.length * 4} responsive WebP files, ${Math.round(total/1024)} KB total. Originals preserved.`);
