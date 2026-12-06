import dotenv from 'dotenv';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

const ALLOWED_IMAGE_EXT_RE = /\.(jpe?g|png|webp|heic|heif|gif|bmp|tiff?|cr2|cr3|nef|arw|dng|raf|orf|rw2)$/i;
const SAFE_ID_RE = /^[a-zA-Z0-9_-]{10,120}$/;
const REQUEST_TIMEOUT_MS = 15000;

interface ParsedLinkPhoto {
  id: string;
  filename: string;
  url: string;
  sizeBytes: number;
  width?: number;
  height?: number;
  source: 'google-drive' | 'google-photos';
  sourceUrl?: string;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&#(\d+);/g, (_m, dec) => String.fromCharCode(Number(dec)));
}

function isPrivateOrBlockedHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '::1' ||
    lower === '0.0.0.0' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }
  if (/^10\./.test(lower) || /^192\.168\./.test(lower) || /^169\.254\./.test(lower)) {
    return true;
  }
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(lower)) {
    return true;
  }
  return false;
}

function validateUserLink(rawUrl: string): {
  type: 'google-drive' | 'google-photos';
  parsed: URL;
} | null {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:') {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  if (isPrivateOrBlockedHost(host)) {
    return null;
  }

  if (host === 'drive.google.com' || host === 'docs.google.com') {
    return { type: 'google-drive', parsed };
  }

  if (host === 'photos.app.goo.gl' || host === 'photos.google.com') {
    return { type: 'google-photos', parsed };
  }

  return null;
}

async function fetchWithTimeout(url: string, init: RequestInit = {}): Promise<globalThis.Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
        ...(init.headers || {}),
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

function extractDriveIds(parsed: URL): { kind: 'folder' | 'file'; id: string } | null {
  const pathStr = parsed.pathname;

  const folderMatch = pathStr.match(/\/folders\/([a-zA-Z0-9_-]{10,120})/);
  if (folderMatch) {
    return { kind: 'folder', id: folderMatch[1] };
  }

  const fileMatch = pathStr.match(/\/file\/d\/([a-zA-Z0-9_-]{10,120})/);
  if (fileMatch) {
    return { kind: 'file', id: fileMatch[1] };
  }

  const idParam = parsed.searchParams.get('id');
  if (idParam && SAFE_ID_RE.test(idParam)) {
    const kind = pathStr.includes('file') ? 'file' : 'folder';
    return { kind, id: idParam };
  }

  return null;
}

function parseEmbeddedDriveHtml(html: string): ParsedLinkPhoto[] {
  const results: ParsedLinkPhoto[] = [];
  const seen = new Set<string>();

  // Match flip-entry blocks in Google Drive embeddedfolderview
  const entryRe = /id="entry-([a-zA-Z0-9_-]{10,120})"[\s\S]*?<div class="flip-entry-title">([^<]+)<\/div>/g;
  let match: RegExpExecArray | null;
  while ((match = entryRe.exec(html)) !== null) {
    const fileId = match[1];
    const rawTitle = decodeHtmlEntities(match[2].trim());
    if (!fileId || !rawTitle || seen.has(fileId)) continue;

    // Include image files (including camera RAW files since Drive generates JPEG thumbnails)
    if (!ALLOWED_IMAGE_EXT_RE.test(rawTitle)) continue;

    seen.add(fileId);
    results.push({
      id: `gdrive-${fileId}`,
      filename: rawTitle,
      url: `/api/drive-thumb/${encodeURIComponent(fileId)}`,
      sizeBytes: 0,
      source: 'google-drive',
      sourceUrl: `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/view`,
    });
  }

  return results;
}

function parseDriveFolderRawHtml(html: string): ParsedLinkPhoto[] {
  const results: ParsedLinkPhoto[] = [];
  const seen = new Set<string>();

  // Fallback parser for Drive folder page metadata arrays
  const itemRe = /\["([a-zA-Z0-9_-]{20,80})",\["[a-zA-Z0-9_-]{10,80}"\],"([^"\\]+\.(?:jpe?g|png|webp|heic|heif|gif|bmp|tiff?|cr2|cr3|nef|arw|dng|raf))"/gi;
  let match: RegExpExecArray | null;
  while ((match = itemRe.exec(html)) !== null) {
    const fileId = match[1];
    const filename = decodeHtmlEntities(match[2].trim());
    if (!fileId || !filename || seen.has(fileId)) continue;
    seen.add(fileId);

    results.push({
      id: `gdrive-${fileId}`,
      filename,
      url: `/api/drive-thumb/${encodeURIComponent(fileId)}`,
      sizeBytes: 0,
      source: 'google-drive',
      sourceUrl: `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/view`,
    });
  }

  return results;
}

