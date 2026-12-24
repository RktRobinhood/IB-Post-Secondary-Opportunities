/**
 * "Why this one?" in one or two sentences, for the top of a university page.
 *
 *   whySentences(inst, countryName) -> text, or '' when the record has none
 *
 * Every word comes from the record (`note`, `about`, `summary`). Those fields
 * also hold cautions, deadlines, fees and degree counts, which have their own
 * places, so a sentence that speaks of them is left out, or cut at the
 * semicolon or colon before it does. What is left has to say something about
 * the place that its name and city do not. Nothing is written to fill the gap.
 */
const LEFT_OUT = [
  /* Getting in */
  /\b(admi(t|ts|ssions?|tted|tting)|appl(ying|ies|icants?|ications?)|applied (to|for)|entry|entrants?|enter|selecti(on|ve|vity)|intakes?|deadlines?|quotas?|requires?|required|requirements?|prerequisites?|eligib\w*|interviews?|auditions?|places|IB|HL|SL|grades?|points|scores?|IELTS|TOEFL|SAT|tests?|tested|exams?|accepts?|accepted|rank(s|ed|ing|ings)?|competitive|competition|qualif\w*|recogni[sz]\w*|decisions?|consider(s|ed|ation)?|offers? (is|are|depends?)|cut-offs?|visas?|permits?|diploma|certificates?|transcripts?|predict\w*|allocation|OUAC)\b/,
  /\b(admissions?|apply(?! for one subject)|applications?|applied to|\d{1,2} March|by March)\b/i,
  /* Comparing how hard it is, or advice instead of the place */
  /\b(eas(y|ier|iest)|harder|out of reach|accessible|alternative to|alternative if|realistic|cheap\w*|afford\w*|low(er)? rents?|the rest of)\b/i,
  /* Money */
  /[€£$]|\b(fees?|tuition|scholarships?|costs?|costing|expensive|free|fund(s|ed|ing)|financial support|need-(aware|blind)|merit awards?|priced?|kr)\b/i,
  /* Dates ahead */
  /\b(202[5-9]|203\d|january|february|april|june|july|august|september|october|november|december|autumn|semester 1)\b/i,
  /* Counts and lists of degrees */
  /\b(\d[\d,.+]*|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\w+teen|twenty|thirty|forty|fifty|both|dozens of|a few|few|some|many|most|several|limited)\+?( [\w’'-]+){0,4} (degrees?|programmes?|programs?|bachelor\S*|courses?|majors?|routes?|concentrations|areas of study|subjects|tracks|options|disciplines)\b/i,
  /\b(offers?|lists?|teaches|provides|includes?)\b.*\b(degrees?|programmes?|programs?|bachelor\S*|courses?|majors?|routes?|tracks?|catalogue|English)\b/i,
  /\b(featured|routes?|(degrees?|programmes?|bachelor\S*|courses?|options?|study|teaching)\b.* (is|are) (all |also |mostly |largely |entirely |fully )?(taught|in English|available|offered|delivered)|catalogue|BBA|BSc|BA|BEng|LLB|MBBS|MBChB|Bachelor|pre-session|foundation year)\b/i,
  /* Cautions and notes about the record */
  /\b(check|confirm\w*|not|no|never|cannot|however|although|unless|must|should|need|needs|excluded?|exclud\w*|separate from|distinct from|verif\w*|publish\w*|record\w*|official|website|web page|profile|photo|guide|listed|lists|accredit\w*|formerly|branded|regulated|ministry|commission|early|expected|if you|current|currently|now|site|vary|varies|varied|step|details|instruction|specialisations?|issues?|awarded|separate|distinct|transfer|wholly|part-time|unusual structure|treat it|top-ups?|capped|capacity|fill earlier|set by|euros?|surprise|the reason|below|grant degrees|normally|severe|is hard|promises|streams?|are local|IMAT|town: |provisional\w*)\b|\bMarie campus/i,
  /^(choose|select|enter|start|finish|compare|use|treat|check|start|complete|begin)\b/i,
];
/* What a name and a city already say. */
const PLAIN = new Set(('a an and the of in on at with by near its it is was has based located main campus campuses city town public private state national large small '
  + 'university universities college institution institute school academy higher education research applied sciences technical science technology founded established english taught teaching medium language degree degrees undergraduate undergraduates study studies programme programmes option options routes first year four three full').split(' '));
const words = (s) => String(s).toLowerCase().match(/[\p{L}\d]+/gu) || [];
const sentences = (text) => String(text || '').replace(/\s+/g, ' ').split(/(?<=[.!?])(?<!\bSt\.)\s+(?=[A-Z“"])/).map((s) => s.trim()).filter(Boolean);
/* Speaks about the sentence before it. */
const LEANS = /^(It|Its|It’s|Both|They|These|This|That|There|Another|Most|You can|The (two|three|four|other|rest))\b/;
const bad = (s) => LEFT_OUT.some((re) => re.test(s));

/** A sentence as far as it speaks about the place. */
function kept(sentence) {
  if (!bad(sentence)) return sentence;
  const parts = sentence.split(/(?<=[;:])\s+| [–—] |(?=, (?:applied|entered) )| (?=and (?:more than|over) \d)/);
  const out = [];
  for (const part of parts) { if (bad(part)) break; out.push(part); }
  if (!out.length || out.length === parts.length) return '';
  return `${out.join(' ').replace(/[;:,.\s]+$/, '')}.`;
}

const LIMIT = 45;
export function whySentences(inst, countryName = '') {
  const school = inst.school || {};
  const known = new Set([...PLAIN, ...words(`${inst.name} ${inst.shortName || ''} ${inst.city || ''} ${countryName} ${inst.localName || ''}`)]);
  const out = [];
  for (const text of [school.note || inst.note, school.about || inst.about, school.summary]) {
    let before = true;
    for (const sentence of sentences(text)) {
      const s = kept(sentence);
      const said = words(s);
      const fresh = new Set(said.filter((w) => !known.has(w)));
      const follows = before;
      before = said.length >= 4 && fresh.size >= 2 && (follows || !LEANS.test(s));
      if (!before || (out.length === 0 && LEANS.test(s))) { before = false; continue; }
      /* The same thing again, in the note and in the summary: the fuller one stays. */
      const twin = out.findIndex((o) => [...fresh].filter((w) => o.fresh.has(w)).length >= Math.min(fresh.size, o.fresh.size) / 3);
      if (twin >= 0) { if (fresh.size > out[twin].fresh.size) out[twin] = { s, fresh, length: said.length }; continue; }
      if (out.length === 2 || out.reduce((n, o) => n + o.length, said.length) > LIMIT) continue;
      out.push({ s, fresh, length: said.length });
    }
  }
  if (out.length) return out.map((o) => o.s).join(' ');
  const fields = (inst.knownFor || []).slice(0, 4).map((f) => (/^[A-Z][a-z]/.test(f) ? f[0].toLowerCase() + f.slice(1) : f));
  if (!fields.length) return '';
  const pairs = fields.some((f) => / and /.test(f)) ? ',' : '';
  return `Known for ${fields.slice(0, -1).join(', ')}${fields.length > 1 ? `${pairs} and ` : ''}${fields.at(-1)}.`;
}
