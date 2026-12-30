// AI에게 줄 프롬프트를 만들고, AI가 돌려준 답을 가지로 바꾼다. 이 사이트가 AI를 직접 부르지는 않는다.
const AI_FORM = `{
  "search": true,
  "title": "중립적으로 고친 질문",
  "common": "양쪽이 함께 받아들일 전제 한두 문장",
  "p": [
    { "t": "찬성 측 주장 한 문장",
      "A": [ { "t": "이 주장이 맞다는 근거", "p": "전제", "l": "논리", "f": "확인할 수 있는 사실", "st": "출처 확인 전", "src": "출처의 이름과 날짜", "url": "https://실제로-열어-본-주소", "np": { "t": "전제에 대한 반론", "p": "전제", "l": "논리" }, "nl": { "t": "논리에 대한 반론", "p": "전제", "l": "논리" } } ],
      "B": [ { "t": "이 주장이 틀렸다는 근거", "p": "", "l": "", "f": "", "st": "", "src": "", "url": "", "np": null, "nl": null } ] }
  ],
  "c": [ { "t": "반대 측 주장 한 문장", "A": [], "B": [] } ],
  "deep": [ { "t": "더 근본적인 질문", "na": "한쪽 대답", "nb": "다른 쪽 대답", "A": [], "B": [] } ],
  "missing": [ "찾지 못했거나 열어 보지 못한 것" ]
}`;
function aiPrompt(topic, curious, tree) {
  return `웹 검색을 사용해서 답해 줘.

너는 찬반 토론의 자료를 모으는 조사원이다. 누가 옳은지 판정하거나 결론을 추천하지 마라.

주제: ${topic || '(여기에 주제를 적으세요)'}${curious ? `\n특히 궁금한 점: ${curious}` : ''}

[먼저 할 일]
1. 지금 바로 웹 검색 도구를 실제로 써서 자료를 찾는다. 되는지 확실하지 않아도 먼저 검색해 본다. 기억만으로 답하지 않는다.
   검색 도구가 정말로 없을 때만 멈추지 말고 아는 내용으로 채운다. 그때는 출처와 주소를 모두 비우고, 상태를 "아직 모름"으로 쓰고, ${tree ? 'search를 false로 적는다' : '글의 첫 줄에 "웹 검색 없이 쓴 답입니다"라고 적는다'}.
2. 찬성 자료와 반대 자료를 따로 검색한다. 한쪽 자료만 많이 나오면 다른 쪽을 더 찾는다.
3. 주제의 문구가 한쪽을 편들면 중립적인 질문으로 고친다.

[채울 내용]
4. 찬성 측 주장 3개와 반대 측 주장 3개. 각각 그쪽 사람이 "내 말이 바로 그거야"라고 할 만큼 가장 강하게 쓴다.
5. 주장마다 그 주장이 맞다는 근거와 틀렸다는 근거를 1개 이상씩.
6. 근거마다
   - 전제: 이 근거가 말없이 믿고 있는 것
   - 논리: 전제와 사실에서 왜 이 근거가 나오는지
   - 전제에 대한 가장 강한 반론과 논리에 대한 가장 강한 반론
7. 사실과 논리를 다 따져도 남는 더 근본적인 질문 2~3개와, 갈라지는 두 대답.

[사실을 쓰는 규칙]
8. 실제로 열어 본 페이지의 주소만 쓴다. 주소, 숫자, 인용문, 책 제목을 지어내지 않는다.
9. 자료를 찾지 못하면 사실 칸을 비우거나 상태를 "아직 모름"으로 쓴다. 빈칸이 있어도 괜찮다.
10. 상태는 "출처 확인 전", "다툼 있음", "아직 모름", "예측", "의견" 가운데 하나다. "확인됨"은 쓰지 않는다. 그것은 사람이 직접 본 뒤에 붙인다.
11. 통계에는 무엇을 전체로, 언제, 누가 셌는지 함께 쓴다.
12. 공식 자료와 원문을 먼저 쓰고, 같은 원문을 옮긴 기사는 하나로 센다.

[피할 것]
13. 모욕, 구호, 말한 사람에 대한 공격, 의도 넘겨짚기를 근거로 쓰지 않는다.
14. 근거의 양이나 세기가 크게 다르면 억지로 반반처럼 꾸미지 말고 그 사실을 밝힌다.

[마지막에]
15. 찾지 못한 것, 열어 보지 못한 자료, 네가 자신 없는 부분을 적는다.

쉬운 한국어로 쓰고, 한 칸에는 한두 문장만 쓴다.
${tree ? `
[답의 모양]
아래 모양의 JSON 하나만 코드 블록에 담아 답한다. 다른 설명은 붙이지 않는다. 이름표(t, p, l 등)는 바꾸지 않는다. np는 전제에 대한 반론, nl은 논리에 대한 반론이고, 없으면 null로 둔다.

${AI_FORM}` : `
[답의 모양]
주장마다 제목을 달고 근거, 전제, 논리, 반론, 사실과 출처를 순서대로 적은 글로 답한다.`}`;
}
const AI_STAT = ['출처 확인 전', '다툼 있음', '아직 모름', '예측', '의견'];
// 붙여 넣은 답을 읽는다. 믿을 수 없는 글이므로 모양과 길이를 모두 다시 확인한다.
function aiRead(text) {
  const a = text.indexOf('{'), b = text.lastIndexOf('}');
  if ((a < 0 || b <= a) && /검색/.test(text) && text.length < 600) return { err: 'AI가 웹 검색을 하지 못했습니다. 위의 “AI가 검색을 못 한다고 하면”을 보고 검색을 켠 뒤, 새 대화에 글을 다시 붙여 넣어 보세요.' };
  if (a < 0 || b <= a) return { err: '가지로 바꿀 내용을 찾지 못했습니다. AI의 답을 처음부터 끝까지 복사했는지 확인해 주세요.' };
  let o; const raw = text.slice(a, b + 1);
  try { o = JSON.parse(raw); } catch (e) { try { o = JSON.parse(raw.replace(/,\s*([}\]])/g, '$1')); } catch (e2) { return { err: '답의 모양이 깨져 있습니다. AI에게 “JSON 모양이 깨졌으니 처음부터 다시 써 줘”라고 부탁해 보세요.' }; } }
  const s = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n || 500) : ''), list = (v, n) => (Array.isArray(v) ? v.slice(0, n) : []);
  const off = o.search === false; let urls = 0; // 검색 없이 쓴 답이면 출처와 주소를 믿지 않는다
  const arg = (x, eff) => { if (!x || typeof x !== 'object' || !s(x.t)) return null; const f = s(x.f), u = !off && /^https:\/\/[^\s"'<>]+$/.test(s(x.url, 600)) ? s(x.url, 600) : '';
    const no = (y) => { const r = arg(y && { ...y, np: null, nl: null }, -eff); return r ? [r] : []; };
    if (u) urls++;
    return ag({ t: s(x.t), f, src: off ? '' : s(x.src), url: u, st: f ? (off && !['예측', '의견'].includes(s(x.st)) ? '아직 모름' : AI_STAT.includes(s(x.st)) ? s(x.st) : u ? '출처 확인 전' : '아직 모름') : '', eff, p: nd({ t: s(x.p), B: x.np ? no(x.np) : [] }), l: nd({ t: s(x.l), B: x.nl ? no(x.nl) : [] }) }); };
  const node = (x, eff, more) => (x && s(x.t) ? nd({ t: s(x.t), A: list(x.A, 8).map((y) => arg(y, eff)).filter(Boolean), B: list(x.B, 8).map((y) => arg(y, -eff)).filter(Boolean), ...more }) : null);
  const p = list(o.p, 10).map((x) => node(x, 1)).filter(Boolean), c = list(o.c, 10).map((x) => node(x, -1)).filter(Boolean);
  if (!s(o.title) || !p.length || !c.length) return { err: '질문이나 찬성·반대 주장이 빠져 있습니다. AI에게 빠진 부분을 채워 다시 써 달라고 해 보세요.' };
  const deep = list(o.deep, 6).map((x) => node(x, 1, { na: s(x && x.na, 120) || '한쪽 대답', nb: s(x && x.nb, 120) || '다른 쪽 대답' })).filter(Boolean);
  [...p, ...c].forEach((n) => { n.dq = deep.map((_, i) => i); });
  return { topic: { how: off ? 'off' : urls ? 'web' : 'nourl', title: s(o.title, 200), common: s(o.common) || '적지 않았습니다.', note: '', p, c, deep, missing: list(o.missing, 12).map((x) => s(x)).filter(Boolean) } };
}
if (typeof module !== 'undefined') module.exports = { aiPrompt, aiRead };
