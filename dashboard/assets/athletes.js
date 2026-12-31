(() => {
  const clientReady = () => window.evomacSupabase;
  const rows = document.getElementById('athleteRows');
  if (!rows) return;
  const msg = document.getElementById('athleteMessage');
  const search = document.getElementById('athleteSearch');
  const status = document.getElementById('athleteStatus');
  let all = [];
  const label = {active:'Aktif',leave:'Cuti',inactive:'Nonaktif',alumni:'Alumni'};
  function say(t, bad=false){msg.textContent=t;msg.classList.toggle('error-text',bad);}
  function render(){
    const q=(search.value||'').toLowerCase(), st=status.value;
    const list=all.filter(a=>(st==='all'||(a.membership_status|| (a.is_active?'active':'inactive'))===st)&&((a.full_name||'').toLowerCase().includes(q)||(a.athlete_code||'').toLowerCase().includes(q)));
    document.getElementById('athleteCount').textContent=list.length+' atlet ditemukan';
    rows.innerHTML=list.length?list.map(a=>{const s=a.membership_status||(a.is_active?'active':'inactive');return '<tr><td>'+esc(a.athlete_code||'—')+'</td><td><b>'+esc(a.full_name)+'</b></td><td>'+esc(a.level||'—')+'</td><td><span class="status-pill '+s+'">'+(label[s]||s)+'</span></td><td><button class="small-action" data-edit="'+a.id+'">Ubah</button> <button class="small-action" data-status="'+a.id+'">Ubah status</button></td></tr>'}).join(''):'<tr><td colspan="5">Belum ada atlet yang cocok.</td></tr>';
  }
  function esc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  async function load(){
    const sb=clientReady(); if(!sb){say('Koneksi database belum siap. Muat ulang halaman.',true);return;}
    say('Mengambil data atlet…');
    const {data,error}=await sb.from('athletes').select('id,athlete_code,full_name,birth_date,gender,school,level,is_active,membership_status,guardian_name,guardian_phone,joined_at,training_group').order('full_name');
    if(error){say('Data belum dapat dimuat: '+error.message,true);rows.innerHTML='<tr><td colspan="5">Periksa koneksi dan izin database.</td></tr>';return;}
    all=data||[];say('Data tersinkron dari database.');render();
  }
  document.getElementById('addAthleteButton').addEventListener('click',async()=>{
    const name=prompt('Nama lengkap atlet:');if(!name||!name.trim())return;
    const birth=prompt('Tanggal lahir (YYYY-MM-DD), boleh dikosongkan:')||null;
    const genderInput=prompt('Jenis kelamin: L (Laki-laki) atau P (Perempuan), boleh dikosongkan:')||null;
    const school=prompt('Asal sekolah, boleh dikosongkan:')||null;
    const guardian=prompt('Nama orang tua/wali, boleh dikosongkan:')||null;
    const phone=prompt('Nomor WhatsApp orang tua/wali, boleh dikosongkan:')||null;
    const joined=prompt('Tanggal pertama bergabung (YYYY-MM-DD), kosong = hari ini:')||null;
    const group=prompt('Kelompok latihan, boleh dikosongkan:')||null;
    const level=prompt('Level panahan, boleh dikosongkan:')||null;
    if(genderInput&&!['L','P','l','p'].includes(genderInput.trim())){say('Jenis kelamin isi L atau P.',true);return;}
    const sb=clientReady();
    const payload={full_name:name.trim(),birth_date:birth||null,gender:genderInput?genderInput.trim().toUpperCase():null,school:school||null,guardian_name:guardian||null,guardian_phone:phone||null,joined_at:joined||undefined,training_group:group||null,level:level||null,is_active:true,membership_status:'active'};
    if(!payload.joined_at)delete payload.joined_at;
    const {error}=await sb.from('athletes').insert(payload);
    if(error){say('Gagal menyimpan atlet: '+error.message,true);return;}say('Atlet berhasil ditambahkan.');load();
  });
  rows.addEventListener('click',async e=>{
    const edit=e.target.dataset.edit, id=e.target.dataset.status||edit;if(!id)return;
    const a=all.find(x=>x.id===id);if(!a)return;
    if(e.target.dataset.edit){const name=prompt('Nama atlet:',a.full_name);if(!name||!name.trim())return;const {error}=await clientReady().from('athletes').update({full_name:name.trim()}).eq('id',id);if(error)say(error.message,true);else{say('Profil diperbarui.');load();}return;}
    const current=a.membership_status||(a.is_active?'active':'inactive');
    const choice=prompt('Status baru: active (Aktif), leave (Cuti), inactive (Nonaktif), alumni (Alumni).',current);
    if(!['active','leave','inactive','alumni'].includes(choice))return;
    const {error}=await clientReady().from('athletes').update({membership_status:choice,is_active:choice==='active'}).eq('id',id);
    if(error)say('Gagal mengubah status: '+error.message,true);else{say('Status atlet diperbarui.');load();}
  });
  search.addEventListener('input',render);status.addEventListener('change',render);
  window.addEventListener('evomac-supabase-ready',load);if(clientReady())load();
})();