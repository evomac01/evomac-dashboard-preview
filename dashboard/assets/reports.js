(() => {
 const sb=()=>window.evomacSupabase, body=document.getElementById('reportRows'), message=document.getElementById('reportMessage'), count=document.getElementById('reportCount'), refresh=document.getElementById('refreshReports');
 if(!body)return;
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const say=t=>message.textContent=t;
 const publishMsg=document.getElementById('reportPublishMessage'),archive=document.getElementById('reportArchiveRows'),athleteSelect=document.getElementById('reportAthlete'),form=document.getElementById('publishedReportForm'),composer=document.getElementById('reportComposer');
 const detail=document.getElementById('reportDetailDialog');
 let athleteList=[],reportCache=[];
 let currentReportId=null,signatureDrawing=false,signatureDirty=false;
 const sigCanvas=document.getElementById('reportSignatureCanvas');
 const sigCtx=sigCanvas?.getContext('2d');
 function prepareSignatureCanvas(){
  if(!sigCanvas||!sigCtx)return;
  sigCtx.clearRect(0,0,sigCanvas.width,sigCanvas.height);
  sigCtx.strokeStyle='#171717';sigCtx.lineWidth=5;sigCtx.lineCap='round';sigCtx.lineJoin='round';
  signatureDirty=false;
 }
 function signaturePoint(e){
  const rect=sigCanvas.getBoundingClientRect();
  return {x:(e.clientX-rect.left)*sigCanvas.width/rect.width,y:(e.clientY-rect.top)*sigCanvas.height/rect.height};
 }
 if(sigCanvas&&sigCtx){
  prepareSignatureCanvas();
  sigCanvas.addEventListener('pointerdown',e=>{signatureDrawing=true;signatureDirty=true;sigCanvas.setPointerCapture(e.pointerId);const p=signaturePoint(e);sigCtx.beginPath();sigCtx.moveTo(p.x,p.y)});
  sigCanvas.addEventListener('pointermove',e=>{if(!signatureDrawing)return;const p=signaturePoint(e);sigCtx.lineTo(p.x,p.y);sigCtx.stroke()});
  ['pointerup','pointercancel','lostpointercapture'].forEach(ev=>sigCanvas.addEventListener(ev,()=>{signatureDrawing=false}));
 }
 document.getElementById('clearReportSignature')?.addEventListener('click',prepareSignatureCanvas);
 async function loadReportSignature(reportId){
  currentReportId=reportId;
  const status=document.getElementById('reportSignatureStatus'),input=document.getElementById('reportSignatureInput'),display=document.getElementById('reportSignatureDisplay');
  input.hidden=true;display.hidden=true;status.textContent='Memuat status tanda tangan…';
  const {data,error}=await sb().from('athlete_report_signatures').select('coach_name,signature_data,signed_at').eq('report_id',reportId).maybeSingle();
  if(error){status.textContent='Status tanda tangan belum dapat dimuat: '+error.message;return}
  if(data){
   status.textContent='Ditandatangani oleh '+data.coach_name+' pada '+new Date(data.signed_at).toLocaleString('id-ID');
   display.innerHTML='<img class="report-signature-image" src="'+data.signature_data+'" alt="Tanda tangan '+esc(data.coach_name)+'"><div><b>'+esc(data.coach_name)+'</b><small>Coach / Pelatih EVOMAC · '+esc(new Date(data.signed_at).toLocaleString('id-ID'))+'</small></div>';
   display.hidden=false;return;
  }
  status.textContent='Belum ditandatangani oleh pelatih.';
  if(role()==='coach'){prepareSignatureCanvas();input.hidden=false}
 }
 document.getElementById('saveReportSignature')?.addEventListener('click',async e=>{
  if(role()!=='coach'||!currentReportId)return;
  if(!signatureDirty){document.getElementById('reportSignatureStatus').textContent='Silakan bubuhkan tanda tangan terlebih dahulu.';return}
  const btn=e.currentTarget;btn.disabled=true;
  const {data:userData}=await sb().auth.getUser();
  const user=userData?.user;
  const {data:profile,error:profileError}=await sb().from('profiles').select('full_name').eq('id',user.id).single();
  if(profileError||!profile){btn.disabled=false;document.getElementById('reportSignatureStatus').textContent='Nama pelatih tidak dapat diverifikasi.';return}
  const payload={report_id:currentReportId,coach_user_id:user.id,coach_name:profile.full_name||user.email,signature_data:sigCanvas.toDataURL('image/png')};
  const {error}=await sb().from('athlete_report_signatures').insert(payload);
  btn.disabled=false;
  if(error){document.getElementById('reportSignatureStatus').textContent='Gagal menyimpan tanda tangan: '+error.message;return}
  await loadReportSignature(currentReportId);
 });

 const role=()=>document.body.dataset.role||'parent';
 async function load(){
  if(!sb()){say('Koneksi database belum siap.');return}
  say('Mengambil data kehadiran dan skor…');
  const [athletes,scores,attendance]=await Promise.all([
   sb().from('athletes').select('id,athlete_code,full_name,membership_status,school,training_group,level,birth_date').order('full_name'),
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
  reportCache=data||[];
  const names=new Map(athleteList.map(a=>[a.id,a.full_name]));
  archive.innerHTML=reportCache.length?reportCache.map(r=>'<tr><td>'+esc(names.get(r.athlete_id)||'Atlet')+'</td><td>'+esc(r.period_start)+' s.d. '+esc(r.period_end)+'</td><td>'+esc(r.summary||'—')+'</td><td>'+(r.published?'Diterbitkan':'Draft')+'</td><td><button class="small-action" data-view-report="'+r.id+'">Lihat Rapor</button> '+(role()!=='parent'?(r.published?'<button class="small-action" data-unpublish-report="'+r.id+'">Tarik kembali</button>':'<button class="small-action" data-publish-report="'+r.id+'">Terbitkan</button>'):'')+'</td></tr>').join(''):'<tr><td colspan="5">Belum ada rapor yang dibuat.</td></tr>';
 }
 async function openDetail(id){
  const r=reportCache.find(x=>x.id===id);if(!r)return;
  const a=athleteList.find(x=>x.id===r.athlete_id);
  document.getElementById('reportDetailTitle').textContent=a?.full_name||'Rapor Atlet';
  document.getElementById('reportDetailPeriod').textContent=r.period_start+' sampai '+r.period_end+' · '+(r.published?'Diterbitkan':'Draft');
  document.getElementById('reportDetailSummary').textContent=r.summary||'Belum ada ringkasan.';
  document.getElementById('reportDetailAchievements').textContent=r.achievements||'Belum ada pencapaian yang dicatat.';
  document.getElementById('reportDetailMetrics').innerHTML='<div class="profile-field"><small>ID Atlet</small><b>'+esc(a?.athlete_code||'—')+'</b></div><div class="profile-field"><small>Status rapor</small><b>'+(r.published?'Diterbitkan':'Draft')+'</b></div>';
  document.getElementById('reportScoreChart').textContent='Memuat skor…';
  document.getElementById('reportAttendanceHistory').textContent='Memuat kehadiran…';
  detail.showModal();
  const [scores,attendance,evaluations,levelAssessments]=await Promise.all([
   sb().from('arrow_scores').select('total_score,session_id,training_sessions(session_date,title)').eq('athlete_id',r.athlete_id).gte('training_sessions.session_date',r.period_start).lte('training_sessions.session_date',r.period_end).order('session_id'),
   sb().from('attendance').select('status,session_id,training_sessions(session_date,title)').eq('athlete_id',r.athlete_id).gte('training_sessions.session_date',r.period_start).lte('training_sessions.session_date',r.period_end),
   sb().from('evaluations').select('technique,discipline,focus,recommendation,created_at').eq('athlete_id',r.athlete_id).gte('created_at',r.period_start+'T00:00:00').lte('created_at',r.period_end+'T23:59:59').order('created_at',{ascending:false}),
   sb().from('athlete_level_assessments').select('assessed_at,technique_score,discipline_score,focus_score,consistency_score,safety_confirmed,notes').eq('athlete_id',r.athlete_id).gte('assessed_at',r.period_start).lte('assessed_at',r.period_end).order('assessed_at',{ascending:false})
  ]);
  const scoreRows=scores.data||[];
  if(scores.error){document.getElementById('reportScoreChart').textContent='Data skor tidak dapat dimuat: '+scores.error.message}
  else if(!scoreRows.length){document.getElementById('reportScoreChart').textContent='Belum ada data skor pada periode ini.'}
  else{
   const bars=scoreRows.map((x,i)=>{const day=x.training_sessions?.session_date||'Sesi '+(i+1),pct=Math.max(0,Math.min(100,Number(x.total_score)/60*100));return '<div class="report-bar-row"><span>'+esc(day)+'</span><div class="report-bar-track"><div class="report-bar-fill" style="width:'+pct+'%"></div></div><b>'+x.total_score+'/60</b></div>'}).join('');
   document.getElementById('reportScoreChart').innerHTML=bars;
  }
  const avgScore=scoreRows.length?scoreRows.reduce((sum,x)=>sum+Number(x.total_score||0),0)/scoreRows.length:null;
  const maxScore=scoreRows.length?Math.max(...scoreRows.map(x=>Number(x.total_score||0))):null;
  const attRows=attendance.data||[];
  const presentCount=attRows.filter(x=>x.status==='present').length;
  const attendancePct=attRows.length?Math.round(presentCount/attRows.length*100):null;
  document.getElementById('reportDetailMetrics').innerHTML=[
   ['ID Atlet',a?.athlete_code||'—'],['Kelompok latihan',a?.training_group||'—'],['Level panahan',a?.level||'—'],['Asal sekolah',a?.school||'—'],
   ['Sesi dinilai',String(scoreRows.length)],['Rata-rata skor',avgScore===null?'—':avgScore.toFixed(1)+' / 60'],
   ['Skor tertinggi',maxScore===null?'—':maxScore+' / 60'],['Kehadiran',attendancePct===null?'—':presentCount+'/'+attRows.length+' ('+attendancePct+'%)']
  ].map(([label,value])=>'<div class="profile-field"><small>'+esc(label)+'</small><b>'+esc(value)+'</b></div>').join('');
  const levelBox=document.getElementById('reportLevelProgress');
  const levelRows=levelAssessments.data||[];
  if(levelAssessments.error) levelBox.textContent='Penilaian level belum dapat dimuat: '+levelAssessments.error.message;
  else if(!levelRows.length) levelBox.textContent='Belum ada penilaian level pada periode rapor ini.';
  else {
   const aspects=[['Teknik','technique_score'],['Kedisiplinan','discipline_score'],['Fokus','focus_score'],['Konsistensi','consistency_score']];
   const avg=key=>levelRows.reduce((s,x)=>s+Number(x[key]||0),0)/levelRows.length;
   levelBox.innerHTML='<p><b>'+levelRows.length+' penilaian terstruktur</b> pada periode ini</p>'+aspects.map(([label,key])=>{const v=avg(key),pct=v/4*100;return '<div class="report-bar-row"><span>'+label+'</span><div class="report-bar-track"><div class="report-bar-fill" style="width:'+pct+'%"></div></div><b>'+v.toFixed(1)+'/4</b></div>'}).join('')+levelRows.map(x=>'<div class="history-row"><b>'+esc(new Date(x.assessed_at+'T00:00:00').toLocaleDateString('id-ID'))+'</b><small>Teknik '+x.technique_score+' · Disiplin '+x.discipline_score+' · Fokus '+x.focus_score+' · Konsistensi '+x.consistency_score+' · Keselamatan '+(x.safety_confirmed?'Dikuasai':'Belum')+'</small><p><small>'+esc(x.notes||'Tanpa catatan tambahan')+'</small></p></div>').join('');
  }
  await loadReportSignature(r.id);\n  const evalRows=evaluations.data||[];
  const evalBox=document.getElementById('reportDetailEvaluations');
  if(evaluations.error)evalBox.textContent='Evaluasi tidak dapat dimuat: '+evaluations.error.message;
  else evalBox.innerHTML=evalRows.length?evalRows.map(x=>'<div class="history-row"><b>'+esc(new Date(x.created_at).toLocaleDateString('id-ID'))+'</b><p><small><b>Teknik:</b> '+esc(x.technique||'—')+' · <b>Disiplin:</b> '+esc(x.discipline||'—')+'</small></p><p><small><b>Fokus:</b> '+esc(x.focus||'—')+'</small></p><p><small><b>Rekomendasi:</b> '+esc(x.recommendation||'—')+'</small></p></div>').join(''):'Belum ada evaluasi pelatih pada periode ini.';
  const labels={present:'Hadir',permission:'Izin',sick:'Sakit',absent:'Tanpa keterangan'};
  if(attendance.error)document.getElementById('reportAttendanceHistory').textContent='Data kehadiran tidak dapat dimuat: '+attendance.error.message;
  else{
   const present=attRows.filter(x=>x.status==='present').length;
   document.getElementById('reportAttendanceHistory').innerHTML='<p><b>'+present+' dari '+attRows.length+' sesi hadir</b>'+(attRows.length?' · '+Math.round(present/attRows.length*100)+'%':'')+'</p>'+(attRows.length?attRows.map(x=>'<div class="history-row"><b>'+esc(x.training_sessions?.session_date||'Tanggal tidak tersedia')+' · '+esc(x.training_sessions?.title||'Sesi latihan')+'</b><small>'+esc(labels[x.status]||x.status)+'</small></div>').join(''):'Belum ada catatan kehadiran pada periode ini.');
  }
 }
 form?.addEventListener('submit',async e=>{
  e.preventDefault();if(role()==='parent'){publishMsg.textContent='Orang tua tidak dapat membuat rapor.';return}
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
  const viewId=e.target.dataset.viewReport;
  if(viewId){await openDetail(viewId);return}
  const publishId=e.target.dataset.publishReport,unpublishId=e.target.dataset.unpublishReport,id=publishId||unpublishId;
  if(!id)return;
  const nextPublished=Boolean(publishId);
  if(!confirm(nextPublished?'Terbitkan rapor ini? Akun orang tua yang terhubung nantinya dapat membacanya.':'Tarik kembali rapor ini? Statusnya akan menjadi Draft dan tidak lagi tersedia bagi orang tua.'))return;
  const btn=e.target;btn.disabled=true;
  const {error}=await sb().from('athlete_reports').update({published:nextPublished}).eq('id',id);
  if(error){btn.disabled=false;if(publishMsg)publishMsg.textContent=(nextPublished?'Gagal menerbitkan rapor: ':'Gagal menarik kembali rapor: ')+error.message;return}
  if(publishMsg)publishMsg.textContent=nextPublished?'Rapor berhasil diterbitkan.':'Rapor berhasil ditarik kembali dan berstatus Draft.';await loadArchive();
 });
 document.getElementById('closeReportDetail')?.addEventListener('click',()=>detail.close());
 document.getElementById('printAthleteReport')?.addEventListener('click',()=>window.print());
 refresh?.addEventListener('click',load);document.getElementById('reloadReportArchive')?.addEventListener('click',loadArchive);
 document.querySelectorAll('.nav-link[data-section="reports"]').forEach(x=>x.addEventListener('click',load));
 window.addEventListener('evomac-supabase-ready',load);if(sb())load();
})();