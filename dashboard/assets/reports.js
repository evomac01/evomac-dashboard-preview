(() => {
 const sb=()=>window.evomacSupabase, body=document.getElementById('reportRows'), message=document.getElementById('reportMessage'), count=document.getElementById('reportCount'), refresh=document.getElementById('refreshReports');
 if(!body)return;
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const say=t=>message.textContent=t;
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
  const scoreMap={},attMap={};
  (scores.data||[]).forEach(x=>{const z=scoreMap[x.athlete_id]||(scoreMap[x.athlete_id]={n:0,sum:0,max:0});z.n++;z.sum+=x.total_score;z.max=Math.max(z.max,x.total_score)});
  (attendance.data||[]).forEach(x=>{const z=attMap[x.athlete_id]||(attMap[x.athlete_id]={n:0,present:0});z.n++;if(x.status==='present')z.present++});
  const list=athletes.data||[];
  body.innerHTML=list.length?list.map(a=>{
   const s=scoreMap[a.id]||{n:0,sum:0,max:0},h=attMap[a.id]||{n:0,present:0},pct=h.n?Math.round(h.present/h.n*100):null;
   return '<tr><td><b>'+esc(a.full_name)+'</b><small style="display:block;color:#969da1">'+esc(a.athlete_code||'')+' · '+esc(a.membership_status||'')+'</small></td><td>'+s.n+'</td><td>'+(s.n?(s.sum/s.n).toFixed(1)+' / 60':'—')+'</td><td>'+(s.n?s.max+' / 60':'—')+'</td><td>'+h.present+' / '+h.n+'</td><td>'+(pct===null?'—':pct+'%')+'</td></tr>';
  }).join(''):'<tr><td colspan="6">Belum ada data atlet.</td></tr>';
  count.textContent=list.length+' atlet';say('Rapor diperbarui. Angka dihitung dari data kehadiran dan skor yang tersimpan.');
 }
 refresh?.addEventListener('click',load);
 document.querySelectorAll('.nav-link[data-section="reports"]').forEach(x=>x.addEventListener('click',load));
 window.addEventListener('evomac-supabase-ready',load);if(sb())load();
})();