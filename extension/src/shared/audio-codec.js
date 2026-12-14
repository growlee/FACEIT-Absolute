(function () {
  'use strict';

  const LIMITS = Object.freeze({
    sourceBytes: 1048576,
    seconds: 30,
    payloadBytes: 194352,
    targetBytes: 184320,
    width: 1080,
    height: 480,
    imageBytes: 4194304,
    decodedBytes: 67108864,
  });
  const CODECS = Object.freeze({
    WAV: [1, 0, 0, 0],
    AAC: [2, 0, 0, 0],
    MP3: [3, 0, 0, 0],
    WEBM_OPUS: [4, 0, 0, 0],
    OGG_OPUS: [5, 0, 0, 0],
  });
  const signature = new TextEncoder().encode('FAAUD003');
  const mimes = {
    1: 'audio/wav',
    2: 'audio/mp4',
    3: 'audio/mpeg',
    4: 'audio/webm;codecs=opus',
    5: 'audio/ogg;codecs=opus',
  };

  function fail(code) {
    const error = new Error(code);

    error.code = code;
    throw error;
  }
  function bytesOf(value) {
    if (value instanceof Uint8Array) return value;
    if (value instanceof ArrayBuffer) return new Uint8Array(value);
    fail('audio_invalid');
  }
  function textAt(bytes, offset, value) {
    return value.split('').every((c, i) => bytes[offset + i] === c.charCodeAt(0));
  }
  function contains(bytes, value) {
    for (let i = 0; i <= Math.min(bytes.length - value.length, 65536); i++)
      if (textAt(bytes, i, value)) return true;

    return false;
  }
  function detectCodec(value) {
    const bytes = bytesOf(value);

    if (bytes.length < 12) fail('audio_invalid');
    if (textAt(bytes, 0, 'RIFF') && textAt(bytes, 8, 'WAVE')) {
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

      for (let p = 12; p + 8 <= bytes.length; ) {
        const size = view.getUint32(p + 4, true);

        if (size > bytes.length - p - 8) fail('audio_invalid');
        if (textAt(bytes, p, 'fmt ') && size >= 16 && view.getUint16(p + 8, true) === 1)
          return CODECS.WAV.slice();
        p += 8 + size + (size & 1);
      }
      fail('audio_unsupported');
    }
    if (textAt(bytes, 0, 'OggS') && contains(bytes, 'OpusHead')) return CODECS.OGG_OPUS.slice();
    if (
      bytes[0] === 0x1a &&
      bytes[1] === 0x45 &&
      bytes[2] === 0xdf &&
      bytes[3] === 0xa3 &&
      contains(bytes, 'OpusHead')
    )
      return CODECS.WEBM_OPUS.slice();
    if (textAt(bytes, 4, 'ftyp') && contains(bytes, 'mp4a')) return CODECS.AAC.slice();
    let p = 0;

    if (textAt(bytes, 0, 'ID3')) {
      if ([6, 7, 8, 9].some((i) => bytes[i] & 128)) fail('audio_invalid');
      p = 10 + ((bytes[6] << 21) | (bytes[7] << 14) | (bytes[8] << 7) | bytes[9]);
      if (bytes[5] & 16) p += 10;
    }
    if (
      p + 4 <= bytes.length &&
      bytes[p] === 255 &&
      (bytes[p + 1] & 0xe6) === 0xe2 &&
      (bytes[p + 2] & 0xf0) !== 0xf0 &&
      (bytes[p + 2] & 0xf0) !== 0 &&
      (bytes[p + 2] & 12) !== 12
    )
      return CODECS.MP3.slice();
    fail('audio_unsupported');
  }
  async function sha256(value) {
    return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytesOf(value))), (b) =>
      b.toString(16).padStart(2, '0')
    ).join('');
  }
  function validCodec(codec) {
    return (
      Array.isArray(codec) &&
      codec.length === 4 &&
      mimes[codec[0]] &&
      codec.slice(1).every((n) => n === 0)
    );
  }
  function dimensions(rgba, width, height) {
    if (width !== LIMITS.width || height !== LIMITS.height || rgba.length !== width * height * 4)
      fail('audio_image_dimensions');
  }
  async function embedRGBA(rgba, width, height, value, codec, hash) {
    dimensions(rgba, width, height);
    const bytes = bytesOf(value);

    if (!bytes.length || bytes.length > LIMITS.payloadBytes) fail('audio_too_large');
    if (!validCodec(codec) || detectCodec(bytes).some((v, i) => v !== codec[i]))
      fail('audio_unsupported');
    const actualHash = await sha256(bytes);

    if (hash && hash !== actualHash) fail('audio_checksum');
    const payload = new Uint8Array(48 + bytes.length);

    payload.set(signature);
    new DataView(payload.buffer).setUint32(8, bytes.length, false);
    payload.set(
      actualHash.match(/../g).map((s) => parseInt(s, 16)),
      12
    );
    payload.set(codec, 44);
    payload.set(bytes, 48);
    const output = new Uint8ClampedArray(rgba);

    for (let bit = 0; bit < payload.length * 8; bit++) {
      const index = Math.floor(bit / 3) * 4 + (bit % 3);

      output[index] = (output[index] & 254) | ((payload[bit >> 3] >> (7 - (bit & 7))) & 1);
    }

    return output;
  }
  async function extractRGBA(rgba, width, height) {
    dimensions(rgba, width, height);
    function read(length) {
      const output = new Uint8Array(length);

      for (let bit = 0; bit < length * 8; bit++)
        output[bit >> 3] |= (rgba[Math.floor(bit / 3) * 4 + (bit % 3)] & 1) << (7 - (bit & 7));

      return output;
    }
    const header = read(48);

    if (!signature.every((v, i) => header[i] === v)) fail('audio_not_card');
    const length = new DataView(header.buffer).getUint32(8, false);

    if (!length || length > LIMITS.payloadBytes) fail('audio_too_large');
    const codec = Array.from(header.slice(44, 48));

    if (!validCodec(codec)) fail('audio_unsupported');
    const bytes = read(48 + length).slice(48);
    const hash = Array.from(header.slice(12, 44), (b) => b.toString(16).padStart(2, '0')).join('');

    if ((await sha256(bytes)) !== hash) fail('audio_checksum');
    if (detectCodec(bytes).some((v, i) => v !== codec[i])) fail('audio_unsupported');

    return { bytes, sha256: hash, codec, mime: mimes[codec[0]] };
  }
  async function decodeAudio(bytes) {
    const codec = detectCodec(bytes);

    if (codec[0] === CODECS.WEBM_OPUS[0]) inspectWebM(bytes);
    // Reject known long media through metadata before decodeAudioData allocates PCM.
    // MediaRecorder WebM may omit Duration: actual decoding must determine its duration.
    if (globalThis.document) {
      const url = URL.createObjectURL(new Blob([bytes], { type: mimes[codec[0]] }));
      const audio = document.createElement('audio');

      audio.preload = 'metadata';
      let timer;

      try {
        await new Promise((resolve, reject) => {
          const check = () => {
            if (!Number.isFinite(audio.duration)) {
              if (audio.readyState >= 1) {
                if (codec[0] === CODECS.WEBM_OPUS[0]) resolve();
                else reject(new Error('audio_invalid'));
              }

              return;
            }
            if (audio.duration <= 0) reject(new Error('audio_invalid'));
            else if (audio.duration > LIMITS.seconds)
              reject(Object.assign(new Error('audio_too_long'), { code: 'audio_too_long' }));
            else resolve();
          };

          audio.onloadedmetadata = check;
          audio.ondurationchange = check;
          audio.onerror = () => reject(new Error('audio_invalid'));
          timer = setTimeout(() => reject(new Error('audio_invalid')), 5000);
          audio.src = url;
        });
      } catch (error) {
        if (error.code) throw error;
        fail('audio_invalid');
      } finally {
        clearTimeout(timer);
        audio.onloadedmetadata = null;
        audio.ondurationchange = null;
        audio.onerror = null;
        audio.removeAttribute('src');
        audio.load();
        URL.revokeObjectURL(url);
      }
    }

    const AudioContextClass = globalThis.AudioContext || globalThis.webkitAudioContext;

    if (!AudioContextClass) fail('audio_unsupported');
    const context = new AudioContextClass();

    try {
      const buffer = await context.decodeAudioData(bytes.slice().buffer);

      if (!Number.isFinite(buffer.duration) || buffer.duration <= 0) fail('audio_invalid');
      if (buffer.duration > LIMITS.seconds) fail('audio_too_long');
      const decodedBytes = buffer.length * buffer.numberOfChannels * Float32Array.BYTES_PER_ELEMENT;

      if (!Number.isFinite(decodedBytes) || decodedBytes > LIMITS.decodedBytes)
        fail('audio_too_large');

      return buffer;
    } catch (error) {
      if (error.code) throw error;
      fail('audio_invalid');
    } finally {
      await context.close();
    }
  }
  // Bounded WebM/Opus preflight, including streams without an Info Duration.
  // Container: https://www.matroska.org/technical/elements.html and /technical/notes.html
  // Packet timing: RFC 6716 section 3.1, table 2 and section 3.2.5.
  function inspectWebM(input) {
    const bytes = bytesOf(input);

    if (!bytes.length || bytes.length > LIMITS.sourceBytes) fail('audio_too_large');
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let scale = 1000000;
    let packetsMs = 0;
    let longestMs = 0;
    const tracks = [];
    const blocks = [];
    let segments = 0;
    let scaleSeen = false;

    function vint(p, end, id = false) {
      if (p >= end || !bytes[p]) fail('audio_invalid');
      let width = 1;
      let mask = 128;

      while (!(bytes[p] & mask)) {
        width++;
        mask >>= 1;
      }
      if (width > (id ? 4 : 8) || p + width > end) fail('audio_invalid');
      let unknown = !id && (bytes[p] & (mask - 1)) === mask - 1;

      for (let i = 1; i < width; i++) unknown = unknown && bytes[p + i] === 255;
      let value = id ? bytes[p] : bytes[p] & (mask - 1);

      if (!unknown)
        for (let i = 1; i < width; i++) {
          value = value * 256 + bytes[p + i];
          if (!Number.isSafeInteger(value)) fail('audio_invalid');
        }

      return { value, width, unknown };
    }
    function uint(p, end) {
      if (end <= p || end - p > 8) fail('audio_invalid');
      let value = 0;

      for (; p < end; p++) {
        value = value * 256 + bytes[p];
        if (!Number.isSafeInteger(value)) fail('audio_invalid');
      }

      return value;
    }
    function opusMs(p, end) {
      if (p >= end) fail('audio_invalid');
      const toc = bytes[p];
      const config = toc >> 3;
      let ms = [10, 20, 40, 60][config & 3];

      if (config >= 16) ms = [2.5, 5, 10, 20][config & 3];
      else if (config >= 12) ms = [10, 20][config & 1];
      const code = toc & 3;

      if (code === 3 && p + 1 >= end) fail('audio_invalid');
      let count = 2;

      if (code === 0) count = 1;
      else if (code === 3) count = bytes[p + 1] & 63;

      if (!count || count * ms > 120) fail('audio_invalid');

      return count * ms;
    }
    function block(p, end, cluster) {
      const track = vint(p, end);

      p += track.width;
      if (track.unknown || p + 3 > end || cluster === null) fail('audio_invalid');
      const timestamp = cluster + view.getInt16(p, false);
      const lace = (bytes[p + 2] >> 1) & 3;

      p += 3;
      const sizes = [];
      const count = lace ? bytes[p++] + 1 : 1;

      if (p > end || count > 256) fail('audio_invalid');
      if (lace === 1) {
        for (let i = 0; i < count - 1; i++) {
          let size = 0;
          let part;

          do {
            if (p >= end) fail('audio_invalid');
            part = bytes[p++];
            size += part;
          } while (part === 255);
          sizes.push(size);
        }
      } else if (lace === 3 && count > 1) {
        let size = vint(p, end);

        if (size.unknown) fail('audio_invalid');
        sizes.push(size.value);
        p += size.width;
        for (let i = 1; i < count - 1; i++) {
          size = vint(p, end);
          if (size.unknown || size.width > 6) fail('audio_invalid');
          sizes.push(sizes[i - 1] + size.value - (2 ** (size.width * 7 - 1) - 1));
          p += size.width;
        }
      } else if (lace === 2) {
        if ((end - p) % count) fail('audio_invalid');
        for (let i = 0; i < count - 1; i++) sizes.push((end - p) / count);
      }
      sizes.push(end - p - sizes.reduce((sum, size) => sum + size, 0));
      let duration = 0;

      for (const size of sizes) {
        if (!Number.isSafeInteger(size) || size <= 0 || p + size > end) fail('audio_invalid');
        duration += opusMs(p, p + size);
        p += size;
      }
      blocks.push({ track: track.value, timestamp, duration });
    }
    const levelOne = new Set([
      0x114d9b74, 0x1549a966, 0x1654ae6b, 0x1f43b675, 0x1c53bb6b, 0x1941a469, 0x1043a770,
      0x1254c367,
    ]);

    function walk(
      p,
      end,
      master = 0,
      track = null,
      cluster = null,
      depth = 0,
      unknownParent = false
    ) {
      if (depth > 6) fail('audio_invalid');
      while (p < end) {
        const id = vint(p, end, true);

        if (master === 0x1f43b675 && unknownParent && levelOne.has(id.value)) return p;
        p += id.width;
        const size = vint(p, end);

        p += size.width;
        if (size.unknown && id.value !== 0x18538067 && id.value !== 0x1f43b675)
          fail('audio_invalid');
        const stop = size.unknown ? end : p + size.value;

        if (stop > end || stop < p) fail('audio_invalid');
        const tag = id.value;

        if (tag === 0x18538067) {
          if (master !== 0 || ++segments !== 1) fail('audio_invalid');
        }
        if ([0x18538067, 0x1549a966, 0x1654ae6b, 0xe1, 0xa0].includes(tag)) {
          if ((tag === 0x1549a966 || tag === 0x1654ae6b) && master !== 0x18538067)
            fail('audio_invalid');
          if (tag === 0xe1 && master !== 0xae) fail('audio_invalid');
          if (tag === 0xa0 && master !== 0x1f43b675) fail('audio_invalid');
          p = walk(p, stop, tag, track, cluster, depth + 1, size.unknown);
        } else if (tag === 0xae) {
          if (master !== 0x1654ae6b || tracks.length) fail('audio_unsupported');
          const entry = { channels: 1, seen: new Set() };

          tracks.push(entry);
          p = walk(p, stop, tag, entry, null, depth + 1);
        } else if (tag === 0x1f43b675) {
          if (master !== 0x18538067) fail('audio_invalid');
          p = walk(p, stop, tag, null, null, depth + 1, size.unknown);
        } else {
          if (tag === 0x2ad7b1) {
            if (master !== 0x1549a966 || scaleSeen) fail('audio_invalid');
            scaleSeen = true;
            scale = uint(p, stop);
          } else if (tag === 0xe7 && master === 0x1f43b675) {
            if (cluster !== null) fail('audio_invalid');
            cluster = uint(p, stop);
          } else if ((tag === 0xa3 && master === 0x1f43b675) || (tag === 0xa1 && master === 0xa0))
            block(p, stop, cluster);
          else if (track) {
            if ([0xd7, 0x83, 0x86, 0x9f, 0x63a2].includes(tag)) {
              if (track.seen.has(tag)) fail('audio_invalid');
              track.seen.add(tag);
            }
            if (tag === 0xd7) track.number = uint(p, stop);
            else if (tag === 0x83) track.type = uint(p, stop);
            else if (tag === 0x86) track.opus = stop - p === 6 && textAt(bytes, p, 'A_OPUS');
            else if (tag === 0x9f) track.channels = uint(p, stop);
            else if (tag === 0x63a2) {
              if (stop - p < 19 || !textAt(bytes, p, 'OpusHead') || bytes[p + 8] > 15)
                fail('audio_invalid');
              track.opusChannels = bytes[p + 9];
            } else if (tag === 0x23314f || tag === 0x537f || tag === 0x52f1)
              fail('audio_unsupported');
          }
          p = stop;
        }
      }

      return p;
    }
    walk(0, bytes.length);
    const track = tracks[0];

    if (
      segments !== 1 ||
      !track ||
      track.type !== 2 ||
      !track.opus ||
      !track.number ||
      !track.opusChannels ||
      track.channels !== track.opusChannels ||
      track.channels > 8 ||
      !blocks.length ||
      scale <= 0
    )
      fail('audio_invalid');
    for (const entry of blocks) {
      if (entry.track !== track.number || entry.timestamp < (-80 * 1000000) / scale)
        fail('audio_invalid');
      packetsMs += entry.duration;
      longestMs = Math.max(longestMs, (entry.timestamp * scale) / 1000000 + entry.duration);
      if (packetsMs > LIMITS.seconds * 1000 || longestMs > LIMITS.seconds * 1000)
        fail('audio_too_long');
    }
    if ((Math.max(packetsMs, longestMs) / 1000) * 48000 * track.channels * 4 > LIMITS.decodedBytes)
      fail('audio_too_large');

    return {
      duration: longestMs / 1000,
      channels: track.channels,
      packetDuration: packetsMs / 1000,
    };
  }
  async function compress(buffer) {
    const Recorder = globalThis.MediaRecorder;
    const mime = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus'].find((type) =>
      Recorder?.isTypeSupported(type)
    );

    if (!mime) fail('audio_compression_unavailable');
    const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
    const context = new Context();
    const destination = context.createMediaStreamDestination();
    const source = context.createBufferSource();

    source.buffer = buffer;
    source.connect(destination);
    const recorder = new Recorder(destination.stream, {
      mimeType: mime,
      audioBitsPerSecond: Math.min(
        48000,
        Math.floor(((LIMITS.targetBytes - 8192) * 8) / buffer.duration)
      ),
    });
    const chunks = [];

    try {
      const blob = await new Promise((resolve, reject) => {
        let timer;

        recorder.ondataavailable = (event) => {
          if (event.data.size) chunks.push(event.data);
        };
        recorder.onerror = () => {
          clearTimeout(timer);
          reject(new Error('audio_compression_failed'));
        };
        recorder.onstop = () => {
          clearTimeout(timer);
          resolve(new Blob(chunks, { type: mime }));
        };
        source.onended = () => {
          if (recorder.state === 'recording') recorder.stop();
        };
        timer = setTimeout(
          () => {
            if (recorder.state !== 'inactive') recorder.stop();
            reject(new Error('audio_compression_failed'));
          },
          (buffer.duration + 5) * 1000
        );
        context.resume().then(() => {
          recorder.start();
          source.start();
        }, reject);
      });
      const bytes = new Uint8Array(await blob.arrayBuffer());

      if (bytes.length > LIMITS.targetBytes) fail('audio_compression_too_large');

      return bytes;
    } catch (error) {
      if (error.code) throw error;
      fail('audio_compression_failed');
    } finally {
      source.disconnect();
      destination.stream.getTracks().forEach((track) => track.stop());
      await context.close();
    }
  }
  async function prepare(value, { name = '' } = {}) {
    let bytes = bytesOf(value).slice();

    if (!bytes.length) fail('audio_invalid');
    if (bytes.length > LIMITS.sourceBytes) fail('audio_source_too_large');
    let codec = detectCodec(bytes);
    const originalHash = await sha256(bytes);
    let decoded = await decodeAudio(bytes);

    if (bytes.length > LIMITS.payloadBytes) {
      bytes = await compress(decoded);
      codec = detectCodec(bytes);
      const verified = await decodeAudio(bytes);

      if (Math.abs(verified.duration - decoded.duration) > 0.25) fail('audio_compression_failed');
      decoded = verified;
    }

    return {
      bytes,
      originalHash,
      sha256: await sha256(bytes),
      codec,
      duration: decoded.duration,
      mime: mimes[codec[0]],
      name: String(name).slice(0, 120),
    };
  }
  function canvas() {
    const el = document.createElement('canvas');

    el.width = LIMITS.width;
    el.height = LIMITS.height;

    return el;
  }
  function validatePNG(bytes) {
    if (
      bytes.length < 33 ||
      bytes.length > LIMITS.imageBytes ||
      ![137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => bytes[i] === v) ||
      !textAt(bytes, 12, 'IHDR')
    )
      fail('audio_invalid_image');
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

    if (
      view.getUint32(8) !== 13 ||
      view.getUint32(16) !== LIMITS.width ||
      view.getUint32(20) !== LIMITS.height
    )
      fail('audio_image_dimensions');
  }
  async function inspectImage(value) {
    if (value instanceof Blob && value.size > LIMITS.imageBytes) fail('audio_invalid_image');
    const bytes =
      value instanceof Blob ? new Uint8Array(await value.arrayBuffer()) : bytesOf(value);

    validatePNG(bytes);
    const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));

    try {
      const el = canvas();
      const ctx = el.getContext('2d', { willReadFrequently: true });

      ctx.drawImage(bitmap, 0, 0);
      const result = await extractRGBA(
        ctx.getImageData(0, 0, el.width, el.height).data,
        el.width,
        el.height
      );
      const decoded = await decodeAudio(result.bytes);

      return { ...result, duration: decoded.duration, name: '' };
    } finally {
      bitmap.close();
    }
  }
  async function encodeCard(prepared, lang) {
    const path = `src/assets/audio/card-${lang === 'ru' ? 'ru' : 'en'}.png`;
    const url =
      globalThis.chrome?.runtime?.getURL(path) || globalThis.browser?.runtime?.getURL(path);

    if (!url) fail('audio_template_unavailable');
    const response = await fetch(url);

    if (!response.ok) fail('audio_template_unavailable');
    const blob = await response.blob();

    if (blob.size > LIMITS.imageBytes) fail('audio_invalid_image');
    validatePNG(new Uint8Array(await blob.arrayBuffer()));
    const bitmap = await createImageBitmap(blob);

    try {
      const el = canvas();
      const ctx = el.getContext('2d', { willReadFrequently: true });

      ctx.drawImage(bitmap, 0, 0);
      // Use the packaged brand mark so new chat cards follow extension branding.
      // Paint over the legacy avatar before embedding the audio payload.
      const logoUrl =
        globalThis.chrome?.runtime?.getURL('icons/icon128.png') ||
        globalThis.browser?.runtime?.getURL('icons/icon128.png');
      const logoResponse = await fetch(logoUrl);

      if (!logoResponse.ok) fail('audio_template_unavailable');
      const logo = await createImageBitmap(await logoResponse.blob());

      try {
        ctx.fillStyle = '#ff8a3d';
        ctx.fillRect(48, 368, 64, 64);
        ctx.drawImage(logo, 48, 368, 64, 64);
      } finally {
        logo.close();
      }
      const image = ctx.getImageData(0, 0, el.width, el.height);

      image.data.set(
        await embedRGBA(
          image.data,
          el.width,
          el.height,
          prepared.bytes,
          prepared.codec,
          prepared.sha256
        )
      );
      ctx.putImageData(image, 0, 0);

      return await new Promise((resolve, reject) =>
        el.toBlob(
          (result) => (result ? resolve(result) : reject(new Error('audio_encode_failed'))),
          'image/png'
        )
      );
    } finally {
      bitmap.close();
    }
  }
  globalThis.FES_AUDIO_CODEC = Object.freeze({
    LIMITS,
    CODECS,
    prepare,
    encodeCard,
    inspectImage,
    decode: inspectImage,
    embedRGBA,
    extractRGBA,
    detectCodec,
    sha256,
    inspectWebM,
  });
})();
