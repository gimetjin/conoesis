// 화면과 행동. 지금은 모든 내용을 이 브라우저에만 저장한다(시험 운영).
// 여러 사람이 함께 쓰려면 load와 save를 서버와 주고받는 코드로 바꾸면 된다.
{
const KEY = 'nonjeung-v1', STAT = ['출처 있음', '아직 모름', '예측', '의견'];
const Q5 = [['내용', '감정적인 단어를 빼면 남는 주장이 없다'], ['사실', '원래 자료와 다르다'], ['관련', '이것이 틀려도 위 문장의 답이 달라지지 않는다'], ['연결', '숨은 전제를 다 적어도 결론이 나오지 않는다'], ['대칭', '편을 바꾸면 다르게 판정할 것이다'], ['뜻', '그쪽 사람들의 뜻이 제대로 적히지 않았다']];
const $ = (s, r) => (r || document).querySelector(s), esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cut = (t, n) => (t.length > n ? t.slice(0, n) + '…' : t), or = (v, t) => (v ? esc(v) : `<span class="soft">${t}</span>`);
const fresh = () => ({ topic: enrich(firstTopic()), records: [enrich(sampleRecord())], cands: firstCands(), vote: '', ticket: { p: 3, c: 3 }, form: {}, role: 'r', phase: '', seq: 0 });
function load() { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.topic && s.records) return tidy(s); } catch (e) {} return fresh(); }
// 예전 시험판에서 저장한 글을 지금 규칙에 맞춘다: 심사와 접기가 없어졌다.
function tidy(s) { if (s.role === 'j') s.role = 'r'; const w = (n) => [...n.A, ...n.B].forEach((a) => { if (a.state === 'fold') a.state = 'ok'; if (a.obj && ['fight', 'split'].includes(a.obj.state)) { a.obj.state = 'both'; a.obj.ans = a.obj.ans || ''; } w(a.p); w(a.l); }); [s.topic, ...s.records].forEach((t) => { [...t.p, ...t.c, ...t.deep].forEach(w); enrich(t); }); return s; }
const opened = new Set(); // 원문을 열어 본 근거
let lib = false, S = load(), path = [], rec = -1, open = {}, tab = 'A', view = 'topic', msg = '', drawn = null, tmr;
SEQ = Math.max(SEQ, 100000 + (S.seq || 0));
const save = () => { S.seq = SEQ - 100000; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { say('이 브라우저의 저장 공간이 부족해 저장하지 못했습니다. 사진을 줄여 주세요.'); } };
const say = (t) => { $('#say').innerHTML = `<div class="toast">${esc(t)}</div>`; clearTimeout(tmr); tmr = setTimeout(() => { $('#say').textContent = ''; }, 5200); };
const today = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
const phase = () => S.phase || phaseOf(S.topic.start, today());
// rec: -1은 지금 토론, -2는 AI가 채운 가지, 0부터는 기록
const T = () => (rec === -1 ? S.topic : rec === -2 ? S.ai : S.records[rec]), side = (e) => (e > 0 ? 'p' : 'c'), who = { p: '찬성 측', c: '반대 측' }, me = () => (S.role === 'p' ? 1 : S.role === 'c' ? -1 : 0);
const day = () => { const d = today(); return d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate(); };

// ── 가지 찾기
const roots = (t, s) => (s === 'q' ? t.deep : t[s]);
const find = (n, id) => [...n.A, ...n.B].find((a) => a.id === id);
function at(t, p) { let n = roots(t, p[0][0])[p[0][1]]; for (const [id, k] of p.slice(1)) { const a = n && find(n, id); n = a && a[k]; } return n; }
function polarity(t, p) { let v = p[0][0] === 'c' ? -1 : 1, n = roots(t, p[0][0])[p[0][1]]; for (const [id, k] of p.slice(1)) { if (n.B.some((a) => a.id === id)) v = -v; n = find(n, id)[k]; } return v; }
function label(t, p) {
  if (p.length === 1) return p[0][0] === 'q' ? ['더 근본적인 질문', 'K'] : [who[p[0][0]] + ' 주장', p[0][0] === 'p' ? 'P' : 'C'];
  const [id, k] = p[p.length - 1], n = at(t, p.slice(0, -1)), b = n.B.some((a) => a.id === id);
  return [(b ? '반대' : '찬성') + ' 근거의 ' + (k === 'p' ? '전제' : '논리'), b ? 'C' : 'P'];
}
function every(t, f) { const w = (n, p) => ['A', 'B'].forEach((s) => n[s].forEach((a) => { f(a, p, n, s); w(a.p, [...p, [a.id, 'p']]); w(a.l, [...p, [a.id, 'l']]); })); ['p', 'c', 'q'].forEach((s) => roots(t, s).forEach((n, i) => w(n, [[s, i]]))); }
const locate = (id) => { let r = null; every(S.topic, (a, p) => { if (a.id === id) r = { a, p }; }); return r; };
const shown = (a) => a.state === 'ok';

// ── 조각 그림
const curve = (x, down) => { const l = (v, c) => `<path stroke="var(--${c})" d="${down ? `M${v} 0C${v} 28 50 12 50 40` : `M50 0C50 28 ${v} 12 ${v} 40`}"/>`; return `<svg class="curve" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">${l(x, 'p')}${l(100 - x, 'c')}</svg>`; };
const count = (n) => { const a = n.A.filter(shown).length, b = n.B.filter(shown).length; return a || b ? `찬성 ${a} · 반대 ${b}` : '아직 근거 없음'; };
const stem = '<div class="stem"></div>';
function deepList(t, ids, head, sub) { return `<section class="K mid c" style="margin-top:36px"><h2 style="font-size:22px">더 근본적인 질문</h2><p class="soft sm">${head}</p>${ids.map((i) => t.deep[i] ? `${stem}<button class="pill" data-go="q.${i}"><b style="font-size:18px">${esc(t.deep[i].t)}</b><span class="soft">${esc(t.deep[i].na)} / ${esc(t.deep[i].nb)}</span></button>` : '').join('')}${sub || ''}</section>`; }

