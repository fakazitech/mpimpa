// Privacy helpers: scrub() removes personal details from free text before saving; aliasFor() makes a different server-made alias per user per context.
const A = ['Swift', 'Brave', 'Calm', 'Bright', 'Quiet', 'Kind', 'Steady', 'Sharp', 'Gentle', 'Bold', 'Wise', 'Keen', 'Warm', 'Clever', 'Proud', 'Honest'];
const B = ['Impala', 'Kudu', 'Eagle', 'Baobab', 'Springbok', 'Heron', 'Gecko', 'Protea', 'Ibis', 'Mongoose', 'Sable', 'Oryx', 'Fynbos', 'Lark', 'Wildebeest', 'Aloe'];

// ---- rule 3: remove personal details from free text ----
const CAP = "[A-ZÀ-Ý][a-zà-ÿ'’-]{1,}";
const ci = w => w.replace(/[a-z]/g, c => '[' + c + c.toUpperCase() + ']');
const NAME = CAP + '(?:\\s+(?:(?:van|der|de|den|du|le|la|von|ter)\\s+){0,2}' + CAP + '){0,2}';
const RULES = [
  [/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[email removed]'],
  [/\b(?:https?:\/\/|www\.)\S+|\b[a-z0-9-]+\.(?:com|co\.za|org|net|me|io|app)\b\S*/gi, '[link removed]'],
  [/(?:\+?27|\b0)[\s.\-()]*\d(?:[\s.\-()]*\d){8}\b/g, '[number removed]'],
  [/\b\d(?:[\s.\-]?\d){8,}\b/g, '[number removed]'],
  [/(?:^|\s)@[\w.]{2,}/g, ' [handle removed]'],
  [new RegExp('\\b\\d{1,5}\\s*[A-Za-z]?\\s+(?:' + CAP + '\\s+){0,3}(?:street|st|road|rd|avenue|ave|drive|dr|lane|ln|crescent|cres|close|way|straat|laan|weg)\\b', 'gi'), '[address removed]'],
  [/\b(?:erf|unit|flat|apt|apartment|house|plot|stand)\s*(?:no\.?|number|nr\.?)?\s*#?\s*\d+[A-Za-z]?\b/gi, '[address removed]'],
  // "my name is Thabo Mokoena", "I'm Sipho", "call me Jan", "ek is Pieter van Wyk", "igama lami ngu Zodwa"
  [new RegExp('\\b(' + ci('my name is|my name\'s|i am called|call me|ek heet|my naam is|igama lami ngu|igama lami yi|ligama laka ke') + ')\\s+(?=' + CAP + ')' + NAME, 'g'), '$1 [name removed]'],
  [new RegExp('\\b(' + ci('i am|i\'m|im|this is|ek is') + ')\\s+(' + NAME + ')(?=[\\s,.!?]|$)', 'g'), (m, a, n) => /^(?:The|Not|So|At|In|On|Very|Just|Also|Here|There|Home|Sorry|Safe|Fine|Okay|Ok|Good|Back|Out|Still|Now|Fine|Free|Late|Near|Stuck|Lost)\b/.test(n) ? m : a + ' [name removed]']
];
export function scrub(text) {
  let t = String(text || '').normalize('NFKC').replace(/[\u0000-\u0008\u000b-\u001f\u007f​-‏‪-‮]/g, '').replace(/[ \t]+/g, ' ').trim();
  let changed = false;
  for (const [re, to] of RULES) { const n = t.replace(re, to); if (n !== t) { changed = true; t = n; } }
  return { text: t.replace(/\n{3,}/g, '\n\n'), changed };
}

// ---- rules 1 and 2: alias per user per room ----
export async function aliasFor(env, H, userId, roomId) {
  const h = H.hex(await H.hmac(env.CODE_PEPPER, 'alias:' + userId + ':' + roomId));
  const a = parseInt(h.slice(0, 2), 16), b = parseInt(h.slice(2, 4), 16), n = parseInt(h.slice(4, 6), 16);
  return A[a % A.length] + ' ' + B[b % B.length] + ' ' + (10 + (n % 90));
}

