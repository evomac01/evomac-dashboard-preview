(() => {
 const sb=()=>window.evomacSupabase;
 const account=document.getElementById('parentAccountSelect');
 const athlete=document.getElementById('parentAthleteSelect');
 const rows=document.getElementById('parentLinkRows');
 const message=document.getElementById('parentLinkMessage');
 if(!rows)return;
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const say=(t,bad=false)=>{message.textContent=t;message.classList.toggle('error-text',bad)};
 let parents=[],athletes=[],links=[];
 async function load(){
  if(!sb()){say('Koneksi database belum siap.',true);return}
  if(document.body.dataset.role!=='admin'){say('Halaman ini hanya untuk Admin.',true);return}
  say('Memuat akun dan data atlet…');
  const [p,a,l]=await Promise.all([
   sb().from('profiles').select('id,full_name,email,role').eq('role','parent').order('full_name'),
   sb().from('athletes').select('id,full_name,athlete_code').order('full_name'),
   sb().from('athlete_parents').select('athlete_id,parent_user_id,relationship')
  ]);
  const err=p.error||a.error||l.error;
  if(err){say('Data belum dapat dimuat: '+err.message,true);rows.innerHTML='<tr><td colspan="5">Periksa migrasi dan izin database.</td></tr>';return}
  parents=p.data||[];athletes=a.data||[];links=l.data||[];
  account.innerHTML='<option value="">Pilih akun orang tua</option>'+parents.map(x=>'<option value="'+x.id+'">'+esc(x.full_name||'Tanpa nama')+' — '+esc(x.email||'Email belum tersinkron')+'</option>').join('');
  athlete.innerHTML='<option value="">Pilih anak / atlet</option>'+athletes.map(x=>'<option value="'+x.id+'">'+esc(x.full_name)+' ('+esc(x.athlete_code||'tanpa ID')+')</option>').join('');
  const pm=new Map(parents.map(x=>[x.id,x])),am=new Map(athletes.map(x=>[x.id,x]));
  rows.innerHTML=links.length?links.map(x=>{const p=pm.get(x.parent_user_id),a=am.get(x.athlete_id);return '<tr><td>'+esc(p?.full_name||'Akun tidak ditemukan')+'</td><td>'+esc(p?.email||'—')+'</td><td>'+esc(a?.full_name||'Atlet tidak ditemukan')+'</td><td>'+esc(x.relationship||'Orang tua/wali')+'</td><td><button class="small-action" data-unlink-parent="'+x.parent_user_id+'" data-unlink-athlete="'+x.athlete_id+'">Lepas hubungan</button></td></tr>'}).join(''):'<tr><td colspan="5">Belum ada akun orang tua yang dihubungkan.</td></tr>';
  say(parents.length+' akun orang tua dan '+athletes.length+' atlet tersedia.');
 }
 document.getElementById('linkParentAthlete')?.addEventListener('click',async()=>{
  const parent_user_id=account.value,athlete_id=athlete.value;
  if(!parent_user_id||!athlete_id){say('Pilih akun orang tua dan atlet terlebih dahulu.',true);return}
  const btn=document.getElementById('linkParentAthlete');btn.disabled=true;
  const {error}=await sb().from('athlete_parents').upsert({parent_user_id,athlete_id,relationship:'Orang tua/wali'},{onConflict:'athlete_id,parent_user_id'});
  btn.disabled=false;
  if(error){say('Gagal menghubungkan: '+error.message,true);return}
  say('Akun orang tua berhasil dihubungkan dengan atlet.');await load();
 });
 rows.addEventListener('click',async e=>{
  const p=e.target.dataset.unlinkParent,a=e.target.dataset.unlinkAthlete;if(!p||!a)return;
  if(!confirm('Lepaskan hubungan akun orang tua dengan atlet ini?'))return;
  const {error}=await sb().from('athlete_parents').delete().eq('parent_user_id',p).eq('athlete_id',a);
  if(error){say('Gagal melepas hubungan: '+error.message,true);return}
  say('Hubungan berhasil dilepas.');await load();
 });
 document.getElementById('reloadParentLinks')?.addEventListener('click',load);
 document.querySelectorAll('.nav-link[data-section="coaches"]').forEach(x=>x.addEventListener('click',load));
 window.addEventListener('evomac-supabase-ready',load);if(sb())load();
})();