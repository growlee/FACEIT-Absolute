/* exported FES_AUDIO_NATIVE_V3 */
const FES_AUDIO_NATIVE_V3 = (() => {
  'use strict';

  // Native APIs can fail in MAIN. They never receive the grant or classify send outcomes.
  const apply = Reflect.apply;
  const define = Object.defineProperty;
  const setPrototype = Object.setPrototypeOf;
  const parse = JSON.parse;
  const stringify = JSON.stringify;
  const arrayIsArray = Array.isArray;
  const NativePromise = Promise;
  const nativeThen = Promise.prototype.then;
  const fetchPreview = globalThis.fetch;
  const responseBlob = globalThis.Response?.prototype.blob;
  const readBlobBytes = globalThis.Blob?.prototype.arrayBuffer;
  const cloneForPage = /** @type {any} */ (globalThis).cloneInto;
  const wrapNative = /** @type {any} */ (globalThis).XPCNativeWrapper;
  const firefoxIsolated =
    typeof cloneForPage === 'function' && Boolean(/** @type {any} */ (window).wrappedJSObject);
  const owners = { __proto__: null };
  const refusals = {
    __proto__: null,
    'not-room': {},
    'owner-changed': {},
    'draft-blocked': {},
    'invalid-file': {},
    'native-upload-unavailable': {},
    'upload-unknown': {},
    'preview-unsupported': {},
    'preview-too-large': {},
    'attachment-changed': {},
    'unsupported-operation': {},
  };
  let sequence = 0;
  let documentGrant;

  function uuid(value) {
    if (typeof value !== 'string' || value.length !== 36) return false;
    // A secret grant is read only with native syntax, including in Chromium MAIN.
    for (let i = 0; i < 36; i++) {
      const char = value[i];

      if (i === 8 || i === 13 || i === 18 || i === 23) {
        if (char !== '-') return false;
      } else if (
        !(char >= '0' && char <= '9') &&
        !(char >= 'A' && char <= 'F') &&
        !(char >= 'a' && char <= 'f')
      )
        return false;
    }

    return true;
  }

  function storedOwner(id) {
    return typeof id === 'string' ? owners[id] : undefined;
  }

  function visitOwners(visit) {
    for (const id in owners) visit(owners[id], id);
  }

  function refuse(code) {
    throw refusals[code];
  }

  function refusalCode(marker) {
    for (const code in refusals) {
      if (marker === refusals[code]) return code;
    }

    return undefined;
  }

  function defineFixed(object, key, value) {
    define(object, key, setPrototype({ value }, null));
  }

  function ownPromise(promise) {
    // Await's native promise fast path must not consult a page constructor or then.
    defineFixed(promise, 'constructor', NativePromise);

    return promise;
  }

  function dtoArray(values, project, max = 10000) {
    // Still a JSON array after removing the inherited page toJSON hook.
    const result = setPrototype([], null);

    if (arrayIsArray(values)) {
      for (let i = 0; i < values.length && i < max; i++) result[i] = project(values[i]);
    }

    return result;
  }

  function textField(value) {
    return typeof value === 'string' ? value : '';
  }

  function reactExpando(node, prefix) {
    const target = firefoxIsolated ? node?.wrappedJSObject : node;
    const key = target && Object.keys(target).find((name) => name.startsWith(prefix));

    return key ? target[key] : null;
  }

  function reactProps(node) {
    return reactExpando(node, '__reactProps$');
  }

  function pageEvent(event) {
    // Share only the native event fields and inert callback functions. DOM
    // reflectors stay references to the same native input and textarea.
    return firefoxIsolated
      ? cloneForPage(event, window, { cloneFunctions: true, wrapReflectors: true })
      : event;
  }

  function nativeFile(value) {
    if (!value || typeof value !== 'object') return null;
    const wrapped = firefoxIsolated ? wrapNative(value) : value;

    return wrapped instanceof File ? wrapped : null;
  }

  function chatContext(node, diagnose = false) {
    // Fixed diagnostic codes only; no native props, chat IDs or message data.
    const report = (code) => {
      if (diagnose) node.setAttribute('data-fes-audio-discovery', code);
    };

    report('chat-context-missing');
    let fiber = reactExpando(node, '__reactFiber$');

    for (let depth = 0; fiber && depth < 45; depth++, fiber = fiber.return) {
      const props = fiber.memoizedProps;

      if (typeof props?.roomJid === 'string' && typeof props.onSend === 'function') {
        const current = currentFiber(fiber, report);

        if (!current) return null;
        report('current-chat-invalid');
        const currentProps = current?.memoizedProps;

        if (
          typeof currentProps?.roomJid !== 'string' ||
          !currentProps.roomJid ||
          typeof currentProps.onSend !== 'function'
        )
          return null;
        report('chat-root-depth-limit');
        // Derive both identities from the same validated chat context. The DOM's
        // cached host fiber need not resolve independently after a native bailout.
        for (let root = current, count = 0; root && count < 2048; count++, root = root.return) {
          if (root.return) continue;
          report('chat-root-invalid');
          const committed = root.stateNode?.current;

          return root.tag === 3 &&
            committed?.tag === 3 &&
            committed.stateNode === root.stateNode &&
            (committed === root || committed === root.alternate)
            ? { chatId: currentProps.roomJid, root: root.stateNode }
            : null;
        }

        return null;
      }
    }

    return null;
  }

  // React 19.2 ReactFiberTreeReflection current-branch conventions (MIT, Meta Platforms).
  // DOM caches the mounting fiber; shared bailout children can also share return pointers.
  // Keep traversal bounded while allowing deep native application/provider ancestry.
  function mountedFiber(fiber) {
    let node = fiber;
    let nearest = fiber;

    for (let depth = 0; node && depth < 2048; depth++, node = node.return) {
      // Placement (2) and Hydrating (4096) are stable React DevTools flags.
      if (!fiber.alternate && node.flags & (2 | 4096)) nearest = node.return;
      if (!node.return) {
        const current = node.stateNode?.current;

        return node.tag === 3 &&
          current?.tag === 3 &&
          current.stateNode === node.stateNode &&
          (current === node || current === node.alternate)
          ? nearest
          : null;
      }
    }

    return null;
  }

  function currentFiber(fiber, report = /** @type {(code: string) => void} */ (() => {})) {
    const fail = (code) => {
      report(code);

      return null;
    };

    if (!fiber) return fail('fiber-missing');
    const alternate = fiber.alternate;

    if (!alternate) return mountedFiber(fiber) === fiber ? fiber : fail('fiber-unmounted');
    if (alternate.alternate !== fiber) return fail('fiber-alternate-invalid');
    let a = fiber;
    let b = alternate;
    let remaining = 2048;

    for (let depth = 0; depth < 2048; depth++) {
      const parentA = a.return;

      if (!parentA) {
        if (a.tag !== 3 || b.tag !== 3 || a.stateNode !== b.stateNode)
          return fail('fiber-root-invalid');
        const current = a.stateNode?.current;

        if (current === a) return fiber;
        if (
          current === b ||
          (a === b &&
            current === a.alternate &&
            current?.tag === 3 &&
            current.stateNode === a.stateNode)
        )
          return alternate;

        return fail('fiber-root-current-missing');
      }
      const parentB = parentA.alternate;

      if (!parentB) {
        // A hidden Suspense child can acquire an extra, unpaired fragment.
        if (!parentA.return) return fail('fiber-parent-unpaired');
        a = b = parentA.return;
        continue;
      }
      if (parentB.alternate !== parentA) return fail('fiber-parent-invalid');
      if (parentA.child === parentB.child) {
        // Bailouts reuse the committed child list, regardless of its return branch.
        if (mountedFiber(parentA) !== parentA) return fail('fiber-shared-unmounted');
        for (let child = parentA.child; child && remaining-- > 0; child = child.sibling) {
          if (child === a) return fiber;
          if (child === b) return alternate;
        }

        return fail('fiber-shared-child-missing');
      }
      if (a.return !== b.return) {
        a = parentA;
        b = parentB;
      } else {
        // Shared return pointers require searching both parent child lists.
        let found = false;

        for (const parent of [parentA, parentB]) {
          for (let child = parent.child; child && remaining-- > 0; child = child.sibling) {
            if (child === a || child === b) {
              const matchesA = child === a;

              a = matchesA ? parent : parent.alternate;
              b = matchesA ? parent.alternate : parent;
              found = true;
              break;
            }
          }
          if (found) break;
        }
        if (!found) return fail('fiber-child-missing');
      }
      if (a.alternate !== b || b.alternate !== a) return fail('fiber-pair-invalid');
    }

    return fail('fiber-depth-limit');
  }

  function attachmentState(node) {
    let fiber = reactExpando(node, '__reactFiber$');
    const ids = new Set();
    const files = new Set();

    for (let depth = 0; fiber && depth < 45; depth++, fiber = fiber.return) {
      if (!fiber.memoizedProps?.roomJid || typeof fiber.memoizedProps.onSend !== 'function')
        continue;
      const committed = currentFiber(fiber);

      if (
        !committed ||
        committed.memoizedProps?.roomJid !== fiber.memoizedProps.roomJid ||
        typeof committed.memoizedProps.onSend !== 'function'
      )
        break;
      let hook = committed.memoizedState;

      for (let count = 0; hook && count < 150; count++, hook = hook.next) {
        const value = hook.memoizedState;

        const file = nativeFile(value);

        if (file) files.add(file);

        // Native upload useReducer stores {isUploading, data, error}; only SUCCESS
        // exposes data.id. Keep the previously supported standalone response shape.
        let result = value;

        if (value && typeof value === 'object' && 'isUploading' in value)
          result = value.isUploading === false && value.error === null ? value.data : null;
        if (
          result &&
          typeof result === 'object' &&
          !nativeFile(result) &&
          /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(result.id || '')
        )
          ids.add(result.id);
      }
      break;
    }

    return { ids, files };
  }

  function imageIds(node) {
    return attachmentState(node).ids;
  }

  function historyState(owner) {
    // Enum-only DOM evidence: no native messages, identifiers or hook values.
    const finish = (ready, reason, ids = []) => {
      owner.composer.setAttribute('data-fes-audio-history', reason);

      return { ready, ids };
    };
    let missing = 'room-component-missing';
    let fiber = reactExpando(owner.textarea, '__reactFiber$');

    for (let depth = 0; fiber && depth < 45; depth++, fiber = fiber.return) {
      if (fiber.memoizedProps?.roomJid !== owner.chatId) continue;
      let failure = 'current-room-mismatch';
      const committed = currentFiber(fiber, (code) => {
        failure = code;
      });

      if (!committed || committed.memoizedProps?.roomJid !== owner.chatId)
        return finish(null, failure);
      let received = null;
      let hook = committed.memoizedState;

      // Native ChatRoom composes enough custom hooks to exceed the old 150-node limit.
      // Keep a finite cap, including for malformed/cyclic chains, as with currentFiber.
      for (let count = 0; hook && count < 2048; count++, hook = hook.next) {
        const effect = hook.memoizedState;

        // Native ChatRoom's restore effect depends on
        // [hasReceivedInitialData, moreNewerMessagesAvailable, roomJid, ...].
        // Match its named field and exact room without invoking React callbacks.
        if (
          typeof effect?.create !== 'function' ||
          !Array.isArray(effect.deps) ||
          effect.deps[2] !== owner.chatId ||
          typeof effect.deps[0] !== 'boolean' ||
          typeof effect.deps[1] !== 'boolean' ||
          !/roomId\s*:\s*\w+\s*,\s*hasReceivedInitialData\s*:/.test(effect.create.toString()) ||
          !/moreNewerMessagesAvailable\s*:/.test(effect.create.toString())
        )
          continue;
        received = effect.deps[0] && !effect.deps[1];
        break;
      }
      if (received === null) {
        missing = hook ? 'restore-hook-limit' : 'restore-effect-missing';
        continue;
      }
      const pending = [committed.child];

      for (let count = 0; pending.length && count < 250; count++) {
        const child = pending.pop();

        if (!child) continue;
        pending.push(child.child, child.sibling);
        const props = child.memoizedProps;

        if (props?.roomId !== owner.chatId || !Array.isArray(props.messages)) continue;

        const ready = Boolean(
          received &&
          props.roomIsLoading === false &&
          props.hasMoreNewerMessages === false &&
          props.isLoadingNewerMessages === false &&
          props.isJumpLoading === false
        );
        let reason = 'ready';

        if (!received) reason = 'initial-or-newer-history-pending';
        else if (props.roomIsLoading !== false) reason = 'room-loading';
        else if (props.hasMoreNewerMessages !== false) reason = 'newer-history-available';
        else if (props.isLoadingNewerMessages !== false) reason = 'newer-history-loading';
        else if (props.isJumpLoading !== false) reason = 'jump-loading';

        // Read native history before its debounced DOM rows appear. The array
        // belongs to FACEIT's realm in Firefox; keep iteration and callbacks local.
        const ids = [];
        const messages = props.messages;

        for (let index = 0; index < messages.length && index < 1000; index++) {
          const message = messages[index];

          for (const id of [message?.id, message?.archiveId]) {
            if (typeof id === 'string' && /^[A-Z0-9]{8,40}$/.test(id)) ids.push(id);
          }
        }

        return finish(ready, reason, ids);
      }

      return finish(false, pending.length ? 'message-list-limit' : 'message-list-missing');
    }

    return finish(
      null,
      fiber && missing === 'room-component-missing' ? 'room-ancestor-limit' : missing
    );
  }

  function visible(node) {
    return Boolean(node?.isConnected && node.getClientRects().length);
  }

  function isChatImageInput(file, surface) {
    // FACEIT omits accept and changes generated CSS names between deployments.
    // Bind to the validated chat surface; callers also require a unique file
    // control, visible label, current React chat/root and native onChange.
    return Boolean(
      surface &&
      file.closest('[data-chat-input-surface="true"]') === surface &&
      (!file.accept || /image|png/i.test(file.accept))
    );
  }

  function refreshOwner(owner) {
    const textareas = owner.composer.querySelectorAll('textarea');
    const files = owner.composer.querySelectorAll('input[type="file"]');

    if (!visible(owner.composer) || textareas.length !== 1 || files.length !== 1) return false;
    const textarea = textareas[0];
    const file = files[0];
    const surface = textarea.closest('[data-chat-input-surface="true"]');
    const context = chatContext(textarea);

    if (
      !visible(textarea) ||
      surface !== owner.surface ||
      context?.chatId !== owner.chatId ||
      !owner.reactRoot ||
      context?.root !== owner.reactRoot ||
      new URL(location.href).pathname !== owner.roomPath
    )
      return false;
    if (textarea === owner.textarea && file === owner.file) return true;
    // Rebind only DOM controls, never the upload association or its File/UUID/byte proof.
    const attachment =
      file.closest('label') ||
      (file.id &&
        Array.from(owner.composer.querySelectorAll('label')).find(
          (label) => label.htmlFor === file.id
        ));

    if (
      !isChatImageInput(file, surface) ||
      !file.isConnected ||
      !attachment ||
      !visible(attachment) ||
      typeof reactProps(file)?.onChange !== 'function'
    )
      return false;
    owner.textarea = textarea;
    owner.file = file;
    owner.attachment = attachment;
    const id = owner.composer.getAttribute('data-fes-audio-owner');

    if (attachment.getAttribute('data-fes-audio-attachment') !== id)
      attachment.setAttribute('data-fes-audio-attachment', id);

    return true;
  }

  function retireOwner(id, owner) {
    if (owner.upload) owner.upload.invalid = true;
    owner.upload = null;
    delete owners[id];
    if (owner.composer.getAttribute('data-fes-audio-owner') === id) {
      owner.composer.removeAttribute('data-fes-audio-owner');
      owner.composer.removeAttribute('data-fes-audio-chat');
    }
    if (owner.attachment.getAttribute('data-fes-audio-attachment') === id)
      owner.attachment.removeAttribute('data-fes-audio-attachment');
  }

  function discover() {
    for (const textarea of document.querySelectorAll('textarea')) {
      if (!visible(textarea)) continue;
      const context = chatContext(textarea, true);

      if (!context) continue;
      textarea.setAttribute('data-fes-audio-discovery', 'composer-missing');
      let composer = textarea.parentElement;

      for (let depth = 0; composer && depth < 9; depth++, composer = composer.parentElement) {
        const files = /** @type {HTMLInputElement[]} */ (
          Array.from(composer.querySelectorAll('input[type="file"]'))
        );

        if (composer.querySelectorAll('textarea').length !== 1) break;
        if (files.length !== 1) continue;
        const file = files[0];
        const surface = textarea.closest('[data-chat-input-surface="true"]');

        if (!isChatImageInput(file, surface)) {
          textarea.setAttribute('data-fes-audio-discovery', 'image-input-rejected');
          continue;
        }
        const attachment =
          file.closest('label') ||
          (file.id &&
            Array.from(composer.querySelectorAll('label')).find(
              (label) => label.htmlFor === file.id
            ));

        const { root, chatId } = context;
        const roomPath = new URL(location.href).pathname;

        textarea.setAttribute(
          'data-fes-audio-discovery',
          !attachment || !visible(attachment) ? 'attachment-missing' : 'native-handler-missing'
        );
        if (
          !attachment ||
          !visible(attachment) ||
          typeof reactProps(file)?.onChange !== 'function' ||
          !root
        )
          break;
        textarea.setAttribute('data-fes-audio-discovery', 'owner-rejected');
        const match = { owner: null };

        visitOwners((owner) => {
          if (!match.owner && owner.composer.contains(textarea) && owner.composer.contains(file))
            match.owner = owner;
        });
        const bound = match.owner;

        if (bound && bound.composer !== composer) {
          if (
            bound.composer.querySelectorAll('textarea').length !== 1 ||
            bound.composer.querySelectorAll('input[type="file"]').length !== 1
          )
            break;
          composer = bound.composer;
        }
        let id = composer.getAttribute('data-fes-audio-owner');
        const previous = storedOwner(id);

        if (previous) {
          if (previous.composer !== composer) break;
          if (!refreshOwner(previous)) {
            const changed =
              previous.surface !== surface ||
              previous.reactRoot !== root ||
              previous.chatId !== chatId ||
              previous.roomPath !== roomPath;

            if (
              !changed ||
              !surface ||
              file.closest('[data-chat-input-surface="true"]') !== surface
            )
              break;
            retireOwner(id, previous);
            id = null;
          }
        }

        if (!id || !storedOwner(id)) {
          id = `audio-${++sequence}`;
          composer.setAttribute('data-fes-audio-owner', id);
          owners[id] = {
            __proto__: null,
            composer,
            textarea,
            file,
            attachment,
            surface,
            reactRoot: root,
            roomPath,
            chatId,
            upload: null,
            baselineImageIds: new Set(),
          };
        }
        const owner = storedOwner(id);

        if (owner.composer !== composer || !refreshOwner(owner)) break;
        attachment.setAttribute('data-fes-audio-attachment', id);
        composer.setAttribute('data-fes-audio-chat', owner.chatId);
        textarea.setAttribute('data-fes-audio-discovery', 'ready');
        break;
      }
    }
    const discovered = setPrototype([], null);

    visitOwners((owner, id) => {
      if (!owner.composer.isConnected) retireOwner(id, owner);
      else discovered[discovered.length] = { __proto__: null, id, chatId: owner.chatId };
    });

    return discovered;
  }

  function getOwner(id, deny = refuse) {
    const owner = storedOwner(id);

    if (!owner || !refreshOwner(owner)) deny('owner-changed');

    return owner;
  }

  function scopeOf(owner) {
    let scope = owner.composer;

    for (let depth = 0; scope.parentElement && depth < 12; depth++) {
      const next = scope.parentElement;

      if (
        Array.from(next.querySelectorAll('[data-fes-audio-owner]')).some(
          (node) =>
            node !== owner.composer && node.getAttribute('data-fes-audio-chat') !== owner.chatId
        )
      )
        break;
      scope = next;
      if (scope.querySelector('[data-message-id], [data-chat-message-id]')) break;
    }

    return scope;
  }

  function originalPngUrl(value) {
    try {
      const url = new URL(value);

      if (
        url.origin !== 'https://distribution.faceit-cdn.net' ||
        url.username ||
        url.password ||
        !/^\/images\/[a-zA-Z0-9_-]+\.png$/.test(url.pathname)
      )
        return '';

      // Fetch the original immutable PNG, never a query-selected resizing variant.
      return `${url.origin}${url.pathname}`;
    } catch {
      return '';
    }
  }

  function messageOwnership(row, id, chatId) {
    // Native Message derives ownership from message.userId and currentUserId;
    // its host row exposes only archiveId || id, not an ownership attribute.
    for (
      let fiber = reactExpando(row, '__reactFiber$'), depth = 0;
      fiber && depth < 45;
      fiber = fiber.return, depth++
    ) {
      if (!fiber.memoizedProps?.message) continue;
      const props = currentFiber(fiber)?.memoizedProps;
      const message = props?.message;

      if (!message || (message.archiveId || message.id) !== id) continue;
      if ((message.roomId ?? props.resolvedRoomId ?? props.roomId) !== chatId) return false;
      if (typeof message.userId !== 'string' || typeof props.currentUserId !== 'string') continue;
      const author = message.userId.split('@')[0];

      return Boolean(author && props.currentUserId && author === props.currentUserId);
    }

    return null;
  }

  function rows(owner) {
    const scope = scopeOf(owner);
    const result = [];

    // Some FACEIT renderers keep the stable row identity only in React props.
    // Read that identity without invoking a renderer callback or inventing an ID.
    for (const image of scope.querySelectorAll('img')) {
      let row = image.parentElement;

      for (let depth = 0; row && row !== scope && depth < 8; depth++, row = row.parentElement) {
        const props = reactProps(row);
        const message = props?.message;

        if (!message || typeof message.id !== 'string' || !/^[A-Z0-9]{8,40}$/.test(message.id))
          continue;
        row.setAttribute('data-chat-message-id', message.id);
        if (
          props.isOwnMessage === true ||
          props.isOwn === true ||
          props.isSelf === true ||
          message.isOwn === true
        )
          row.setAttribute('data-own-message', 'true');
        break;
      }
    }

    // Only server-stable IDs qualify; transient optimistic IDs never confirm a send.
    for (const row of scope.querySelectorAll('[data-message-id], [data-chat-message-id]')) {
      const id = row.getAttribute('data-message-id') || row.getAttribute('data-chat-message-id');

      if (!/^[A-Z0-9]{8,40}$/.test(id || '')) continue;
      const legacyOwn =
        ['data-is-self', 'data-self', 'data-own-message'].some(
          (attr) => row.getAttribute(attr) === 'true'
        ) ||
        /^(outgoing|outbound|sent|self|own|mine)$/.test(
          row.getAttribute('data-message-direction') || ''
        );
      const own = messageOwnership(row, id, owner.chatId) ?? legacyOwn;
      const images = Array.from(row.querySelectorAll('img')).flatMap((image) => {
        const candidates = [
          image.getAttribute('data-original-src'),
          image.getAttribute('src'),
          image.currentSrc,
          image.closest('a')?.getAttribute('href'),
        ];

        for (const candidate of [...candidates]) {
          try {
            candidates.push(new URL(candidate, location.href).searchParams.get('url'));
          } catch {
            /* Not a URL. */
          }
        }
        const url = candidates.map(originalPngUrl).find(Boolean);

        if (url) image.setAttribute('data-fes-audio-original', url);

        return url ? [{ url }] : [];
      });

      row.setAttribute('data-fes-audio-message', id);
      result.push({ id, own, visible: visible(row), images });
    }
    scope.setAttribute('data-fes-audio-scope', owner.composer.getAttribute('data-fes-audio-owner'));

    return result;
  }

  function nativeDiagnostic(owner, name, value) {
    const attribute = `data-fes-audio-native-${name}`;

    if (owner.composer.getAttribute(attribute) !== value)
      owner.composer.setAttribute(attribute, value);
  }

  function snapshot(owner) {
    const props = reactProps(owner.textarea);
    const draft = String(props?.value ?? owner.textarea.value ?? '');
    const preview = Array.from(owner.composer.querySelectorAll('img')).find((image) =>
      /^(blob:|data:image)/.test(image.getAttribute('src') || '')
    );
    const remove = Array.from(owner.composer.querySelectorAll('button')).find((button) =>
      /remove|cancel|удалить|отменить/i.test(
        `${button.getAttribute('aria-label') || ''} ${button.title || ''}`
      )
    );
    const state = attachmentState(owner.textarea);
    const uploadedIds = Array.from(state.ids).filter((id) => !owner.baselineImageIds.has(id));
    const upload = owner.upload;
    const selected = Boolean(upload && state.files.has(upload.file));

    if (upload && state.files.size && !selected) upload.invalid = true;
    if (upload?.selected && !selected) upload.invalid = true;
    if (selected && upload) upload.selected = true;
    const ready = Boolean(
      upload && !upload.invalid && selected && preview && remove && uploadedIds.length === 1
    );
    const pending = Boolean(
      preview ||
      remove ||
      owner.file.files?.length ||
      state.files.size ||
      imageIds(owner.textarea).size
    );

    let attachmentReason = 'ready';

    if (!upload) attachmentReason = 'no-upload';
    else if (upload.invalid) attachmentReason = upload.reason || 'attachment-invalid';
    else if (!selected) attachmentReason = state.files.size ? 'file-replaced' : 'file-unconfirmed';
    else if (!preview) attachmentReason = 'preview-missing';
    else if (!remove) attachmentReason = 'remove-missing';
    else if (uploadedIds.length !== 1)
      attachmentReason = uploadedIds.length ? 'native-id-ambiguous' : 'native-id-unconfirmed';
    else if (!upload.nativeId) attachmentReason = 'preview-unvalidated';
    else if (
      upload.preview !== preview ||
      upload.previewSrc !== preview.getAttribute('src') ||
      upload.nativeId !== uploadedIds[0]
    )
      attachmentReason = 'attachment-changed';

    return {
      chatId: owner.chatId,
      draft,
      pending,
      attachmentReason,
      attachmentReady: Boolean(
        ready &&
        upload.preview === preview &&
        upload.previewSrc === preview.getAttribute('src') &&
        upload.nativeId === uploadedIds[0]
      ),
      candidate: ready ? { preview, src: preview.getAttribute('src'), id: uploadedIds[0] } : null,
      disabled: Boolean(
        props?.disabled || props?.readOnly || owner.textarea.disabled || owner.textarea.readOnly
      ),
      rows: rows(owner),
      history: historyState(owner),
    };
  }

  async function inspect(owner) {
    let status = snapshot(owner);
    const upload = owner.upload;
    const candidate = status.candidate;

    if (upload && candidate && !upload.nativeId) {
      try {
        let bytes;

        if (candidate.src.startsWith('data:')) {
          const prefix = 'data:image/png;base64,';
          const encoded = candidate.src.slice(prefix.length);

          if (!candidate.src.startsWith(prefix)) refuse('preview-unsupported');
          if (encoded.length > 4 * 1024 * 1024) refuse('preview-too-large');
          if (encoded.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(encoded))
            refuse('preview-unsupported');
          bytes = Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0));
        } else {
          if (!candidate.src.startsWith('blob:')) refuse('preview-unsupported');
          const response = await ownPromise(apply(fetchPreview, globalThis, [candidate.src]));
          const blob = await ownPromise(apply(responseBlob, response, []));

          if (blob.size > 3 * 1024 * 1024) refuse('preview-too-large');
          bytes = new Uint8Array(await ownPromise(apply(readBlobBytes, blob, [])));
        }
        if (bytes.length > 3 * 1024 * 1024) refuse('preview-too-large');
        const current = snapshot(owner).candidate;

        if (
          owner.upload !== upload ||
          upload.invalid ||
          !current ||
          current.preview !== candidate.preview ||
          current.src !== candidate.src ||
          current.id !== candidate.id ||
          bytes.length !== upload.bytes.length ||
          bytes.some((byte, index) => byte !== upload.bytes[index])
        )
          refuse('attachment-changed');
        upload.preview = candidate.preview;
        upload.previewSrc = candidate.src;
        upload.nativeId = candidate.id;
      } catch (error) {
        upload.invalid = true;
        upload.reason = refusalCode(error) || 'preview-read-failed';
      }
      status = snapshot(owner);
    }
    if (upload?.nativeId && !status.attachmentReady) upload.invalid = true;
    if (upload) nativeDiagnostic(owner, 'state', status.attachmentReason);
    delete status.candidate;

    return setPrototype(status, null);
  }

  // Capture user replacements before React has committed its new hook state.
  document.addEventListener(
    'change',
    (event) => {
      visitOwners((owner) => {
        const target = event.target;

        if (
          owner.upload &&
          target instanceof Element &&
          (target === owner.file ||
            (target.matches('input[type="file"]') &&
              owner.composer.contains(target) &&
              target.closest('[data-chat-input-surface="true"]') === owner.surface))
        ) {
          owner.upload.invalid = true;
          owner.upload.reason = 'file-replaced';
        }
      });
    },
    true
  );
  document.addEventListener(
    'click',
    (event) => {
      visitOwners((owner) => {
        const button = event.target instanceof Element ? event.target.closest('button') : null;

        if (
          owner.upload &&
          button &&
          owner.composer.contains(button) &&
          /remove|cancel|удалить|отменить/i.test(
            `${button.getAttribute('aria-label') || ''} ${button.title || ''}`
          )
        )
          owner.upload.invalid = true;
      });
    },
    true
  );

  async function nativeSendSettled(value) {
    if (value === null || (typeof value !== 'object' && typeof value !== 'function')) return true;

    // Observe native promise completion without consuming a page-defined then/getter.
    // Any failure here is already past dispatch and can only become unknown.
    return await ownPromise(
      new NativePromise((resolve) => {
        try {
          apply(nativeThen, value, [() => resolve(true), () => resolve(false)]);
        } catch {
          resolve(false);
        }
      })
    );
  }

  function requireRoom(deny = refuse) {
    if (
      !/^\/(?:[a-z]{2}(?:-[a-z]{2,4})?\/)?cs2\/room\/[a-zA-Z0-9-]+\/?$/.test(
        new URL(location.href).pathname
      )
    )
      deny('not-room');
  }

  async function operate(request) {
    requireRoom();
    if (request.op === 'scan') {
      document.documentElement?.setAttribute('data-fes-audio-bridge', 'scanning');
      const discovered = discover();

      document.documentElement?.setAttribute(
        'data-fes-audio-bridge',
        discovered.length ? 'owners-found' : 'owners-empty'
      );

      return { __proto__: null, ok: true, owners: discovered };
    }
    const owner = getOwner(request.owner);

    if (request.chatId !== owner.chatId) refuse('owner-changed');
    if (request.op === 'inspect') {
      const status = await ownPromise(inspect(owner));

      return {
        __proto__: null,
        ok: true,
        chatId: status.chatId,
        draft: status.draft,
        pending: status.pending,
        attachmentReason: status.attachmentReason,
        attachmentReady: status.attachmentReady,
        disabled: status.disabled,
        rows: dtoArray(status.rows, (row) => ({
          __proto__: null,
          id: textField(row?.id),
          own: row?.own === true,
          visible: row?.visible === true,
          images: dtoArray(row?.images, (image) => ({
            __proto__: null,
            url: textField(image?.url),
          })),
        })),
        history: {
          __proto__: null,
          ready: typeof status.history.ready === 'boolean' ? status.history.ready : null,
          ids: dtoArray(status.history.ids, textField, 2000),
        },
      };
    }
    if (request.op === 'abandon') {
      // Forget our association only. Native attachments, file inputs and drafts remain intact.
      if (owner.upload?.id === request.uploadId) owner.upload = null;

      return { __proto__: null, ok: true };
    }
    if (request.op === 'upload') {
      nativeDiagnostic(owner, 'state', 'upload-requested');
      nativeDiagnostic(owner, 'failure', '');
      await ownPromise(inspect(owner));
      if (getOwner(request.owner) !== owner) refuse('owner-changed');
      const before = snapshot(owner);

      if (
        typeof request.draft !== 'string' ||
        before.draft !== request.draft ||
        (request.automatic === true && (before.draft !== '' || owner.textarea.value !== '')) ||
        before.pending ||
        before.disabled ||
        owner.upload
      )
        refuse('draft-blocked');
      if (
        typeof request.uploadId !== 'string' ||
        !request.uploadId ||
        typeof request.bytesBase64 !== 'string' ||
        request.bytesBase64.length > 4_000_000
      )
        refuse('invalid-file');
      let raw;

      try {
        raw = atob(request.bytesBase64);
      } catch {
        refuse('invalid-file');
      }
      const bytes = Uint8Array.from(raw, (char) => char.charCodeAt(0));

      if (
        bytes.length < 8 ||
        bytes.length > 3 * 1024 * 1024 ||
        bytes[0] !== 137 ||
        bytes[1] !== 80 ||
        bytes[2] !== 78 ||
        bytes[3] !== 71
      )
        refuse('invalid-file');
      const callback = reactProps(owner.file)?.onChange;

      if (typeof callback !== 'function') refuse('native-upload-unavailable');
      const file = nativeFile(new File([bytes], 'faceit-audio.png', { type: 'image/png' }));
      const transfer = new DataTransfer();

      if (!file) refuse('invalid-file');
      transfer.items.add(file);
      const event = pageEvent({
        target: owner.file,
        currentTarget: owner.file,
        preventDefault() {},
        stopPropagation() {},
      });

      owner.baselineImageIds = imageIds(owner.textarea);
      owner.file.files = transfer.files;
      owner.upload = {
        __proto__: null,
        id: request.uploadId,
        file,
        bytes,
        draft: before.draft,
        invalid: false,
        automatic: request.automatic === true,
      };
      try {
        callback(event);
      } catch {
        refuse('upload-unknown');
      }

      return { __proto__: null, ok: true };
    }
    refuse('unsupported-operation');
  }

  async function send(request, completion) {
    // Each send owns its refusal marker and entry flag. No async return value
    // or page exception can assert that the native callback was not entered.
    const refusal = { __proto__: null };
    let refusalReason;
    let entered = false;
    let result;
    const deny = (code) => {
      refusalReason = code;
      throw refusal;
    };

    try {
      requireRoom(deny);
      const owner = getOwner(request.owner, deny);

      if (request.chatId !== owner.chatId) deny('owner-changed');
      // Automatic sends only enter after attachment verification. Recheck the
      // current composer and draft synchronously before entering the callback.
      if (!owner.upload?.automatic) await ownPromise(inspect(owner));
      if (getOwner(request.owner, deny) !== owner) deny('owner-changed');
      const status = snapshot(owner);

      if (
        !owner.upload ||
        owner.upload.id !== request.uploadId ||
        status.draft !== owner.upload.draft ||
        (owner.upload.automatic && owner.textarea.value !== '') ||
        status.disabled ||
        !status.attachmentReady
      )
        deny('attachment-not-ready');
      // Never click an arbitrary button. Use the exact native composer's Enter handler.
      const props = reactProps(owner.textarea);
      const callback = props?.onKeyDown || props?.onKeyPress;

      if (typeof callback !== 'function') deny('native-send-unavailable');
      const keyboard = pageEvent({
        key: 'Enter',
        code: 'Enter',
        keyCode: 13,
        which: 13,
        charCode: 13,
        shiftKey: false,
        ctrlKey: false,
        altKey: false,
        metaKey: false,
        target: owner.textarea,
        currentTarget: owner.textarea,
        nativeEvent: { isComposing: false },
        preventDefault() {},
        stopPropagation() {},
      });

      owner.upload = null; // This operation is single-use even if the native result is unknown.
      entered = true;
      const returned = callback(keyboard);

      if ((await ownPromise(nativeSendSettled(returned))) !== true) throw refusal;
      result = '{"ok":true,"dispatched":true}';
    } catch (error) {
      let code = 'bridge-failed';
      let dispatch = '';

      if (entered) {
        code = 'native-send-unknown';
        dispatch = ',"dispatched":true';
      } else if (error === refusal) {
        code = refusalReason;
        dispatch = ',"dispatched":false';
      }

      reportFailure(request, code);
      result = failureJson(code, dispatch);
    }
    deliver(request, result, completion);
  }

  function reportFailure(request, code) {
    const owner = storedOwner(request.owner);

    try {
      if (owner) nativeDiagnostic(owner, 'failure', code);
    } catch {
      // A page DOM failure cannot change the already classified outcome.
    }
  }

  function failureJson(code, dispatch = '') {
    // Codes and dispatch fields are fixed strings owned by this adapter.
    return `{"ok":false,"error":"${code}"${dispatch}}`;
  }

  function deliver(request, result, completion) {
    if (typeof result !== 'string') return;
    // Put the validated identity last so even advisory result serialization
    // cannot replace the operation or the request ID.
    const reply = `{"result":${result},"version":2,"requestId":"${request.requestId}","op":"${request.op}"}`;

    try {
      completion(reply);
    } catch {
      // The caller owns its continuation; there is no public fallback or replay.
    }
  }

  async function complete(request, completion) {
    let result;

    try {
      result = stringify(await ownPromise(operate(request)));
    } catch (error) {
      const code = refusalCode(error) || 'bridge-failed';

      reportFailure(request, code);
      result = failureJson(code);
    }
    deliver(request, result, completion);
  }

  function decode(requestId, op, serialized) {
    if (!uuid(requestId) || typeof serialized !== 'string' || serialized.length > 4_010_000)
      return null;
    switch (op) {
      case 'bind':
      case 'scan':
      case 'inspect':
      case 'upload':
      case 'send':
      case 'abandon':
        break;
      default:
        return null;
    }
    try {
      const parsed = parse(serialized);

      if (parsed.version !== 2 || parsed.requestId !== requestId || parsed.op !== op) return null;

      return {
        __proto__: null,
        requestId,
        op,
        owner: parsed.owner,
        chatId: parsed.chatId,
        uploadId: parsed.uploadId,
        bytesBase64: parsed.bytesBase64,
        draft: parsed.draft,
        automatic: parsed.automatic,
      };
    } catch {
      return null;
    }
  }

  function invoke(grant, requestId, op, serialized, privateCompletion) {
    const request = decode(requestId, op, serialized);

    if (!request) return undefined;
    let immediate;
    const validGrant = uuid(grant);

    if (request.op === 'bind' && validGrant && documentGrant === undefined) documentGrant = grant;
    if (!validGrant || documentGrant !== grant) {
      immediate = failureJson('invalid-grant');
    } else if (request.op === 'bind') {
      immediate = '{"ok":true}';
    }
    const dispatch = (completion) => {
      if (immediate) deliver(request, immediate, completion);
      else if (request.op === 'send') void send(request, completion);
      else void complete(request, completion);
    };

    if (typeof privateCompletion === 'function') {
      // Firefox's isolated caller supplies its continuation as a direct argument.
      dispatch(privateCompletion);

      return undefined;
    }
    // Chromium's browser-owned continuation gets a primitive through an own then.
    let started = false;

    return {
      __proto__: null,
      then(resolve) {
        if (started || typeof resolve !== 'function') return;
        started = true;
        dispatch(resolve);
      },
    };
  }

  return invoke;
})();

// Chrome executeScript(files) checks this completion value before sending a grant.
('fes-audio-v3-installed');
