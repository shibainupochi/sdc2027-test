'use strict';
const el = id => document.getElementById(id);
const form = el('form'), send = el('send'), edit = el('edit');
const storage = 'sdc2027-domestic-key';
let key, token, fee, payload;
function info(text) { el('status').textContent = text; }
function show(id) {
  for(const name of ['form','review','receipt']) el(name).hidden = name !== id;
  el('status').scrollIntoView({block:'center'});
  el(id).focus({preventScroll:true});
}
function details(id, data, cost) {
  const list = el(id);
  list.replaceChildren();
  function add(title, value) {
    const dt=document.createElement('dt'), dd=document.createElement('dd');
    dt.textContent=title; dd.textContent=value; list.append(dt,dd);
  }
  for(const label of form.querySelectorAll('label[for]')) {
    const input=el(label.htmlFor), value=data[input.name];
    const option=input.options && Array.from(input.options).find(o=>o.value===value);
    add(label.textContent,option ? option.textContent : value || '—');
  }
  add('参加費',cost.toLocaleString('ja-JP')+'円');
}
function receipt(data) {
  if(!/^SDC27-[A-F0-9]{16}$/.test(data.receipt)||![48000,60000].includes(data.fee)||!data.application) throw Error();
  details('copy',data.application,data.fee);
  el('number').textContent=data.receipt;
  el('date').textContent='受付日時（日本時間） '+data.submitted.slice(0,19).replace('T',' ');
  info('03　受付完了'); show('receipt');
}
async function request(path, options={}) {
  const result=await fetch(path,{cache:'no-store',signal:AbortSignal.timeout(30000),...options});
  const data=await result.json();
  if(!result.ok) throw Object.assign(Error(data.message),{status:result.status});
  return data;
}
async function start() {
  let previous='';
  try { previous=sessionStorage.getItem(storage)||''; } catch {}
  try {
    const data=await request('submit.php'+(previous?'?key='+encodeURIComponent(previous):''));
    if(data.saved) return receipt(data.saved);
    if(!data.open) return info('現在、受付を停止しています。');
    ({key,token,fee}=data);
    if(!token||!key||![48000,60000].includes(fee)) throw Error();
    try {sessionStorage.setItem(storage,key);} catch {}
    info('現在の参加費　'+fee.toLocaleString('ja-JP')+'円');
    form.hidden=false;
  } catch(e) {
    info(e.status===403?'セッションが切れました。送信済みの方は再申込前に事務局へご確認ください。未送信の方は新しいブラウザウィンドウからお試しください。':'受付状況を確認できません。ページを再読み込みしてください。送信後の場合は再申込前に事務局へご確認ください。');
  }
}
form.onsubmit=event=>{
  event.preventDefault();
  if(!token||!key) return;
  payload=Object.fromEntries(new FormData(form));
  for(const k of ['team','representative','contact']) {
    payload[k]=payload[k].trim();
    if(!payload[k]) {info('必須項目を入力してください。');el(k).focus();return;}
  }
  details('summary',payload,fee);info('02　内容確認');show('review');
};
edit.onclick=()=>{info('01　入力');show('form');};
send.onclick=async()=>{
  if(send.disabled) return;
  send.disabled=edit.disabled=true;info('送信しています…');
  try {
    receipt(await request('submit.php',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...payload,key,token,expectedFee:fee})}));
  } catch(e) {
    if(e.status===422) {
      info(e.message);edit.disabled=false;
    } else if(e.status===429) {
      info('30秒ほど待ってから再送してください。');
    } else if(e.status===409||e.status===403) {
      info('受付条件またはセッションが変わりました。再読み込みして受付状況をご確認ください。');return;
    } else {
      info('受付結果を確認できません。同じ申込を再送すると保存済みの控えを取得できます。');
      send.textContent='同じ申込を再送する';
    }
    send.disabled=false;
    el('status').scrollIntoView({block:'center'});
  }
};
el('print').onclick=()=>window.print();
el('again').onclick=()=>{try{sessionStorage.removeItem(storage);}catch{} location.reload();};
start();
