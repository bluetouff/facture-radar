import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { deflateSync } from "node:zlib";
import { getDocument, GlobalWorkerOptions } from "pdfjs-dist/legacy/build/pdf.mjs";
import { MAX_FACTURX_XML_BYTES } from "../src/lib/invoice-verifier.ts";

GlobalWorkerOptions.workerSrc = new URL("../public/assets/pdf.worker.bounded-v2.mjs", import.meta.url).href;

// Build a small one-page PDF with ordinary embedded files, without an external tool.
function documentWithFiles(files: Buffer[], compressedIndex = -1): Uint8Array {
  const names = files.map((_, i) => `(file${i}) ${4 + 2 * i} 0 R`).join(" ");
  const objects = [
    Buffer.from(`<< /Type /Catalog /Pages 2 0 R /Names << /EmbeddedFiles << /Names [${names}] >> >> >>`),
    Buffer.from("<< /Type /Pages /Kids [3 0 R] /Count 1 >>"),
    Buffer.from("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 100 100] /Resources << >> >>"),
  ];
  for (const [i, file] of files.entries()) {
    const stream = i === compressedIndex ? deflateSync(file) : file;
    const filter = i === compressedIndex ? " /Filter /FlateDecode" : "";
    objects.push(Buffer.from(`<< /Type /Filespec /F (file${i}) /EF << /F ${5 + 2 * i} 0 R >> >>`));
    objects.push(Buffer.concat([
      Buffer.from(`<< /Type /EmbeddedFile /Length ${stream.length}${filter} >>\nstream\n`), stream, Buffer.from("\nendstream"),
    ]));
  }
  const header = Buffer.from("%PDF-1.7\n");
  const chunks: Buffer[] = [header];
  let offset = header.length;
  const rows = ["0000000000 65535 f "];
  for (const [i, object] of objects.entries()) {
    rows.push(`${String(offset).padStart(10, "0")} 00000 n `);
    const chunk = Buffer.concat([Buffer.from(`${i + 1} 0 obj\n`), object, Buffer.from("\nendobj\n")]);
    chunks.push(chunk);
    offset += chunk.length;
  }
  chunks.push(Buffer.from(`xref\n0 ${rows.length}\n${rows.join("\n")}\ntrailer\n<< /Size ${rows.length} /Root 1 0 R >>\nstartxref\n${offset}\n%%EOF\n`));
  return new Uint8Array(Buffer.concat(chunks));
}

test("le worker respecte le plafond cumulé du document et isole les factures", async () => {
  const xml = await readFile(new URL("fixtures/valid-facturx.xml", import.meta.url));
  const first = Buffer.alloc(MAX_FACTURX_XML_BYTES);
  const second = Buffer.alloc(MAX_FACTURX_XML_BYTES - xml.length);
  const task = getDocument({ data: documentWithFiles([first, second, xml, xml]), verbosity: 0 });
  const other = getDocument({ data: documentWithFiles([xml], 0), verbosity: 0 });
  try {
    const pdf = await task.promise;
    assert.equal((await pdf.getAttachmentContent("file0"))?.byteLength, first.length);
    assert.equal((await pdf.getAttachmentContent("file1"))?.byteLength, second.length);
    assert.deepEqual(await pdf.getAttachmentContent("file2"), new Uint8Array(xml));
    assert.equal((await pdf.getAttachmentContent("file3"))?.byteLength ?? 0, 0);
    assert.deepEqual(await (await other.promise).getAttachmentContent("file0"), new Uint8Array(xml));
  } finally {
    await Promise.all([task.destroy(), other.destroy()]);
  }
});

test("une pièce refusée consomme son budget et ne renvoie jamais un XML tronqué", async () => {
  const xml = await readFile(new URL("fixtures/valid-facturx.xml", import.meta.url));
  const files = [Buffer.alloc(MAX_FACTURX_XML_BYTES + 1), Buffer.alloc(MAX_FACTURX_XML_BYTES - xml.length), xml];
  const task = getDocument({ data: documentWithFiles(files), verbosity: 0 });
  try {
    const pdf = await task.promise;
    assert.equal(await pdf.getAttachmentContent("file0"), null);
    assert.equal((await pdf.getAttachmentContent("file1"))?.byteLength, MAX_FACTURX_XML_BYTES - xml.length);
    assert.equal(await pdf.getAttachmentContent("file2"), null);
  } finally {
    await task.destroy();
  }
});

test("une erreur de décompression interrompt les lectures du document", async () => {
  const xml = await readFile(new URL("fixtures/valid-facturx.xml", import.meta.url));
  const files = [Buffer.alloc(MAX_FACTURX_XML_BYTES + 2), xml];
  const task = getDocument({ data: documentWithFiles(files, 0), verbosity: 0 });
  try {
    const pdf = await task.promise;
    await assert.rejects(pdf.getAttachmentContent("file0"), /exceeds the local limit/);
    assert.equal(await pdf.getAttachmentContent("file1"), null);
  } finally {
    await task.destroy();
  }
});
