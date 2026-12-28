// Files dropped on Friday go to the popup for them.
(() => {
  const files = (e) => [...(e.dataTransfer?.types || [])].includes('Files');
  addEventListener('dragover', (e) => { e.preventDefault(); if (e.dataTransfer) e.dataTransfer.dropEffect = files(e) ? 'copy' : 'none'; });
  addEventListener('drop', (e) => { e.preventDefault(); if (files(e)) window.assistant.dropped([...e.dataTransfer.files]); });
})();
