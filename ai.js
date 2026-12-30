// AI에게 줄 프롬프트를 만들고, AI가 돌려준 답을 가지로 바꾼다. 이 사이트가 AI를 직접 부르지는 않는다.
// 한 번에 다 시키면 답이 잘린다. 그래서 처음에는 넓게 받고(aiPrompt), 그다음부터 가지를 골라 깊게 판다(digPrompt).
const AI_SRC = `{ "id": "S1", "n": "기관과 문서의 정식 이름", "k": "원문, 판례, 법 조문, 통계, 연구, 보도, 책, 사람의 말 가운데 하나. 기사라도 핵심이 누군가의 말이면 사람의 말", "org": "이 소식을 처음 알린 곳. 보도자료나 통신사를 옮긴 것이면 그 처음", "sp": { "who": "사람의 말일 때만: 누구인지", "how": "직접 보거나 겪음, 전해 들음, 의견이나 해석 가운데 하나", "ex": "이 일의 전문가, 다른 분야의 전문가, 전문가 아님, 모름 가운데 하나", "int": "이해관계" }, "d": "날짜", "url": "https://실제로-열어-본-주소", "how": "원문을 열어 봄, 요약만 봄, 기사로만 봄 가운데 하나", "who": "누가 썼고 누가 돈을 냈는지, 이 문제에서 어느 쪽인지", "no": "이 자료만으로 알 수 없는 것" }`;
const AI_REF = `{ "s": "S1", "w": "쪽, 조, 표, 문단처럼 찾아갈 수 있는 자리", "o": "원문에 적힌 말 그대로 짧게 한 토막", "q": "이 자료가 이 근거에 대해 말하는 것을 네 말로" }`;
const AI_ARG = `{ "t": "근거 한 문장", "x": "풀어 쓴 설명 세 문장 이상", "p": "전제", "px": "이 전제를 왜 믿는지, 누가 의심할지", "l": "논리", "lx": "이 이어짐이 어디서 약해지는지", "f": "확인할 수 있는 사실", "st": "출처 확인 전", "sc": "한 사례, 여러 사례, 전체를 센 자료 가운데 하나", "pv": "예측일 때만: 언제 무엇을 보면 맞았는지", "wt": "바뀐다, 약해진다, 그대로다 가운데 하나", "refs": [ 자료 ], "np": [ 전제에 대한 반론 ], "nl": [ 논리에 대한 반론 ] }`;
const AI_SHAPE = `근거와 반론은 모두 이 모양이다.
${AI_ARG}
refs에는 src에 적은 자료의 번호를 쓴다. 모양은 이렇다.
${AI_REF}
반론도 근거와 똑같은 모양이므로 np와 nl 안에 다시 np와 nl을 넣어 더 내려갈 수 있다. 없으면 빈 목록 []으로 둔다.`;
const AI_FORM = () => `{
  "search": true,
  "asof": "오늘 날짜",
  "src": [ ${AI_SRC} ],
  "facts": [ ${AI_FACT_ROW} ],
  "title": "중립적으로 고친 질문",
  "common": "핵심 낱말의 뜻과, 양쪽이 함께 받아들일 전제",
  "deep": [ { "t": "더 근본적인 질문", "x": ["이 질문이 왜 어려운지", "어디서 갈라지는지"], "na": "한쪽 대답", "nb": "다른 쪽 대답", "la": "한쪽 대답을 고르면 포기하는 것", "lb": "다른 쪽 대답을 고르면 포기하는 것", "A": [ 근거 ], "B": [ 근거 ] } ],
  "p": [ { "t": "찬성 측 주장 한 문장", "x": ["이 주장이 말하는 것과 그 힘", "이 주장이 기대는 생각과 답해야 할 물음"], "back": "이 주장이 무너지면 찬성 측에 무엇이 남는지", "dq": [1], "A": [ 이 주장이 맞다는 근거 ], "B": [ 이 주장이 틀렸다는 근거 ] } ],
  "c": [ 반대 측 주장. 모양은 p와 같다 ],
  "missing": [ "찾지 못했거나 열어 보지 못한 것" ]
}

${AI_SHAPE} dq는 이 주장이 닿는 deep 질문의 번호이고 1부터 센다.`;
const AI_MORE = `{
  "search": true,
  "src": [ ${AI_SRC} ],
  "more": [ { "at": "위에 적힌 자리 이름 그대로", "x": ["이 문장을 풀어 읽은 설명", "이 문장이 답해야 할 물음"], "A": [ 맞다는 근거 ], "B": [ 틀렸다는 근거 ] } ],
  "missing": [ "찾지 못했거나 열어 보지 못한 것" ]
}

${AI_SHAPE}`;
const AI_JSON = 'JSON 하나만 코드 블록에 담아 답한다. 다른 설명은 붙이지 않는다. 이름표(t, p, l 등)는 바꾸지 않는다. 글 안에 큰따옴표를 쓰지 않는다. JSON 안에 인용 표시나 각주를 넣지 않는다.';
const aiSearch = (tree) => `지금 바로 웹 검색 도구를 실제로 써서 자료를 찾는다. 되는지 확실하지 않아도 먼저 검색해 본다. 기억만으로 답하지 않는다.
   검색 도구가 정말로 없을 때만 멈추지 말고 아는 내용으로 채운다. 그때는 출처와 주소를 모두 비우고, 상태를 "아직 모름"으로 쓰고, ${tree ? 'search를 false로 적는다' : '글의 첫 줄에 "웹 검색 없이 쓴 답입니다"라고 적는다'}.`;
