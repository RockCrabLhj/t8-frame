(function(){
const R=document.documentElement;
const KEYS=[
 ['배경',[['bg','바탕'],['surface-1','패널 1'],['surface-2','패널 2'],['surface-3','버튼·탭'],['surface-4','캐릭터 버튼']]],
 ['글자',[['ink','기본 글자'],['ink-2','보조 글자'],['soft','흐린 글자']]],
 ['포인트',[['accent','강조색'],['on-accent','강조 위 글자']]],
 ['프레임',[['plus','이득 (+)'],['punish','딱 (확정)'],['punish-ink','딱 글자']]],
 ['커맨드',[['btn-on','누른 버튼'],['btn-off','안 누른 버튼'],['dir-fill','방향키'],['dir-hold','꾹 누르기 안쪽']]]];
const BASE={bg:'#101317','surface-1':'#161a1f','surface-2':'#1d2229','surface-3':'#272d35','surface-4':'#323943',ink:'#ece8e1','ink-2':'#bdb8af',soft:'#8b9099',accent:'#ece8e1','on-accent':'#101317',plus:'#62c98b',punish:'#f0524f','punish-ink':'#f47a77','btn-on':'#c8262c','btn-off':'#d9d5ce','dir-fill':'#ece8e1','dir-hold':'#101317'};
const PRESETS=[
 ['기본',{}],
 ['옐로',{accent:'#e9b82b','on-accent':'#14110a'}],
 ['철권 레드',{accent:'#e8202f','on-accent':'#ffffff',bg:'#151314','surface-1':'#1e1b1c','surface-2':'#282425','surface-3':'#363132','surface-4':'#474041'}],
 ['블루',{accent:'#2fb8ff','on-accent':'#06121c',bg:'#0f1419','surface-1':'#161d24','surface-2':'#1e2730','surface-3':'#2a3642','surface-4':'#384756'}],
 ['퍼플',{accent:'#b07cff','on-accent':'#140a24',bg:'#141119','surface-1':'#1c1823','surface-2':'#25202e','surface-3':'#332c3f','surface-4':'#433a52'}],
 ['오렌지',{accent:'#ff8a1f','on-accent':'#1a0d00',bg:'#171513','surface-1':'#201d1a','surface-2':'#2a2622','surface-3':'#38332d','surface-4':'#4a433b'}],
 ['그린',{accent:'#3ee08f','on-accent':'#04160c',bg:'#121614','surface-1':'#1a1f1c','surface-2':'#222925','surface-3':'#2e3732','surface-4':'#3c4741'}],
 ['완전 블랙',{bg:'#000000','surface-1':'#0b0b0b','surface-2':'#141414','surface-3':'#222222','surface-4':'#333333'}],
 ['밝은 화면',{bg:'#f3f3f1','surface-1':'#ffffff','surface-2':'#e9e9e6','surface-3':'#dcdcd8','surface-4':'#cfcfca',ink:'#151515','ink-2':'#3a3a3a',soft:'#6a6a6a',accent:'#151515','on-accent':'#f3f3f1',plus:'#0f9a55',punish:'#d61f2c','punish-ink':'#c0121f','btn-off':'#bdbdbd','dir-fill':'#ffffff','dir-hold':'#151515'}]];
let cur={},panel=null;
const ready=f=>document.readyState==='loading'?document.addEventListener('DOMContentLoaded',f):f();
const st={get(){try{return JSON.parse(localStorage.getItem('t8pal')||'{}')}catch(e){return{}}},set(v){try{localStorage.setItem('t8pal',JSON.stringify(v))}catch(e){}}};
function rgba(h,a){const n=parseInt(h.slice(1),16);return `rgb(${n>>16&255} ${n>>8&255} ${n&255} / ${a})`}
function apply(){
 const v={...BASE,...cur};
 for(const k in v)R.style.setProperty('--'+k,v[k]);
 R.style.setProperty('--accent-wash',rgba(v.accent,.08));R.style.setProperty('--accent-tint',rgba(v.accent,.16));
 R.style.setProperty('--punish-wash',rgba(v.punish,.16));
 R.style.setProperty('--faint',v.soft);R.style.setProperty('--line',v['surface-2']);
 const light=parseInt(v.bg.slice(1,3),16)>128;
 R.style.setProperty('--stripe',light?'rgb(0 0 0 / .03)':'rgb(255 255 255 / .02)');
 R.style.setProperty('--faint',light?v.soft:'#6c717a');
 R.style.setProperty('--btn-on-edge',light?'#7a0c15':'#4d0b0e');R.style.setProperty('--btn-off-edge',light?'#888':'#4a4f57');R.style.setProperty('--accent-wash',rgba(v.accent,.06));R.style.setProperty('--accent-tint',rgba(v.accent,.12));
 st.set(cur);
 if(!panel)return;
 panel.querySelectorAll('input[type=color]').forEach(i=>i.value=v[i.dataset.k]);
}
cur=st.get();apply();
ready(()=>{
const css=document.createElement('style');css.textContent=`
#pal{position:fixed;left:0;right:0;bottom:0;z-index:60;max-height:46vh;overflow:auto;background:#111;color:#eee;border-top:3px solid var(--accent);padding:14px 16px calc(20px + env(safe-area-inset-bottom,0px));font:14px var(--font-body);box-shadow:0 -8px 30px rgb(0 0 0/.6)}
#pal[hidden]{display:none}
#pal .ph{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px}
#pal .ph b{font-size:16px}
#pal .x{all:unset;cursor:pointer;padding:6px 10px;font-size:20px;line-height:1}
#pal .pre{display:flex;gap:8px;overflow-x:auto;padding-bottom:8px;margin-bottom:6px}
#pal .pre button{flex:none;border:1px solid #333;background:#1c1c1c;color:#eee;border-radius:8px;padding:6px 10px 6px 6px;display:flex;gap:6px;align-items:center;cursor:pointer;font:inherit;font-size:13px}
#pal .pre i{display:inline-flex;width:30px;height:20px;border-radius:4px;overflow:hidden}
#pal .pre i span{flex:1}
#pal h4{margin:12px 0 6px;font-size:12px;color:#999;font-weight:700}
#pal .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px}
#pal label{display:flex;align-items:center;gap:8px;background:#1c1c1c;border-radius:8px;padding:5px 8px;font-size:13px;cursor:pointer}
#pal input[type=color]{width:34px;height:28px;border:0;padding:0;background:none;cursor:pointer;flex:none}
#pal .rs{all:unset;cursor:pointer;color:#999;font-size:12px;text-decoration:underline;margin-top:10px;display:inline-block}
#pal .tip{color:#999;font-size:12px;margin:8px 0 0}`;
document.head.appendChild(css);
panel=document.createElement('div');panel.id='pal';panel.hidden=true;
panel.innerHTML='<div class="ph"><b>색상 고르기</b><button class="x" aria-label="닫기">×</button></div><div class="pre"></div>'+
 KEYS.map(([g,ks])=>`<h4>${g}</h4><div class="grid">`+ks.map(([k,l])=>`<label><input type="color" data-k="${k}">${l}</label>`).join('')+'</div>').join('')+
 '<p class="tip">고른 색은 이 기기에 저장돼서 다음에 열어도 그대로예요.</p><button class="rs">기본 색으로 되돌리기</button>';
const pre=panel.querySelector('.pre');
PRESETS.forEach(([n,p])=>{const v={...BASE,...p};const b=document.createElement('button');
 b.innerHTML=`<i><span style="background:${v.bg}"></span><span style="background:${v['surface-4']}"></span><span style="background:${v.accent}"></span></i>${n}`;
 b.onclick=()=>{cur={...p};apply()};pre.appendChild(b)});
panel.addEventListener('input',e=>{const k=e.target.dataset&&e.target.dataset.k;if(k){cur[k]=e.target.value;apply()}});
const close=()=>{panel.hidden=true};panel.querySelector('.x').onclick=close;
document.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
document.querySelectorAll('.palbtn').forEach(b=>b.onclick=()=>{panel.hidden=!panel.hidden});
panel.querySelector('.rs').onclick=()=>{cur={};apply()};
document.body.append(panel);apply();
});

})();