async function resolveGoogleDriveLink(parsed: URL): Promise<{
  title?: string;
  photos: ParsedLinkPhoto[];
  error?: string;
  status?: number;
}> {
  const target = extractDriveIds(parsed);
  if (!target) {
    return {
      status: 400,
      photos: [],
      error:
        'Format link Google Drive tidak dikenali. Gunakan link folder (drive.google.com/drive/folders/...) atau link file foto.',
    };
  }

  if (target.kind === 'file') {
    const viewUrl = `https://drive.google.com/file/d/${encodeURIComponent(target.id)}/view`;
    const resp = await fetchWithTimeout(viewUrl);
    const html = await resp.text();

    if (resp.url.includes('accounts.google.com') || html.includes('ServiceLogin')) {
      return {
        status: 403,
        photos: [],
        error:
          'File Google Drive masih terkunci. Ubah akses berbagi menjadi "Siapa saja yang memiliki link" lalu coba lagi.',
      };
    }

    const ogTitleMatch = html.match(/<meta\s+property="og:title"\s+content="([^"]+)"/i);
    const rawName = ogTitleMatch ? decodeHtmlEntities(ogTitleMatch[1].trim()) : `Drive_${target.id.slice(0, 8)}.jpg`;

    return {
      photos: [
        {
          id: `gdrive-${target.id}`,
          filename: rawName,
          url: `/api/drive-thumb/${encodeURIComponent(target.id)}`,
          sizeBytes: 0,
          source: 'google-drive',
          sourceUrl: viewUrl,
        },
      ],
    };
  }

  // Folder link
  const embeddedUrl = `https://drive.google.com/embeddedfolderview?id=${encodeURIComponent(target.id)}#list`;
  const embeddedResp = await fetchWithTimeout(embeddedUrl);
  const embeddedHtml = await embeddedResp.text();

  if (embeddedResp.url.includes('accounts.google.com') || embeddedHtml.includes('ServiceLogin')) {
    return {
      status: 403,
      photos: [],
      error:
        'Folder Google Drive ini masih privat. Setel akses berbagi folder ke "Siapa saja yang memiliki link" (Viewer) lalu coba muat ulang.',
    };
  }

  let photos = parseEmbeddedDriveHtml(embeddedHtml);

  // Extract folder title if present
  const titleMatch = embeddedHtml.match(/<title>([^<]+)<\/title>/i);
  const folderTitle = titleMatch
    ? decodeHtmlEntities(titleMatch[1].replace(/\s*-\s*Google Drive\s*$/i, '').trim())
    : undefined;

  if (photos.length === 0) {
    // Try standard folder page fallback
    const folderUrl = `https://drive.google.com/drive/folders/${encodeURIComponent(target.id)}`;
    const folderResp = await fetchWithTimeout(folderUrl);
    const folderHtml = await folderResp.text();

    if (folderResp.url.includes('accounts.google.com') || folderHtml.includes('ServiceLogin')) {
      return {
        status: 403,
        photos: [],
        error:
          'Folder Google Drive ini masih privat. Setel akses berbagi folder ke "Siapa saja yang memiliki link" lalu coba lagi.',
      };
    }
    photos = parseDriveFolderRawHtml(folderHtml);
  }

  if (photos.length === 0) {
    return {
      status: 404,
      photos: [],
      error:
        'Tidak ditemukan file foto yang dapat dibaca di folder Google Drive tersebut. Pastikan folder berisi file gambar (JPG/PNG/WEBP/RAW) dan akses link terbuka untuk publik.',
    };
  }

  return { title: folderTitle, photos };
}

interface GooglePhotoCandidate {
  id: string;
  itemKey?: string;
  baseUrl: string;
  width?: number;
  height?: number;
  sourceUrl: string;
  detailUrl?: string;
  hintFilename?: string;
}

