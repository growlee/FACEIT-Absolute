(function () {
  'use strict';

  const runtime = globalThis.chrome?.runtime || globalThis.browser?.runtime;

  runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message?.type !== 'fesAudioHostPrepare') return false;
    if (sender.id !== runtime.id || sender.tab) return false;
    if (sender.url && sender.url !== runtime.getURL('background.js')) return false;
    (async () => {
      try {
        if (
          typeof message.bytesBase64 !== 'string' ||
          message.bytesBase64.length > 1398104 ||
          !/^[A-Za-z0-9+/]*={0,2}$/.test(message.bytesBase64)
        )
          throw new Error('audio_invalid');
        const bytes = Uint8Array.from(atob(message.bytesBase64), (c) => c.charCodeAt(0));
        const audio = await globalThis.FES_AUDIO_CODEC.prepare(bytes, {
          name: message.name,
          mime: message.mime,
        });
        let binary = '';

        for (let i = 0; i < audio.bytes.length; i += 8192)
          binary += String.fromCharCode(...audio.bytes.subarray(i, i + 8192));
        sendResponse({
          ok: true,
          audio: { ...audio, bytes: undefined, bytesBase64: btoa(binary) },
        });
      } catch (error) {
        sendResponse({ ok: false, error: error.code || error.message || 'audio_invalid' });
      }
    })();

    return true;
  });
})();
