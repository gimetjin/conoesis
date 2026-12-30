// 여러 사람이 함께 쓰려면 아래 칸을 채운다. 방법은 '설치 안내.md'에 있다.
// url과 key가 비어 있으면 시험판으로 열리고, 쓴 글은 보는 사람의 브라우저에만 남는다.
const CONFIG = {
  url: '',            // Supabase 프로젝트 주소. 예: https://abcdefgh.supabase.co
  key: '',            // Supabase의 공개 키(sb_publishable_ 로 시작). 비밀 키(sb_secret_)는 절대 넣지 않는다.
  logins: ['google'], // 로그인 방법. 카카오도 켰다면 ['google', 'kakao']
  contact: ''         // 신고와 문의를 받을 이메일이나 주소. '안내' 화면에 보인다.
};