function sanitizeExtractedFilename(raw: string): string | null {
  const cleaned = path.basename(raw.trim().replace(/^["']|["']$/g, ''));
  if (!cleaned || cleaned.length > 220) return null;
  if (/^(download|unnamed|image|photo)$/i.test(cleaned)) return null;
  if (/^(download|unnamed)\.[a-z0-9]{2,5}$/i.test(cleaned)) return null;
  return cleaned;
}

function extractFilenameFromContentDisposition(headerValue: string | null): string | null {
  if (!headerValue) return null;

  // Prefer RFC 5987 filename*=UTF-8''...
  const starMatch = headerValue.match(/filename\*\s*=\s*(?:UTF-8''|utf-8'')([^;]+)/i);
  if (starMatch) {
    try {
      const decoded = decodeURIComponent(starMatch[1].trim().replace(/^["']|["']$/g, ''));
      const valid = sanitizeExtractedFilename(decoded);
      if (valid) return valid;
    } catch {
      // Ignore malformed URI encoding
    }
  }

  const quotedMatch = headerValue.match(/filename\s*=\s*"([^"]+)"/i);
  if (quotedMatch) {
    const valid = sanitizeExtractedFilename(quotedMatch[1]);
    if (valid) return valid;
  }

  const unquotedMatch = headerValue.match(/filename\s*=\s*([^;]+)/i);
  if (unquotedMatch) {
    const valid = sanitizeExtractedFilename(unquotedMatch[1]);
    if (valid) return valid;
  }

  return null;
}

function extractSizeFromHeaders(headers: Headers): number {
  const contentRange = headers.get('content-range');
  if (contentRange) {
    const totalMatch = contentRange.match(/\/(\d+)$/);
    if (totalMatch) {
      const total = Number(totalMatch[1]);
      if (Number.isFinite(total) && total > 0) return total;
    }
  }
  const contentLength = headers.get('content-length');
  if (contentLength) {
    const len = Number(contentLength);
    if (Number.isFinite(len) && len > 1) return len;
  }
  return 0;
}

function findFilenameInJsonValue(node: unknown, depth = 0): string | null {
  if (depth > 8 || node == null) return null;
  if (typeof node === 'string') {
    const trimmed = node.trim();
    if (
      trimmed.length >= 5 &&
      trimmed.length <= 200 &&
      !trimmed.startsWith('http') &&
      !trimmed.includes('/') &&
      !trimmed.includes('\\') &&
      ALLOWED_IMAGE_EXT_RE.test(trimmed)
    ) {
      return sanitizeExtractedFilename(trimmed);
    }
    return null;
  }
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findFilenameInJsonValue(child, depth + 1);
      if (found) return found;
    }
  }
  return null;
}

function extractAfInitDataCallbacks(html: string): unknown[] {
  const parsedPayloads: unknown[] = [];
  const marker = 'AF_initDataCallback(';
  let searchFrom = 0;

  while (true) {
    const startIdx = html.indexOf(marker, searchFrom);
    if (startIdx < 0) break;

    const dataIdx = html.indexOf('data:', startIdx);
    const closeScriptIdx = html.indexOf('</script>', startIdx);
    if (dataIdx < 0 || (closeScriptIdx >= 0 && dataIdx > closeScriptIdx)) {
      searchFrom = startIdx + marker.length;
      continue;
    }

    let cursor = dataIdx + 5;
    while (cursor < html.length && /\s/.test(html[cursor])) {
      cursor += 1;
    }

    const openChar = html[cursor];
    if (openChar !== '[' && openChar !== '{') {
      searchFrom = cursor + 1;
      continue;
    }

    let depth = 0;
    let inString = false;
    let escaped = false;
    let endIdx = -1;

    for (let i = cursor; i < html.length; i += 1) {
      const ch = html[i];
      if (inString) {
        if (escaped) {
          escaped = false;
        } else if (ch === '\\') {
          escaped = true;
        } else if (ch === '"') {
          inString = false;
        }
        continue;
      }

      if (ch === '"') {
        inString = true;
      } else if (ch === '[' || ch === '{') {
        depth += 1;
      } else if (ch === ']' || ch === '}') {
        depth -= 1;
        if (depth === 0) {
          endIdx = i;
          break;
        }
      }
    }

    if (endIdx > cursor) {
      const jsonStr = html.slice(cursor, endIdx + 1);
      try {
        parsedPayloads.push(JSON.parse(jsonStr));
      } catch {
        // Ignore non-JSON callback blocks
      }
      searchFrom = endIdx + 1;
    } else {
      searchFrom = cursor + 1;
    }
  }

  return parsedPayloads;
}

function extractFilenameFromPhotoDetailHtml(html: string, itemKey?: string): string | null {
  // 1. Try structured AF_initDataCallback JSON first
  const callbacks = extractAfInitDataCallbacks(html);
  for (const payload of callbacks) {
    const found = findFilenameInJsonValue(payload);
    if (found) return found;
  }

  // 2. Fallback to targeted region scan around itemKey
  const regions: string[] = [];
  if (itemKey) {
    const keyPos = html.indexOf(itemKey);
    if (keyPos >= 0) {
      regions.push(html.slice(Math.max(0, keyPos - 500), Math.min(html.length, keyPos + 8000)));
    }
  }
  regions.push(html);

  const quotedFilenameRe = /"([^"\\/:*?<>|\r\n]{1,180}\.(?:jpe?g|png|webp|heic|heif|gif|bmp|tiff?|cr2|cr3|nef|arw|dng|raf|orf|rw2))"/gi;
  for (const region of regions) {
    quotedFilenameRe.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = quotedFilenameRe.exec(region)) !== null) {
      const candidate = decodeHtmlEntities(m[1].trim());
      if (candidate.startsWith('http') || candidate.includes('/')) continue;
      const valid = sanitizeExtractedFilename(candidate);
      if (valid) return valid;
    }
  }

  const ogTitle = html.match(/<meta\s+property="og:title"\s+content="([^"]+)"/i);
  if (ogTitle) {
    const titleVal = decodeHtmlEntities(ogTitle[1].trim());
    if (ALLOWED_IMAGE_EXT_RE.test(titleVal)) {
      const valid = sanitizeExtractedFilename(titleVal);
      if (valid) return valid;
    }
  }

  return null;
}

