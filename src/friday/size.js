const size = document.getElementById('size');
const shown = document.getElementById('shown');
const show = () => { shown.textContent = `${size.value}%`; };
window.assistant.onSize((n) => { size.value = n; show(); size.focus(); });
size.addEventListener('input', () => { show(); window.assistant.setSize(Number(size.value)); });
