(() => {
 const sb=()=>window.evomacSupabase, body=document.getElementById('reportRows'), message=document.getElementById('reportMessage'), count=document.getElementById('reportCount'), refresh=document.getElementById('refreshReports');
 if(!body)return;
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const say=t=>message.textContent=t;
 const publishMsg=document.getElementById('reportPublishMessage');
 const archive=document.getElementById('reportArchiveRows');
 const athleteSelect=document.getElementById('reportAthlete');
 const form=document.getElementById('publishedReportForm');
 const composer=document.getElementById('reportComposer');
 let athleteList=[];
 const role=()=>document.body.dataset.role||'parent';
 async function load(){
  if(!sb()){say('Koneksi database belum siap.');return}
  say('Mengambil data kehadiran dan skor…');
  const [athletes,scores,attendance]=await Promise.all([
   sb().from('athletes').select('id,athlete_code,full_name,membership_status').order('full_name'),
   sb().from('arrow_scores').select('athlete_id,total_score'),
   sb().from('attendance').select('athlete_id,status')
  ]);
  const err=athletes.error||scores.error||attendance.error;
  if(err){say('Rapor belum dapat dimuat: '+err.message);body.innerHTML='<tr><td colspan="6">Periksa izin akses database.</td></tr>';return}
  athleteList=athletes.data||[];
  const scoreMap={},attMap={};
  (scores.data||[]).forEach(x=>{const z=scoreMap[x.athlete_id]||(scoreMap[x.athlete_id]={n:0,sum:0,max:0});z.n++;z.sum+=x.total_score;z.max=Math.max(z.max,x.total_score)});
  (attendance.data||[]).forEach(x=>{const z=attMap[x.athlete_id]||(attMap[x.athlete_id]={n:0,present:0});z.n++;if(x.status==='present')z.present++});
  body.innerHTML=athleteList.length?athleteList.map(a=>{
   const s=scoreMap[a.id]||{n:0,sum:0,max:0},h=attMap[a.id]||{n:0,present:0},pct=h.n?Math.round(h.present/h.n*100):null;
   return '<tr><td><b>'+esc(a.full_name)+'</b><small style="display:block;color:#969da1">'+esc(a.athlete_code||'')+' · '+esc(a.membership_status||'')+'</small></td><td>'+s.n+'</td><td>'+(s.n?(s.sum/s.n).toFixed(1)+' / 60':'—')+'</td><td>'+(s.n?s.max+' / 60':'—')+'</td><td>'+h.present+' / '+h.n+'</td><td>'+(pct===null?'—':pct+'%')+'</td></tr>';
  }).join(''):'<tr><td colspan="6">Belum ada data atlet.</td></tr>';
  count.textContent=athleteList.length+' atlet';say('Rapor diperbarui. Angka dihitung dari data kehadiran dan skor yang tersimpan.');
  if(athleteSelect)athleteSelect.innerHTML='<option value="">Pilih atlet</option>'+athleteList.map(a=>'<option value="'+a.id+'">'+esc(a.full_name)+' · '+esc(a.athlete_code||'')+'</option>').join('');
  if(composer)composer.hidden=role()==='parent';
  await loadArchive();
 }
 async function loadArchive(){
  if(!archive||!sb())return;
  const {data,error}=await sb().from('athlete_reports').select('id,athlete_id,period_start,period_end,summary,achievements,published,created_at').order('created_at',{ascending:false});
  if(error){archive.innerHTML='<tr><td colspan="5">Arsip rapor belum dapat dimuat: '+esc(error.message)+'</td></tr>';return}
  const names=new Map(athleteList.map(a=>[a.id,a.full_name]));
  archive.innerHTML=(data||[]).length?data.map(r=>'<tr><td>'+esc(names.get(r.athlete_id)||'Atlet')+'</td><td>'+esc(r.period_start)+' s.d. '+esc(r.period_end)+'</td><td>'+esc(r.summary||'—')+'</td><td>'+(r.published?'Diterbitkan':'Draft')+'</td><td>'+(role()!=='parent'?(r.published?'<button class="small-action" data-unpublish-report="'+r.id+'">Tarik kembali</button>':'<button class="small-action" data-publish-report="'+r.id+'">Terbitkan</button>'):'—')+'</td></tr>').join(''):'<tr><td colspan="5">Belum ada rapor yang dibuat.</td></tr>';
 }
 form?.addEventListener('submit',async e=>{
  e.preventDefault();
  if(role()==='parent'){publishMsg.textContent='Orang tua tidak dapat membuat rapor.';return}
  if(!athleteSelect.value){publishMsg.textContent='Pilih atlet terlebih dahulu.';return}
  const d=new FormData(form),start=d.get('period_start'),end=d.get('period_end');
  if(end<start){publishMsg.textContent='Tanggal akhir periode tidak boleh sebelum tanggal mulai.';return}
  const {data:user}=await sb().auth.getUser();
  const payload={athlete_id:athleteSelect.value,period_start:start,period_end:end,summary:String(d.get('summary')||'').trim()||null,achievements:String(d.get('achievements')||'').trim()||null,published:false,created_by:user?.user?.id||null};
  const btn=form.querySelector('[type=submit]');btn.disabled=true;
  const {error}=await sb().from('athlete_reports').insert(payload);btn.disabled=false;
  if(error){publishMsg.textContent='Gagal menyimpan draft: '+error.message;return}
  form.reset();publishMsg.textContent='Draft rapor berhasil disimpan.';await loadArchive();
 });
 archive?.addEventListener('click',async e=>{
  const publishId=e.target.dataset.publishReport,unpublishId=e.target.dataset.unpublishReport;
  const id=publishId||unpublishId;if(!id)return;
  const nextPublished=Boolean(publishId);
  const promptText=nextPublished?'Terbitkan rapor ini? Akun orang tua yang terhubung nantinya dapat membacanya.':'Tarik kembali rapor ini? Statusnya akan menjadi Draft dan tidak lagi tersedia bagi orang tua.';
  if(!confirm(promptText))return;
  const btn=e.target;btn.disabled=true;
  const {error}=await sb().from('athlete_reports').update({published:nextPublished}).eq('id',id);
  if(error){btn.disabled=false;if(publishMsg)publishMsg.textContent=(nextPublished?'Gagal menerbitkan rapor: ':'Gagal menarik kembali rapor: ')+error.message;return}
  if(publishMsg)publishMsg.textContent=nextPublished?'Rapor berhasil diterbitkan.':'Rapor berhasil ditarik kembali dan berstatus Draft.';await loadArchive();
 });
 refresh?.addEventListener('click',load);
 document.getElementById('reloadReportArchive')?.addEventListener('click',loadArchive);
 document.querySelectorAll('.nav-link[data-section="reports"]').forEach(x=>x.addEventListener('click',load));
 window.addEventListener('evomac-supabase-ready',load);if(sb())load();
})();