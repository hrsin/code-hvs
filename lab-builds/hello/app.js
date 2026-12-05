// Proves the build's own script and assets load inside the sandboxed frame.
document.getElementById('status').textContent = 'Script loaded.';
document.documentElement.dataset.ready = 'true';
