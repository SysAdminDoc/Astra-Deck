'use strict';

// Reads a CRX3 package from the Chrome Web Store and unpacks it so a test
// browser can load it with --load-extension. Only what the userscript-manager
// smoke needs: the header's extension id and signing key, and a stored or
// deflated ZIP without ZIP64. The caller pins the CRX's SHA-256 first.

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const CRX_MAGIC = 'Cr24';
const ZIP_EOCD = 0x06054b50;
const ZIP_CENTRAL = 0x02014b50;
const ZIP_LOCAL = 0x04034b50;

function readVarint(buffer, offset) {
    let value = 0;
    let shift = 0;
    for (let index = offset; index < buffer.length; index += 1) {
        const byte = buffer[index];
        value += (byte & 0x7f) * 2 ** shift;
        if (byte < 0x80) return { value, next: index + 1 };
        shift += 7;
        if (shift > 49) break;
    }
    throw new Error('CRX header has a malformed varint');
}

// Yields [field, wireType, value] for one protobuf message; length-delimited
// values come back as Buffers.
function protobufFields(buffer) {
    const fields = [];
    let offset = 0;
    while (offset < buffer.length) {
        const tag = readVarint(buffer, offset);
        offset = tag.next;
        const field = Math.floor(tag.value / 8);
        const wireType = tag.value % 8;
        if (wireType === 0) {
            const varint = readVarint(buffer, offset);
            fields.push([field, wireType, varint.value]);
            offset = varint.next;
        } else if (wireType === 2) {
            const length = readVarint(buffer, offset);
            const end = length.next + length.value;
            if (end > buffer.length) throw new Error('CRX header field runs past its message');
            fields.push([field, wireType, buffer.subarray(length.next, end)]);
            offset = end;
        } else if (wireType === 1 || wireType === 5) {
            offset += wireType === 1 ? 8 : 4;
        } else {
            throw new Error(`CRX header uses unsupported protobuf wire type ${wireType}`);
        }
    }
    return fields;
}

// Chrome's id is the first 16 bytes of SHA-256(public key), each nibble
// written as a..p.
function extensionIdFromBytes(bytes) {
    return [...bytes].map((byte) => String.fromCharCode(97 + (byte >> 4), 97 + (byte & 15))).join('');
}

function extensionIdFromPublicKey(publicKey) {
    return extensionIdFromBytes(crypto.createHash('sha256').update(publicKey).digest().subarray(0, 16));
}

// CrxFileHeader: 2 = sha256_with_rsa, 3 = sha256_with_ecdsa (each an
// AsymmetricKeyProof whose field 1 is the public key), 10000 = signed header
// data, whose field 1 is the 16-byte crx_id. A store CRX carries the
// developer's key and the store's; the developer's is the one matching crx_id.
function parseCrx(buffer) {
    if (buffer.length < 12 || buffer.toString('latin1', 0, 4) !== CRX_MAGIC) {
        throw new Error('Not a CRX file (missing Cr24 magic)');
    }
    const version = buffer.readUInt32LE(4);
    if (version !== 3) throw new Error(`Unsupported CRX version ${version}; only CRX3 is read`);
    const headerLength = buffer.readUInt32LE(8);
    if (12 + headerLength > buffer.length) throw new Error('CRX header runs past the file');
    const header = protobufFields(buffer.subarray(12, 12 + headerLength));
    const publicKeys = header
        .filter(([field, wireType]) => (field === 2 || field === 3) && wireType === 2)
        .map(([, , proof]) => protobufFields(proof).find(([field, wireType]) => field === 1 && wireType === 2)?.[2])
        .filter(Boolean);
    const signedData = header.find(([field, wireType]) => field === 10000 && wireType === 2)?.[2];
    const crxIdBytes = signedData && protobufFields(signedData).find(([field, wireType]) => field === 1 && wireType === 2)?.[2];
    if (!crxIdBytes || crxIdBytes.length !== 16) throw new Error('CRX header has no 16-byte crx_id');
    const extensionId = extensionIdFromBytes(crxIdBytes);
    const publicKey = publicKeys.find((key) => extensionIdFromPublicKey(key) === extensionId);
    if (!publicKey) throw new Error(`CRX header has no public key for its id ${extensionId}`);
    return { extensionId, publicKey, zip: buffer.subarray(12 + headerLength) };
}

