(() => {
 const sb=()=>window.evomacSupabase, msg=document.getElementById('parentPortalMessage'), cards=document.getElementById('parentAthleteCards'), rows=document.getElementById('parentPortalReports');
 if(!cards||!rows)return;
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const say=t=>{msg.textContent=t};
 async function load(){
  if(document.body.dataset.role!=='parent'){say('Portal ini khusus akun orang tua.');return}
  const client=sb();if(!client){say('Koneksi database belum siap.');return}
  say('Memuat data anak yang terhubung…');cards.innerHTML='';rows.innerHTML='<tr><td colspan="4">Memuat rapor…</td></tr>';
  const {data:userData,error:userError}=await client.auth.getUser();const user=userData?.user;
  if(userError||!user){say('Sesi login tidak dapat diverifikasi. Silakan login ulang.');return}
  // Read only the authenticated parent's own links. RLS must enforce parent_user_id = auth.uid().
  const {data:links,error:linkError}=await client.from('athlete_parents').select('athlete_id,relationship').eq('parent_user_id',user.id);
  if(linkError){say('Data hubungan belum dapat dimuat. Admin perlu memeriksa pengaturan akses orang tua.');rows.innerHTML='<tr><td colspan="4">Akses hubungan belum tersedia.</td></tr>';return}
  const ids=[...new Set((links||[]).map(x=>x.athlete_id).filter(Boolean))];
  if(!ids.length){say('Belum ada anak yang terhubung dengan akun ini. Hubungi Admin EVOMAC untuk menghubungkan akun Anda.');rows.innerHTML='<tr><td colspan="4">Belum ada rapor tersedia.</td></tr>';return}
  const [athletes,reports]=await Promise.all([
   client.from('athletes').select('id,full_name,athlete_code,training_group,level,membership_status').in('id',ids),
   client.from('athlete_reports').select('id,athlete_id,period_start,period_end,summary,published,created_at').in('athlete_id',ids).eq('published',true).order('created_at',{ascending:false})
  ]);
  if(athletes.error||reports.error){say('Data perkembangan belum dapat dimuat. Pastikan kebijakan keamanan database sudah aktif.');rows.innerHTML='<tr><td colspan="4">Data tidak tersedia.</td></tr>';return}
  const list=athletes.data||[], reportList=reports.data||[], names=new Map(list.map(a=>[a.id,a.full_name]));
  cards.innerHTML=list.length?list.map(a=>'<article class="parent-athlete-card"><p class="eyebrow orange">ATLET EVOMAC</p><h3>'+esc(a.full_name)+'</h3><p>ID Atlet: '+esc(a.athlete_code||'—')+'</p><p>Kelompok: '+esc(a.training_group||'—')+'</p><p>Level: <b>'+esc(a.level||'Belum ditetapkan')+'</b></p><p>Status: '+esc(a.membership_status||'—')+'</p></article>').join(''):'<p class="muted">Belum ada profil anak yang dapat ditampilkan.</p>';
  rows.innerHTML=reportList.length?reportList.map(r=>'<tr><td>'+esc(names.get(r.athlete_id)||'Atlet')+'</td><td>'+esc(r.period_start)+' s.d. '+esc(r.period_end)+'</td><td>'+esc(r.summary||'—')+'</td><td><button class="small-action" type="button" data-parent-report="'+esc(r.id)+'">Lihat Rapor</button></td></tr>').join(''):'<tr><td colspan="4">Belum ada rapor yang diterbitkan untuk anak Anda.</td></tr>';
  say(list.length+' anak terhubung · '+reportList.length+' rapor diterbitkan.');
 }
 rows.addEventListener('click',e=>{const id=e.target.dataset.parentReport;if(!id)return;const nav=document.querySelector('.nav-link[data-section=\"reports\"]');if(nav)nav.click();window.setTimeout(()=>{document.querySelector('[data-view-report=\"'+CSS.escape(id)+'\"]')?.click()},900);});
 document.getElementById('refreshParentPortal')?.addEventListener('click',load);
 window.addEventListener('evomac-supabase-ready',load);if(sb())load();
 document.querySelectorAll('.nav-link[data-section="parentPortal"]').forEach(x=>x.addEventListener('click',load));
})();