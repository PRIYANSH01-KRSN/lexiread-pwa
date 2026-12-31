import type { BookRecord } from '../types';

/**
 * Builds a clean, valid 2-page PDF in memory with rich English text
 * so users can test LexiRead immediately without needing to upload a file first.
 */
function buildSamplePdfBytes(): ArrayBuffer {
  const page1Lines = [
    'LexiRead Interactive Guide',
    '',
    'Welcome to your smart, distraction-free book reader.',
    'Tap or select any unfamiliar word to see its Google-style',
    'English definition, pronunciation, and natural Hindi meaning.',
    '',
    'Try selecting words like serendipity, ephemeral, eloquent,',
    'resilience, or ubiquitous right here on this page.',
    '',
    'Reading becomes effortless when curiosity is never interrupted.',
    'Instead of switching between apps, you can explore nuances,',
    'save meaningful paragraphs to your personal notes, and build',
    'a lifelong vocabulary effortlessly.',
    '',
    'On a tablet with an S-Pen or stylus, simply pick a highlighter',
    'or pen from the top toolbar to annotate directly on the page.',
  ];

  const page2Lines = [
    'Page 2: Flexible Layouts & Deep Focus',
    '',
    'Every reader has a different rhythm. Switch anytime between',
    'Side Flip mode (like turning real book pages) and Scroll Down',
    'mode for continuous reading.',
    '',
    'Use two fingers on your Samsung Tab to pinch and zoom, or use',
    'the zoom controls on your laptop. Switch to Warm Sepia or',
    'AMOLED Dark mode whenever you read late at night.',
    '',
    'Great literature invites contemplation. Select any compelling',
    'sentence, click Add to Notes, and export all your insights',
    'to Markdown whenever you finish a book.',
  ];

  const makeStream = (lines: string[]) => {
    const ops: string[] = ['BT', '/F1 15 Tf', '56 730 Td', '22 TL'];
    lines.forEach((line, idx) => {
      const escaped = line.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
      if (idx === 0) {
        ops.push('/F1 20 Tf');
        ops.push(`(${escaped}) Tj`);
        ops.push('/F1 13 Tf');
      } else {
        ops.push(`T* (${escaped}) Tj`);
      }
    });
    ops.push('ET');
    return ops.join('\n');
  };

  const s1 = makeStream(page1Lines);
  const s2 = makeStream(page2Lines);

  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 5 0 R /Resources << /Font << /F1 7 0 R >> >> >>\nendobj\n',
    '4 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 6 0 R /Resources << /Font << /F1 7 0 R >> >> >>\nendobj\n',
    `5 0 obj\n<< /Length ${s1.length} >>\nstream\n${s1}\nendstream\nendobj\n`,
    `6 0 obj\n<< /Length ${s2.length} >>\nstream\n${s2}\nendstream\nendobj\n`,
    '7 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }

  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  const bytes = new Uint8Array(pdf.length);
  for (let i = 0; i < pdf.length; i++) {
    bytes[i] = pdf.charCodeAt(i);
  }
  return bytes.buffer;
}

export function createSampleBook(): BookRecord {
  const fileData = buildSamplePdfBytes();
  const now = Date.now();
  return {
    id: 'sample-lexiread-guide',
    title: 'LexiRead Interactive Guide',
    author: 'Built-in Sample',
    format: 'pdf',
    fileData,
    fileSize: fileData.byteLength,
    addedAt: now,
    lastOpenedAt: now,
    currentPage: 1,
    totalPages: 2,
  };
}