function safeEntryPath(destDir, name) {
    const normalized = name.replace(/\\/g, '/');
    if (!normalized || normalized.startsWith('/') || /^[A-Za-z]:/.test(normalized)
        || normalized.split('/').some((part) => part === '..')) {
        throw new Error(`ZIP entry escapes the unpack folder: ${JSON.stringify(name)}`);
    }
    return path.join(destDir, ...normalized.split('/').filter(Boolean));
}

function extractZip(zip, destDir) {
    let eocd = -1;
    for (let offset = zip.length - 22; offset >= Math.max(0, zip.length - 22 - 0xffff); offset -= 1) {
        if (zip.readUInt32LE(offset) === ZIP_EOCD) {
            eocd = offset;
            break;
        }
    }
    if (eocd < 0) throw new Error('CRX payload has no ZIP end-of-central-directory record');
    const entryCount = zip.readUInt16LE(eocd + 10);
    const centralSize = zip.readUInt32LE(eocd + 12);
    const centralOffset = zip.readUInt32LE(eocd + 16);
    if (entryCount === 0xffff || centralOffset === 0xffffffff) throw new Error('ZIP64 archives are not supported');
    // Offsets are relative to the ZIP's own start; this absorbs any prefix.
    const shift = eocd - centralSize - centralOffset;
    let offset = centralOffset + shift;
    const files = [];
    for (let index = 0; index < entryCount; index += 1) {
        if (zip.readUInt32LE(offset) !== ZIP_CENTRAL) throw new Error(`ZIP central directory entry ${index} is malformed`);
        const method = zip.readUInt16LE(offset + 10);
        const compressedSize = zip.readUInt32LE(offset + 20);
        const size = zip.readUInt32LE(offset + 24);
        const nameLength = zip.readUInt16LE(offset + 28);
        const extraLength = zip.readUInt16LE(offset + 30);
        const commentLength = zip.readUInt16LE(offset + 32);
        const localOffset = zip.readUInt32LE(offset + 42) + shift;
        const name = zip.toString('utf8', offset + 46, offset + 46 + nameLength);
        offset += 46 + nameLength + extraLength + commentLength;
        const target = safeEntryPath(destDir, name);
        if (name.endsWith('/')) {
            fs.mkdirSync(target, { recursive: true });
            continue;
        }
        if (zip.readUInt32LE(localOffset) !== ZIP_LOCAL) throw new Error(`ZIP local header for ${name} is malformed`);
        const dataStart = localOffset + 30 + zip.readUInt16LE(localOffset + 26) + zip.readUInt16LE(localOffset + 28);
        const raw = zip.subarray(dataStart, dataStart + compressedSize);
        let data;
        if (method === 0) data = raw;
        else if (method === 8) data = zlib.inflateRawSync(raw);
        else throw new Error(`ZIP entry ${name} uses unsupported compression method ${method}`);
        if (data.length !== size) throw new Error(`ZIP entry ${name} inflated to ${data.length} bytes, expected ${size}`);
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.writeFileSync(target, data);
        files.push(name);
    }
    return files;
}

// Unpacks the CRX and writes its public key into manifest.json, so the
// unpacked copy keeps the store id instead of one derived from its folder.
function unpackCrx(buffer, destDir) {
    const crx = parseCrx(buffer);
    fs.mkdirSync(destDir, { recursive: true });
    const files = extractZip(crx.zip, destDir);
    const manifestPath = path.join(destDir, 'manifest.json');
    if (!fs.existsSync(manifestPath)) throw new Error('CRX has no manifest.json');
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8').replace(/^\uFEFF/, ''));
    manifest.key = crx.publicKey.toString('base64');
    fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
    return { extensionId: crx.extensionId, files, manifest };
}

module.exports = { extensionIdFromPublicKey, extractZip, parseCrx, unpackCrx };
