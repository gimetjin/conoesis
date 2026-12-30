// 함께 쓰는 저장소(Supabase)와 주고받는 부분. 규칙은 서버(setup.sql)가 지키고, 여기서는 부르고 받아서 화면의 가지 모양으로 바꾼다.
const ON = !!(CONFIG.url && CONFIG.key);
const NET = {
  sb: null, user: null, data: null, me: null, raw: '', err: '',
  async start() {
    await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'supabase.js'; s.onload = ok; s.onerror = () => no(new Error('supabase.js를 읽지 못했습니다.')); document.head.append(s); });
    this.sb = window.supabase.createClient(CONFIG.url, CONFIG.key, { auth: { flowType: 'pkce' } });
    this.user = ((await this.sb.auth.getSession()).data.session || {}).user || null;
  },
  async call(fn, a) {
    let r; try { r = await this.sb.rpc(fn, { a: a || {} }); } catch (e) { throw new Error('저장소에 연결하지 못했습니다. 잠시 뒤에 다시 해 주세요.'); }
    if (r.error) throw new Error(r.error.code === 'P0001' ? r.error.message : /fetch|network/i.test(r.error.message || '') ? '저장소에 연결하지 못했습니다. 잠시 뒤에 다시 해 주세요.' : r.error.code === '42501' || r.status === 401 ? '로그인이 끝났습니다. 다시 로그인해 주세요.' : '저장하지 못했습니다. 잠시 뒤에 다시 해 주세요.');
    return r.data;
  },
  login(p) { return this.sb.auth.signInWithOAuth({ provider: p, options: { redirectTo: location.origin + location.pathname } }); },
  // 서버가 보낸 목록을 가지 모양으로 엮는다
  tree(d) {
    const E = (e) => (e > 0 ? 'p' : 'c'), ck = (r) => ({ ok: [...Array(r.p).fill('p'), ...Array(r.c).fill('c')], no: r.diff.map((why) => ({ by: 'x', why })), parts: r.parts }), role = this.me && this.me.side ? (this.me.side > 0 ? 'p' : 'c') : '', by = (m) => (m ? role || 'x' : 'x'), C = {}, A = {}, t = { id: d.id, title: d.title, common: d.common, start: d.start, closed: d.closed, note: d.note, round: d.round, close: d.close, terms: d.terms, agreed: d.agreed, bases: d.bases, p: [], c: [], deep: [] };
    d.claims.forEach((c) => { const n = nd({ id: 'c' + c.id, cid: c.id, t: c.t, x: c.x, na: c.na, nb: c.nb, la: c.la, lb: c.lb, diff: c.diff, nearId: c.near, state: c.state, hid: c.hid, mine: c.mine, by: by(c.mine), hist: c.hist, objs: c.objs.map((o) => ({ ...o, by: by(o.mine) })) }); C[c.id] = n; (c.deep ? t.deep : c.eff > 0 ? t.p : t.c).push(n); });
    [t.p, t.c].forEach((l) => l.forEach((n) => { const i = l.findIndex((x) => x.cid === n.nearId); if (i >= 0) n.near = i; }));
    d.args.forEach((a) => {
      const up = a.parent ? A[a.parent] && A[a.parent][a.part] : C[a.claim]; if (!up) return;
      A[a.id] = { id: 'a' + a.id, aid: a.id, t: a.t, x: a.x, p: nd({ t: a.p }), l: nd({ t: a.l }), f: a.f, st: a.f ? a.st : '', src: '', eff: a.eff, state: a.state, steel: a.steel, pair: a.pair, why: a.why, mark: a.marks, mine: a.mine, hid: a.hid, moved: a.moved, by: by(a.mine), refs: [], objs: a.objs.map((o) => ({ ...o, by: by(o.mine) })), hist: a.hist, ver: a.ver, pver: a.pver, wt: a.wt, sc: a.sc, pv: a.pv, fact: a.fact ? 'f' + a.fact : '', factv: a.factv, weak: a.weak, weak2: a.weak2, same: a.same ? 'a' + a.same : '', sameOk: a.same_ok, sameNo: a.same_no, stand: a.stand, swap: a.swap || undefined };
      up[a.s].push(A[a.id]);
    });
    d.refs.forEach((r) => {
      const a = A[r.arg]; if (!a) return; const m = { rid: r.id, n: r.n, k: r.k, d: r.d, url: r.url, photo: r.photo, o: r.o, w: r.w, q: r.q, no: r.no, pic: r.pic, hid: r.hid, by: by(r.mine), mine: r.mine, seen: r.seen, parted: r.parted, quotes: r.quotes, org: r.org, arc: r.arc, sp: r.sp, also: r.also, reff: r.eff, ck: ck(r), st: ckState(ck(r), '확인됨', '출처 확인 전') };
      if (r.main) { const { n, hid, by: b, mine, ...rest } = m; Object.assign(a, rest, { src: n, srcHid: hid, srcBy: b, srcMine: mine }); } else a.refs.push(m);
    });
    t.facts = (d.facts || []).map((f) => ({ id: 'f' + f.id, fid: f.id, d: f.d, kind: f.kind, t: f.t, who: f.who, lim: f.lim, also: f.also, refs: f.refs, mine: f.mine, hid: f.hid, seen: f.seen, by: by(f.mine), ck: ck(f), parted: f.parted, quotes: f.quotes, eff: f.eff, due: f.due, ver: f.ver, hist: f.hist, nall: f.nall, nspan: f.nspan, sp: f.sp, week: f.week, edits: f.edits, bare: f.bare }));
    return t;
  },
  take(d) { this.data = d; this.me = d.me; this.raw = JSON.stringify(d); return { topic: d.topic ? this.tree(d.topic) : null, role: d.me && d.me.side ? (d.me.side > 0 ? 'p' : 'c') : 'r', ticket: d.me && d.me.side ? { [d.me.side > 0 ? 'p' : 'c']: d.me.tickets } : {}, cands: d.cands, vote: d.vote, records: [...d.records, ...this.samples()] }; },
  // 누구나 둘러볼 수 있는 예시 둘. 저장소에 있지 않고 이 사이트의 파일에 들어 있어서 아무도 고칠 수 없다
  samples() { return this.ex || (this.ex = [{ ...enrich(firstTopic()), facts: seedFacts(), ex: '2026년 12월 30일 기준' }, { ...enrich(sampleRecord()), ex: '지어낸 토론' }]); },
  names: { google: 'Google', kakao: '카카오', github: 'GitHub' },
  bar() {
    const e = (v) => String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), out = '<button data-act="logout">로그아웃</button>';
    if (this.err) return `<span>${e(this.err)}</span><button data-act="retry">다시 연결하기</button>`;
    if (!this.data) return '<span>저장소에 연결하고 있습니다.</span>';
    if (!this.user) return `<strong>읽는 중</strong><span>글을 쓰려면 로그인합니다.</span>${CONFIG.logins.map((p) => `<button data-act="login" data-id="${p}" style="color:var(--ink);font-weight:600;text-decoration:underline;text-underline-offset:4px">${this.names[p] || p}로 로그인</button>`).join('')}`;
    if (!this.me) return `<label>별명 <input type="text" id="nick" maxlength="12" autocomplete="off" style="width:9em;min-height:44px"></label><button class="btn on" style="color:#fff;min-height:44px" data-act="join">이 별명으로 시작하기</button>${out}<span class="soft" style="flex-basis:100%">실명 대신 별명을 쓰세요. 시작하면 <a href="#about">안내</a>에 적힌 대로 내 정보를 다루는 데 동의하는 것으로 봅니다.</span>`;
    if (this.me.side) return `<strong>${this.me.side > 0 ? '찬성' : '반대'} 측 ${e(this.me.nick)}</strong><span>남은 이의 제기권 ${this.me.tickets}장</span>${out}`;
    return `<strong>${e(this.me.nick)}</strong>${this.data.topic ? `<span>이번 주제에서 어느 편으로 쓸까요? 한 번 고르면 바꿀 수 없습니다.</span><button class="btn" style="color:var(--p);border-color:var(--p);min-height:44px" data-act="side" data-id="p">찬성 측으로</button><button class="btn" style="color:var(--c);border-color:var(--c);min-height:44px" data-act="side" data-id="c">반대 측으로</button>` : ''}${out}`;
  }
};
