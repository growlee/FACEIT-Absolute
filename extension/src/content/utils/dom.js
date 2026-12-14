(() => {
  const contentDomUtils = (() => {
    const forbiddenHtmlElements = new Set([
      'base',
      'embed',
      'foreignobject',
      'iframe',
      'link',
      'meta',
      'object',
      'script',
      'style',
      'template',
    ]);
    const urlAttributeNames = new Set([
      'action',
      'formaction',
      'href',
      'poster',
      'src',
      'xlink:href',
    ]);

    function normalizeText(value) {
      return String(value || '')
        .trim()
        .replace(/\s+/g, ' ')
        .toLowerCase();
    }

    function isVisibleElement(element) {
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);

      return (
        rect.width > 0 &&
        rect.height > 0 &&
        style.display !== 'none' &&
        style.visibility !== 'hidden' &&
        Number(style.opacity || 1) > 0
      );
    }

    function getDocumentTop(element) {
      const rect = element.getBoundingClientRect();
      let top = rect.top + (globalThis.scrollY || document.documentElement?.scrollTop || 0);
      let ancestor = element.parentElement;

      while (ancestor && ancestor !== document.body && ancestor !== document.documentElement) {
        top += ancestor.scrollTop || 0;
        ancestor = ancestor.parentElement;
      }

      return top;
    }

    function replaceChildrenFromSafeHtml(target, html) {
      if (!target?.replaceChildren) {
        throw new TypeError('replaceChildrenFromSafeHtml requires a DOM element target');
      }
      const parsed = new DOMParser().parseFromString(String(html ?? ''), 'text/html');

      assertSafeHtmlFragment(parsed.documentElement);
      target.replaceChildren(
        ...Array.from(parsed.body.childNodes, (node) => document.importNode(node, true))
      );
    }

    function assertSafeHtmlFragment(root) {
      for (const element of root.querySelectorAll('*')) {
        const tagName = element.localName.toLowerCase();

        if (forbiddenHtmlElements.has(tagName)) {
          throw new Error(`Unsafe HTML element rejected: ${tagName}`);
        }

        for (const attribute of Array.from(element.attributes)) {
          const name = attribute.name.toLowerCase();
          const compactValue = Array.from(attribute.value)
            .filter((character) => character.codePointAt(0) > 32)
            .join('')
            .toLowerCase();

          if (/^on/i.test(name) || name === 'srcdoc') {
            throw new Error(`Unsafe HTML attribute rejected: ${name}`);
          }
          if (urlAttributeNames.has(name) && /^(?:data|javascript|vbscript):/.test(compactValue)) {
            throw new Error(`Unsafe HTML URL rejected: ${name}`);
          }
          if (name === 'style' && !isAllowedInlineStyle(element, attribute.value)) {
            throw new Error('Unsafe inline style rejected');
          }
        }
      }
    }

    function isAllowedInlineStyle(element, value) {
      return (
        element.classList.contains('fes-progress__bar') &&
        /^width\s*:\s*-?\d+(?:\.\d+)?%\s*;?$/i.test(String(value).trim())
      );
    }

    return Object.freeze({
      getDocumentTop,
      normalizeText,
      isVisibleElement,
      replaceChildrenFromSafeHtml,
    });
  })();

  const faceitAbsoluteNamespace = (globalThis.FACEIT_ABSOLUTE ||= {});

  faceitAbsoluteNamespace.registerModule('domUtils', contentDomUtils);
})();
