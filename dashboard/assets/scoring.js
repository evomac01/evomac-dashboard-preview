(() => {
 const sb=()=>window.evomacSupabase, sessionSelect=document.getElementById('scoreSession'), rows=document.getElementById('scoreRows'), msg=document.getElementById('scoringMessage'), count=document.getElementById('scoreCount'), save=document.getElementById('saveScores');
 if(!rows)return;
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const say=(s,b=false)=>{msg.textContent=s;msg.classList.toggle('error-text',b)};
 const total=tr=>[...tr.querySelectorAll('.score-input')].reduce((n,x)=>n+(Number(x.value)||0),0);
 async function loadSessions(){
  if(!sb()){say('Koneksi database belum siap.',true);return}
  const {data,error}=await sb().from('training_sessions').select('id,title,session_date').order('session_date',{ascending:false});
  if(error){say('Gagal memuat sesi: '+error.message,true);return}
  sessionSelect.innerHTML='<option value="">Pilih sesi latihan…</option>'+(data||[]).map(s=>'<option value="'+s.id+'">'+esc(s.session_date)+' · '+esc(s.title)+'</option>').join('');
  say('Pilih sesi latihan untuk memasukkan skor.');
 }
 async function loadScores(){
  const sid=sessionSelect.value;if(!sid){rows.innerHTML='<tr><td colspan="8">Pilih sesi latihan untuk memuat atlet.</td></tr>';count.textContent='Pilih sesi latihan';return}
  say('Memuat atlet dan skor…');
  const [a,s]=await Promise.all([
   sb().from('athletes').select('id,athlete_code,full_name').eq('membership_status','active').order('full_name'),
   sb().from('arrow_scores').select('athlete_id,arrow_1,arrow_2,arrow_3,arrow_4,arrow_5,arrow_6,total_score').eq('session_id',sid)
  ]);
  if(a.error||s.error){say('Gagal memuat data: '+(a.error||s.error).message,true);return}
  const old=Object.fromEntries((s.data||[]).map(x=>[x.athlete_id,x]));
  rows.innerHTML=(a.data||[]).length?a.data.map(at=>{
   const x=old[at.id]||{},vals=[1,2,3,4,5,6].map(n=>x['arrow_'+n]??'');
   return '<tr data-athlete="'+at.id+'"><td class="score-name">'+esc(at.full_name)+'<small style="display:block;color:#969da1">'+esc(at.athlete_code||'')+'</small></td>'+vals.map((v,i)=>'<td><input class="score-input" type="number" min="0" max="10" step="1" inputmode="numeric" aria-label="Panah '+(i+1)+' '+esc(at.full_name)+'" value="'+v+'"></td>').join('')+'<td class="score-total">'+(x.total_score??'—')+'</td></tr>';
  }).join(''):'<tr><td colspan="8">Belum ada atlet aktif.</td></tr>';
  count.textContent=(a.data||[]).length+' atlet · '+(s.data||[]).length+' skor tersimpan';say('Isi nilai setiap anak panah (0–10).');
 }
 rows.addEventListener('input',e=>{if(e.target.classList.contains('score-input')){const tr=e.target.closest('tr');const v=Number(e.target.value);if(e.target.value!==''&&(v<0||v>10||!Number.isInteger(v)))e.target.setCustomValidity('Masukkan angka bulat 0 sampai 10.');else e.target.setCustomValidity('');tr.querySelector('.score-total').textContent=total(tr)+' / 60';}});
 sessionSelect.addEventListener('change',loadScores);
 save.addEventListener('click',async()=>{
  const sid=sessionSelect.value;if(!sid){say('Pilih sesi latihan terlebih dahulu.',true);return}
  const trs=[...rows.querySelectorAll('tr[data-athlete]')];if(!trs.length){say('Tidak ada atlet untuk dinilai.',true);return}
  const payload=[];
  for(const tr of trs){
   const inputs=[...tr.querySelectorAll('.score-input')];
   if(inputs.every(x=>x.value===''))continue;
   if(inputs.some(x=>x.value===''||!x.checkValidity()||Number(x.value)<0||Number(x.value)>10||!Number.isInteger(Number(x.value)))){say('Lengkapi enam nilai anak panah dengan angka bulat 0–10 untuk '+tr.querySelector('.score-name').innerText+'.',true);return}
   const obj={session_id:sid,athlete_id:tr.dataset.athlete};
   inputs.forEach((x,i)=>obj['arrow_'+(i+1)]=Number(x.value));payload.push(obj);
  }
  if(!payload.length){say('Belum ada skor yang diisi.',true);return}
  save.disabled=true;const {data:userData}=await sb().auth.getUser();payload.forEach(x=>x.recorded_by=userData?.user?.id||null);
  const {error}=await sb().from('arrow_scores').upsert(payload,{onConflict:'session_id,athlete_id'});save.disabled=false;
  if(error){say('Skor gagal disimpan: '+error.message,true);return}
  say('Berhasil menyimpan skor '+payload.length+' atlet.');await loadScores();
 });
 window.addEventListener('evomac-supabase-ready',loadSessions);if(sb())loadSessions();
})();