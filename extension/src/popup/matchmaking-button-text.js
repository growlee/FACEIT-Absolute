(() => {
  const key = 'matchmakingButtonText';
  const input = document.getElementById(key);
  let changedBeforeRead = false;

  // A popup document loaded without this section skips only this setting.
  if (!input) return;

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !changes[key]) return;
    changedBeforeRead = true;
    if (document.activeElement !== input) {
      input.value = typeof changes[key].newValue === 'string' ? changes[key].newValue : '';
    }
  });
  chrome.storage.local.get(key, (settings) => {
    if (chrome.runtime.lastError) return;
    if (!changedBeforeRead) input.value = typeof settings[key] === 'string' ? settings[key] : '';
    input.disabled = false;
  });
  // Save while typing so closing the popup does not discard the last edit.
  input.addEventListener('input', () => {
    chrome.storage.local.set({ [key]: input.value.slice(0, 80) });
  });
})();