const web = (u) => (/^https:\/\/[^\s"'<>]+$/.test(u || '') ? u : ''), pic = (d) => (/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(d || '') ? d : '');
const prose = (x, c) => (x ? `<div class="${c}">${String(x).split('\n').map((v) => `<p>${esc(v)}</p>`).join('')}</div>` : '');
// 근거 하나에 붙은 자료들. 첫 자료는 근거 자신이 들고 있고(id), 나머지는 refs에 있다(id#순서).
const mats = (a) => [...(a.src || a.url || a.img ? [{ id: a.id, n: a.src, k: a.k, d: a.d, url: a.url, img: a.img, q: a.q, no: a.no, st: a.st, ck: a.ck, by: a.by }] : []), ...(a.refs || []).map((r, i) => ({ ...r, id: a.id + '#' + i }))];
const mat = (v) => { const [b, i] = v.split('#'), { a } = locate(b); return i === undefined ? a : a.refs[+i]; };
function matHTML(m, ro) {
  const u = web(m.url), im = pic(m.img), ck = m.ck || { ok: [], no: [] }, can = !ro && me() && m.by !== S.role && (u || im) && ![...ck.ok, ...ck.no.map((x) => x.by)].includes(S.role), kd = [m.k, m.d].filter(Boolean).join(' · ');
  return `<div class="mat"><h4>${esc(m.n || '이름을 적지 않은 자료')}</h4><p class="sm soft">${kd ? esc(kd) + ' · ' : ''}<strong>${esc(m.st || '출처 확인 전')}</strong></p>${m.q || m.no ? `<dl>${m.q ? `<div><dt>이 자료가 말하는 것</dt><dd>${esc(m.q)}</dd></div>` : ''}${m.no ? `<div><dt>이 자료만으로 알 수 없는 것</dt><dd>${esc(m.no)}</dd></div>` : ''}</dl>` : ''}${u ? `<p><a class="lnk" style="display:inline-flex;align-items:center;font-size:15px" href="${esc(u)}" target="_blank" rel="noopener noreferrer" data-act="seen" data-id="${m.id}">원문 열기</a></p>` : ''}${im ? `<details data-seen="${m.id}"><summary class="lnk" style="cursor:pointer;padding-top:9px">문서 사진 보기</summary><img src="${im}" alt="쓴 사람이 올린 문서 사진" style="display:block;max-width:100%;margin:8px auto 0"></details>` : ''}${ck.ok.length || ck.no.length ? `<p class="sm soft">직접 보고 확인한 사람 ${ck.ok.length} · 다르다고 한 사람 ${ck.no.length}</p>` : ''}${ck.no.map((x) => `<p class="sm">다르다고 한 까닭: ${esc(x.why)}</p>`).join('')}${can ? `<div class="acts"><button class="lnk" data-act="check" data-id="${m.id}">직접 보니 맞습니다</button><button class="lnk" data-act="differ" data-id="${m.id}">원문과 다릅니다</button></div>` : ''}${S.form.id === m.id && S.form.kind === 'differ' && !ro ? `${field('why', '어디가 다른가요?')}${errs()}<div class="row" style="margin-top:12px"><button class="btn on" data-act="differ-ok">다르다고 남기기</button><button class="btn" data-act="cancel">그만두기</button></div>` : ''}</div>`;
}
function srcHTML(a, ro) {
  const l = mats(a), on = S.form.kind === 'mat' && S.form.id === a.id && !ro;
  return `${stem}<div class="src"><b>근거 자료${l.length ? ' ' + l.length : ''}</b>${a.f ? `<p class="fact">${esc(a.f)}</p>${a.st ? `<p class="sm"><strong>${esc(a.st)}</strong></p>` : ''}` : ''}${l.map((m) => matHTML(m, ro)).join('') || `<p class="soft sm" style="margin-top:6px;text-align:center">${a.f ? '아직 이 사실을 받쳐 줄 자료를 달지 않았습니다.' : '아직 자료를 달지 않았습니다. 생각만으로 세운 근거입니다.'}</p>`}
  ${on ? `<div class="mat">${field('n', '자료의 이름', '기관이나 글의 이름, 날짜')}${field('url', '원문 주소', 'https://로 시작하는 주소')}${field('q', '이 자료가 말하는 것', '내 말로 한두 문장')}${field('no', '이 자료만으로 알 수 없는 것')}${photo('img')}${errs()}<div class="row" style="margin-top:14px"><button class="btn on" data-act="mat-ok">자료 올리기</button><button class="btn" data-act="cancel">그만두기</button></div></div>` : !ro && me() ? `<div class="acts" style="margin-top:8px"><button class="lnk" data-act="mat" data-id="${a.id}">자료 더하기</button></div>` : ''}</div>`;
}
// 주제 하나에 쓰인 자료를 모두 모은 화면
const KINDS = ['원문', '판례', '법 조문', '통계', '연구', '보도', '책'];
function gather(t) {
  const m = new Map(); every(t, (a, p) => { if (shown(a)) mats(a).forEach((r) => { const k = r.url || r.n || r.id; if (!m.has(k)) m.set(k, { ...r, use: new Map() }); const u = m.get(k).use; if (!u.has(a.t)) u.set(a.t, addr(p) + '|' + a.id); }); });
  return [...m.values()].sort((x, y) => y.use.size - x.use.size);
}
function pageLib(t) {
  const all = gather(t), by = (k) => all.filter((r) => (KINDS.includes(r.k) ? r.k : '그 밖의 자료') === k); let none = 0, n = 0; const seen = new Set(); every(t, (a) => { if (seen.has(a.t)) return; seen.add(a.t); n++; if (!mats(a).length) none++; });
  return `<div class="mid page"><p class="soft"><button class="lnk" style="font-weight:400" data-act="lib-off">토론으로 돌아가기</button></p><h1>근거 자료</h1><p class="lead">이 주제에 쓰인 자료 ${all.length}개를 모았습니다. 같은 자료를 양쪽이 다르게 읽기도 합니다. 어디에 쓰였는지 눌러서 견주어 보세요.</p><p class="soft sm">근거와 반론 ${n}개 가운데 ${none}개에는 자료가 없습니다. 생각과 비유로만 세운 것이니 더 조심해서 읽어 주세요.</p>
  ${[...KINDS, '그 밖의 자료'].map((k) => { const l = by(k); return l.length ? `<h2>${k} ${l.length}</h2>${l.map((r) => { const u = web(r.url), us = [...r.use]; return `<div class="lib"><h3>${esc(r.n || '이름을 적지 않은 자료')}</h3><p class="sm soft">${[r.d, r.st || '출처 확인 전'].filter(Boolean).map(esc).join(' · ')}${u ? ` · <a href="${esc(u)}" target="_blank" rel="noopener noreferrer">원문 열기</a>` : ''}</p>${r.no ? `<p class="sm">알 수 없는 것: ${esc(r.no)}</p>` : ''}<div class="use">${us.slice(0, open['u' + r.id] ? 99 : 5).map(([a, v]) => `<button data-act="jump" data-id="${v}">${esc(a)}</button>`).join('')}${us.length > 5 && !open['u' + r.id] ? `<button data-act="more-use" data-id="${r.id}">그 밖의 ${us.length - 5}곳</button>` : ''}</div></div>`; }).join('')}` : ''; }).join('') || '<p>아직 자료가 없습니다.</p>'}</div>`;
}
function argHTML(a, i, k, p) {
  const id = a.id, on = open[id] === undefined ? i === 0 : open[id], ro = rec !== -1, un = unanswered(a), tags = [], o = a.obj;
  if (o && o.state === 'late') tags.push('<span class="tag bad">답하지 않은 이의 1</span>');
  if (un) tags.push(`<span class="tag">답하지 못한 반론 ${un}</span>`);
  a.mark.forEach((m) => tags.push(`<span class="tag">${esc(m)}</span>`));
  if (o && o.state === 'both') tags.push('<span class="tag">이의와 답 1</span>');
  const part = (w, nm) => `${stem}<button class="pill" data-in="${id}.${w}"><span><strong>${nm}</strong></span><span class="s" style="color:var(--ink)">${or(a[w].t, '아직 적지 않았습니다')}</span><span><u>파고들기</u> ${count(a[w])}</span></button>`;
  const mine = me() && a.eff === me(), acts = ro || !me() ? '' : `<div class="acts">${mine ? `<button class="lnk" data-act="edit" data-id="${id}">스스로 고치기</button>` : `<button class="lnk" data-act="object" data-id="${id}">이의 제기</button>`}</div>`;
  const talk = o && on && (o.state === 'both' || o.state === 'late') ? `<div class="talk"><p><strong>이의</strong> ${esc(o.q)}</p><p class="s">${esc(o.why)}</p><p class="soft sm">거둘 조건: ${esc(o.cond)}</p>${o.state === 'both' ? `<p style="margin-top:10px"><strong>답</strong></p><p class="s">${esc(o.ans || '답을 적지 않았습니다.')}</p><p class="soft sm">생각을 바꿀 조건: ${esc(o.cond2)}</p><p class="soft sm" style="margin-top:8px">어느 쪽이 맞는지는 읽는 분이 판단합니다.</p>` : '<p class="soft sm" style="margin-top:8px">7일이 지나도록 답이 없습니다.</p>'}</div>` : '';
  return `<article class="arg" id="${id}"><button data-act="fold" data-id="${id}" aria-expanded="${on}"><i>근거 <em>${on ? '접기' : '펼치기'}</em></i><b>${esc(a.t)}</b></button>${tags.length ? `<div class="tags">${tags.join('')}</div>` : ''}${on ? `${prose(a.x, 'say')}${part('p', '전제')}${part('l', '논리')}${srcHTML(a, ro)}` : ''}${talk}${acts}${S.form.id === id && !ro ? formFor(a) : ''}</article>`;
}
const field = (n, t, sub, ph) => `<label class="f" for="f-${n}">${t}${sub ? `<small>${sub}</small>` : ''}</label><textarea id="f-${n}" data-f="${n}" rows="1" placeholder="${esc(ph || '')}">${esc(S.form[n] || '')}</textarea>`;
const pickOne = (n, t, list) => `<label class="f" for="f-${n}">${t}</label><select id="f-${n}" data-f="${n}"><option value="">고르세요</option>${list.map((o) => `<option${S.form[n] === o ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
const photo = (n) => `<p style="margin-top:12px;font-weight:600">문서 사진</p><p class="soft sm">종이 문서라면 찍어서 붙입니다. 주민등록번호, 주소, 얼굴처럼 사람을 알아볼 수 있는 부분은 가리고 올려 주세요.</p>${pic(S.form[n]) ? `<img src="${S.form[n]}" alt="붙인 문서 사진" style="display:block;max-width:180px;margin-top:8px"><button class="lnk" data-act="unpic" data-id="${n}">사진 빼기</button>` : `<label class="btn" for="f-${n}" style="margin-top:8px;cursor:pointer">사진 고르기</label><input type="file" accept="image/*" id="f-${n}" data-pic="${n}" style="position:absolute;width:1px;height:1px;opacity:0">`}`;
const errs = () => (S.form.err ? `<p class="err">${esc(S.form.err)}</p>` : '');
function formFor(a) {
  if (S.form.kind === 'edit') return `<div class="panel"><h2>스스로 고치기</h2><p class="soft sm">먼저 고치면 자리는 그대로이고 ‘스스로 고침’만 남습니다.</p>${field('t', '핵심 문장')}${field('x', '풀어 쓰기')}${field('p', '전제')}${field('l', '논리')}${field('f', '확인할 수 있는 사실')}${field('src', '원출처의 이름')}${field('url', '원문 주소', 'https://로 시작하는 주소')}${photo('img')}${errs()}<div class="row" style="margin-top:16px"><button class="btn on" data-act="edit-ok">고친 글 올리기</button><button class="btn" data-act="cancel">그만두기</button></div></div>`;
  if (S.form.kind === 'object') return `<div class="panel"><h2>이의 제기</h2><p class="soft sm">남은 이의 제기권은 ${S.ticket[S.role]}장입니다. 글이 고쳐지면 한 장이 돌아옵니다. 상대가 답하면 이의와 답이 나란히 남습니다.</p>${pickOne('q', '무엇이 문제인가요?', Q5.map((q) => q[0] + ': ' + q[1]))}${field('why', '왜 그런가요?', '확인할 수 있는 자료나 문장을 적어 주세요.')}${field('cond', '무엇이 나오면 이의를 거두겠습니까?')}${errs()}<div class="row" style="margin-top:16px"><button class="btn on" data-act="object-ok">이의 내기</button><button class="btn" data-act="cancel">그만두기</button></div></div>`;
  return '';
}

// ── 지금 토론
function timeline(t) {
  const s = schedule(t.start), ph = phase(), c = [['prep', s.start, s.plus(s.grow, -1)], ['grow', s.grow, s.plus(s.nominate, -1)], ['nominate', s.nominate, s.plus(s.vote, -1)], ['vote', s.vote, s.end]];
  return `<div class="time">${c.map(([k, a, b]) => `<div class="${ph === k ? 'now' : ''}"><b>${PHASE[k][0]}${ph === k ? ' (지금)' : ''}</b>${ko(a)}~${ko(b)}</div>`).join('')}</div>`;
}
function pageTopic() {
  const t = T(), ro = rec !== -1, isAi = rec === -2;
  if (path.length && !at(t, path)) path = [];
  if (lib) return pageLib(t);
  if (path.length) return pageNode(t, ro);
  const ph = phase(), wait = ro ? '' : ph === 'before' ? `${ko(schedule(t.start).start)}에 시작합니다. 지금은 둘러보며 시험할 수 있습니다.` : PHASE[ph][1];
  const col = (s) => `<section class="side ${s === 'p' ? 'P' : 'C'}" aria-label="${who[s]}"><h2>${who[s]}</h2>${t[s].map((n, i) => `${stem}<button class="pill" data-go="${s}.${i}"><b>${esc(n.t)}</b><span>${count(n)}</span></button>`).join('')}</section>`;
  return `${isAi ? aiHead() : ro ? recordHead(t) : ''}<div class="K oval"><p>${isAi ? 'AI가 채운 초안' : ro ? '토론 기록' : '지금 토론하는 주제'}</p><h1>${esc(t.title)}</h1></div>${curve(21.5)}<div class="two">${col('p')}${col('c')}</div><div style="height:10px"></div>${curve(21.5, 1)}<div style="margin-top:-36px">${deepList(t, t.deep.map((_, i) => i), t.deep.length ? '사실과 논리를 모두 따져도 마지막에 남는 질문입니다.' : '아직 적지 않았습니다. 준비 기간에 양쪽이 함께 정합니다.')}</div>
  <section class="sec mid c"><h3 style="font-size:17px">양쪽이 함께 출발하는 전제</h3><p class="s" style="font-size:18px">${esc(t.common)}</p><p style="margin-top:18px"><button class="btn" data-act="lib">근거 자료 ${gather(t).length}개 모아 보기</button></p>${t.note ? `<p class="soft sm" style="margin-top:12px">${esc(t.note)}</p>` : ''}</section>
  ${isAi ? digBox(t, digNext(t), 1) + aiTail(t) : ro ? recordTail(t) : `<section class="sec mid"><h2 style="font-size:22px">두 달의 흐름</h2><p>${esc(wait)}</p>${timeline(t)}<p class="soft sm">두 달이 지나면 이 토론은 지워지지 않고 <a href="#records">토론 기록</a>으로 남습니다. 그리고 새 주제가 열립니다.</p></section>${ph === 'end' ? closeForm() : ''}`}`;
}
function pageNode(t, ro) {
  const n = at(t, path), q = path.length === 1 && path[0][0] === 'q', [lb, ck] = label(t, path), pol = polarity(t, path), noPol = path[0][0] === 'q';
  const up = [['K', '주제', t.title, '']]; for (let i = 1; i < path.length; i++) { const p = path.slice(0, i), [a, b] = label(t, p); up.push([b, a, at(t, p).t, String(i)]); }
  const vis = up.length > 4 && !open.trail ? [up[0], ['K', '', `사이의 ${up.length - 3}단계 보기`, 'more'], ...up.slice(-2)] : up;
  const names = q ? [n.na || '왼쪽 대답', n.nb || '오른쪽 대답'] : ['찬성 측', '반대 측'], help = (v) => (v > 0 ? '주제의 찬성을 돕습니다.' : '주제의 반대를 돕습니다.');
  const col = (s, i) => { const list = order(n[s].filter(shown), day()); return `<section class="side ${i ? 'C' : 'P'}" aria-label="${esc(names[i])}" ${tab === s ? '' : 'data-off'}><h2>${esc(names[i])}</h2><p class="note">${q ? '이렇게 답하는 까닭' : (i ? '틀렸다는 근거입니다. ' : '맞다는 근거입니다. ') + (noPol ? '' : help(i ? -pol : pol))}</p>${list.map((a, x) => argHTML(a, x, s, path)).join('') || `<p class="arg note">${i ? '이 문장에 대한 반론이 아직 없습니다.' : '이 문장을 받치는 근거가 아직 없습니다.'}</p>`}</section>`; };
  const waits = [...n.A, ...n.B].filter((a) => !shown(a)).length / 2;
  let ids = n.dq || [], far = false; for (let i = path.length - 1; i > 0 && !ids.length && !q; i--) { const u = at(t, path.slice(0, i)); ids = u.dq && u.dq.length ? u.dq : i === 1 && noPol ? [path[0][1]] : []; far = true; }
  const last = path.length > 1 ? at(t, path.slice(0, -1)) : null, pa = last && find(last, path[path.length - 1][0]);
  return `${rec === -2 ? aiHead() : ''}<div class="deep"><nav class="trail" aria-label="지금까지 내려온 길">${vis.map(([k, a, b, d], i) => `<div class="${k}"><button data-up="${d}"><b>${a}</b> <span class="s">${esc(cut(b, 46))}</span></button></div><div class="${(vis[i + 1] || [ck])[0]}">${stem}</div>`).join('')}</nav>
  <div class="${ck} oval"><p>${lb}</p><h1>${esc(n.t)}</h1></div>${prose(n.x, 'read') || (pa && pa.x ? `<div class="read"><p class="soft sm" style="font-family:inherit;font-size:15px">이 문장은 ‘${esc(pa.t)}’라는 근거의 ${path[path.length - 1][1] === 'p' ? '전제' : '논리'}입니다.</p>${pa.x.split('\n').map((v) => `<p>${esc(v)}</p>`).join('')}</div>` : '')}${q && (n.la || n.lb) ? `<div class="lose mid"><div class="P"><b>‘${esc(names[0])}’를 고르면 포기하는 것</b><p>${esc(n.la)}</p></div><div class="C"><b>‘${esc(names[1])}’를 고르면 포기하는 것</b><p>${esc(n.lb)}</p></div></div>` : ''}${curve(23.5)}
  <div class="tabs">${['A', 'B'].map((s, i) => `<button class="${i ? 'C' : 'P'}" data-tab="${s}" aria-pressed="${tab === s}">${esc(names[i])} ${n[s].filter(shown).length}</button>`).join('')}</div>
  <div class="two n"><div class="hint"><svg viewBox="0 0 120 20" width="110" height="18" aria-hidden="true"><path d="M12 14C40 3 80 3 108 14M20 5L11 14L23 17M100 5L109 14L97 17" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>서로에 대한 반론은<br>전제나 논리로 들어가 답니다</div>${col('A', 0)}${col('B', 1)}</div>
  ${rec === -2 && n.t ? digBox(t, [path]) : ro ? '' : writeBox(n, q, waits)}
  <section class="sec mid c"><h3 style="font-size:17px">${path.length > 1 ? '이 문장이 무너지면' : q ? '이 질문을 볼 때' : '이 주장이 무너지거나 서면'}</h3><p class="s" style="font-size:18px;text-wrap:balance">${path.length > 1 ? `바로 위의 근거 ‘${esc(pa.t)}’\u2060도 함께 흔들립니다.` : esc(n.back || (q ? '사실로 답이 정해지지 않습니다. 어느 대답을 고르는지에 따라 앞의 주장들이 다르게 보입니다.' : '아직 적지 않았습니다.'))}</p></section>
  ${ids.length ? deepList(t, ids, far ? '이 가지를 끝까지 따라가면 이 질문에 닿습니다.' : '사실과 논리를 모두 따져도 이 질문이 남습니다.') : ''}
  <div class="row mid" style="margin-top:30px"><button class="btn on" style="flex:1 1 200px" data-up="${path.length > 1 ? path.length - 1 : ''}">한 단계 위로</button><button class="btn" style="flex:1 1 200px" data-up="">${ro && rec >= 0 ? '기록의 첫 화면으로' : '첫 화면으로'}</button></div></div>`;
}
function writeBox(n, q, waits) {
  const w = waits ? `<p class="note">상대편의 확인을 기다리는 짝이 ${waits}개 있습니다. <a href="#todo">확인할 일 보기</a></p>` : '';
  const ph = phase(), late = (ph === 'nominate' || ph === 'vote' || ph === 'end') && path.length === 1;
  if (S.form.kind !== 'pair') return `<div class="mid">${late ? '<p class="note" style="margin-top:26px">마지막 2주에는 이 자리에 새 근거를 받지 않습니다. 전제나 논리로 들어가 반론에 답할 수 있습니다.</p>' : `<button class="dash" data-act="pair">근거를 짝으로 쓰기</button>`}${w}</div>`;
  const f = S.form, my = f.side, half = (s, mine) => { const k = s === 'A' ? 'a' : 'b'; return `<div class="side ${s === 'A' ? 'P' : 'C'}"><h2>${mine ? '내 쪽 근거' : '상대 쪽 근거'}: ${q ? esc(s === 'A' ? n.na : n.nb) : s === 'A' ? '이 문장이 맞다' : '이 문장이 틀렸다'}</h2><p class="soft sm">${mine ? '가장 자신 있는 까닭 하나만 씁니다.' : '상대편이 “내 말이 바로 그거야”라고 할 만큼 강하게 씁니다.'}</p>${field(k + 't', '핵심 문장', '', '왜냐하면…')}${field(k + 'x', '풀어 쓰기', '왜 그렇게 생각하는지 서너 문장으로 씁니다. 그 말을 믿지 않는 사람에게 말하듯 써 보세요.')}${field(k + 'p', '전제', '말없이 믿고 있는 것')}${field(k + 'l', '논리', '전제에서 왜 이 근거가 나오나요?', '그러므로…')}${field(k + 'f', '확인할 수 있는 사실', '없으면 비워 두세요.')}${pickOne(k + 's', '사실의 상태', STAT)}${field(k + 'src', '근거 자료의 이름', '자료가 더 있으면 공개된 뒤에 ‘자료 더하기’로 붙일 수 있습니다.')}${field(k + 'url', '원문 주소', 'https://로 시작하는 주소')}${field(k + 'no', '이 자료만으로 알 수 없는 것')}${photo(k + 'img')}</div>`; };
  return `<div class="panel"><h2>근거를 짝으로 쓰기</h2><p class="soft sm">한 사람이 양쪽 글을 하나씩 씁니다. 상대편의 다른 사람이 자기 쪽 글을 보고 “내 뜻이 맞다”고 하면 두 글이 함께 공개됩니다.</p><div class="two">${half('A', my === 'A')}${half('B', my === 'B')}</div>${errs()}<div class="row" style="margin-top:18px"><button class="btn on" data-act="pair-ok">짝으로 올리기</button><button class="btn" data-act="cancel">그만두기</button></div></div>`;
}

// ── 확인할 일
function tasks() {
  const r = S.role, out = [];
  every(S.topic, (a, p) => {
    if ((a.state === 'wait' || a.state === 'again') && a.steel && (side(a.eff) === r)) out.push(['confirm', a, p]);
    if (a.state === 'back' && a.steel && side(-a.eff) === r) out.push(['rewrite', a, p]);
    if (a.obj && ['open', 'late'].includes(a.obj.state) && side(a.eff) === r) out.push(['answer', a, p]);
  });
  return out;
}
const words = (a) => `<dl><dt>핵심</dt><dd>${esc(a.t)}</dd>${a.x ? `<dt>설명</dt><dd>${esc(a.x)}</dd>` : ''}<dt>전제</dt><dd>${esc(a.p.t)}</dd><dt>논리</dt><dd>${esc(a.l.t)}</dd>${a.f ? `<dt>사실</dt><dd>${esc(a.f)} <span class="tag K">${esc(a.st)}</span> ${esc(a.src)}</dd>` : ''}</dl>`;
function pageTodo() {
  const list = tasks(), S2 = (a) => (a.eff > 0 ? 'P' : 'C'), F = S.form;
  const one = ([k, a, p]) => {
    const on = F.id === a.id, w = `<p class="soft sm">붙는 자리: ${esc(at(S.topic, p).t)}</p>`;
    if (k === 'confirm') return `<div class="task ${S2(a)}"><h3>상대편이 쓴 우리 쪽 글입니다. 우리 뜻이 맞나요?</h3>${w}${words(a)}${on && F.kind === 'back' ? `${field('why', '무엇이 빠졌나요?', '돌려보내기는 한 번만 할 수 있습니다. 그동안 우리 쪽 글도 함께 늦어집니다.')}${errs()}<div class="row" style="margin-top:12px"><button class="btn on" data-act="back-ok">적어서 돌려보내기</button><button class="btn" data-act="cancel">그만두기</button></div>` : on && F.kind === 'direct' ? `${field('t', '핵심 문장')}${field('p', '전제')}${field('l', '논리')}${errs()}<div class="row" style="margin-top:12px"><button class="btn on" data-act="direct-ok">고친 글로 함께 공개</button><button class="btn" data-act="cancel">그만두기</button></div>` : `<div class="row"><button class="btn on" data-act="yes" data-id="${a.id}">내 뜻이 맞습니다</button>${a.state === 'again' ? `<button class="btn" data-act="direct" data-id="${a.id}">직접 고쳐서 공개</button>` : `<button class="btn" data-act="back" data-id="${a.id}">빠진 것을 적어 돌려보내기</button>`}<button class="lnk soft" data-act="late" data-id="${a.id}">7일이 지난 것으로 해 보기</button></div>`}</div>`;
    if (k === 'rewrite') return `<div class="task ${S2(a)}"><h3>상대편이 글을 한 번 돌려보냈습니다</h3>${w}<p style="margin-top:8px"><strong>빠졌다고 한 것</strong> ${esc(a.why)}</p>${on ? `${field('t', '핵심 문장')}${field('p', '전제')}${field('l', '논리')}${errs()}<div class="row" style="margin-top:12px"><button class="btn on" data-act="rewrite-ok">고쳐서 다시 보내기</button><button class="btn" data-act="cancel">그만두기</button></div>` : `${words(a)}<button class="btn on" data-act="rewrite" data-id="${a.id}">고치기</button>`}</div>`;
    const o = a.obj, ob = `<p style="margin-top:8px"><strong>이의</strong> ${esc(o.q)}</p><p class="s" style="font-size:17px">${esc(o.why)}</p>`;
    return `<div class="task ${S2(a)}"><h3>우리 쪽 근거에 이의가 들어왔습니다</h3>${w}${words(a)}${ob}<p class="soft sm">거둘 조건: ${esc(o.cond)}</p>${on ? `${field('ans', '답', '왜 고치지 않아도 되는지 적습니다. 이의와 나란히 공개되고, 판단은 읽는 사람이 합니다.')}${field('cond2', '무엇이 나오면 생각을 바꾸겠습니까?')}${errs()}<div class="row" style="margin-top:12px"><button class="btn on" data-act="reply-ok">답을 함께 공개</button><button class="btn" data-act="cancel">그만두기</button></div>` : `<div class="row" style="margin-top:12px"><button class="btn on" data-act="edit" data-id="${a.id}">맞는 말이니 고치기</button><button class="btn" data-act="reply" data-id="${a.id}">고치지 않고 답하기</button>${o.state === 'open' ? `<button class="lnk soft" data-act="ignore" data-id="${a.id}">7일 동안 답하지 않은 것으로 해 보기</button>` : ''}</div>`}</div>`;
  };
  return `<div class="mid page"><h1>확인할 일</h1><p class="lead">${S.role === 'r' ? '위의 ‘내 역할’에서 찬성이나 반대를 고르면 할 일이 나옵니다.' : list.length ? '아래 일을 마치면 양쪽의 글이 함께 움직입니다.' : '지금은 할 일이 없습니다.'}</p>${list.map(one).join('')}</div>`;
}

// ── 다음 주제
function pageNext() {
  const ph = phase(), s = schedule(S.topic.start), nom = ph === 'nominate', vot = ph === 'vote', F = S.form;
  return `<div class="mid page"><h1>다음 주제 정하기</h1><p class="lead">한 주제는 두 달 동안 이어집니다. 마지막 2주 가운데 첫 주에는 후보를 받고, 둘째 주에는 투표합니다.</p>${timeline(S.topic)}
  <p>${nom ? '지금은 <strong>후보를 받는 때</strong>입니다.' : vot ? '지금은 <strong>투표하는 때</strong>입니다. 한 사람이 한 표를 던집니다.' : `후보 접수는 ${ko(s.nominate)}, 투표는 ${ko(s.vote)}에 시작합니다.`} 투표는 무엇을 다룰지만 정합니다. 누가 맞는지는 투표하지 않습니다.</p>
  <h2>후보</h2>${S.cands.map((k) => `<div class="cand"><div><h3>${esc(k.t)}</h3><p class="P"><b>찬성</b> ${esc(k.p)}</p><p class="C"><b>반대</b> ${esc(k.c)}</p>${k.why ? `<p class="sm"><strong>${k.round}번째 토론, 달라진 점</strong> ${esc(k.why)}</p>` : ''}${k.sample ? '<p class="soft sm">형식을 보여 주는 예시 후보</p>' : ''}</div><button class="btn ${S.vote === k.id ? 'on' : ''}" data-act="vote" data-id="${k.id}" ${vot ? '' : 'disabled'} aria-pressed="${S.vote === k.id}">${S.vote === k.id ? '내가 고른 주제' : '이 주제에 한 표'}</button></div>`).join('')}
  ${nom ? (F.kind === 'nom' ? `<div class="panel"><h2>후보 내기</h2>${field('t', '한 문장으로 된 질문', '‘~해야 하는가?’처럼 끝맺고, 어느 한쪽을 편드는 단어를 넣지 않습니다.')}<div class="P">${field('p', '찬성 측의 가장 강한 근거')}</div><div class="C">${field('c', '반대 측의 가장 강한 근거')}</div>${field('src', '누구나 볼 수 있는 자료', '문서 이름이나 주소')}${errs()}<div class="row" style="margin-top:16px"><button class="btn on" data-act="nom-ok">후보로 내기</button><button class="btn" data-act="cancel">그만두기</button></div></div>` : '<button class="dash" data-act="nom">양쪽 근거와 함께 후보 내기</button>') : ''}
  <h2>표 한 장을 뽑아 정합니다</h2><p>가장 많은 표를 받은 주제가 늘 이기는 방식이 아닙니다. 모든 표를 한 줄로 늘어놓고, 마감한 뒤에 나온 공개 번호로 한 장을 뽑습니다. 표의 30%를 받은 주제는 뽑힐 가능성도 30%입니다.</p><ul><li>정말 원하는 주제에 던지는 것이 언제나 가장 좋습니다. 될 만한 쪽에 맞춰 줄 까닭이 없습니다.</li><li>표를 몰아도 확실히 이길 수 없습니다.</li><li>적은 표를 받은 주제가 뽑힐 수도 있습니다. 그래서 조건을 갖춘 후보만 올립니다.</li></ul>
  <details style="margin-top:14px"><summary class="lnk" style="cursor:pointer;display:flex;align-items:center">뽑는 방법을 직접 해 보기</summary><div class="panel" style="margin-top:6px"><p class="soft sm">표 수와 번호를 마음대로 넣어 보세요. 실제 투표에는 영향을 주지 않습니다.</p>${S.cands.map((k, i) => `<label class="f" for="d-${i}">${esc(k.t)}</label><input type="number" min="0" max="9999" id="d-${i}" value="${[30, 45, 15, 10][i] || 0}">`).join('')}<label class="f" for="d-n">공개 번호</label><input type="number" min="0" id="d-n" value="20270306"><button class="btn on" style="margin-top:16px" data-act="draw">한 장 뽑기</button><p id="drawn" style="margin-top:12px" aria-live="polite">${drawn ? esc(drawn) : ''}</p></div></details></div>`;
}

// ── 기록
const recordHead = (t) => `<p class="c soft" style="margin-bottom:14px">${esc(t.start.replace(/-/g, '. '))} ~ ${esc((t.closed || '').replace(/-/g, '. '))} · 끝난 토론이라 고칠 수 없습니다 · <a href="#records" data-act="leave">기록 목록</a></p>`;
function recordTail(t) {
  const c = t.close || {}; const li = (x) => `<ul>${(x || []).map((v) => `<li>${esc(v)}</li>`).join('')}</ul>`;
  return `<section class="sec mid page"><h2 style="margin-top:0">두 달 뒤에 남은 것</h2>${(c.agree || []).length ? `<h3 style="font-size:17px;margin-top:14px">양쪽이 함께 인정한 것</h3>${li(c.agree)}` : ''}${c.best ? `<h3 style="font-size:17px;margin-top:14px">상대편에게서 가장 답하기 어려웠던 말</h3><p class="P"><strong style="color:var(--k)">찬성 측이 꼽은 것</strong> ${esc(c.best.p)}</p><p class="C"><strong style="color:var(--k)">반대 측이 꼽은 것</strong> ${esc(c.best.c)}</p>` : ''}${c.fork ? `<h3 style="font-size:17px;margin-top:14px">끝까지 갈라진 질문</h3><p>${esc(c.fork)}</p>` : ''}${(c.left || []).length ? `<h3 style="font-size:17px;margin-top:14px">아직 모르는 것</h3>${li(c.left)}` : ''}</section>`;
}
function stats(t) { let n = 0, u = 0; const seen = new Set(); every(t, (a) => { const k = a.t + '|' + a.p.t; if (shown(a) && !seen.has(k)) { seen.add(k); n++; if (unanswered(a)) u++; } }); return `근거 ${n}개, 답하지 못한 반론이 남은 근거 ${u}개`; }
function pageRecords() {
  return `<div class="mid page"><h1>토론 기록</h1><p class="lead">두 달이 지난 토론은 지워지지 않습니다. 마지막 모습 그대로 여기에 남습니다. 끝난 주제도 다시 후보로 올릴 수 있고, 뽑히면 지난 가지를 이어받아 새로 시작합니다. 지난 기록은 그대로입니다.</p><div class="recs">${S.records.map((t, i) => `<div><button class="rec" data-rec="${i}"><b>${esc(t.title)}${t.round ? ` (${t.round}번째)` : ''}</b><span class="soft">${esc(t.start.replace(/-/g, '. '))} ~ ${esc((t.closed || '').replace(/-/g, '. '))} · ${stats(t)}</span>${t.note ? `<br><span class="soft sm">${esc(t.note)}</span>` : ''}</button>${S.form.kind === 'again' && +S.form.id === i ? `<div class="panel" style="margin:0 0 20px"><h2>다시 후보로 올리기</h2>${field('why', '지난번과 무엇이 달라졌나요?', '새 자료, 바뀐 법, 새로 나온 근거를 적습니다.')}${errs()}<div class="row" style="margin-top:14px"><button class="btn on" data-act="again-ok">후보로 올리기</button><button class="btn" data-act="cancel">그만두기</button></div></div>` : `<button class="lnk" style="margin:-10px 0 14px" data-act="again" data-id="${i}">다시 후보로 올리기</button>`}</div>`).join('')}</div></div>`;
}
const closeForm = () => `<section class="panel mid" style="max-width:800px"><h2>토론을 기록으로 옮기기</h2><p class="soft sm">양쪽이 한 문장씩 남기면 기록으로 옮기고 새 주제를 엽니다.</p><div class="P">${field('bp', '찬성 측: 반대 측의 말 가운데 가장 답하기 어려웠던 것')}</div><div class="C">${field('bc', '반대 측: 찬성 측의 말 가운데 가장 답하기 어려웠던 것')}</div>${field('ag', '양쪽이 함께 인정한 것')}${field('fk', '끝까지 갈라진 질문')}${field('lf', '아직 모르는 것')}${errs()}<button class="btn on" style="margin-top:16px" data-act="close-ok">기록으로 옮기고 새 주제 열기</button></section>`;

// ── AI로 다른 주제 채우기
const aiHead = () => `<p class="c soft" style="margin-bottom:14px">${{ off: '<b>AI가 웹 검색 없이 기억으로만 쓴 초안입니다.</b> 출처가 없으니 더 조심해서 읽어 주세요', nourl: '<b>출처 주소가 하나도 없는 AI 초안입니다.</b> 웹 검색을 하지 않았을 수 있습니다' }[S.ai && S.ai.how] || 'AI가 웹 검색으로 채운 초안입니다. 사람이 확인하지 않았습니다'} · <button class="lnk" style="font-weight:400" data-act="ai-leave">AI 화면으로</button></p>`;
const aiTail = (t) => `<section class="sec mid page"><h2 style="margin-top:0">AI가 찾지 못했다고 한 것</h2>${t.missing.length ? `<ul>${t.missing.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '<p>AI가 아무것도 적지 않았습니다. 빠진 것이 없다는 뜻은 아닙니다. “무엇을 찾지 못했어?”라고 다시 물어보세요.</p>'}<p class="soft sm" style="margin-top:14px">이 가지는 이 브라우저에만 있고 토론에는 올라가지 않습니다. 토론에 쓰려면 출처를 직접 열어 본 뒤 내 말로 다시 적어 주세요.</p></section>`;
// 가지의 자리를 글자로 적는다: p.0/a12.l 은 찬성 첫 주장 > 근거 a12의 논리
const addr = (p) => p.map((x) => x.join('.')).join('/'), unaddr = (v) => String(v).split('/').map((x, i) => { const [a, b] = x.split('.'); return i ? [a, b] : [a, +b]; });
const look = (t) => (v) => { try { const p = unaddr(v); if (!['p', 'c', 'q'].includes(p[0][0]) || p.slice(1).some((x) => x[1] !== 'p' && x[1] !== 'l')) return null; const n = at(t, p); return n ? { n, eff: polarity(t, p) } : null; } catch (e) { return null; } };
const spot = (t, p) => { const n = at(t, p), trail = []; for (let i = 1; i < p.length; i++) { const u = p.slice(0, i), a = find(at(t, u), p[i][0]); trail.push(`${label(t, u)[0]}: ${at(t, u).t}`, `그 근거: ${a.t}`); } if (p.length > 1) trail.push(`이 문장은 그 근거의 ${p[p.length - 1][1] === 'p' ? '전제' : '논리'}다`); return { at: addr(p), trail, t: n.t, q: p.length === 1 && p[0][0] === 'q' ? [n.na, n.nb] : null, A: n.A.map((a) => a.t), B: n.B.map((a) => a.t) }; };
const total = (t) => { let n = 0; every(t, () => n++); return n; };
// 다음에 팔 곳: 아직 얕은 주장을 양쪽에서 하나씩, 그다음 더 근본적인 질문, 그다음 아직 답이 없는 반론
function digNext(t) {
  const thin = (s) => roots(t, s).map((n, i) => ({ n, p: [[s, i]] })).filter((x) => !x.n.dug).sort((x, y) => x.n.A.length + x.n.B.length - y.n.A.length - y.n.B.length), P = thin('p'), C = thin('c');
  const cl = P.length && C.length ? [P[0], C[0]] : [...P, ...C].slice(0, 2); if (cl.length) return cl.map((x) => x.p);
  const q = thin('q').slice(0, 2); if (q.length) return q.map((x) => x.p);
  const bare = [], more = []; every(t, (a, p, n, k) => { const l = [...p, [a.id, 'l']]; if (!a.l.t || a.l.dug || a.l.A.length + a.l.B.length + a.p.B.length) return; (p.length > 1 && k === 'B' ? bare : more).push(l); });
  return [...bare, ...more].sort((x, y) => x.length - y.length).slice(0, 3);
}
function digBox(t, spots, all) {
  if (!spots.length) return ''; const ids = spots.map(addr).join(','), cl = [...t.p, ...t.c], dug = cl.filter((n) => n.dug).length;
  return `<section class="sec mid page" id="dig"><h2 style="margin-top:0">AI로 더 깊이 파기</h2><p>${all ? `지금 근거와 반론이 ${total(t)}개 있고, 주장 ${cl.length}개 가운데 ${dug}개를 깊게 팠습니다. ${dug < cl.length ? '한 번에 두 주장씩 팝니다.' : '이제 더 안쪽을 팝니다.'}` : '이 문장의 근거와 반론만 더 찾습니다.'}</p>
  ${all ? `<p style="margin-top:12px"><b>다음에 팔 곳</b></p><ul>${spots.map((p) => `<li>${esc(label(t, p)[0])}: ${esc(at(t, p).t)}</li>`).join('')}</ul>` : ''}
  <div class="row" style="margin-top:14px"><button class="btn on" data-act="dig-copy" data-id="${ids}">더 파는 글 복사하기</button></div>
  <details style="margin-top:6px"><summary class="lnk" style="cursor:pointer;padding-top:9px">글 미리 보기</summary><textarea id="dig-p" readonly aria-label="AI에게 줄 글" style="field-sizing:fixed;height:240px;border:1px solid #8a8a96;padding:12px 14px;font-family:'IBM Plex Sans KR',sans-serif;font-size:15px">${esc(digPrompt(t.title, spots.map((p) => spot(t, p))))}</textarea></details>
  <label class="f" for="dig-a">AI의 답<small>앞의 대화에 이어서 물어봐도 되고 새 대화에서 물어봐도 됩니다. 답을 모두 복사해 붙여 넣으세요.</small></label><textarea id="dig-a" rows="3" style="field-sizing:fixed;height:110px;border:1px solid #8a8a96;padding:12px 14px"></textarea><p class="err" id="dig-err" role="alert"></p><div class="row" style="margin-top:12px"><button class="btn on" data-act="dig-ok">가지에 붙이기</button></div></section>`;
}
function pageAi() {
  const pr = aiPrompt(S.aiq || '', S.aim || '', S.aik !== 'text');
  return `<div class="mid page"><h1>AI로 확인하기</h1><p class="lead">여기에 없는 주제를 AI에게 웹 검색으로 채우게 하는 방법입니다. 아래 글을 복사해 웹 검색이 되는 AI에 붙여 넣으세요.</p>
  <h2>이럴 때 쓰세요</h2><ul><li>지금 토론하지 않는 다른 주제를 생각해 보고 싶을 때</li><li>토론에 참여하기는커녕 생각하는 것도 귀찮은 날, 그래도 양쪽 말은 한번 보고 싶을 때</li></ul>
  <h2>1. 궁금한 주제를 적습니다</h2><label class="f" for="ai-q">주제<small>‘~해야 하는가?’처럼 물으면 좋습니다. 내 생각은 적지 마세요. AI가 내 편을 들기 쉬워집니다.</small></label><textarea id="ai-q" data-ai="aiq" rows="1" placeholder="예: 대학 등록금을 없애야 하는가?">${esc(S.aiq || '')}</textarea>
  <label class="f" for="ai-m">특히 궁금한 점<small>없으면 비워 두세요.</small></label><textarea id="ai-m" data-ai="aim" rows="1">${esc(S.aim || '')}</textarea>
  <label class="f" for="ai-k">받고 싶은 모양</label><select id="ai-k" data-ai="aik"><option value="tree">이 사이트의 가지로 보기</option><option value="text" ${S.aik === 'text' ? 'selected' : ''}>그냥 글로 읽기</option></select>
  <h2>2. 이 글을 복사해 AI에게 줍니다</h2><textarea id="prompt" readonly aria-label="AI에게 줄 글" style="field-sizing:fixed;height:320px;border:1px solid #8a8a96;padding:14px 16px;font-family:'IBM Plex Sans KR',sans-serif;font-size:15px;resize:vertical">${esc(pr)}</textarea><div class="row" style="margin-top:12px"><button class="btn on" data-act="ai-copy">글 복사하기</button></div>
  <section class="page" style="background:#f4f4f6;padding:16px 20px;margin-top:24px"><p><b>AI가 검색을 못 한다고 하면</b></p><ul><li><b>ChatGPT:</b> 입력 칸의 <b>+</b>에서 <b>웹 검색</b>을 고릅니다.</li><li><b>Claude:</b> 입력 칸의 <b>+</b>에서 <b>웹 검색</b>을 켭니다. 그 항목이 없으면 따로 켜지 않아도 됩니다.</li><li><b>다른 AI:</b> 입력 칸 근처에서 ‘웹’이나 ‘검색’ 단추를 찾아 켭니다.</li></ul><p>켠 뒤에는 <b>새 대화</b>에 글을 다시 붙여 넣으세요.</p></section>
  <div id="ai-paste" ${S.aik === 'text' ? 'hidden' : ''}><h2>3. AI의 답을 붙여 넣으면 가지로 펼쳐집니다</h2><label class="f" for="ai-a">AI의 답<small>처음부터 끝까지 모두 복사해 붙여 넣으세요. 이 브라우저에만 저장됩니다.</small></label><textarea id="ai-a" rows="3" style="field-sizing:fixed;height:120px;border:1px solid #8a8a96;padding:12px 14px"></textarea><p class="err" id="ai-err" role="alert"></p><div class="row" style="margin-top:12px"><button class="btn on" data-act="ai-open">가지로 펼치기</button></div>${S.ai ? `<p style="margin-top:22px"><b>지난번 가지</b></p><div class="row" style="margin-top:8px">${[S.ai, ...(S.aiOld || [])].map((x, i) => `<button class="btn" data-act="ai-last" data-id="${i}">${esc(cut(x.title, 26))} · ${total(x)}개</button>`).join('')}</div>` : ''}<h2>4. 원하는 만큼 더 깊게 팝니다</h2><p>처음 답은 넓게 펼치는 데 그칩니다. 한 번에 모두 시키면 답이 중간에 잘리기 때문입니다. 펼친 가지 아래의 <b>AI로 더 깊이 파기</b>에서 글을 복사해 AI에게 주고, 답을 붙이면 가지가 자랍니다. 되풀이할수록 깊어집니다. 궁금한 문장 하나만 골라 들어가서 파도 됩니다.</p></div>
  <h2>꼭 알아둘 점</h2>
  <h3 style="font-size:18px;margin-top:14px">웹에 보이는 것만 압니다</h3><ul><li>돈을 내거나 로그인해야 보이는 논문과 기사, 책, 종이 문서, 공개되지 않은 자료는 대부분 빠집니다.</li><li>긴 자료는 앞부분이나 요약만 읽고 답하기도 합니다. 깊은 내용은 잘려 있다고 생각하세요.</li><li>검색에 잘 걸리는 말이 많이 실립니다. 많이 나온다고 맞는 것은 아닙니다.</li></ul>
  <h3 style="font-size:18px;margin-top:18px">AI는 그럴듯하게 틀립니다</h3><ul><li>없는 출처나 숫자를 만들어 내기도 하고, 있는 출처의 뜻을 잘못 옮기기도 합니다. 틀릴 때도 말투는 자신 있습니다.</li><li>묻는 말에 따라 답이 달라집니다. 같은 주제를 거꾸로도 물어보세요.</li><li>무엇을 빠뜨렸는지 스스로 잘 모릅니다.</li></ul>
  <h3 style="font-size:18px;margin-top:18px">논리에도 한계가 있습니다</h3><ul><li>말이 매끄럽게 이어져도 전제가 틀리면 결론은 틀릴 수 있습니다.</li><li>찬성과 반대를 같은 수로 채우면 실제로는 한쪽 근거가 훨씬 강해도 반반처럼 보입니다.</li><li>무엇이 더 소중한지는 AI가 정해 줄 수 없습니다. 더 근본적인 질문은 스스로 답해야 합니다.</li></ul>
  <div class="K" style="background:var(--t);padding:16px 20px;margin-top:22px"><strong>적어도 이것만은 해 보세요.</strong><ol style="padding-left:22px;margin-top:6px"><li>출처를 세 개 골라 직접 열어 봅니다. 페이지가 없거나 내용이 다르면 나머지도 의심합니다.</li><li>내가 마음에 든 주장에 “가장 강한 반론은 뭐야?”라고 한 번 더 묻습니다.</li><li>AI의 답을 덮고, 어디서 갈라지는지 내 말로 한 문장 적어 봅니다.</li></ol></div></div>`;
}

// ── 규칙과 안내
const RULES = [
  ['한 사람이 글 두 개를 짝으로 씁니다', '하나는 내 쪽 근거, 하나는 상대 쪽 근거입니다. 두 글은 함께 공개됩니다.', '상대 글이 내 글의 입장권입니다. 대충 쓰면 돌아와서 내 글도 늦어집니다.'],
  ['상대편의 다른 사람이 “내 뜻이 맞다”고 확인합니다', '모자라면 빠진 점을 적어 한 번 돌려보낼 수 있습니다. 두 번째에는 맞다고 하거나 직접 고칩니다. 7일 동안 답이 없으면 ‘상대편 확인 전’ 표시를 달고 공개됩니다.', '좋은 글을 막으면 우리 쪽 글도 함께 막힙니다. 버텨도 얻는 것이 없습니다.'],
  ['출처는 사람이 직접 열어 보고 확인합니다', '쓴 사람은 원문 주소를 달거나 종이 문서의 사진을 붙입니다. 다른 사람이 직접 보고 ‘맞습니다’나 ‘다릅니다’를 남깁니다. 쓴 사람은 ‘확인됨’을 붙일 수 없습니다.', '‘아직 모름’이라고 써도 순서에서 밀리지 않습니다. 부풀릴 까닭이 없습니다.'],
  ['이의를 받으면 7일 안에 고치거나 답합니다', '고치면 이의는 끝나고 자리는 그대로입니다. 답하면 이의와 답이 나란히 남습니다. 둘 다 하지 않으면 ‘답하지 않은 이의’ 표시가 붙고 순서가 내려갑니다.', '누가 맞는지 심사하지 않습니다. 읽는 사람이 둘을 보고 스스로 판단합니다. 모른 척하는 것이 가장 손해입니다.'],
  ['이의 제기권은 한 주제에 세 장입니다', '내 이의로 글이 고쳐지면 한 장이 돌아옵니다. 같은 이의는 몇 명이 내도 하나로 셉니다.', '답할 시간인 7일 동안은 상대 글에 아무 표시도 붙지 않습니다. 흠집을 내려고 쓰기보다 정말 고칠 곳에 쓰는 편이 낫습니다.'],
  ['처음 온 이름은 이의 제기권이 한 장입니다', '한 주제를 끝까지 함께하면 다음 주제부터 세 장을 받습니다.', '새 이름을 많이 만들어도 이의를 쏟아내기 어렵습니다. 쓰던 이름을 지키는 편이 낫습니다.'],
  ['인기로 순서를 정하지 않습니다', '빈칸이 없고 반론과 이의에 답한 근거가 위로 갑니다. 조건이 같으면 날마다 순서가 바뀝니다. 추천 수는 없습니다.', '위로 가는 길은 답하는 것뿐입니다. 사람을 몰고 와도 순서는 그대로입니다.'],
  ['주제는 한 사람이 한 표, 표 한 장을 뽑아 정합니다', '후보를 내려면 양쪽의 가장 강한 근거와 공개된 자료를 함께 적습니다. 끝난 주제도 무엇이 달라졌는지 적으면 다시 후보가 될 수 있습니다.', '정말 원하는 주제에 던지는 것이 언제나 가장 좋습니다.'],
  ['운영자도 같은 규칙을 따릅니다', '규칙은 주제와 주제 사이에만 바꿉니다. 글을 지우면 지운 까닭을 남깁니다.', '도중에 규칙을 바꿔 한쪽을 도울 수 없습니다.']
];
const pageRules = () => `<div class="page"><div class="mid"><h1>이용자 규칙</h1><p class="lead">착한 마음을 부탁하는 대신, 이 사이트의 뜻대로 하는 것이 나에게도 이득이 되게 만들었습니다. 왼쪽은 규칙이고 오른쪽은 그렇게 하는 편이 나은 까닭입니다.</p></div>${RULES.map((r, i) => `<div class="rule"><b>${i + 1}</b><div><h3>${r[0]}</h3><p>${r[1]}</p></div><div class="why"><b>그래서</b>${r[2]}</div></div>`).join('')}
  <div class="mid"><h2>이 규칙으로도 막지 못하는 것</h2><ul><li>내 글이 읽히는 데 관심이 없고 망치기만 하려는 사람은 규칙으로 움직이기 어렵습니다. 여러 이름을 만드는 일도 완전히 막지는 못합니다.</li><li>반대편인 척하는 사람이 약한 글을 “내 뜻이 맞다”고 해 줄 수 있습니다. 그 글을 본 진짜 당사자가 고치거나 이의를 내야 바로잡힙니다.</li><li>심사가 없으므로 틀린 글이 곧바로 사라지지 않습니다. 대신 이의와 답이 옆에 남습니다.</li><li>한쪽 사람이 너무 적으면 확인이 멈춥니다. 이때는 새 근거보다 사람을 먼저 모읍니다.</li><li>짝으로 쓰는 일은 수고롭습니다. 쓰기 어려우면 출처를 맞춰 보거나 이의를 내는 것부터 할 수 있습니다.</li></ul>
  <h2>시험판에서 되는 것</h2><p>짝으로 쓰기, 상대편 확인, 원문 주소와 사진 붙이기, 출처 확인, 이의와 답, 후보와 투표, 기록으로 옮기기, 끝난 주제 다시 올리기를 이 브라우저 안에서 역할을 바꿔 가며 해 볼 수 있습니다. 여러 사람이 함께 쓰는 저장소, 로그인, 이름별 이력은 아직 없습니다.</p></div></div>`;
const pageAbout = () => `<div class="mid page"><h1>처음 오셨나요?</h1><p class="lead">이곳은 한 주제를 두 달 동안 찬성과 반대로 나누어 끝까지 따져 보는 곳입니다. 누가 이겼는지는 알려드리지 않습니다. 두 주장이 어디에서 갈라지는지를 보여드립니다.</p>
  <h2>읽는 법</h2><ol style="padding-left:22px"><li>주장 하나를 누르면 그 주장에 대한 찬성과 반대가 다시 나옵니다.</li><li>근거마다 설명과 전제, 논리, 근거 자료가 있습니다. 전제는 말없이 믿고 있는 것이고, 논리는 그 전제에서 근거가 나오는 까닭입니다.</li><li>전제나 논리를 누르면 그 문장이 새 주제가 되어 또 찬반으로 갈라집니다. 반론은 거기에 있습니다.</li><li>끝까지 내려가면 사실로는 답할 수 없는 더 근본적인 질문이 남습니다.</li></ol>
  <h2>출처에 붙는 표시</h2><table><tbody><tr><th>확인됨</th><td>자료를 올린 사람이 아닌 다른 사람이 원문이나 문서 사진을 직접 보고 맞다고 했습니다.</td></tr><tr><th>출처 확인 전</th><td>출처는 있지만 아직 다른 사람이 보지 않았습니다. 직접 열어 보세요.</td></tr><tr><th>다툼 있음</th><td>자료끼리 다르거나, 원문과 다르다고 한 사람이 있습니다.</td></tr><tr><th>아직 모름</th><td>확인할 자료를 찾지 못했습니다.</td></tr><tr><th>예측</th><td>아직 일어나지 않은 일입니다.</td></tr><tr><th>의견</th><td>누군가의 판단입니다.</td></tr></tbody></table>
  <h2>알아둘 점</h2><p>점검을 지난 주장도 틀릴 수 있습니다. 여기에는 ‘검증됨’이라는 표시가 없습니다. 아직 흠을 찾지 못했다는 뜻으로 읽어 주세요.</p>
  <h2>자세한 안내서</h2><p>목적과 작동 방식, 사실과 통계를 다루는 법, 논리의 오류, 이용자 규칙과 한계를 그림과 함께 담았습니다.</p><p style="margin-top:14px"><a class="btn on" href="guide.pdf" download="이용 안내서.pdf" data-act="pdf">안내서 내려받기 (PDF)</a></p></div>`;

// ── 그리기
const NAV = [['topic', '지금 토론'], ['next', '다음 주제'], ['records', '토론 기록'], ['rules', '이용자 규칙'], ['about', '안내'], ['todo', '확인할 일'], ['ai', 'AI로 확인하기']];
function draw_() {
  $('nav.top').innerHTML = NAV.map(([k, t]) => { const n = k === 'todo' ? tasks().length : 0; return `<a href="#${k}" ${view === k ? 'aria-current="page"' : ''}>${t}${n ? ' ' + n : ''}</a>`; }).join('');
  $('.trial .wrap').innerHTML = `<strong>시험판</strong><label>내 역할 <select id="role">${[['r', '읽기만'], ['p', '찬성 참여'], ['c', '반대 참여']].map(([v, t]) => `<option value="${v}" ${S.role === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label><label>단계 <select id="phase"><option value="">오늘 날짜대로</option>${Object.entries(PHASE).filter(([k]) => k !== 'before').map(([k, v]) => `<option value="${k}" ${S.phase === k ? 'selected' : ''}>${v[0]}</option>`).join('')}</select></label><button data-act="reset">${open.reset ? '정말 처음으로 되돌릴까요?' : '처음으로 되돌리기'}</button>`;
  $('#view').innerHTML = { topic: pageTopic, next: pageNext, records: () => (rec >= 0 ? pageTopic() : pageRecords()), rules: pageRules, about: pageAbout, todo: pageTodo, ai: () => (rec === -2 && S.ai ? pageTopic() : pageAi()) }[view]();
}
const top_ = () => scrollTo(0, 0), clear = () => { S.form = {}; };
function route() { const h = (location.hash || '#topic').slice(1), k = NAV.some((n) => n[0] === h) ? h : 'topic'; if (k !== view || k !== 'records') { if (k !== 'records') rec = -1; if (k !== view) { path = []; } } view = k; draw_(); }
const need = (o) => { const m = Object.entries(o).filter(([, v]) => !String(v || '').trim()).map(([k]) => k); if (m.length) { S.form.err = '아직 비어 있습니다: ' + m.join(', '); draw_(); $('.err')?.scrollIntoView({ block: 'center' }); } return !m.length; };
const twin = (a) => { let r = null; every(S.topic, (b) => { if (b.pair === a.pair && b !== a) r = b; }); return r; };
const publish = (a, mark) => { const b = twin(a); [a, b].forEach((x) => { if (x) { x.state = 'ok'; delete x.steel; } }); if (mark) a.mark.push(mark); };
const ACT = {
  fold: (id, e) => { open[id] = e.getAttribute('aria-expanded') !== 'true'; },
  cancel: clear,
  'ai-leave': () => { rec = -1; lib = false; path = []; top_(); },
  'ai-copy': async () => { const t = $('#prompt'); if (!(S.aiq || '').trim()) { say('먼저 주제를 적어 주세요.'); $('#ai-q').focus(); return true; } try { await navigator.clipboard.writeText(t.value); say('복사했습니다. 웹 검색이 되는 AI에 붙여 넣으세요.'); } catch (e) { t.focus(); t.select(); say('자동으로 복사하지 못했습니다. 글이 선택되어 있으니 직접 복사해 주세요.'); } return true; },
  'ai-open': () => { const r = aiRead($('#ai-a').value); if (r.err) { $('#ai-err').textContent = r.err; return true; } if (S.ai) S.aiOld = [S.ai, ...(S.aiOld || [])].slice(0, 6); S.ai = r.topic; if (r.part) { S.ai.note = 'AI의 답이 중간에 잘려 앞부분만 펼쳤습니다. 빠진 주장이 있을 수 있습니다.'; say('답이 중간에 잘려 있어 앞부분만 펼쳤습니다.'); } rec = -2; lib = false; path = []; open = {}; top_(); },
  'dig-copy': async (id) => { const v = digPrompt(S.ai.title, id.split(',').map((x) => spot(S.ai, unaddr(x)))); try { await navigator.clipboard.writeText(v); say('복사했습니다. AI에게 붙여 넣으세요.'); } catch (e) { const d = $('#dig details'), t = $('#dig-p'); d.open = true; t.focus(); t.select(); say('자동으로 복사하지 못했습니다. 글이 선택되어 있으니 직접 복사해 주세요.'); } return true; },
  'dig-ok': () => { const r = aiGraft($('#dig-a').value, look(S.ai)); if (r.err) { $('#dig-err').textContent = r.err; return true; } S.ai.missing = [...new Set([...r.missing, ...S.ai.missing])].slice(0, 40); if (r.urls && S.ai.how === 'nourl') S.ai.how = 'web'; say(`${r.add || r.all ? `근거 ${r.add}개와 반론 ${Math.max(0, r.all - r.add - r.same)}개를` : '설명을'} 붙였습니다.${r.part ? ' 답이 중간에 잘려 앞부분만 붙였습니다.' : ''}${path.length ? '' : ' 다음 글을 복사해 이어 갈 수 있습니다.'}`); if (!path.length) setTimeout(() => $('#dig')?.scrollIntoView({ block: 'start' }), 30); },
  'ai-last': (id) => { if (+id) { const l = [S.ai, ...S.aiOld], [x] = l.splice(+id, 1); S.ai = x; S.aiOld = l; } rec = -2; path = []; top_(); },
  leave: () => { rec = -1; path = []; },
  pair: () => { if (!me()) { say('먼저 위의 ‘내 역할’에서 찬성 참여나 반대 참여를 고르세요.'); $('#role').focus(); return true; } const v = path[0][0] === 'q' ? me() : me() * polarity(S.topic, path); S.form = { kind: 'pair', side: v > 0 ? 'A' : 'B' }; },
  'pair-ok': () => {
    const f = S.form; f.err = ''; if (!need({ '왼쪽 핵심 문장': f.at, '왼쪽 전제': f.ap, '왼쪽 논리': f.al, '오른쪽 핵심 문장': f.bt, '오른쪽 전제': f.bp, '오른쪽 논리': f.bl })) return true;
    for (const [k, n] of [['a', '왼쪽'], ['b', '오른쪽']]) { if (f[k + 'f'] && !f[k + 's']) { f.err = n + ' 사실의 상태를 골라 주세요.'; return; } if (f[k + 's'] === '출처 있음' && !(f[k + 'src'] && (web(f[k + 'url']) || pic(f[k + 'img'])))) { f.err = n + ' 원출처의 이름과, https://로 시작하는 주소나 문서 사진을 넣어 주세요.'; return; } }
    const n = at(S.topic, path), v = path[0][0] === 'q' ? 1 : polarity(S.topic, path), pair = 'x' + (++SEQ);
    const mk = (k, s) => ag({ t: f[k + 't'].trim(), x: (f[k + 'x'] || '').trim(), no: (f[k + 'no'] || '').trim(), p: nd({ t: f[k + 'p'].trim() }), l: nd({ t: f[k + 'l'].trim() }), f: (f[k + 'f'] || '').trim(), st: f[k + 'f'] ? (f[k + 's'] === '출처 있음' ? '출처 확인 전' : f[k + 's']) : '', src: (f[k + 'src'] || '').trim(), url: web((f[k + 'url'] || '').trim()), img: pic(f[k + 'img']), by: S.role, eff: s === 'A' ? v : -v, state: 'wait', pair, steel: s !== f.side });
    n.A.push(mk('a', 'A')); n.B.push(mk('b', 'B')); clear(); say('올렸습니다. 상대편이 자기 쪽 글을 확인하면 두 근거가 함께 공개됩니다.');
  },
  yes: (id) => { publish(locate(id).a); say('두 근거를 함께 공개했습니다.'); },
  late: (id) => { publish(locate(id).a, '상대편 확인 전'); say('7일 동안 답이 없어 ‘상대편 확인 전’ 표시로 공개했습니다.'); },
  back: (id) => { S.form = { kind: 'back', id }; },
  'back-ok': () => { if (!need({ '빠진 것': S.form.why })) return true; const { a } = locate(S.form.id); a.state = 'back'; a.why = S.form.why; const b = twin(a); if (b) b.state = 'back'; clear(); say('돌려보냈습니다. 쓴 사람이 고치면 다시 확인할 차례가 옵니다.'); },
  rewrite: (id) => { const { a } = locate(id); S.form = { kind: 'rewrite', id, t: a.t, p: a.p.t, l: a.l.t }; },
  'rewrite-ok': () => { const f = S.form; if (!need({ '핵심 문장': f.t, 전제: f.p, 논리: f.l })) return true; const { a } = locate(f.id); a.t = f.t; a.p.t = f.p; a.l.t = f.l; a.state = 'again'; const b = twin(a); if (b) b.state = 'again'; clear(); say('다시 보냈습니다.'); },
  direct: (id) => { const { a } = locate(id); S.form = { kind: 'direct', id, t: a.t, p: a.p.t, l: a.l.t }; },
  'direct-ok': () => { const f = S.form; if (!need({ '핵심 문장': f.t, 전제: f.p, 논리: f.l })) return true; const { a } = locate(f.id); a.t = f.t; a.p.t = f.p; a.l.t = f.l; publish(a, '당사자가 고침'); clear(); say('고친 글로 두 근거를 함께 공개했습니다.'); },
  seen: (id) => { opened.add(id); return true; },
  check: (id) => { if (!opened.has(id)) { say('먼저 원문이나 문서 사진을 열어 본 뒤에 눌러 주세요.'); return true; } const a = mat(id); a.ck = a.ck || { ok: [], no: [] }; a.ck.ok.push(S.role); a.st = a.ck.no.length ? '다툼 있음' : '확인됨'; say(a.st === '확인됨' ? '‘확인됨’을 붙였습니다.' : '확인을 남겼습니다. 다르다고 한 사람이 있어 ‘다툼 있음’으로 둡니다.'); },
  differ: (id) => { if (!opened.has(id)) { say('먼저 원문이나 문서 사진을 열어 본 뒤에 눌러 주세요.'); return true; } S.form = { kind: 'differ', id }; },
  'differ-ok': () => { if (!need({ '다른 곳': S.form.why })) return true; const a = mat(S.form.id); a.ck = a.ck || { ok: [], no: [] }; a.ck.no.push({ by: S.role, why: S.form.why }); a.st = '다툼 있음'; clear(); say('‘다툼 있음’으로 바꾸고 까닭을 함께 남겼습니다.'); },
  mat: (id) => { open[id] = true; S.form = { kind: 'mat', id }; },
  'mat-ok': () => { const f = S.form; f.err = ''; if (!need({ '자료의 이름': f.n, '자료가 말하는 것': f.q, '알 수 없는 것': f.no })) return true; const u = web((f.url || '').trim()), im = pic(f.img); if (!u && !im) { f.err = 'https://로 시작하는 주소나 문서 사진을 넣어 주세요.'; return; } const { a } = locate(f.id); (a.refs = a.refs || []).push({ n: f.n.trim(), url: u, img: im, q: f.q.trim(), no: f.no.trim(), st: '출처 확인 전', by: S.role }); clear(); say('자료를 붙였습니다. 다른 사람이 직접 보면 ‘확인됨’이 됩니다.'); },
  lib: () => { lib = true; path = []; top_(); }, 'lib-off': () => { lib = false; top_(); }, 'more-use': (id) => { open['u' + id] = true; },
  jump: (v) => { const [p, id] = v.split('|'); lib = false; path = unaddr(p); const n = at(T(), path), k = n.B.some((a) => a.id === id) ? 'B' : 'A'; tab = k; [...n.A, ...n.B].forEach((a) => { open[a.id] = a.id === id; }); setTimeout(() => $('#' + id)?.scrollIntoView({ block: 'start' }), 30); },
  unpic: (n) => { delete S.form[n]; },
  edit: (id) => { const { a, p } = locate(id); view = 'topic'; path = p; open[id] = true; S.form = { kind: 'edit', id, x: a.x || '', t: a.t, p: a.p.t, l: a.l.t, f: a.f, src: a.src, url: a.url || '', img: a.img || '' }; if (location.hash !== '#topic') history.replaceState(null, '', '#topic'); setTimeout(() => $('#' + id)?.scrollIntoView({ block: 'center' }), 30); },
  'edit-ok': () => {
    const f = S.form; f.err = ''; if (!need({ '핵심 문장': f.t, 전제: f.p, 논리: f.l })) return true; const { a } = locate(f.id), u = web((f.url || '').trim());
    if (f.url && !u) { f.err = '원문 주소는 https://로 시작해야 합니다.'; return; }
    if (a.f !== f.f || a.src !== f.src || (a.url || '') !== u || (a.img || '') !== (f.img || '')) { delete a.ck; a.by = S.role; opened.delete(a.id); a.st = !f.f ? '' : u || f.img ? '출처 확인 전' : '아직 모름'; }
    Object.assign(a, { t: f.t, x: f.x || '', f: f.f, src: f.src, url: u, img: pic(f.img) }); a.p.t = f.p; a.l.t = f.l; if (!a.mark.includes('스스로 고침')) a.mark.push('스스로 고침');
    let back = ''; if (a.obj && a.obj.state !== 'done') { S.ticket[a.obj.by]++; a.obj.state = 'done'; back = ' 이의를 낸 사람에게 제기권 한 장이 돌아갔습니다.'; } clear(); say('고친 글을 올렸습니다.' + back);
  },
  object: (id) => { const { a } = locate(id); if (a.obj && a.obj.state !== 'done') { say('시험판에서는 근거 하나에 이의를 하나만 달 수 있습니다.'); return true; } if (S.ticket[S.role] < 1) { say('이 주제에서 쓸 수 있는 이의 제기권을 모두 썼습니다.'); return true; } open[id] = true; S.form = { kind: 'object', id }; },
  'object-ok': () => { const f = S.form; if (!need({ '무엇이 문제인지': f.q, 까닭: f.why, '거둘 조건': f.cond })) return true; locate(f.id).a.obj = { q: f.q, why: f.why, cond: f.cond, by: S.role, state: 'open' }; S.ticket[S.role]--; clear(); say('이의를 냈습니다. 상대에게 답할 시간이 7일 있고, 그동안은 아무 표시도 붙지 않습니다.'); },
  reply: (id) => { S.form = { kind: 'reply', id }; },
  'reply-ok': () => { const f = S.form; if (!need({ 답: f.ans, '생각을 바꿀 조건': f.cond2 })) return true; const { a } = locate(f.id); Object.assign(a.obj, { ans: f.ans, cond2: f.cond2, state: 'both' }); clear(); say('이의와 답을 나란히 공개했습니다. 판단은 읽는 사람이 합니다.'); },
  ignore: (id) => { locate(id).a.obj.state = 'late'; say('7일이 지나 ‘답하지 않은 이의’ 표시가 붙고 순서가 내려갔습니다. 지금이라도 고치거나 답할 수 있습니다.'); },
  again: (i) => { if (phase() !== 'nominate') { say('후보를 받는 때(마지막 2주의 첫 주)에 다시 올릴 수 있습니다. 시험하려면 위의 ‘단계’를 바꾸세요.'); return true; } S.form = { kind: 'again', id: i }; },
  'again-ok': () => { const f = S.form; if (!need({ '달라진 점': f.why })) return true; const t = S.records[+f.id]; S.cands.push({ id: 'k' + (++SEQ), t: t.title, p: t.p[0].t, c: t.c[0].t, why: f.why, round: (t.round || 1) + 1, from: t.start + t.title }); clear(); say('다시 후보로 올렸습니다. ‘다음 주제’에서 볼 수 있습니다.'); },
  vote: (id) => { S.vote = S.vote === id ? '' : id; },
  nom: () => { S.form = { kind: 'nom' }; },
  'nom-ok': () => { const f = S.form; if (!need({ 질문: f.t, '찬성 측 근거': f.p, '반대 측 근거': f.c, 자료: f.src })) return true; S.cands.push({ id: 'k' + (++SEQ), t: f.t, p: f.p, c: f.c, src: f.src }); clear(); say('후보로 올렸습니다.'); },
  draw: () => { const b = S.cands.flatMap((k, i) => Array(Math.min(9999, Math.max(0, parseInt($('#d-' + i).value) || 0))).fill(k)), num = ($('#d-n').value || '0').replace(/\D/g, '') || '0', r = draw(b, num); drawn = r ? `표 ${b.length}장 가운데 ${r.at}번째 표가 뽑혔습니다: ${r.pick.t}` : '표를 한 장 이상 넣어 주세요.'; $('#drawn').textContent = drawn; return true; },
  'close-ok': () => {
    const f = S.form; if (!need({ '찬성 측의 말': f.bp, '반대 측의 말': f.bc, '함께 인정한 것': f.ag, '갈라진 질문': f.fk, '아직 모르는 것': f.lf })) return true;
    const s = schedule(S.topic.start), iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    S.records.unshift({ ...S.topic, closed: iso(s.end), close: { agree: [f.ag], best: { p: f.bp, c: f.bc }, fork: f.fk, left: [f.lf] } });
    const k = S.cands.find((x) => x.id === S.vote) || S.cands[0];
    S.topic = { title: k.t, start: iso(s.next), common: '아직 정하지 않았습니다. 준비 기간에 양쪽이 함께 정합니다.', note: S.vote ? '' : '시험판에서 표가 없어 첫 번째 후보로 열었습니다.', p: [nd({ t: k.p })], c: [nd({ t: k.c })], deep: [] };
    const old = k.from && S.records.find((r) => r.start + r.title === k.from);
    if (old) { const c = JSON.parse(JSON.stringify(old)); S.topic = { ...S.topic, common: c.common, p: c.p, c: c.c, deep: c.deep, round: k.round, note: `${k.round}번째 토론입니다. 지난 기록의 가지를 이어받았습니다. 달라진 점: ${k.why}` }; }
    S.cands = S.cands.filter((x) => x !== k); S.vote = ''; S.ticket = { p: 3, c: 3 }; S.phase = 'prep'; clear(); path = []; top_(); say('지난 토론을 기록으로 옮기고 새 주제를 열었습니다.');
  },
  reset: () => { if (!open.reset) { open.reset = true; return; } S = fresh(); open = {}; path = []; rec = -1; say('처음 상태로 되돌렸습니다.'); },
  pdf: async (id, el, ev) => { if (!window.claude?.use) return true; ev.preventDefault(); try { const d = await window.claude.use('downloads'); if (!d) { say('이 화면에서는 내려받을 수 없습니다.'); return true; } const b = await (await fetch('guide.pdf')).blob(); await d.save({ filename: '이용 안내서.pdf', data: b }); } catch (e) { say('내려받기를 마치지 못했습니다. 다시 눌러 주세요.'); } return true; }
};
document.addEventListener('click', async (ev) => {
  const e = ev.target.closest('button,a'); if (!e) return; const d = e.dataset;
  if (e.closest('header') && e.getAttribute('href') === (location.hash || '#topic')) { ev.preventDefault(); rec = -1; lib = false; path = []; clear(); draw_(); top_(); return; } // 같은 메뉴를 다시 누르면 그 메뉴의 첫 화면으로
  if (d.act) { const stay = await ACT[d.act](d.id, e, ev); if (d.act !== 'reset') delete open.reset; save(); if (!stay) draw_(); return; }
  if (d.go) { const [s, i] = d.go.split('.'); path = [[s, +i]]; } else if (d.in) { const [i, k] = d.in.split('.'); path = [...path, [i, k]]; } else if (d.up !== undefined) { if (d.up === 'more') { open.trail = true; return draw_(); } path = d.up ? path.slice(0, +d.up) : []; } else if (d.tab) { tab = d.tab; return draw_(); } else if (d.rec) { rec = +d.rec; path = []; } else return;
  lib = false; open.trail = false; tab = 'A'; clear(); draw_(); top_();
});
document.addEventListener('toggle', (ev) => { const id = ev.target.dataset && ev.target.dataset.seen; if (id && ev.target.open) opened.add(id); }, true);
// 사진은 줄여서 다시 그린다. 이때 찍은 곳 같은 숨은 정보도 사라진다.
async function takePhoto(file, n) { try { const b = await createImageBitmap(file), k = Math.min(1, 1100 / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height); S.form[n] = c.toDataURL('image/jpeg', 0.72); save(); draw_(); } catch (e) { say('이 사진은 읽을 수 없습니다. JPG나 PNG로 골라 주세요.'); } }
document.addEventListener('input', (ev) => { const k = ev.target.dataset.ai; if (k) { S[k] = ev.target.value; $('#prompt').value = aiPrompt(S.aiq || '', S.aim || '', S.aik !== 'text'); $('#ai-paste').hidden = S.aik === 'text'; save(); return; } const f = ev.target.dataset.f; if (f) { S.form[f] = ev.target.value; save(); } });
document.addEventListener('change', (ev) => { if (ev.target.dataset.pic) { if (ev.target.files[0]) takePhoto(ev.target.files[0], ev.target.dataset.pic); return; } if (ev.target.id === 'role') { S.role = ev.target.value; clear(); } else if (ev.target.id === 'phase') { S.phase = ev.target.value; clear(); } else return; save(); draw_(); });
addEventListener('hashchange', () => { clear(); lib = false; route(); top_(); });
route();
}
