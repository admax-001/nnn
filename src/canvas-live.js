'use strict';
(async function () {
  const dataEl = document.getElementById('canvas-data');
  if (!dataEl) return;
  let data;
  try { data = JSON.parse(dataEl.textContent); } catch (_) { return; }
  try {
    const response = await fetch('/api/v1/canvas/data', { headers: { Accept: 'application/json' }, cache: 'no-store' });
    const payload = await response.json();
    if (response.ok && payload?.code === 0 && Array.isArray(payload.data?.nodes) && Array.isArray(payload.data?.edges) && Array.isArray(payload.data?.posts)) {
      data.nodes = payload.data.nodes;
      data.edges = payload.data.edges;
      data.posts = payload.data.posts;
    }
  } catch (_) { /* Static inline JSON remains available as the offline fallback. */ }
  window.dispatchEvent(new CustomEvent('canvas:data-ready', { detail: data }));
})();
