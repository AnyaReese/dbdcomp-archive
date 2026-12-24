export function replayWindows(nodes, english = true) {
  const fragment = document.createDocumentFragment();
  const seen = new Set();
  for (const {href} of nodes) {
    const match = /^https?:\/\/(?:(?:www|m)\.)?bilibili\.com\/video\/(BV[a-zA-Z0-9]{10})\/?(?:[?#]|$)/.exec(href);
    if (!match) continue;
    const bv = match[1];
    // The recurring league primer and season guide stay as inline links.
    if (bv === 'BV1cj5467E6F' || bv === 'BV1EGJ96YEp6') continue;
    const raw = new URL(href).searchParams.get('p');
    const part = /^[1-9]\d{0,3}$/.test(raw) ? raw : '1';
    const key = bv + '-' + part;
    if (seen.has(key)) continue;
    seen.add(key);
    const box = document.createElement('div');
    box.className = 'replay-window';
    const frame = document.createElement('iframe');
    frame.title = 'Bilibili · ' + key;
    frame.loading = 'lazy';
    frame.referrerPolicy = 'no-referrer';
    frame.allowFullscreen = true;
    frame.src = 'https://player.bilibili.com/player.html?bvid='+bv+'&p='+part+'&autoplay=0&danmaku=0';
    const open = document.createElement('a');
    open.href = 'https://www.bilibili.com/video/'+bv+'/?p='+part;
    open.textContent = english ? 'Open on Bilibili ↗' : '在 B 站打开 ↗';
    open.target = '_blank';
    open.rel = 'noopener noreferrer';
    box.append(frame, open);
    fragment.append(box);
  }
  return fragment;
}