async function fetchFilenamesViaBatchexecute(
  html: string,
  finalUrl: URL,
  candidates: GooglePhotoCandidate[]
): Promise<Map<string, { filename: string; sizeBytes: number }>> {
  const resultMap = new Map<string, { filename: string; sizeBytes: number }>();
  const keyItems = candidates.filter((c) => c.itemKey && !c.hintFilename);
  if (keyItems.length === 0) return resultMap;

  const fSidMatch = html.match(/"FdrFJe":"(-?\d+)"/);
  const blMatch = html.match(/"cfb2h":"([^"]+)"/);
  const shareKey = finalUrl.searchParams.get('key') || null;

  const query = new URLSearchParams({
    rpcids: 'fDcn4b',
    'source-path': finalUrl.pathname,
    hl: 'id',
    rt: 'c',
  });
  if (fSidMatch) query.set('f.sid', fSidMatch[1]);
  if (blMatch) query.set('bl', blMatch[1]);

  const endpoint = `https://photos.google.com/_/PhotosUi/data/batchexecute?${query.toString()}`;

  const runBatch = async (
    batch: GooglePhotoCandidate[],
    buildArgs: (itemKey: string) => unknown[]
  ) => {
    const fReq = batch.map((cand, idx) => [
      'fDcn4b',
      JSON.stringify(buildArgs(cand.itemKey!)),
      null,
      String(idx + 1),
    ]);

    const body = new URLSearchParams({ 'f.req': JSON.stringify([fReq]) });
    const resp = await fetchWithTimeout(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
        Origin: 'https://photos.google.com',
        Referer: finalUrl.toString(),
      },
      body: body.toString(),
    });

    if (!resp.ok) return;
    const text = await resp.text();
    const lines = text.split('\n');

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('[[')) continue;
      try {
        const parsedLine = JSON.parse(trimmed) as unknown[];
        for (const chunk of parsedLine) {
          if (!Array.isArray(chunk)) continue;
          if (chunk[0] !== 'wrb.fr' || chunk[1] !== 'fDcn4b') continue;
          const idxStr = typeof chunk[6] === 'string' ? chunk[6] : '';
          const batchIdx = Number(idxStr) - 1;
          const targetCand = batch[batchIdx];
          if (!targetCand?.itemKey || typeof chunk[2] !== 'string') continue;

          const inner = JSON.parse(chunk[2]) as unknown;
          const root = Array.isArray(inner) && Array.isArray(inner[0]) ? inner[0] : inner;

          let foundName: string | null = null;
          if (
            Array.isArray(root) &&
            typeof root[2] === 'string' &&
            ALLOWED_IMAGE_EXT_RE.test(root[2].trim())
          ) {
            foundName = sanitizeExtractedFilename(root[2]);
          }
          if (!foundName) {
            foundName = findFilenameInJsonValue(inner);
          }

          let sizeBytes = 0;
          if (Array.isArray(root) && typeof root[5] === 'number' && root[5] > 100) {
            sizeBytes = root[5];
          }

          if (foundName) {
            resultMap.set(targetCand.itemKey, { filename: foundName, sizeBytes });
          }
        }
      } catch {
        // Ignore unparseable chunk lines
      }
    }
  };

  // Process in batches of 20 items
  for (let i = 0; i < keyItems.length; i += 20) {
    const batch = keyItems.slice(i, i + 20);
    try {
      await runBatch(batch, (k) => (shareKey ? [k, 1, shareKey] : [k, 1]));
      const missing = batch.filter((c) => c.itemKey && !resultMap.has(c.itemKey));
      if (missing.length > 0 && shareKey) {
        await runBatch(missing, (k) => [k, null, shareKey, true]);
      }
    } catch {
      // Proceed to per-item fallbacks
    }
  }

  return resultMap;
}

