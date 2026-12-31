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
    rows.innerHTML=list.length?list.map(a=>{const s=a.membership_status||(a.is_active?'active':'inactive');return '<tr><td>'+esc(a.athlete_code||'—')+'</td><td><button class="athlete-name-link" data-profile="'+a.id+'">'+esc(a.full_name)+'</button></td><td>'+esc(a.training_group||a.level||'—')+'</td><td><span class="status-pill '+s+'">'+(label[s]||s)+'</span></td><td><button class="small-action" data-profile="'+a.id+'">Detail</button> <button class="small-action" data-edit="'+a.id+'">Ubah</button> <button class="small-action" data-level="'+a.id+'">Atur level</button> <button class="small-action" data-status="'+a.id+'">Ubah status</button></td></tr>'}).join(''):'<tr><td colspan="5">Belum ada atlet yang cocok.</td></tr>';
  }
  function esc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  async function load(){
    const sb=clientReady(); if(!sb){say('Koneksi database belum siap. Muat ulang halaman.',true);return;}
    say('Mengambil data atlet…');
    const {data,error}=await sb.from('athletes').select('id,athlete_code,full_name,birth_date,gender,school,level,is_active,membership_status,guardian_name,guardian_phone,joined_at,training_group').order('full_name');
    if(error){say('Data belum dapat dimuat: '+error.message,true);rows.innerHTML='<tr><td colspan="5">Periksa koneksi dan izin database.</td></tr>';return;}
    all=data||[];say('Data tersinkron dari database.');render();
  }
  const dialog=document.getElementById('athleteDialog');
  const form=document.getElementById('athleteForm');
  document.getElementById('addAthleteButton').addEventListener('click',()=>dialog.showModal());
  document.getElementById('closeAthleteDialog').addEventListener('click',()=>dialog.close());
  document.getElementById('cancelAthlete').addEventListener('click',()=>dialog.close());
  form.addEventListener('submit',async e=>{
    e.preventDefault();
    const data=new FormData(form);
    const name=String(data.get('full_name')||'').trim();
    if(!name){say('Nama atlet wajib diisi.',true);return;}
    const payload={
      full_name:name,
      birth_date:data.get('birth_date')||null,
      gender:data.get('gender')||null,
      school:String(data.get('school')||'').trim()||null,
      guardian_name:String(data.get('guardian_name')||'').trim()||null,
      guardian_phone:String(data.get('guardian_phone')||'').trim()||null,
      joined_at:data.get('joined_at')||undefined,
      training_group:String(data.get('training_group')||'').trim()||null,
      level:String(data.get('level')||'').trim()||null,
      is_active:true,
      membership_status:'active'
    };
    if(!payload.joined_at)delete payload.joined_at;
    const button=form.querySelector('button[type="submit"]');button.disabled=true;button.textContent='Menyimpan…';
    const {data:created,error}=await clientReady().from('athletes').insert(payload).select('id,athlete_code,full_name').single();
    button.disabled=false;button.textContent='Simpan Atlet';
    if(error){say('Gagal menyimpan atlet: '+error.message,true);return;}
    dialog.close();form.reset();say('Berhasil menyimpan '+created.full_name+' ('+created.athlete_code+').');await load();
  });
  const profileDialog=document.getElementById('athleteProfileDialog');
  document.getElementById('closeProfile').addEventListener('click',()=>profileDialog.close());
  function profileField(labelText,value){return '<div class="profile-field"><small>'+labelText+'</small><b>'+esc(value||'Belum diisi')+'</b></div>';}
  async function openProfile(id){
    const a=all.find(x=>x.id===id);if(!a)return;
    document.getElementById('profileName').textContent=a.full_name;
    document.getElementById('profileCode').textContent=a.athlete_code||'ID belum tersedia';
    const fields=[
      ['Tanggal lahir',a.birth_date],['Jenis kelamin',a.gender==='L'?'Laki-laki':a.gender==='P'?'Perempuan':a.gender],
      ['Asal sekolah',a.school],['Orang tua/wali',a.guardian_name],['WhatsApp wali',a.guardian_phone],
      ['Tanggal bergabung',a.joined_at],['Kelompok latihan',a.training_group],['Level panahan',a.level],
      ['Status keanggotaan',label[a.membership_status]||a.membership_status|| (a.is_active?'Aktif':'Nonaktif')]
    ];
    document.getElementById('profileFields').innerHTML=fields.map(x=>profileField(x[0],x[1])).join('');
    const history=document.getElementById('membershipHistory');history.textContent='Memuat riwayat…';
    profileDialog.showModal();
    const {data,error}=await clientReady().from('athlete_membership_history').select('old_status,new_status,changed_at,note').eq('athlete_id',id).order('changed_at',{ascending:false});
    if(error){history.textContent='Riwayat belum dapat ditampilkan. '+error.message;return;}
    history.innerHTML=data?.length?data.map(x=>'<div class="history-row"><b>'+(label[x.old_status]||'Pendaftaran awal')+' → '+(label[x.new_status]||x.new_status)+'</b><small>'+new Date(x.changed_at).toLocaleString('id-ID')+'</small></div>').join(''):'Belum ada perubahan status tercatat.';
  }
  rows.addEventListener('click',async e=>{
    if(e.target.dataset.profile){openProfile(e.target.dataset.profile);return;}
    const levelId=e.target.dataset.level;
    if(levelId){
      const a=all.find(x=>x.id===levelId);if(!a)return;
      const options=['Level 1 - Pengenalan','Level 2 - Dasar','Level 3 - Berkembang','Level 4 - Mahir','Level 5 - Prestasi'];
      const choice=prompt('Pilih level perkembangan atlet:\\n'+options.map((v,i)=>(i+1)+'. '+v).join('\\n')+'\\n\\nMasukkan angka 1–5:',String(Math.max(1,options.findIndex(v=>v===a.level)+1)));
      if(choice===null)return;
      const n=Number(choice);if(!Number.isInteger(n)||n<1||n>5){say('Level harus diisi angka 1 sampai 5.',true);return;}
      const {error}=await clientReady().from('athletes').update({level:options[n-1]}).eq('id',levelId);
      if(error)say('Gagal memperbarui level: '+error.message,true);else{say('Level '+a.full_name+' diperbarui menjadi '+options[n-1]+'.');await load();}
      return;
    }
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