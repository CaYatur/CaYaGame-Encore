// Büyük ikili dosyalar depoda gzip ile durur (oyun sitesi depo için 100 MB sınırı koyar). Kimi sunucu .gz dosyayı açarak, kimi olduğu gibi verir; ilk iki bayt hangisi olduğunu söyler.
export async function fetchGz(url) {
  const r = await fetch(url + '.gz'); if (!r.ok) throw new Error(url.split('/').pop() + ' ' + r.status); const b = await r.arrayBuffer(), h = new Uint8Array(b, 0, Math.min(2, b.byteLength));
  return h[0] === 0x1f && h[1] === 0x8b ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b;
}