async function resolveOriginalGooglePhotoMeta(
  candidate: GooglePhotoCandidate
): Promise<{ filename: string | null; sizeBytes: number }> {
  if (candidate.hintFilename) {
    return { filename: candidate.hintFilename, sizeBytes: 0 };
  }

  const downloadUrl = `${candidate.baseUrl}=d`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);

  try {
    // 1. Try lightweight HEAD on =d download URL to read Content-Disposition original filename
    const resp = await fetch(downloadUrl, {
      method: 'HEAD',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      },
    });

    let filename = extractFilenameFromContentDisposition(resp.headers.get('content-disposition'));
    let sizeBytes = extractSizeFromHeaders(resp.headers);

    // 2. Fallback to tiny Range GET on =d if HEAD didn't expose Content-Disposition
    if (!filename) {
      const rangeResp = await fetch(downloadUrl, {
        method: 'GET',
        redirect: 'follow',
        signal: controller.signal,
        headers: {
          Range: 'bytes=0-0',
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        },
      });
      filename = extractFilenameFromContentDisposition(
        rangeResp.headers.get('content-disposition')
      );
      if (!sizeBytes) {
        sizeBytes = extractSizeFromHeaders(rangeResp.headers);
      }
      await rangeResp.body?.cancel().catch(() => {});
    }

    if (filename) {
      return { filename, sizeBytes };
    }

    // 3. Fallback to individual shared photo page HTML metadata if available
    if (candidate.detailUrl) {
      const detailResp = await fetch(candidate.detailUrl, {
        method: 'GET',
        redirect: 'follow',
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
        },
      });
      if (detailResp.ok) {
        const detailHtml = await detailResp.text();
        const extracted = extractFilenameFromPhotoDetailHtml(detailHtml, candidate.itemKey);
        if (extracted) {
          return { filename: extracted, sizeBytes };
        }
      }
    }

    return { filename: null, sizeBytes };
  } catch {
    return { filename: null, sizeBytes: 0 };
  } finally {
    clearTimeout(timer);
  }
}

async function runWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;

  async function next() {
    while (cursor < items.length) {
      const current = cursor;
      cursor += 1;
      results[current] = await worker(items[current], current);
    }
  }

  const runners = Array.from({ length: Math.min(limit, items.length) }, () => next());
  await Promise.all(runners);
  return results;
}

