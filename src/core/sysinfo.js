export function sanitizeSysInfo(input) {
  const s = input && typeof input === 'object' ? input : {};
  const str = (v, max = 300) => String(v ?? '—').slice(0, max);
  const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : null);
  return {
    userAgent: str(s.userAgent),
    platform: str(s.platform),
    vendor: str(s.vendor),
    language: str(s.language),
    languages: Array.isArray(s.languages) ? s.languages.map((l) => str(l, 20)).slice(0, 10) : [],
    hardwareConcurrency: num(s.hardwareConcurrency),
    deviceMemoryGB: num(s.deviceMemoryGB),
    screen: s.screen && typeof s.screen === 'object'
      ? { w: num(s.screen.w), h: num(s.screen.h), colorDepth: num(s.screen.colorDepth), pixelRatio: num(s.screen.pixelRatio) }
      : null,
    viewport: s.viewport && typeof s.viewport === 'object' ? { w: num(s.viewport.w), h: num(s.viewport.h) } : null,
    online: typeof s.online === 'boolean' ? s.online : null,
    cookieEnabled: typeof s.cookieEnabled === 'boolean' ? s.cookieEnabled : null,
    webgl: str(s.webgl, 200),
    battery: s.battery && typeof s.battery === 'object'
      ? { level: num(s.battery.level), charging: !!s.battery.charging }
      : null,
    touch: typeof s.touch === 'boolean' ? s.touch : null
  };
}

export function collectSysInfo(nav, win) {
  const n = nav || (typeof navigator !== 'undefined' ? navigator : {});
  const w = win || (typeof window !== 'undefined' ? window : {});
  let webgl = 'non détecté';
  try {
    const canvas = (typeof document !== 'undefined' ? document : null)?.createElement?.('canvas');
    const gl = canvas?.getContext?.('webgl2') || canvas?.getContext?.('webgl');
    if (gl) {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      webgl = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));
    }
  } catch { webgl = 'indisponible'; }
  let battery = null;
  try {
    if (n.getBattery) {
      // asynchrone : l'UI appellera fillBattery
    }
  } catch { /* ignore */ }
  return sanitizeSysInfo({
    userAgent: n.userAgent,
    platform: n.platform,
    vendor: n.vendor,
    language: n.language,
    languages: n.languages,
    hardwareConcurrency: n.hardwareConcurrency,
    deviceMemoryGB: n.deviceMemory,
    screen: n.screen ? { w: n.screen.width, h: n.screen.height, colorDepth: n.screen.colorDepth, pixelRatio: n.devicePixelRatio } : null,
    viewport: w.innerWidth ? { w: w.innerWidth, h: w.innerHeight } : null,
    online: typeof n.onLine === 'boolean' ? n.onLine : null,
    cookieEnabled: typeof n.cookieEnabled === 'boolean' ? n.cookieEnabled : null,
    webgl,
    battery,
    touch: typeof n.maxTouchPoints === 'number' ? n.maxTouchPoints > 0 : null
  });
}
