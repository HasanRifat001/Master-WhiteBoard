import JSZip from 'jszip';
import { PptxSlideData } from '../types';

function emuToPct(val: string | null | undefined, totalEmu: number): number {
  const num = Number(val);
  if (!Number.isFinite(num) || totalEmu <= 0) return 0;
  return Math.max(0, Math.min(100, (num / totalEmu) * 100));
}

function getMime(name: string): string {
  const ext = name.split('.').pop()?.toLowerCase() || '';
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  if (ext === 'gif') return 'image/gif';
  if (ext === 'svg') return 'image/svg+xml';
  if (ext === 'webp') return 'image/webp';
  return 'image/png';
}

export async function parsePptxFile(file: File): Promise<PptxSlideData[]> {
  const buf = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(buf);

  // Read slide size from presentation.xml if available (defaults to 16:9 12192000 x 6858000 EMU)
  let slideW = 12192000;
  let slideH = 6858000;
  const presXml = await zip.file('ppt/presentation.xml')?.async('text');
  if (presXml) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(presXml, 'application/xml');
    const sldSz = doc.getElementsByTagName('p:sldSz')[0];
    if (sldSz) {
      const cx = Number(sldSz.getAttribute('cx'));
      const cy = Number(sldSz.getAttribute('cy'));
      if (cx > 0 && cy > 0) {
        slideW = cx;
        slideH = cy;
      }
    }
  }

  // Gather slide xml paths sorted numerically
  const slidePaths = Object.keys(zip.files)
    .filter((p) => /^ppt\/slides\/slide\d+\.xml$/.test(p))
    .sort((a, b) => {
      const na = Number(/slide(\d+)\.xml/.exec(a)?.[1] || 0);
      const nb = Number(/slide(\d+)\.xml/.exec(b)?.[1] || 0);
      return na - nb;
    });

  const parser = new DOMParser();
  const slides: PptxSlideData[] = [];

  for (let i = 0; i < slidePaths.length; i++) {
    const slidePath = slidePaths[i];
    const xmlStr = await zip.file(slidePath)?.async('text');
    if (!xmlStr) continue;
    const doc = parser.parseFromString(xmlStr, 'application/xml');

    // Read relationships to resolve images
    const relMap = new Map<string, string>();
    const slideFile = slidePath.split('/').pop()!;
    const relXml = await zip.file(`ppt/slides/_rels/${slideFile}.rels`)?.async('text');
    if (relXml) {
      const relDoc = parser.parseFromString(relXml, 'application/xml');
      const rels = Array.from(relDoc.getElementsByTagName('Relationship'));
      for (const rel of rels) {
        const id = rel.getAttribute('Id');
        const target = rel.getAttribute('Target');
        if (id && target) relMap.set(id, target);
      }
    }

    // Background color (solid)
    let bgColor = '#ffffff';
    const bgNode = doc.getElementsByTagName('p:bg')[0];
    const bgHex = bgNode?.getElementsByTagName('a:srgbClr')[0]?.getAttribute('val');
    if (bgHex && /^[0-9a-fA-F]{6}$/.test(bgHex)) {
      bgColor = `#${bgHex}`;
    }

    const texts: PptxSlideData['texts'] = [];
    const shapes = Array.from(doc.getElementsByTagName('p:sp'));
    for (const sp of shapes) {
      const paragraphs = Array.from(sp.getElementsByTagName('a:p'));
      const lines: string[] = [];
      let fontSize = 18;
      let bold = false;
      let color = '#14213d';

      for (const p of paragraphs) {
        const runs = Array.from(p.getElementsByTagName('a:r'));
        let line = '';
        for (const r of runs) {
          const tNode = r.getElementsByTagName('a:t')[0];
          if (tNode?.textContent) line += tNode.textContent;
          const rPr = r.getElementsByTagName('a:rPr')[0];
          if (rPr) {
            const sz = Number(rPr.getAttribute('sz'));
            if (sz > 0) fontSize = Math.round(sz / 100);
            if (rPr.getAttribute('b') === '1') bold = true;
            const cHex = rPr.getElementsByTagName('a:srgbClr')[0]?.getAttribute('val');
            if (cHex && /^[0-9a-fA-F]{6}$/.test(cHex)) color = `#${cHex}`;
          }
        }
        if (line.trim()) lines.push(line);
      }

      if (!lines.length) continue;

      const xfrm = sp.getElementsByTagName('a:xfrm')[0];
      const off = xfrm?.getElementsByTagName('a:off')[0];
      const ext = xfrm?.getElementsByTagName('a:ext')[0];
      const x = off ? emuToPct(off.getAttribute('x'), slideW) : 6;
      const y = off ? emuToPct(off.getAttribute('y'), slideH) : 10 + texts.length * 14;
      const w = ext ? Math.max(12, emuToPct(ext.getAttribute('cx'), slideW)) : 88;

      texts.push({
        text: lines.join('\n'),
        x,
        y,
        w,
        fontSize: Math.max(12, Math.min(44, fontSize)),
        bold,
        color,
      });
    }

    const images: PptxSlideData['images'] = [];
    const pics = Array.from(doc.getElementsByTagName('p:pic'));
    for (const pic of pics) {
      const blip = pic.getElementsByTagName('a:blip')[0];
      const embedId = blip?.getAttribute('r:embed');
      if (!embedId) continue;
      const target = relMap.get(embedId);
      if (!target) continue;
      const normalized = target.startsWith('../')
        ? `ppt/${target.replace('../', '')}`
        : target.startsWith('/')
        ? target.slice(1)
        : `ppt/slides/${target}`;
      const imgFile = zip.file(normalized);
      if (!imgFile) continue;
      const base64 = await imgFile.async('base64');
      const src = `data:${getMime(normalized)};base64,${base64}`;
      const xfrm = pic.getElementsByTagName('a:xfrm')[0];
      const off = xfrm?.getElementsByTagName('a:off')[0];
      const ext = xfrm?.getElementsByTagName('a:ext')[0];
      images.push({
        src,
        x: off ? emuToPct(off.getAttribute('x'), slideW) : 10,
        y: off ? emuToPct(off.getAttribute('y'), slideH) : 15,
        w: ext ? Math.max(8, emuToPct(ext.getAttribute('cx'), slideW)) : 50,
        h: ext ? Math.max(8, emuToPct(ext.getAttribute('cy'), slideH)) : 45,
      });
    }

    slides.push({ index: i + 1, bgColor, texts, images });
  }

  return slides;
}