function collectMediaArraysFromCallback(
  node: unknown,
  found: Array<{ itemKey: string; baseUrl: string; width?: number; height?: number; hintFilename?: string }>,
  depth = 0
) {
  if (depth > 8 || !Array.isArray(node)) return;

  if (
    typeof node[0] === 'string' &&
    /^AF1Qip[A-Za-z0-9_-]{10,}$/.test(node[0]) &&
    Array.isArray(node[1]) &&
    typeof node[1][0] === 'string' &&
    node[1][0].startsWith('https://lh3.googleusercontent.com/')
  ) {
    const width = typeof node[1][1] === 'number' ? node[1][1] : undefined;
    const height = typeof node[1][2] === 'number' ? node[1][2] : undefined;
    if ((!width || width >= 150) && (!height || height >= 150)) {
      const hintFilename = findFilenameInJsonValue(node) ?? undefined;
      found.push({
        itemKey: node[0],
        baseUrl: node[1][0].split('=')[0],
        width,
        height,
        hintFilename,
      });
    }
    return;
  }

  for (const child of node) {
    if (Array.isArray(child)) {
      collectMediaArraysFromCallback(child, found, depth + 1);
    }
  }
}

function parseGooglePhotosHtml(
  html: string,
  finalUrl: URL
): {
  title?: string;
  candidates: GooglePhotoCandidate[];
} {
  const titleMatch = html.match(/<meta\s+property="og:title"\s+content="([^"]+)"/i);
  const rawAlbumTitle = titleMatch ? decodeHtmlEntities(titleMatch[1].trim()) : undefined;
  const albumTitle =
    rawAlbumTitle && !/^Google Photos$/i.test(rawAlbumTitle) ? rawAlbumTitle : undefined;

  const candidates: GooglePhotoCandidate[] = [];
  const seenBaseUrls = new Set<string>();

  const albumPath = finalUrl.pathname.replace(/\/photo\/[^/]+$/, '').replace(/\/$/, '');
  const keySearch = finalUrl.search || '';

  // Pattern 0: Full balanced AF_initDataCallback JSON traversal
  const callbacks = extractAfInitDataCallbacks(html);
  const jsonEntries: Array<{
    itemKey: string;
    baseUrl: string;
    width?: number;
    height?: number;
    hintFilename?: string;
  }> = [];
  for (const cb of callbacks) {
    collectMediaArraysFromCallback(cb, jsonEntries);
  }

  for (const entry of jsonEntries) {
    if (seenBaseUrls.has(entry.baseUrl)) continue;
    seenBaseUrls.add(entry.baseUrl);
    const detailUrl = `${finalUrl.origin}${albumPath}/photo/${encodeURIComponent(entry.itemKey)}${keySearch}`;
    candidates.push({
      id: `gphoto-${entry.itemKey}`,
      itemKey: entry.itemKey,
      baseUrl: entry.baseUrl,
      width: entry.width,
      height: entry.height,
      sourceUrl: detailUrl,
      detailUrl,
      hintFilename: entry.hintFilename,
    });
  }

  // Pattern 1: Regex fallback for AF1Qip entries with image URL
  if (candidates.length === 0) {
    const structuredRe =
      /\["(AF1Qip[A-Za-z0-9_-]{10,})",\["(https:\/\/lh3\.googleusercontent\.com\/[^"\\]+)",(\d+),(\d+)/g;
    let match: RegExpExecArray | null;
    while ((match = structuredRe.exec(html)) !== null) {
      const itemKey = match[1];
      const baseUrl = match[2].split('=')[0];
      const width = Number(match[3]);
      const height = Number(match[4]);

      if (width < 150 || height < 150) continue;
      if (seenBaseUrls.has(baseUrl)) continue;
      seenBaseUrls.add(baseUrl);

      const nearbySlice = html.slice(match.index, Math.min(html.length, match.index + 1200));
      const nearbyNameMatch = nearbySlice.match(
        /"([^"\\/:*?<>|\r\n]{1,180}\.(?:jpe?g|png|webp|heic|heif|gif|bmp|tiff?|cr2|cr3|nef|arw|dng|raf))"/i
      );
      const hintFilename =
        nearbyNameMatch && !nearbyNameMatch[1].startsWith('http')
          ? sanitizeExtractedFilename(decodeHtmlEntities(nearbyNameMatch[1])) ?? undefined
          : undefined;

      const detailUrl = `${finalUrl.origin}${albumPath}/photo/${encodeURIComponent(itemKey)}${keySearch}`;
      candidates.push({
        id: `gphoto-${itemKey}`,
        itemKey,
        baseUrl,
        width,
        height,
        sourceUrl: detailUrl,
        detailUrl,
        hintFilename,
      });
    }
  }

  // Pattern 2: Direct lh3.googleusercontent.com/pw/ entries with dimensions
  if (candidates.length === 0) {
    const urlDimRe = /\["(https:\/\/lh3\.googleusercontent\.com\/pw\/[A-Za-z0-9_-]+)",(\d+),(\d+)/g;
    let match: RegExpExecArray | null;
    let index = 1;
    while ((match = urlDimRe.exec(html)) !== null) {
      const baseUrl = match[1];
      const width = Number(match[2]);
      const height = Number(match[3]);

      if (width < 150 || height < 150) continue;
      if (seenBaseUrls.has(baseUrl)) continue;
      seenBaseUrls.add(baseUrl);

      const shortCode = baseUrl.slice(-8);
      candidates.push({
        id: `gphoto-${index}-${shortCode}`,
        baseUrl,
        width,
        height,
        sourceUrl: finalUrl.toString(),
      });
      index += 1;
    }
  }

  // Pattern 3: Fallback scan for /pw/ URLs
  if (candidates.length === 0) {
    const pwRe = /https:\/\/lh3\.googleusercontent\.com\/pw\/[A-Za-z0-9_-]{20,}/g;
    let match: RegExpExecArray | null;
    let index = 1;
    while ((match = pwRe.exec(html)) !== null) {
      const baseUrl = match[0];
      if (seenBaseUrls.has(baseUrl)) continue;
      seenBaseUrls.add(baseUrl);

      const shortCode = baseUrl.slice(-8);
      candidates.push({
        id: `gphoto-${index}-${shortCode}`,
        baseUrl,
        sourceUrl: finalUrl.toString(),
      });
      index += 1;
    }
  }

  return { title: albumTitle, candidates };
}

