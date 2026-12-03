export const FEEDS = Object.freeze([
  { id: 'franceinfo', name: 'France Info', url: 'https://www.franceinfo.fr/rss.xml' },
  { id: 'lemonde', name: 'Le Monde', url: 'https://www.lemonde.fr/rss/continuous.xml' },
  { id: '20minutes', name: '20 Minutes', url: 'https://www.20minutes.fr/feeds/actualites.xml' },
  { id: 'lexpress', name: "L'Express", url: 'https://www.lexpress.fr/rss/alaune.xml' },
  { id: 'futura', name: 'Futura Sciences', url: 'https://www.futura-sciences.com/rss/actualites.xml' },
  { id: 'bbc-fr', name: 'BBC News FR', url: 'https://feeds.bbci.co.uk/news/rss.xml?edition=fr' }
]);

export function stripCdata(s) {
  return String(s == null ? '' : s).replace(/^\s*<!\[CDATA\[/i, '').replace(/\]\]>\s*$/i, '');
}

export function cleanText(s) {
  return stripCdata(s)
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, d) => String.fromCodePoint(Number(d)))
    .replace(/\s+/g, ' ')
    .trim();
}

function tag(xml, name) {
  const m = String(xml).match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, 'i'));
  return m ? m[1] : '';
}

export function parseRssItems(xml, limit = 20) {
  const out = [];
  const seen = new Set();
  const re = /<item[\s\S]*?<\/item>|<entry[\s\S]*?<\/entry>/gi;
  let m;
  while ((m = re.exec(String(xml))) && out.length < limit) {
    const block = m[0];
    const title = cleanText(tag(block, 'title'));
    let link = cleanText(tag(block, 'link'));
    if (!link && /<link[^>]*\/>/i.test(block)) {
      const lm = block.match(/<link[^>]*href="([^"]+)"/i) || block.match(/<link[^>]*>([\s\S]*?)<\/link>/i);
      link = lm ? cleanText(lm[1]) : '';
    }
    const pubDate = cleanText(tag(block, 'pubDate') || tag(block, 'published') || tag(block, 'updated'));
    const desc = cleanText(tag(block, 'description') || tag(block, 'summary') || tag(block, 'content')).slice(0, 220);
    if (!title || !/^https?:\/\//.test(link) || seen.has(link)) continue;
    seen.add(link);
    out.push({ title: title.slice(0, 160), link, pubDate, desc });
  }
  return out;
}

export function rssViaReader(url) {
  return `https://r.jina.ai/${url}`;
}

export function parseJinaFeed(md, limit = 20) {
  const text = String(md || '');
  const out = [];
  const seen = new Set();
  const re = /(?<!!)\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g;
  let m;
  while ((m = re.exec(text)) && out.length < limit) {
    const title = cleanText(m[1]).slice(0, 160);
    const link = m[2];
    if (!title || title.length < 8 || !/^https?:\/\//.test(link) || seen.has(link)) continue;
    if (/rss|feed|jina\.ai/i.test(link)) continue;
    seen.add(link);
    const after = text.slice(m.index + m[0].length, m.index + m[0].length + 300);
    out.push({ title, link, pubDate: '', desc: cleanText(after).replace(/^[-•*]\s*/, '').slice(0, 220) });
  }
  return out;
}