const aiHunt = (n) => `[자료를 찾는 순서] 글을 쓰기 전에 자료부터 모은다. 이 순서를 건너뛰지 않는다.
가. 이 주제라면 세상에 어떤 원문이 있어야 하는지 먼저 떠올린다.
   - 지금의 법 조문과, 그것을 바꾸자는 법안의 원문과 국회 검토보고서
   - 정부와 기관의 발표문, 계획, 고시, 회의록
   - 찬성 측이 낸 연구나 성명, 반대 측이 낸 연구나 성명. 양쪽이 서로 다른 연구를 내놓았다면 둘 다
   - 통계를 직접 낸 곳의 표, 학술 논문, 판결문과 결정문, 감사 보고서
   - 다른 나라나 지난 사례의 결과 보고서
나. 하나씩 이름으로 검색한다. 검색어에 정식 이름, 의안번호, 기관 이름, “원문”, “보고서”, “pdf”를 붙여 본다. 법은 국가법령정보센터, 법안은 국회 의안정보시스템과 국민참여입법센터, 통계는 국가통계포털, 정부 발표는 정책브리핑과 그 기관 누리집에서 찾는다.
다. 기사를 찾으면 거기서 멈추지 않는다. 기사가 말한 법, 보고서, 통계, 발언의 원문을 다시 찾아 연다. 끝내 열지 못하면 기사를 쓰되 how에 "기사로만 봄"이라고 적는다.
라. 가장 최근 상황을 따로 한 번 검색한다. 지난 몇 달 사이에 정해지거나 뒤집힌 것이 있으면 common과 근거에 날짜와 함께 쓴다.
마. 연구마다 누가 맡겼고, 무엇을 가정했고, 몇 년 동안의 값을 더한 것인지 확인한다. 양쪽 연구의 숫자가 다르면 왜 다른지까지 쓴다.
바. 자료를 ${n}개 이상 모은다. 그 가운데 절반 넘게는 기사가 아닌 원문, 법 조문, 판례, 통계, 연구여야 한다. 모자라면 다시 검색하고, 그래도 없으면 무엇을 어디서 찾았는데 없었는지 missing에 적는다.`;
const AI_FACT = `[자료와 사실을 쓰는 규칙]
- 찾은 자료를 답의 맨 앞 src에 번호를 붙여 모두 적고, 근거에서는 그 번호로 가리킨다. src에 없는 자료를 본문에서 말하지 않는다.
- 실제로 열어 본 페이지의 주소만 쓴다. 검색 결과 목록이나 첫 화면의 주소가 아니라 그 문서가 바로 열리는 주소를 쓴다. 주소, 숫자, 인용문, 책 제목을 지어내지 않는다.
- o에는 원문에 있는 말을 글자 그대로 짧게 옮긴다. 법 조문과 공문서는 핵심 구절을, 기사와 논문은 열다섯 낱말이 넘지 않게 옮긴다. 그대로 옮긴 것이 아니면 비워 둔다. 기억으로 만들지 않는다.
- w에는 읽는 사람이 바로 찾아갈 수 있는 자리를 쓴다. 자리를 모르면 비워 둔다.
- 결론을 좌우하는 사실에는 서로 다른 자료를 2개 이상 단다. 한 자료를 근거 다섯 곳 넘게 쓰지 않는다.
- 사실(f)에는 누가, 언제, 무엇을, 몇 명이나 몇 건 가운데 확인했는지 쓴다. "연구에 따르면"으로 끝내지 않는다.
- 한 사람이나 한 번의 일을 들면 sc에 "한 사례"라고 쓴다. 한 사례로 전체를 말하지 않는다.
- 예측이면 pv에 언제 무엇을 보면 맞았는지 알 수 있는지 쓴다. 쓸 수 없으면 예측이 아니라 의견이다.
- 근거마다 wt에 이 근거가 틀리면 결론이 바뀐다, 약해진다, 그대로다 가운데 하나를 쓴다. 그대로인 것은 논점을 흐리므로 되도록 쓰지 않는다.
- 통계에는 전체가 무엇인지, 결과가 끝나지 않은 것은 어떻게 셌는지 함께 쓴다. 보여 주지 못하는 것이 있으면 반론으로 적는다.
- 같은 원문을 옮긴 기사 여러 개는 하나로 센다.
- no를 쓸 수 없으면 그 자료를 아직 제대로 읽지 않은 것이다.
- 자료를 찾지 못한 근거는 refs를 비우고 st를 "아직 모름"이나 "의견"으로 쓴다. 자료가 있는 것처럼 꾸미지 않는다.
- st는 "출처 확인 전", "다툼 있음", "아직 모름", "예측", "의견" 가운데 하나다. "확인됨"은 쓰지 않는다. 그것은 사람이 직접 본 뒤에 붙인다.`;
const AI_DEEP = `[생각의 깊이]
이 일은 자료를 늘어놓는 일이 아니라 끝까지 생각하는 일이다. 쓰기 전에 오래 생각하고, 처음 떠오른 답을 한 번은 의심한다.
- 질문부터 의심한다. 이 질문은 무엇을 이미 당연하게 여기고 있는가? 묻지 않고 지나간 것은 무엇인가?
- 전제마다 “왜 그렇게 믿는가?”를 세 번 묻는다. 더는 사실로 답할 수 없는 곳까지 내려가면 그곳이 가치가 갈라지는 자리다. 그 자리를 deep의 질문으로 쓴다.
- 양쪽 모두 그쪽에서 가장 깊이 생각한 사람의 목소리로 쓴다. 쉽게 이길 수 있는 말을 상대의 입에 넣지 않는다.
- 뒤집어 본다. 편이 바뀌어도 같은 논리를 받아들일 수 있는가? 아니라면 그 논리는 원칙이 아니라 편이다.
- 섞기 쉬운 것을 가른다. 사실과 가치, 원인과 함께 일어난 일, 할 수 있음과 해야 함, 법의 잘못과 도덕의 잘못, 사람과 제도, 의도와 결과.
- 결과를 보는 생각, 의무를 보는 생각, 사람됨을 보는 생각, 공정한 약속을 보는 생각 가운데 이 주제에 맞는 두 가지 이상으로 본다. 저마다 무엇을 잘 보고 무엇을 놓치는지 쓴다. 철학자의 이름은 그 생각이 꼭 필요할 때만 쓰고, 확인하지 못한 말을 그 사람의 말로 적지 않는다.
- 막히면 작은 예나 비유로 시험한다. 그 비유가 어디서 맞지 않는지도 안다.
- 어느 대답을 고르든 잃는 것이 있다. 무엇을 잃는지 숨기지 않는다.
- “양쪽 다 일리가 있다”, “균형이 필요하다”, “사회적 합의가 필요하다”로 끝내지 않는다. 무엇과 무엇이 왜 부딪히는지 쓴다.`;
const AI_WORDS = `[설명(x)을 쓰는 규칙]
- 한 문장으로 끝내지 않는다. 주장과 질문의 x는 두 문단, 근거의 x는 세 문장 이상, 반론의 x는 두 문장 이상이다.
- 무엇을 말하는지, 왜 그럴듯한지, 어디서 약해지는지를 담는다. t, p, l에 쓴 문장을 되풀이하지 않는다.
- 중학생도 읽을 수 있는 쉬운 낱말을 쓴다. 쉬운 말로 쓰되 생각까지 얕게 하지 않는다.
- x에 숫자, 날짜, 사건, 남의 말을 쓰면 그 근거의 refs에 그 자료가 있어야 한다.`;
const AI_LOGIC = `[근거를 쓰는 규칙]
- 전제(p)는 이 근거가 말없이 믿고 있는 생각이다. 사실을 되풀이하지 말고, 누군가 “나는 그렇게 안 믿는데”라고 할 수 있는 문장으로 쓴다.
- 논리(l)는 전제와 사실에서 왜 이 근거가 나오는지 잇는 문장이다. 읽어서 이어지지 않으면 다시 쓴다.
- np는 전제를 믿지 않을 까닭이고, nl은 전제를 믿어도 결론이 나오지 않는 까닭이다. 둘을 섞지 않는다.
- 반론은 “그렇지 않다”로 끝내지 않는다. 반례, 다른 원인, 빠진 비교 대상, 다르게 읽을 수 있는 자료 가운데 하나를 댄다.
- 같은 뜻의 근거를 말만 바꿔 되풀이하지 않는다. 하나가 틀려도 다른 하나는 남아야 서로 다른 근거다.
- 모욕, 구호, 말한 사람에 대한 공격, 의도 넘겨짚기를 근거로 쓰지 않는다. 결과가 나쁘다는 것은 하지 말아야 할 까닭은 되지만, 사실이 아니라는 증거는 아니다.
- 근거의 양이나 세기가 크게 다르면 억지로 반반처럼 꾸미지 말고 missing에 그 사실을 밝힌다.`;
function aiPrompt(topic, curious, tree) {
  return `웹 검색을 사용해서 답해 줘.

너는 자료를 찾는 조사원이면서, 양쪽의 가장 깊은 생각을 끝까지 따라가는 철학자다. 누가 옳은지 판정하거나 결론을 추천하지 마라.

주제: ${topic || '(여기에 주제를 적으세요)'}${curious ? `\n특히 궁금한 점: ${curious}` : ''}

[먼저 할 일]
1. ${aiSearch(tree)}
2. 주제의 문구가 한쪽을 편들면 중립적인 질문으로 고친다. 주제가 너무 짧거나 여러 가지를 뜻할 수 있으면 지금 가장 많이 다투는 것 하나로 좁히고, 무엇으로 좁혔는지 common에 밝힌다.
3. 핵심 낱말의 뜻이 여럿이면 어떤 뜻으로 쓸지 common에 밝힌다. 뜻에 따라 답이 달라지면 그 차이를 서로 다른 주장으로 나눈다.
4. 아래 순서대로 자료를 모은 다음에 쓴다. 찬성 자료와 반대 자료를 따로 찾고, 주장마다 뒤집는 자료도 한 번 찾는다. 국내 자료와 해외 자료를 함께 본다.

${aiHunt(12)}

${AI_NOW}

[먼저 적을 FACT]
찬성과 반대를 쓰기 전에, 어느 편과도 상관없이 일어난 일만 6~9개 골라 날짜 순서로 facts에 적는다. 이 표만 읽어도 무슨 일이 있었는지 알 수 있어야 한다. 찬반의 근거에 쓸 사실은 이 표에서 가져오거나 이 표와 어긋나지 않게 쓴다.

[채울 내용]
5. 찬성 측 주장 4개와 반대 측 주장 4개. 각각 그쪽 사람이 "내 말이 바로 그거야"라고 할 만큼 가장 강하게 쓴다.
   한 가지 이야기로 몰지 않는다. 사실과 과학, 법과 제도, 사회적 결과와 비용, 도덕과 권리, 실제로 할 수 있는지, 지난 사례 가운데 이 주제에 맞는 네 가지 이상을 다룬다.
6. 주장마다 맞다는 근거(A) 2개와 틀렸다는 근거(B) 1~2개. 근거마다 자료(refs)를 1~3개 달고, 같은 자료를 상대편이 어떻게 읽을지도 생각한다.
7. 근거마다 np나 nl 가운데 더 아픈 곳에 가장 강한 반론을 1개 이상.
8. 사실과 논리를 다 따져도 남는 더 근본적인 질문 3~4개와 갈라지는 두 대답, 그 까닭을 하나씩. 각 대답을 고르면 무엇을 포기하는지도 쓴다.
${tree ? `
이번에는 넓게 펼치는 것이 먼저다. px와 lx는 비워 두어도 된다. 가지는 다음에 하나씩 더 깊게 팔 것이다. 답이 잘릴 것 같으면 설명을 한 문장으로 줄이지 말고 근거의 수를 줄인다.
` : ''}
${AI_DEEP}

${AI_WORDS}

${AI_FACT}

${AI_LOGIC}

[내기 전에 스스로 확인할 것]
- A는 바로 위 주장이 맞다는 근거이고, B는 바로 위 주장이 틀렸다는 근거다. 반대 측 주장(c)에서도 A는 그 주장이 맞다는 근거다.
- src의 주소를 하나씩 다시 보고, 열어 보지 않은 것은 지운다. 기사가 절반을 넘으면 원문을 다시 찾는다.
- o에 옮긴 말이 원문에 정말 있는지 다시 확인하고, 자신 없으면 비운다.
- 숫자가 나오는 문장마다 refs가 달렸는지 본다.
- 찾지 못한 것, 열어 보지 못한 자료, 자신 없는 부분을 missing에 적는다.

[답의 모양]
${tree ? `아래 모양의 ${AI_JSON}

${AI_FORM()}` : '먼저 FACT를 날짜 순서로 적고, FACT마다 자료와 이것만으로 말할 수 없는 것을 함께 쓴다. 그다음 주장마다 제목을 달고 풀어 읽은 설명, 근거, 전제, 논리, 반론, 사실과 자료를 순서대로 적은 글로 답한다. 자료마다 이름, 날짜, 주소, 원문에 적힌 말, 말하는 것과 알 수 없는 것을 함께 쓴다. 맨 끝에 쓴 자료를 모두 모아 원문과 기사로 나누어 적는다. 이름표(t, p 등)는 쓰지 않는다.'}`;
}
// 이미 있는 가지를 골라 더 깊게 파는 프롬프트. spots: [{ at, trail: [], t, q, A: [], B: [] }]
function digPrompt(title, spots) {
  const one = spots.length === 1;
  return `웹 검색을 사용해서 답해 줘.

너는 자료를 찾는 조사원이면서, 양쪽의 가장 깊은 생각을 끝까지 따라가는 철학자다. 누가 옳은지 판정하거나 결론을 추천하지 마라.

전체 주제: ${title}
아래 문장${one ? '을' : '들을'} 더 깊게 판다. 이미 있는 근거는 되풀이하지 말고 새로운 것만 찾는다.

${spots.map((s) => `[자리 ${s.at}]
문장: ${s.t}${s.trail.length ? `\n여기까지 온 길: ${s.trail.join(' > ')}` : ''}${s.q ? `\nA는 “${s.q[0]}”라고 답하는 까닭이고, B는 “${s.q[1]}”라고 답하는 까닭이다.` : '\nA는 이 문장이 맞다는 근거이고, B는 이 문장이 틀렸다는 근거다.'}
이미 있는 A: ${s.A.length ? s.A.join(' / ') : '없음'}
이미 있는 B: ${s.B.length ? s.B.join(' / ') : '없음'}`).join('\n\n')}

[할 일]
1. ${aiSearch(true)}

${aiHunt(one ? 6 : 8)}

${AI_NOW}

2. 자리마다 이 문장을 풀어 읽은 설명(x)을 두 문단으로 쓴다. 무엇에 기대는 문장인지, 무엇에 답해야 하는지를 담는다.
3. 자리마다 새 A를 ${one ? '3' : '2'}개, 새 B를 ${one ? '3' : '2'}개 찾는다. 뒷받침하는 자료와 뒤집는 자료를 따로 검색한다. 정말 더 없으면 억지로 채우지 말고 missing에 적는다.
4. 근거마다 px와 lx를 쓰고, np와 nl을 모두 하나씩 쓴다. 가장 중요한 반론 하나 이상에는 다시 반론을 달아 한 단계 더 내려간다.
5. 아직 나오지 않은 방향부터 찾는다: 숫자의 전체를 바꿔 본 것, 비교할 다른 사례, 시간이 지나 바뀐 결과, 직접 겪는 사람의 처지, 같은 자료를 반대로 읽는 해석, 편을 바꿔 보았을 때 달라지는 것.

${AI_DEEP}

${AI_WORDS}

${AI_FACT}

${AI_LOGIC}

[답의 모양]
아래 모양의 ${AI_JSON}

${AI_MORE}`;
}
// 이미 있는 근거에 자료만 더 찾아 붙이는 프롬프트. items: [{ id, t, f, x, have: [] }]
function sourcePrompt(title, items) {
  return `웹 검색을 사용해서 답해 줘.

너는 원문을 끝까지 찾아내는 자료 조사원이다. 새 주장을 만들지 말고, 아래 근거를 받치거나 뒤집는 자료만 찾는다. 누가 옳은지 판정하지 마라.

전체 주제: ${title}

${items.map((a) => `[근거 ${a.id}]
핵심: ${a.t}${a.f ? `\n확인할 사실: ${a.f}` : ''}${a.x ? `\n설명: ${a.x}` : ''}
지금 있는 자료: ${a.have.length ? a.have.join(' / ') : '없음'}`).join('\n\n')}

[할 일]
1. ${aiSearch(true)}
2. 근거마다 원문에 가까운 자료를 1~3개 찾는다. 지금 있는 자료가 기사뿐이면 그 기사가 옮긴 원문을 찾는다.
3. 근거를 뒷받침하는 자료뿐 아니라 틀렸을 수 있다고 보여 주는 자료도 찾는다. 어느 쪽인지 q에 밝힌다.
4. 확인할 사실이 자료와 다르면 f를 고쳐 쓰고, 자료끼리 다르면 st를 "다툼 있음"으로 쓴다.
5. 비유나 가치에 관한 말이라 자료로 확인할 수 없으면 억지로 붙이지 말고 missing에 그 번호와 까닭을 적는다.

${aiHunt(items.length > 4 ? 8 : 5)}

${AI_NOW}

${AI_FACT}

[답의 모양]
아래 모양의 ${AI_JSON}

{
  "search": true,
  "src": [ ${AI_SRC} ],
  "add": [ { "at": "위에 적힌 근거 번호 그대로", "f": "고쳐 쓴 사실. 고칠 것이 없으면 비운다", "st": "출처 확인 전", "refs": [ ${AI_REF} ] } ],
  "missing": [ "찾지 못한 것과 찾아본 곳" ]
}`;
}
const AI_STAT = ['출처 확인 전', '다툼 있음', '아직 모름', '예측', '의견'];
// 중간에 잘린 JSON이면 마지막으로 온전한 곳까지 살리고 열린 괄호를 닫는다.
function mend(raw) {
  const st = [], cuts = []; let q = false;
  for (let i = 0; i < raw.length; i++) { const c = raw[i]; if (q) { if (c === '\\') i++; else if (c === '"') q = false; continue; } if (c === '"') q = true; else if (c === '{' || c === '[') st.push(c === '{' ? '}' : ']'); else if (c === '}' || c === ']') { st.pop(); cuts.push([i + 1, st.slice().reverse().join('')]); } }
  for (const [i, end] of cuts.reverse().slice(0, 400)) { try { return JSON.parse(raw.slice(0, i) + end); } catch (e) {} }
  return null;
}
// 붙여 넣은 답을 읽는다. 믿을 수 없는 글이므로 모양과 길이를 모두 다시 확인한다.
function aiParse(text0) {
  const text = text0.replace(/:contentReference\[[^\]]*\](\{[^}]*\})?/g, '').replace(/\uE200[^\uE201]*\uE201/g, '').replace(/【[^】]*】/g, '').replace(/\u00a0/g, ' '); // AI가 끼워 넣는 인용 표시
  const a = text.indexOf('{'), b = text.lastIndexOf('}');
  if (a < 0 && /검색/.test(text) && text.length < 600) return { err: 'AI가 웹 검색을 하지 못했습니다. ‘AI로 확인하기’의 “AI가 검색을 못 한다고 하면”을 보고 검색을 켠 뒤, 새 대화에 글을 다시 붙여 넣어 보세요.' };
  if (a < 0) return { err: '가지로 바꿀 내용을 찾지 못했습니다. AI의 답을 처음부터 끝까지 복사했는지 확인해 주세요.' };
  const raw = text.slice(a, b + 1), tidy = (r) => r.replace(/,\s*([}\]])/g, '$1');
  for (const r of [raw, tidy(raw)]) { try { return { o: JSON.parse(r) }; } catch (e) {} }
  const o = mend(tidy(text.slice(a))); return o ? { o, part: true } : { err: '답의 모양이 깨져 있습니다. AI에게 “JSON 모양이 깨졌으니 처음부터 다시 써 줘”라고 부탁해 보세요.' };
}
function aiMaker(o) {
  const off = o.search === false, mk = { off, urls: 0, n: 0 }; // 검색 없이 쓴 답이면 출처와 주소를 믿지 않는다
  const s = mk.s = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n || 500) : ''), list = mk.list = (v, n) => (Array.isArray(v) ? v.slice(0, n) : v && typeof v === 'object' ? [v] : []);
  mk.para = (v) => (Array.isArray(v) ? v : [v]).map((y) => s(y, 1500)).filter(Boolean).slice(0, 5).join('\n');
  const link = (v) => { const m = s(v, 900).match(/https:\/\/[^\s"'<>\])]+/); return off || !m ? '' : m[0].replace(/[?&]utm_source=[^&#]*/g, '').slice(0, 600); };
  const HOW = ['원문을 열어 봄', '요약만 봄', '기사로만 봄'], lib = {};
  const doc = (r) => ({ n: s(r.n, 200), k: s(r.k, 20), d: s(r.d, 60), who: s(r.who, 300), no: s(r.no, 600), how: HOW.includes(s(r.how)) ? s(r.how) : '', url: link(r.url), org: s(r.org, 120), sp: voiceOf(r.sp, '', s) });
  list(o.src, 80).forEach((r) => { if (r && typeof r === 'object' && s(r.id, 20)) lib[s(r.id, 20)] = doc(r); });
  mk.refs = (v) => (off ? [] : list(v, 8).map((r) => {
    if (typeof r === 'string') r = { s: r }; if (!r || typeof r !== 'object') return null; const b = lib[s(r.s, 20)] || null; if (r.s && !b && !r.n) return null;
    const own = doc(r), m = { ...(b || own) }; if (b) ['n', 'k', 'd', 'who', 'no', 'how', 'url', 'org'].forEach((k) => { if (own[k]) m[k] = own[k]; });
    return { ...m, w: s(r.w, 120), o: s(r.o, 400), q: s(r.q, 600), st: m.url ? '출처 확인 전' : '아직 모름' };
  }).filter((r) => r && (r.n || r.url)));
  const arg = (x, eff, d) => {
    if (!x || typeof x !== 'object' || !s(x.t) || mk.n > 3000) return null; mk.n++; const f = s(x.f, 700), refs = mk.refs(x.refs), u = link(x.url); if (u) mk.urls++; mk.urls += refs.filter((r) => r.url).length;
    const no = (v) => (d > 7 ? [] : list(v, 8).map((y) => arg(y, -eff, d + 1)).filter(Boolean));
    return ag({ t: s(x.t), x: mk.para(x.x), refs, f, src: off ? '' : s(x.src), url: u, st: f ? (off && !['예측', '의견'].includes(s(x.st)) ? '아직 모름' : AI_STAT.includes(s(x.st)) ? s(x.st) : u || refs.some((r) => r.url) ? '출처 확인 전' : '아직 모름') : '', wt: ['바뀐다', '약해진다', '그대로다'].includes(s(x.wt)) ? s(x.wt) : '', sc: ['한 사례', '여러 사례', '전체를 센 자료'].includes(s(x.sc)) ? s(x.sc) : '', pv: s(x.pv, 300), eff, p: nd({ t: s(x.p), x: s(x.px, 900), B: no(x.np) }), l: nd({ t: s(x.l), x: s(x.lx, 900), B: no(x.nl) }) });
  };
  mk.args = (v, eff) => list(v, 12).map((y) => arg(y, eff, 0)).filter(Boolean);
  mk.node = (x, eff, more) => (x && s(x.t) ? nd({ t: s(x.t), x: mk.para(x.x), back: s(x.back), A: mk.args(x.A, eff), B: mk.args(x.B, -eff), ...more }) : null);
  mk.missing = () => list(o.missing, 14).map((x) => s(x)).filter(Boolean);
  return mk;
}
function aiRead(text) {
  const r = aiParse(text); if (r.err) return r; const o = r.o, m = aiMaker(o), { s, list } = m;
  if (o.add && !o.p) return { err: '이 답은 자료만 찾은 답입니다. 펼친 가지 화면의 ‘AI로 더 깊이 파기’ 칸에 붙여 넣어 주세요.' };
  if ((o.facts || o.check) && !o.p) return { err: '이 답은 FACTCHECK의 답입니다. ‘근거 자료와 FACTCHECK’ 화면의 칸에 붙여 넣어 주세요.' };
  if (o.more) return { err: '이 답은 가지를 더 파는 답입니다. 펼친 가지 화면의 ‘AI로 더 깊이 파기’ 칸에 붙여 넣어 주세요.' };
  const deep = list(o.deep, 8).map((x) => m.node(x, 1, { back: '', na: s(x && x.na, 120) || '한쪽 대답', nb: s(x && x.nb, 120) || '다른 쪽 대답', la: s(x && x.la, 200), lb: s(x && x.lb, 200) })).filter(Boolean);
  const claim = (e) => (x) => { const dq = [...new Set(list(x && x.dq, 5).map((i) => i - 1))].filter((i) => Number.isInteger(i) && deep[i]); return m.node(x, e, { dq: dq.length ? dq : deep.map((_, i) => i) }); };
  const p = list(o.p, 12).map(claim(1)).filter(Boolean), c = list(o.c, 12).map(claim(-1)).filter(Boolean);
  if (!s(o.title) || (!r.part && (!p.length || !c.length)) || !(p.length + c.length)) return { err: '질문이나 찬성·반대 주장이 빠져 있습니다. AI에게 빠진 부분을 채워 다시 써 달라고 해 보세요.' };
  return { part: r.part, topic: { how: m.off ? 'off' : m.urls ? 'web' : 'nourl', title: s(o.title, 200), common: s(o.common, 900) || '적지 않았습니다.', note: '', p, c, deep, missing: m.missing(), facts: factRows(o, m), asof: factDay(o.asof), checks: {} } };
}
// 자료만 찾은 답을 근거에 붙인다. get(번호)는 근거나 null을 돌려준다.
function aiSources(o, get, part) {
  const m = aiMaker(o); let n = 0, lost = 0, same = 0, hit = 0; const key = (r) => r.url || r.n;
  m.list(o.add, 40).forEach((x) => {
    const a = x && get(m.s(x.at, 60).replace(/^\[?근거\s*/, '').replace(/\]$/, '')); if (!a) { lost++; return; }
    const got = m.refs(x.refs); a.refs = a.refs || []; let here = 0;
    got.forEach((r) => { const old = a.refs.find((q) => key(q) === key(r)); if (!old) { a.refs.push(r); n++; here++; } else if (!old.ck && (r.o || r.w) && !(old.o || old.w)) { Object.assign(old, { o: r.o, w: r.w, how: r.how || old.how }); n++; here++; } else same++; });
    const f = m.s(x.f, 700); if (here && f) a.f = f; if (here && a.f && (!a.st || ['아직 모름', '출처 확인 전'].includes(a.st))) a.st = AI_STAT.includes(m.s(x.st)) ? m.s(x.st) : '출처 확인 전'; if (here) hit++; a.hunt = (a.hunt || 0) + 1;
  });
  if (!n && !lost && !same) return { hunted: true, n: 0, hit: 0, missing: m.missing(), part };
  if (!n) return { err: lost && !same ? '이 답에 적힌 근거를 지금 가지에서 찾지 못했습니다. 다른 주제의 답이 아닌지 확인해 주세요.' : '이미 있는 자료뿐이라 새로 붙인 것이 없습니다.' };
  return { hunted: true, n, hit, missing: m.missing(), part, urls: 1 };
}
// 더 파기 답을 읽어 가지에 붙인다. look(자리)는 { n, eff }나 null을 돌려준다.
function aiGraft(text, look, get) {
  const r = aiParse(text); if (r.err) return r; if ((r.o.facts || r.o.check) && !r.o.more && !r.o.p) return { err: '이 답은 FACTCHECK의 답입니다. ‘근거 자료와 FACTCHECK’ 화면의 칸에 붙여 넣어 주세요.' }; if (r.o.add && !r.o.more && !r.o.p) return aiSources(r.o, get, r.part); const m = aiMaker(r.o); let add = 0, same = 0, lost = 0, told = 0;
  if (!r.o.more) return { err: '이 답은 새 주제를 펼치는 답입니다. ‘AI로 확인하기’ 화면의 칸에 붙여 넣어 주세요.' };
  const key = (t) => t.replace(/[\s.,!?·‘’“”'"]/g, '');
  m.list(r.o.more, 12).forEach((x) => {
    const hit = x && look(m.s(x.at, 300).replace(/^\[?자리\s*/, '').replace(/\]$/, '')); if (!hit) { lost++; return; } let here = 0; const px = m.para(x.x); if (px && px.length > (hit.n.x || '').length) { hit.n.x = px; told++; here++; }
    [['A', hit.eff], ['B', -hit.eff]].forEach(([k, e]) => m.args(x[k], e).forEach((a) => { if (hit.n[k].some((b) => key(b.t) === key(a.t))) same++; else { hit.n[k].push(a); add++; here++; } }));
    if (here) hit.n.dug = true;
  });
  if (!add && !told) return { err: lost ? '이 답에 적힌 자리를 지금 가지에서 찾지 못했습니다. 다른 주제의 답이 아닌지 확인해 주세요.' : same ? '이미 있는 근거뿐이라 새로 붙인 것이 없습니다.' : '새로 붙일 근거를 찾지 못했습니다.' };
  return { add, all: m.n, same, lost, part: r.part, urls: m.urls, missing: m.missing() };
}
if (typeof module !== 'undefined') module.exports = { aiPrompt, digPrompt, sourcePrompt, aiRead, aiGraft };
