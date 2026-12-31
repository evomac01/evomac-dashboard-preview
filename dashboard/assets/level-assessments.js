(() => {
 const sb=()=>window.evomacSupabase;
 const form=document.getElementById('levelAssessmentForm');
 if(!form)return;
 const athlete=document.getElementById('levelAssessmentAthlete');
 const rows=document.getElementById('levelAssessmentRows');
 const msg=document.getElementById('levelAssessmentMessage');
 const rec=document.getElementById('levelRecommendation');
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const say=(t,b=false)=>{msg.textContent=t;msg.classList.toggle('error-text',b)};
 const today=new Date();form.elements.assessed_at.value=[today.getFullYear(),String(today.getMonth()+1).padStart(2,'0'),String(today.getDate()).padStart(2,'0')].join('-');
 async function loadAthletes(){
  if(!sb())return;
  const {data,error}=await sb().from('athletes').select('id,full_name,athlete_code').order('full_name');
  if(error){say('Gagal memuat atlet: '+error.message,true);return}
  athlete.innerHTML='<option value="">Pilih atlet</option>'+(data||[]).map(a=>'<option value="'+a.id+'">'+esc(a.full_name)+' · '+esc(a.athlete_code||'')+'</option>').join('');
  say('Pilih atlet untuk mulai menilai.');
 }
 async function history(){
  const id=athlete.value;
  if(!id){rows.innerHTML='<tr><td colspan="7">Pilih atlet untuk melihat riwayat penilaian.</td></tr>';rec.innerHTML='<span class="notice-icon">i</span><div><b>Rekomendasi kenaikan level</b><p>Pilih atlet untuk melihat hasil penilaian dan rekomendasi.</p></div>';return}
  const {data,error}=await sb().from('athlete_level_assessments').select('assessed_at,technique_score,discipline_score,focus_score,consistency_score,safety_confirmed,notes').eq('athlete_id',id).order('assessed_at',{ascending:false}).order('created_at',{ascending:false});
  if(error){rows.innerHTML='<tr><td colspan="7">Riwayat gagal dimuat: '+esc(error.message)+'</td></tr>';say('Tidak dapat memuat riwayat penilaian.',true);return}
  const list=data||[];
  rows.innerHTML=list.length?list.map(x=>'<tr><td>'+new Date(x.assessed_at+'T00:00:00').toLocaleDateString('id-ID')+'</td><td>'+x.technique_score+'</td><td>'+x.discipline_score+'</td><td>'+x.focus_score+'</td><td>'+x.consistency_score+'</td><td>'+(x.safety_confirmed?'Dikuasai':'Belum')+'</td><td>'+esc(x.notes||'—')+'</td></tr>').join(''):'<tr><td colspan="7">Belum ada penilaian untuk atlet ini.</td></tr>';
  const dates=new Set(list.map(x=>x.assessed_at));
  const latestTwo=[...dates].sort((a,b)=>b.localeCompare(a)).slice(0,2);
  const qualifying=latestTwo.length===2&&latestTwo.every(d=>{const x=list.find(y=>y.assessed_at===d);return x&&[x.technique_score,x.discipline_score,x.focus_score,x.consistency_score].every(n=>n>=3)&&x.safety_confirmed});
  const safeLatest=list.length&&list[0].safety_confirmed;
  rec.innerHTML='<span class="notice-icon">i</span><div><b>'+(qualifying?'Memenuhi kriteria rekomendasi':'Belum memenuhi kriteria rekomendasi')+'</b><p>'+(qualifying?'Ditemukan dua tanggal penilaian berbeda; seluruh aspek pada keduanya minimal 3 dan keselamatan dikonfirmasi. Pelatih/admin dapat mempertimbangkan kenaikan level.':'Syarat rekomendasi: minimal dua tanggal penilaian berbeda, seluruh empat aspek minimal 3 pada kedua penilaian, dan keselamatan dikonfirmasi. '+(list.length<2?'Saat ini belum ada dua tanggal penilaian.':!safeLatest?'Penilaian terbaru belum mengonfirmasi keselamatan.':'Periksa nilai pada dua penilaian terakhir.') )+' Kenaikan level tetap dilakukan manual oleh pelatih/admin.</p></div>';
 }
 athlete.addEventListener('change',history);
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(!athlete.value){say('Pilih atlet terlebih dahulu.',true);return}
  const {data:user,error:userError}=await sb().auth.getUser();if(userError||!user?.user){say('Sesi login tidak ditemukan. Login ulang.',true);return}
  const p={athlete_id:athlete.value,coach_user_id:user.user.id,assessed_at:form.elements.assessed_at.value,technique_score:Number(form.elements.technique_score.value),discipline_score:Number(form.elements.discipline_score.value),focus_score:Number(form.elements.focus_score.value),consistency_score:Number(form.elements.consistency_score.value),safety_confirmed:form.elements.safety_confirmed.checked,notes:form.elements.notes.value.trim()||null};
  if(!p.assessed_at||![p.technique_score,p.discipline_score,p.focus_score,p.consistency_score].every(n=>n>=1&&n<=4)){say('Lengkapi tanggal dan semua nilai aspek.',true);return}
  const btn=form.querySelector('[type=submit]');btn.disabled=true;
  const {error}=await sb().from('athlete_level_assessments').insert(p);btn.disabled=false;
  if(error){say('Penilaian gagal disimpan: '+error.message,true);return}
  form.reset();form.elements.assessed_at.value=p.assessed_at;say('Penilaian level berhasil disimpan.');await history();
 });
 document.querySelectorAll('.nav-link[data-section="evaluations"]').forEach(x=>x.addEventListener('click',loadAthletes));
 window.addEventListener('evomac-supabase-ready',loadAthletes);if(sb())loadAthletes();
})();