async function resolveGooglePhotosLink(parsed: URL): Promise<{
  title?: string;
  photos: ParsedLinkPhoto[];
  error?: string;
  status?: number;
}> {
  const resp = await fetchWithTimeout(parsed.toString(), { redirect: 'follow' });
  let finalUrl: URL;
  try {
    finalUrl = new URL(resp.url);
  } catch {
    return { status: 400, photos: [], error: 'Link Google Foto tidak dapat diarahkan.' };
  }

  if (finalUrl.hostname.toLowerCase() === 'accounts.google.com') {
    return {
      status: 403,
      photos: [],
      error:
        'Album Google Foto ini tidak terbuka untuk publik. Gunakan link "Bagikan Album" (photos.app.goo.gl/... atau photos.google.com/share/...).',
    };
  }

  if (
    finalUrl.hostname.toLowerCase() !== 'photos.google.com' &&
    finalUrl.hostname.toLowerCase() !== 'photos.app.goo.gl'
  ) {
    return {
      status: 400,
      photos: [],
      error: 'Link tidak mengarah ke album Google Foto yang valid.',
    };
  }

  const html = await resp.text();
  const { title, candidates } = parseGooglePhotosHtml(html, finalUrl);

  if (candidates.length === 0) {
    return {
      status: 404,
      photos: [],
      error:
        'Tidak ada foto yang ditemukan dari link Google Foto tersebut. Pastikan link berasal dari "Bagikan Album" Google Foto yang masih aktif.',
    };
  }

  // Step 1: Resolve original filenames via Google Photos batchexecute fDcn4b RPC
  const batchMetaMap = await fetchFilenamesViaBatchexecute(html, finalUrl, candidates);

  // Step 2: For any items still missing filename, check =d Content-Disposition & photo detail page
  const resolvedMetas = await runWithConcurrency(candidates, 10, async (cand) => {
    if (cand.hintFilename) {
      return { filename: cand.hintFilename, sizeBytes: 0 };
    }
    if (cand.itemKey && batchMetaMap.has(cand.itemKey)) {
      return batchMetaMap.get(cand.itemKey)!;
    }
    return resolveOriginalGooglePhotoMeta(cand);
  });

  const photos: ParsedLinkPhoto[] = candidates.map((cand, idx) => {
    const meta = resolvedMetas[idx];
    const fallbackName = cand.itemKey ? `${cand.itemKey}.jpg` : `${cand.baseUrl.slice(-12)}.jpg`;
    return {
      id: cand.id,
      filename: meta.filename || fallbackName,
      url: `/api/photos-thumb?u=${encodeURIComponent(`${cand.baseUrl}=w1200`)}`,
      sizeBytes: meta.sizeBytes,
      width: cand.width,
      height: cand.height,
      source: 'google-photos',
      sourceUrl: cand.sourceUrl,
    };
  });

  return { title, photos };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  // Endpoint: Import photos from Google Drive or Google Photos link ONLY
  app.post('/api/import-link', async (req: Request, res: Response) => {
    const rawUrl = typeof req.body?.url === 'string' ? req.body.url : '';
    if (!rawUrl.trim()) {
      res.status(400).json({ error: 'Tempel link Google Drive atau Google Foto terlebih dahulu.' });
      return;
    }

    const validated = validateUserLink(rawUrl);
    if (!validated) {
      res.status(400).json({
        error:
          'Hanya link Google Drive (drive.google.com) dan Google Foto (photos.app.goo.gl / photos.google.com) dengan awalan https:// yang didukung.',
      });
      return;
    }

    try {
      const result =
        validated.type === 'google-drive'
          ? await resolveGoogleDriveLink(validated.parsed)
          : await resolveGooglePhotosLink(validated.parsed);

      if (result.error) {
        res.status(result.status || 400).json({ error: result.error });
        return;
      }

      res.json({
        source: validated.type,
        title: result.title || null,
        photos: result.photos,
      });
    } catch (err) {
      const message =
        err instanceof Error && err.name === 'AbortError'
          ? 'Waktu muat tautan habis. Periksa koneksi atau coba lagi.'
          : 'Gagal mengambil data foto dari link tersebut. Pastikan akses link terbuka untuk publik.';
      res.status(502).json({ error: message });
    }
  });

  // Endpoint: Safe Google Drive thumbnail proxy (validates fileId strictly)
  app.get('/api/drive-thumb/:fileId', async (req: Request, res: Response) => {
    const rawId = req.params.fileId;
    const fileId = typeof rawId === 'string' ? rawId : '';
    if (!SAFE_ID_RE.test(fileId)) {
      res.status(400).send('Invalid file ID');
      return;
    }

    try {
      const upstream = await fetchWithTimeout(
        `https://drive.google.com/thumbnail?id=${encodeURIComponent(fileId)}&sz=w1200`,
        { redirect: 'follow' }
      );
      if (!upstream.ok) {
        res.status(upstream.status).send('Thumbnail unavailable');
        return;
      }

      const contentType = upstream.headers.get('content-type') || '';
      if (!contentType.startsWith('image/')) {
        res.status(415).send('Unsupported content type');
        return;
      }

      const buf = Buffer.from(await upstream.arrayBuffer());
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.send(buf);
    } catch {
      res.status(502).send('Failed to fetch thumbnail');
    }
  });

  // Endpoint: Safe Google Photos image proxy (strictly allowlisted to lh3.googleusercontent.com)
  app.get('/api/photos-thumb', async (req: Request, res: Response) => {
    const rawUrl = typeof req.query.u === 'string' ? req.query.u : '';
    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      res.status(400).send('Invalid image URL');
      return;
    }

    if (
      parsed.protocol !== 'https:' ||
      parsed.hostname.toLowerCase() !== 'lh3.googleusercontent.com'
    ) {
      res.status(403).send('Host not allowed');
      return;
    }

    try {
      const upstream = await fetchWithTimeout(parsed.toString(), { redirect: 'follow' });
      if (!upstream.ok) {
        res.status(upstream.status).send('Image unavailable');
        return;
      }

      const contentType = upstream.headers.get('content-type') || '';
      if (!contentType.startsWith('image/')) {
        res.status(415).send('Unsupported content type');
        return;
      }

      const buf = Buffer.from(await upstream.arrayBuffer());
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.send(buf);
    } catch {
      res.status(502).send('Failed to fetch image');
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RonaSort server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
