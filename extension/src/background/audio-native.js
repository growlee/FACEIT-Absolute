/* eslint jsdoc/require-jsdoc: off -- Classic extension boundary module. */
/* global FES_AUDIO_NATIVE_V3 */
(() => {
  const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
  const documentId = /^[a-f0-9]{32}$/i;
  const roomPath = /^\/(?:[a-z]{2}(?:-[a-z]{2,4})?\/)?cs2\/room\/[a-zA-Z0-9-]+\/?$/;

  function validRequest(serialized) {
    if (typeof serialized !== 'string' || serialized.length > 4_200_000) return false;
    try {
      const request = JSON.parse(serialized);
      const fields = {
        install: [],
        bind: [],
        scan: [],
        inspect: ['owner', 'chatId'],
        upload: ['owner', 'chatId', 'uploadId', 'bytesBase64', 'draft', 'automatic'],
        send: ['owner', 'chatId', 'uploadId'],
        abandon: ['owner', 'chatId', 'uploadId'],
      };
      const extra = Object.hasOwn(fields, request?.op) && fields[request.op];

      if (
        !extra ||
        request.version !== 2 ||
        !uuid.test(request.requestId) ||
        Object.keys(request).some((key) => !['version', 'requestId', 'op', ...extra].includes(key))
      )
        return false;
      if (
        extra.includes('owner') &&
        (!/^audio-[1-9]\d*$/.test(request.owner) ||
          typeof request.chatId !== 'string' ||
          !request.chatId ||
          request.chatId.length > 1024)
      )
        return false;
      if (extra.includes('uploadId') && !uuid.test(request.uploadId)) return false;
      if (
        request.op === 'upload' &&
        (typeof request.draft !== 'string' ||
          typeof request.automatic !== 'boolean' ||
          typeof request.bytesBase64 !== 'string' ||
          request.bytesBase64.length > 4_000_000)
      )
        return false;

      return true;
    } catch {
      return false;
    }
  }

  function invokeNative(grant, requestId, op, serialized) {
    // A prior browser-confirmed file installation owns this lexical binding.
    // Do not look up an entry point through a page-owned Window property.
    return FES_AUDIO_NATIVE_V3(grant, requestId, op, serialized);
  }

  function documentInstallation(confirm) {
    // This function runs only in this extension's ISOLATED world. Its lifetime
    // is the document's, including across worker restarts and BFCache restores.
    // MAIN cannot read or write this confirmation, and no storage quota applies.
    if (confirm) globalThis.FES_AUDIO_NATIVE_DOCUMENT_INSTALLED_V3 = true;

    return globalThis.FES_AUDIO_NATIVE_DOCUMENT_INSTALLED_V3 === true;
  }

  function install(api) {
    if (!api.scripting?.executeScript) return;
    const installations = new Map();

    function exactResult(results, sender) {
      const result = results?.length === 1 ? results[0] : null;

      return result?.frameId === 0 && result.documentId === sender.documentId && !result.error
        ? result
        : null;
    }

    async function confirmation(sender, confirm = false) {
      const results = await api.scripting.executeScript({
        target: { tabId: sender.tab.id, documentIds: [sender.documentId] },
        world: 'ISOLATED',
        func: documentInstallation,
        args: [confirm],
      });

      return exactResult(results, sender)?.result;
    }

    function ensureInstalled(sender) {
      const pendingKey = `${sender.tab.id}:${sender.documentId}`;

      if (installations.has(pendingKey)) return installations.get(pendingKey);
      const pending = (async () => {
        const installed = await confirmation(sender);

        if (installed === true) return true;
        if (installed !== false) return false;

        const results = await api.scripting.executeScript({
          target: { tabId: sender.tab.id, documentIds: [sender.documentId] },
          world: 'MAIN',
          files: ['src/content/features/audio-chat-transport.js'],
        });

        if (exactResult(results, sender)?.result !== 'fes-audio-v3-installed') return false;

        // Record proof before replying. Each document owns its own isolated
        // world, so a delayed old document cannot overwrite a newer receipt.
        return (await confirmation(sender, true)) === true;
      })().finally(() => installations.delete(pendingKey));

      installations.set(pendingKey, pending);

      return pending;
    }

    api.runtime.onMessage.addListener((message, sender, reply) => {
      if (message?.type !== 'fesAudioNative') return false;
      let allowed = false;

      try {
        const url = new URL(sender.url);
        const current = new URL(sender.tab?.url);

        allowed =
          sender.id === api.runtime.id &&
          sender.frameId === 0 &&
          Number.isInteger(sender.tab?.id) &&
          sender.tab.id >= 0 &&
          typeof sender.documentId === 'string' &&
          documentId.test(sender.documentId) &&
          url.origin === 'https://www.faceit.com' &&
          current.origin === url.origin &&
          roomPath.test(current.pathname) &&
          Object.keys(message).every((key) => ['type', 'request', 'grant'].includes(key)) &&
          typeof message.grant === 'string' &&
          uuid.test(message.grant) &&
          validRequest(message.request);
      } catch {
        // No generic injection route and no frame-only fallback on navigation.
      }
      if (!allowed) {
        reply({ ok: false });

        return false;
      }
      const request = JSON.parse(message.request);

      if (request.op === 'install') {
        void ensureInstalled(sender)
          .then((ok) =>
            reply(
              ok
                ? {
                    ok: true,
                    reply: JSON.stringify({
                      version: 2,
                      requestId: request.requestId,
                      op: 'install',
                      result: { ok: true },
                    }),
                  }
                : { ok: false }
            )
          )
          .catch(() => reply({ ok: false }));

        return true;
      }

      void api.scripting
        .executeScript({
          target: { tabId: sender.tab.id, documentIds: [sender.documentId] },
          world: 'MAIN',
          func: invokeNative,
          args: [message.grant, request.requestId, request.op, message.request],
        })
        .then((results) => {
          const result = results?.length === 1 ? results[0] : null;

          reply(
            result?.frameId === 0 &&
              result.documentId === sender.documentId &&
              !result.error &&
              typeof result.result === 'string' &&
              result.result.length <= 4_200_000
              ? {
                  ok: true,
                  reply: result.result,
                }
              : { ok: false }
          );
        })
        .catch(() => reply({ ok: false }));

      return true;
    });
  }

  globalThis.FES_AUDIO_NATIVE_BACKGROUND = { install };
})();
