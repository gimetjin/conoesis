// 사이트의 규칙을 계산하는 함수. 화면과 섞지 않는다.
const DAY = 86400000;
const PHASE = {
  before: ['시작 전', '아직 시작하지 않았습니다.'],
  prep: ['준비', '질문의 문구, 낱말의 뜻, 함께 출발하는 전제를 정합니다.'],
  grow: ['가지 뻗기', '근거를 짝으로 올리고, 전제와 논리로 들어가 반론을 답니다.'],
  nominate: ['마무리와 후보 접수', '주장 바로 아래에는 새 근거를 받지 않습니다. 반론에 답하면서 다음 주제의 후보를 냅니다.'],
  vote: ['마무리와 투표', '남은 반론에 답하고, 다음 주제에 한 표를 던집니다.'],
  end: ['두 달 끝', '토론을 기록으로 옮기고 새 주제를 엽니다.']
};
const ymd = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const ko = (d) => (d.getMonth() + 1) + '월 ' + d.getDate() + '일';
function schedule(start) {
  const a = ymd(start), m = a.getMonth() + 2, last = new Date(a.getFullYear(), m + 1, 0).getDate();
  const next = new Date(a.getFullYear(), m, Math.min(a.getDate(), last)); // 다음 주제가 시작하는 날
  const plus = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  return { start: a, grow: plus(a, 7), nominate: plus(next, -14), vote: plus(next, -7), next, end: plus(next, -1), plus };
}
function phaseOf(start, now) {
  const s = schedule(start);
  return now < s.start ? 'before' : now < s.grow ? 'prep' : now < s.nominate ? 'grow' : now < s.vote ? 'nominate' : now < s.next ? 'vote' : 'end';
}
const live = (a) => a.state === 'ok';
const lateObj = (a) => (a.objs || []).some((o) => o.state === 'late');
// 배경: 틀려도 결론이 그대로인 근거. 셈에서 빠지고 맨 아래에 둔다
const isBack = (a) => a.wt === '그대로다';
// 세지 않는 글: 배경, 같은 반론으로 묶인 것, "답이 되지 않는다"는 말을 듣고 아직 까닭을 대지 않은 답
const counts = (a) => live(a) && !isBack(a) && !a.sameOk && !(a.weak && !a.weak2);
// 답하지 못한 반론: 전제나 논리에 달린 반대 근거 가운데, 그 자신은 반박되지 않은 것
function unanswered(a) { return [...a.p.B, ...a.l.B].filter((b) => counts(b) && unanswered(b) === 0).length; }
const blanks = (a) => [['전제', a.p.t], ['논리', a.l.t], ['출처', a.f]].filter((x) => !x[1]).map((x) => x[0]);
const hash = (s) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
// 순서: 배경이 맨 아래, 이의에 답하지 않은 것이 그 위, 반론에 답하고 빈칸이 없는 것이 맨 위. 같으면 날마다 바뀐다.
function order(list, day) {
  const r = (a) => (isBack(a) ? 8 : 0) + (lateObj(a) ? 4 : 0) + (unanswered(a) ? 2 : 0) + (blanks(a).length ? 1 : 0);
  return [...list].sort((x, y) => r(x) - r(y) || hash(x.id + day) % 997 - hash(y.id + day) % 997);
}
// 첫 화면에 먼저 보이는 주장의 수
const FIRST = 7;
// 아직 답하지 못한 반론이 남은 주장인지: 주장에 달린 반대 근거 가운데 전제나 논리가 반박되지 않은 것이 있다
const pending = (n) => n.B.some((b) => counts(b) && unanswered(b) === 0);
// 주장의 순서: 답하지 않은 이의가 있거나 근거가 없으면 아래, 반론에 답한 것이 위. 같으면 날마다 바뀐다.
function orderClaims(list, day) {
  const r = ({ n }) => (lateObj(n) || n.A.some((a) => live(a) && lateObj(a)) ? 4 : 0) + (n.A.some(live) ? 0 : 2) + (pending(n) ? 1 : 0);
  return [...list].sort((x, y) => r(x) - r(y) || hash((x.n.id || x.n.t) + day) % 997 - hash((y.n.id || y.n.t) + day) % 997);
}
// 사람이 확인한 정도. 찬성 측과 반대 측에서 한 명씩 원문을 보고 맞다고 해야 양쪽이 확인한 것이다.
// 빠진 것이 있다는 말이 남아 있으면 그것부터 보인다. all은 양쪽이 확인했을 때의 이름, none은 아무도 보지 않았을 때의 이름
const NOCK = () => ({ ok: [], no: [], parts: [], q: [] });
function ckState(ck, all, none) {
  const c = ck || NOCK(), s = new Set(c.ok), parts = c.parts || [];
  return c.no.length ? '다툼 있음' : parts.some((x) => x.ans) ? '빠진 것을 두고 갈림' : parts.length ? '빠진 것을 묻는 중' : s.has('p') && s.has('c') ? all : s.has('p') ? '찬성 측만 확인' : s.has('c') ? '반대 측만 확인' : none;
}
// 투표: 접수된 순서대로 표를 늘어놓고, 마감 뒤 나온 공개 번호로 한 장을 뽑는다.
function draw(ballots, number) { return ballots.length ? { at: Number(BigInt(number) % BigInt(ballots.length)) + 1, pick: ballots[Number(BigInt(number) % BigInt(ballots.length))] } : null; }
if (typeof module !== 'undefined') module.exports = { ckState, counts, FIRST, orderClaims, pending, schedule, phaseOf, unanswered, order, draw, blanks, ymd, ko, PHASE };
