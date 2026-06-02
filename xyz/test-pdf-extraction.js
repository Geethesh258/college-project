/**
 * Diagnostic tool to test PDF extraction on uploaded resumes
 */
const fs = require('fs');
const path = require('path');
// Polyfill minimal DOMMatrix for Node environments where it's missing
if (typeof global.DOMMatrix === 'undefined') {
  global.DOMMatrix = class DOMMatrix {
    constructor() {}
    multiply() { return this; }
    invertSelf() { return this; }
  };
}

const { pathToFileURL } = require('url');

// Try to load the Node-compatible legacy build, otherwise fall back
let pdfjsLib;
try {
  pdfjsLib = require('pdfjs-dist/legacy/build/pdf');
  try {
    const workerPath = require.resolve('pdfjs-dist/legacy/build/pdf.worker.min.js');
    pdfjsLib.GlobalWorkerOptions.workerSrc = pathToFileURL(workerPath).href;
  } catch (e) {}
} catch (e) {
  try {
    pdfjsLib = require('pdfjs-dist');
    try {
      const workerPath = require.resolve('pdfjs-dist/build/pdf.worker.min.js');
      pdfjsLib.GlobalWorkerOptions.workerSrc = pathToFileURL(workerPath).href;
    } catch (e) {}
  } catch (err) {
    throw new Error('pdfjs-dist not available: ' + err.message);
  }
}

const uploadsDir = path.join(__dirname, 'uploads', 'resumes');

async function testPDFExtraction() {
  console.log('\n========== PDF EXTRACTION DIAGNOSTIC ==========\n');

  try {
    // Find the most recently uploaded PDF
    const files = fs.readdirSync(uploadsDir);
    const pdfFiles = files.filter(f => f.endsWith('.pdf'));

    if (pdfFiles.length === 0) {
      console.log('❌ No PDF files found in uploads/resumes/');
      return;
    }

    // Sort by modification time, get latest
    const latestPDF = pdfFiles.sort((a, b) => {
      const statA = fs.statSync(path.join(uploadsDir, a));
      const statB = fs.statSync(path.join(uploadsDir, b));
      return statB.mtime - statA.mtime;
    })[0];

    const pdfPath = path.join(uploadsDir, latestPDF);
    console.log('Testing PDF:', latestPDF);
    console.log('Path:', pdfPath);

    // Check file size
    const stats = fs.statSync(pdfPath);
    console.log('File size:', stats.size, 'bytes');

    // Try to read as buffer
    const data = fs.readFileSync(pdfPath);
    console.log('Buffer size:', data.length, 'bytes');
    console.log('First 20 bytes (hex):', data.slice(0, 20).toString('hex'));

    // Check if it's a valid PDF
    const pdfSignature = data.toString('utf8', 0, 4);
    console.log('PDF signature:', pdfSignature);
    if (pdfSignature !== '%PDF') {
      console.log('⚠️ WARNING: File does not start with %PDF signature!');
    }

    // Prefer pdf-parse for Node extraction (simpler & robust)
    console.log('\n--- Attempting pdf-parse (preferred) extraction ---\n');
    try {
      const pdfParse = require('pdf-parse');
      const parsed = await pdfParse(data);
      const fullText = parsed && parsed.text ? parsed.text : '';
      console.log('✓ pdf-parse extracted text length:', fullText.length);
      console.log('Text preview (first 800 chars):\n', fullText.substring(0, 800));
      if (fullText.length === 0) console.log('\n⚠️ WARNING: pdf-parse extracted 0 text');
    } catch (ppErr) {
      console.warn('pdf-parse not available or failed:', ppErr && ppErr.message);
      console.log('\n--- Attempting pdfjs-dist extraction as fallback ---\n');
      try {
        const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(data) }).promise;
        console.log('✓ PDF loaded successfully (pdfjs)!');
        console.log('Pages:', pdf.numPages);
        let fullText = '';
        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i);
          const textContent = await page.getTextContent();
          const pageText = textContent.items.map(item => item.str).join(' ');
          fullText += pageText + '\n';
        }
        console.log('Text length:', fullText.length);
        console.log('Text preview (first 800 chars):\n', fullText.substring(0, 800));
      } catch (parseErr) {
        console.log('❌ pdfjs-dist fallback failed:', parseErr && parseErr.message);
      }
    }

    // List all uploaded PDFs
    console.log('\n--- All uploaded PDFs ---\n');
    pdfFiles.forEach((f, i) => {
      const fpath = path.join(uploadsDir, f);
      const fsize = fs.statSync(fpath).size;
      console.log(`${i + 1}. ${f} (${fsize} bytes)`);
    });

  } catch (error) {
    console.error('❌ Diagnostic failed:', error.message);
    console.error('Stack:', error.stack);
  }
}

testPDFExtraction();
