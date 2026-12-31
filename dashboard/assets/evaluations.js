(() => {
 const sb=()=>window.evomacSupabase;
 const athlete=document.getElementById('evaluationAthlete'),session=document.getElementById('evaluationSession'),form=document.getElementById('evaluationForm'),rows=document.getElementById('evaluationRows'),msg=document.getElementById('evaluationMessage');
 if(!form)return;
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const say=(t,b=false)=>{msg.textContent=t;msg.classList.toggle('error-text',b)};
 async function load(){
  if(!sb()){say('Koneksi database belum siap.',true);return}
  say('Memuat atlet dan sesi…');
  const [a,s]=await Promise.all([
   sb().from('athletes').select('id,full_name,athlete_code').order('full_name'),
   sb().from('training_sessions').select('id,title,session_date').order('session_date',{ascending:false})
  ]);
  if(a.error||s.error){say('Gagal memuat pilihan: '+(a.error||s.error).message,true);return}
  athlete.innerHTML='<option value="">Pilih atlet</option>'+(a.data||[]).map(x=>'<option value="'+x.id+'">'+esc(x.full_name)+' · '+esc(x.athlete_code||'')+'</option>').join('');
  session.innerHTML='<option value="">Evaluasi umum (tanpa sesi)</option>'+(s.data||[]).map(x=>'<option value="'+x.id+'">'+esc(x.session_date)+' · '+esc(x.title)+'</option>').join('');
  say('Pilih atlet, lalu isi evaluasi pelatih.');
  await loadHistory();
 }
 async function loadHistory(){
  const id=athlete.value;
  if(!id){rows.innerHTML='<tr><td colspan="4">Pilih atlet untuk melihat evaluasi.</td></tr>';return}
  const {data,error}=await sb().from('evaluations').select('id,technique,discipline,focus,recommendation,created_at').eq('athlete_id',id).order('created_at',{ascending:false});
  if(error){rows.innerHTML='<tr><td colspan="4">Riwayat belum dapat dimuat: '+esc(error.message)+'</td></tr>';return}
  rows.innerHTML=(data||[]).length?data.map(x=>'<tr><td>'+new Date(x.created_at).toLocaleDateString('id-ID')+'</td><td>'+esc(x.technique||'—')+'</td><td>'+esc(x.discipline||'—')+'</td><td>'+esc(x.focus||'—')+'<small style="display:block;color:#969da1">'+esc(x.recommendation||'')+'</small></td></tr>').join(''):'<tr><td colspan="4">Belum ada evaluasi untuk atlet ini.</td></tr>';
 }
 athlete.addEventListener('change',loadHistory);
 form.addEventListener('submit',async e=>{
  e.preventDefault();
  if(!athlete.value){say('Pilih atlet terlebih dahulu.',true);return}
  const {data:user,error:userError}=await sb().auth.getUser();
  if(userError||!user?.user){say('Sesi login tidak ditemukan. Silakan login ulang.',true);return}
  const val=n=>String(form.elements[n].value||'').trim()||null;
  const payload={athlete_id:athlete.value,session_id:session.value||null,coach_user_id:user.user.id,technique:val('technique'),discipline:val('discipline'),focus:val('focus'),recommendation:val('recommendation')};
  if(!payload.technique&&!payload.discipline&&!payload.focus&&!payload.recommendation){say('Isi minimal satu bagian evaluasi.',true);return}
  const btn=form.querySelector('[type=submit]');btn.disabled=true;
  const {error}=await sb().from('evaluations').insert(payload);btn.disabled=false;
  if(error){say('Evaluasi gagal disimpan: '+error.message,true);return}
  form.reset();say('Evaluasi pelatih berhasil disimpan.');await loadHistory();
 });
 document.querySelectorAll('.nav-link[data-section="evaluations"]').forEach(x=>x.addEventListener('click',load));
 window.addEventListener('evomac-supabase-ready',load);if(sb())load();
})();