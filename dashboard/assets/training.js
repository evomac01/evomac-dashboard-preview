(() => {
 const sb=()=>window.evomacSupabase, rows=document.getElementById('sessionRows'); if(!rows)return;
 const msg=document.getElementById('trainingMessage'), sessionDialog=document.getElementById('sessionDialog'), sessionForm=document.getElementById('sessionForm'), attendanceDialog=document.getElementById('attendanceDialog');
 let athletes=[], currentSession=null;
 const statusNames={present:'Hadir',permission:'Izin',sick:'Sakit',absent:'Tanpa keterangan'};
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const say=(t,bad=false)=>{msg.textContent=t;msg.classList.toggle('error-text',bad)};
 async function load(){
  if(!sb()){say('Koneksi database belum siap.',true);return}
  say('Memuat sesi latihan…');
  const {data,error}=await sb().from('training_sessions').select('id,session_date,start_time,end_time,title,location').order('session_date',{ascending:false});
  if(error){say('Gagal memuat sesi: '+error.message,true);return}
  rows.innerHTML=data.length?data.map(s=>'<tr><td>'+esc(s.session_date)+'</td><td><b>'+esc(s.title)+'</b></td><td>'+esc((s.start_time||'').slice(0,5))+(s.end_time?'–'+esc(s.end_time.slice(0,5)):'')+'</td><td>'+esc(s.location||'—')+'</td><td><button class="small-action" data-attendance="'+s.id+'">Buka Absensi</button></td></tr>').join(''):'<tr><td colspan="5">Belum ada sesi latihan.</td></tr>';
  document.getElementById('sessionCount').textContent=data.length+' sesi latihan';say('Data sesi tersinkron dari database.');
 }
 document.getElementById('addSessionButton').addEventListener('click',()=>{sessionForm.elements.session_date.value=new Date().toLocaleDateString('en-CA');sessionDialog.showModal()});
 document.getElementById('closeSession').addEventListener('click',()=>sessionDialog.close());
 document.getElementById('cancelSession').addEventListener('click',()=>sessionDialog.close());
 sessionForm.addEventListener('submit',async e=>{
  e.preventDefault();const d=new FormData(sessionForm);
  const payload={title:String(d.get('title')).trim(),session_date:d.get('session_date'),start_time:d.get('start_time')||null,end_time:d.get('end_time')||null,location:String(d.get('location')||'').trim()||null,notes:String(d.get('notes')||'').trim()||null};
  const btn=sessionForm.querySelector('[type=submit]');btn.disabled=true;
  const {error}=await sb().from('training_sessions').insert(payload);btn.disabled=false;
  if(error){say('Gagal menyimpan sesi: '+error.message,true);return}
  sessionDialog.close();sessionForm.reset();say('Sesi latihan berhasil dibuat.');await load();
 });
 async function openAttendance(id){
  const {data:s,error}=await sb().from('training_sessions').select('id,title,session_date').eq('id',id).single();
  if(error){say(error.message,true);return}currentSession=s;
  const a=await sb().from('athletes').select('id,athlete_code,full_name').eq('membership_status','active').order('full_name');
  if(a.error){say('Gagal memuat atlet: '+a.error.message,true);return}athletes=a.data||[];
  const old=await sb().from('attendance').select('athlete_id,status').eq('session_id',id);
  if(old.error){say('Gagal memuat absensi: '+old.error.message,true);return}
  const existing=Object.fromEntries((old.data||[]).map(x=>[x.athlete_id,x.status]));
  document.getElementById('attendanceTitle').textContent=s.title;document.getElementById('attendanceDate').textContent=s.session_date;
  document.getElementById('attendanceRows').innerHTML=athletes.length?athletes.map(a=>'<div class="attendance-row"><div><b>'+esc(a.full_name)+'</b><small>'+esc(a.athlete_code||'')+'</small></div><select data-athlete="'+a.id+'">'+Object.entries(statusNames).map(([k,v])=>'<option value="'+k+'" '+((existing[a.id]||'absent')===k?'selected':'')+'>'+v+'</option>').join('')+'</select></div>').join(''):'Belum ada atlet aktif.';
  attendanceDialog.showModal();
 }
 rows.addEventListener('click',e=>{const id=e.target.dataset.attendance;if(id)openAttendance(id)});
 document.getElementById('closeAttendance').addEventListener('click',()=>attendanceDialog.close());
 document.getElementById('saveAttendance').addEventListener('click',async()=>{
  if(!currentSession)return;const btn=document.getElementById('saveAttendance');btn.disabled=true;
  const payload=[...document.querySelectorAll('#attendanceRows select')].map(el=>({session_id:currentSession.id,athlete_id:el.dataset.athlete,status:el.value,recorded_by:null}));
  const {error}=await sb().from('attendance').upsert(payload,{onConflict:'session_id,athlete_id'});btn.disabled=false;
  if(error){say('Absensi gagal disimpan: '+error.message,true);return}
  attendanceDialog.close();say('Absensi berhasil disimpan untuk '+payload.length+' atlet.');await load();
 });
 window.addEventListener('evomac-supabase-ready',load);if(sb())load();
})();