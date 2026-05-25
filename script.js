// CONFIGURAÇÃO DO BANCO FIREBASE
const firebaseConfig = {
  apiKey: "AIzaSyD7KrWDP4JYdgg8sSUtQo8JAxh33h7txL8",
  authDomain: "pulse48-f3a7b.firebaseapp.com",
  projectId: "pulse48-f3a7b",
  storageBucket: "pulse48-f3a7b.firebasestorage.app",
  messagingSenderId: "898008543800",
  appId: "1:898008543800:web:5c51a5c3080cfd77bd6ccd"
};

firebase.initializeApp(firebaseConfig);
const database = firebase.database();

let drivers = [];
let complaints = [];
let favorites = JSON.parse(localStorage.getItem('pulse_local_favs')) || [];
let loggedInUser = JSON.parse(localStorage.getItem('pulse_local_session')) || null;

let currentCategoryFilter = "all";
let tempSignUpPhoto = "";
let tempUpdatePhoto = "";

function startDatabaseListeners() {
  database.ref('drivers').on('value', (snapshot) => {
    const data = snapshot.val();
    drivers = [];
    if (data) {
      Object.keys(data).forEach(id => {
        drivers.push({ id, ...data[id] });
      });
    }
    renderGrids();
    updateProfileTab();
    renderAdminList();
  });

  database.ref('complaints').on('value', (snapshot) => {
    const data = snapshot.val();
    complaints = [];
    if (data) {
      Object.keys(data).forEach(id => {
        complaints.push({ id, ...data[id] });
      });
    }
    renderAdminComplaints();
  });
}

function getCategoryIcon(cat) {
  if (cat === 'moto-taxi') return '<i class="fa-solid fa-motorcycle"></i>';
  if (cat === 'delivery') return '<i class="fa-solid fa-box-open"></i>';
  return '<i class="fa-solid fa-car"></i>';
}

function getCategoryLabel(cat) {
  if (cat === 'moto-taxi') return "Moto Táxi";
  if (cat === 'delivery') return "Entregas";
  return "Carro";
}

function renderGrids() {
  const approved = drivers.filter(d => d.status === 'approved');
  const homeGrid = document.querySelector('#view-home .drivers-grid');
  const homeSearch = document.querySelector('#view-home .searchInput') ? document.querySelector('#view-home .searchInput').value.toLowerCase() : "";
  
  let filteredHome = approved.filter(d => 
    d.name.toLowerCase().includes(homeSearch) || 
    d.location.toLowerCase().includes(homeSearch) || 
    d.vehicle.toLowerCase().includes(homeSearch)
  );

  if (currentCategoryFilter !== "all") {
    filteredHome = filteredHome.filter(d => d.category === currentCategoryFilter);
  }
  buildCards(filteredHome, homeGrid);

  const favGrid = document.querySelector('#view-favorites .drivers-grid');
  const favSearch = document.querySelector('#view-favorites .searchInput') ? document.querySelector('#view-favorites .searchInput').value.toLowerCase() : "";
  buildCards(approved.filter(d => favorites.includes(d.id) && d.name.toLowerCase().includes(favSearch)), favGrid);
}

function buildCards(list, container) {
  if (!container) return;
  container.innerHTML = '';

  if (list.length === 0) {
    container.innerHTML = `<p style="color:var(--text-soft); text-align:center; width:100%; padding:20px 0; font-size:0.8rem;">Nenhum prestador disponível.</p>`;
    return;
  }

  list.forEach(driver => {
    const isFav = favorites.includes(driver.id);
    const card = document.createElement('div');
    card.className = 'driver-card';
    card.innerHTML = `
      <div class="category-indicator-badge">
        ${getCategoryIcon(driver.category)}
      </div>
      <div class="driver-top">
        <img src="${driver.photo}" alt="${driver.name}">
        <div>
          <h3>${driver.name}</h3>
          <p><i class="fa-solid fa-location-dot" style="color:#16a34a; margin-right:4px;"></i>${driver.location}</p>
          <div class="rating"><i class="fa-solid fa-star"></i> <span>${driver.rating}</span></div>
        </div>
      </div>
      <div class="tags">
        <span>${driver.vehicle} (${driver.color || 'N/A'})</span>
        <span class="plate-tag">${driver.plate}</span>
      </div>
      <div class="card-buttons">
        <button class="whatsapp-btn"><i class="fa-brands fa-whatsapp"></i> Contatar</button>
        <button class="favorite-btn ${isFav ? 'active' : ''}"><i class="fa-solid fa-heart"></i></button>
      </div>
    `;

    card.querySelector('.whatsapp-btn').addEventListener('click', () => {
      let text = `Olá! Encontrei seu contato no PULSE48. Está disponível?`;
      window.open(`https://wa.me/${driver.phone.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`, '_blank');
    });

    const fBtn = card.querySelector('.favorite-btn');
    fBtn.addEventListener('click', () => {
      if (favorites.includes(driver.id)) {
        favorites = favorites.filter(id => id !== driver.id);
      } else {
        favorites.push(driver.id);
      }
      localStorage.setItem('pulse_local_favs', JSON.stringify(favorites));
      renderGrids();
    });

    container.appendChild(card);
  });
}

function updateProfileTab() {
  const authBox = document.getElementById('box-auth');
  const profileBox = document.getElementById('box-profile');

  if (loggedInUser) {
    authBox.classList.add('hidden-view');
    profileBox.classList.remove('hidden-view');

    const data = drivers.find(d => d.id === loggedInUser.id);
    if (!data) {
      loggedInUser = null;
      localStorage.removeItem('pulse_local_session');
      authBox.classList.remove('hidden-view');
      profileBox.classList.add('hidden-view');
      return;
    }

    document.getElementById('profile-preview-img').src = data.photo;
    document.getElementById('update-category').value = data.category || "car";
    document.getElementById('update-location').value = data.location;
    document.getElementById('update-vehicle').value = data.vehicle;
    document.getElementById('update-color').value = data.color || "";
    document.getElementById('update-plate').value = data.plate || "";

    const banner = document.getElementById('profile-status-banner');
    const txt = document.getElementById('profile-status-text');
    
    if (data.status === 'approved') {
      txt.innerHTML = `<span style="color:#16a34a; font-weight:700;">[ Homologado ]</span> Perfil visível em Imbituba.`;
    } else if (data.status === 'rejected') {
      txt.innerHTML = `<span style="color:#dc2626; font-weight:700;">[ Restrito ]</span> Cadastro suspenso temporariamente.`;
    } else {
      txt.innerHTML = `<span style="color:#d97706; font-weight:700;">[ Sob Análise ]</span> Seus dados estão na fila de checagem.`;
    }
  } else {
    authBox.classList.remove('hidden-view');
    profileBox.classList.add('hidden-view');
  }
}

function renderAdminList() {
  const tbody = document.getElementById('admin-queue');
  if (!tbody) return;
  tbody.innerHTML = '';

  if (drivers.length === 0) {
    tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; opacity:0.4; padding:20px;">Nenhum registro localizado.</td></tr>`;
    return;
  }

  drivers.forEach(driver => {
    let statusLabel = `<span style="color:#d97706;">Análise</span>`;
    if(driver.status === 'approved') statusLabel = `<span style="color:#16a34a;">Aprovado</span>`;
    if(driver.status === 'rejected') statusLabel = `<span style="color:#dc2626;">Recusado</span>`;

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong>${driver.name}</strong><br><small>${getCategoryLabel(driver.category)}</small></td>
      <td>${driver.vehicle}<br><small>${driver.plate}</small></td>
      <td>${statusLabel}</td>
      <td>
        <button class="btn-approve" style="background:#16a34a; border:none; color:white; padding:4px; border-radius:4px; cursor:pointer;">Sim</button>
        <button class="btn-reject" style="background:#d97706; border:none; color:white; padding:4px; border-radius:4px; cursor:pointer;">Não</button>
        <button class="btn-delete" style="background:#dc2626; border:none; color:white; padding:4px; border-radius:4px; cursor:pointer;"><i class="fa-solid fa-trash"></i></button>
      </td>
    `;

    tr.querySelector('.btn-approve').addEventListener('click', () => {
      database.ref('drivers/' + driver.id + '/status').set('approved');
      window.open(`https://wa.me/${driver.phone.replace(/\D/g, '')}?text=${encodeURIComponent('Seu cadastro no PULSE48 foi aprovado!')}`, '_blank');
    });
    tr.querySelector('.btn-reject').addEventListener('click', () => database.ref('drivers/' + driver.id + '/status').set('rejected'));
    tr.querySelector('.btn-delete').addEventListener('click', () => {
      if(confirm("Deletar da nuvem?")) database.ref('drivers/' + driver.id).remove();
    });

    tbody.appendChild(tr);
  });
}

function renderAdminComplaints() {
  const tbody = document.getElementById('admin-complaints-queue');
  if (!tbody) return;
  tbody.innerHTML = '';

  if (complaints.length === 0) {
    tbody.innerHTML = `<tr><td colspan="3" style="text-align:center; opacity:0.4; padding:20px;">Nenhuma ocorrência.</td></tr>`;
    return;
  }

  complaints.forEach((comp) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong>${comp.author}</strong><br><small>${comp.date}</small></td>
      <td>${comp.text}</td>
      <td><button class="btn-del-complaint" style="background:#16a34a; border:none; color:white; padding:4px; border-radius:4px; cursor:pointer;"><i class="fa-solid fa-check"></i> OK</button></td>
    `;
    tr.querySelector('.btn-del-complaint').addEventListener('click', () => {
      database.ref('complaints/' + comp.id).remove();
    });
    tbody.appendChild(tr);
  });
}

function listenImage(inputEl, successCallback) {
  if(!inputEl) return;
  inputEl.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => successCallback(event.target.result, file.name);
      reader.readAsDataURL(file);
    }
  });
}

document.addEventListener('DOMContentLoaded', () => {
  startDatabaseListeners();

  const menuToggle = document.getElementById('menuToggle');
  const navDrawer = document.getElementById('navDrawer');
  const menuOverlay = document.getElementById('menuOverlay');

  function toggleMenu() {
    menuToggle.classList.toggle('open');
    navDrawer.classList.toggle('open');
    menuOverlay.classList.toggle('active');
  }

  function closeMenu() {
    menuToggle.classList.remove('open');
    navDrawer.classList.remove('open');
    menuOverlay.classList.remove('active');
  }

  menuToggle.addEventListener('click', toggleMenu);
  menuOverlay.addEventListener('click', closeMenu);

  // Temas Claro/Escuro
  const btnDark = document.getElementById('btn-theme-dark');
  const btnLight = document.getElementById('btn-theme-light');

  btnDark.addEventListener('click', () => {
    document.body.className = "theme-dark";
    btnDark.classList.add('active');
    btnLight.classList.remove('active');
  });

  btnLight.addEventListener('click', () => {
    document.body.className = "theme-light";
    btnLight.classList.add('active');
    btnDark.classList.remove('active');
  });

  // Filtros de Categoria
  const filterBtns = document.querySelectorAll('.category-filter-btn');
  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      filterBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentCategoryFilter = btn.getAttribute('data-filter');
      renderGrids();
    });
  });

  // CORREÇÃO: ENVIO DO RECLAME AQUI GARANTIDO
  document.getElementById('complaintForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const btnSubmit = document.getElementById('btnSubmitComplaint');
    btnSubmit.disabled = true;
    btnSubmit.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Gravando...`;

    const complaintData = {
      author: document.getElementById('complaint-author').value,
      text: document.getElementById('complaint-text').value,
      date: new Date().toLocaleDateString('pt-BR') + ' ' + new Date().toLocaleTimeString('pt-BR')
    };

    database.ref('complaints').push().set(complaintData)
      .then(() => {
        document.getElementById('complaintForm').reset();
        alert("Enviado com sucesso para a nuvem de segurança!");
        
        // Retorna para a home de forma limpa
        document.querySelectorAll('.tab-bar-item').forEach(b => b.getAttribute('data-target') === 'home' ? b.classList.add('active') : b.classList.remove('active'));
        document.querySelectorAll('.app-view').forEach(v => v.id === 'view-home' ? v.classList.remove('hidden-view') : v.classList.add('hidden-view'));
      })
      .catch((err) => {
        alert("Erro na gravação: " + err.message);
      })
      .finally(() => {
        btnSubmit.disabled = false;
        btnSubmit.innerHTML = `<i class="fa-solid fa-paper-plane"></i> Enviar Protocolo`;
      });
  });

  // Abas Administrativas
  document.getElementById('tab-drivers-btn').addEventListener('click', () => {
    document.getElementById('tab-drivers-btn').classList.add('active');
    document.getElementById('tab-complaints-btn').classList.remove('active');
    document.getElementById('admin-drivers-section').classList.remove('hidden-view');
    document.getElementById('admin-complaints-section').classList.add('hidden-view');
  });

  document.getElementById('tab-complaints-btn').addEventListener('click', () => {
    document.getElementById('tab-complaints-btn').classList.add('active');
    document.getElementById('tab-drivers-btn').classList.remove('active');
    document.getElementById('admin-complaints-section').classList.remove('hidden-view');
    document.getElementById('admin-drivers-section').classList.add('hidden-view');
  });

  // Captura de Imagens de Perfil
  listenImage(document.getElementById('photo-file'), (base64, name) => {
    tempSignUpPhoto = base64;
    document.getElementById('file-name-fallback').textContent = `Pronto: ${name.substring(0,12)}...`;
  });

  listenImage(document.getElementById('update-photo-file'), (base64, name) => {
    tempUpdatePhoto = base64;
    document.getElementById('update-file-name').textContent = "Foto alterada.";
  });

  // Máscara Dinâmica de CPF
  document.querySelectorAll('.cpf-mask').forEach(input => {
    input.addEventListener('input', (e) => {
      let v = e.target.value.replace(/\D/g, "");
      if (v.length > 3) v = v.substring(0,3) + '.' + v.substring(3);
      if (v.length > 7) v = v.substring(0,7) + '.' + v.substring(7);
      if (v.length > 11) v = v.substring(0,11) + '-' + v.substring(11,13);
      e.target.value = v;
    });
  });

  document.getElementById('go-to-register').addEventListener('click', () => {
    document.getElementById('login-card').classList.add('hidden-view');
    document.getElementById('signup-card').classList.remove('hidden-view');
  });
  document.getElementById('go-to-login').addEventListener('click', () => {
    document.getElementById('signup-card').classList.add('hidden-view');
    document.getElementById('login-card').classList.remove('hidden-view');
  });

  // CORREÇÃO: ENVIO DO CADASTRO DO MOTORISTA GARANTIDO
  document.getElementById('driverForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const btnSubmit = document.getElementById('btnSubmitSignup');
    const inputCpf = document.getElementById('cpf').value;

    if (!tempSignUpPhoto) {
      alert("Por favor, selecione uma foto de perfil profissional.");
      return;
    }

    if (drivers.some(d => d.cpf === inputCpf)) {
      alert("Atenção: Este CPF já se encontra cadastrado no sistema.");
      return;
    }

    btnSubmit.disabled = true;
    btnSubmit.innerHTML = `<i class="fa-solid fa-circle-notch fa-spin"></i> Processando Nuvem...`;

    const driverId = Date.now().toString();
    const newDriverObj = {
      name: document.getElementById('name').value,
      cpf: inputCpf,
      cnh: document.getElementById('cnh').value,
      password: document.getElementById('password').value,
      category: document.getElementById('category').value,
      vehicle: document.getElementById('vehicle').value,
      color: document.getElementById('vehicle-color').value,
      plate: document.getElementById('vehicle-plate').value.toUpperCase(),
      location: document.getElementById('location').value,
      phone: document.getElementById('phone').value,
      photo: tempSignUpPhoto,
      rating: '5.0',
      status: 'pending'
    };

    database.ref('drivers/' + driverId).set(newDriverObj)
      .then(() => {
        loggedInUser = { id: driverId, name: newDriverObj.name };
        localStorage.setItem('pulse_local_session', JSON.stringify(loggedInUser));
        
        document.getElementById('driverForm').reset();
        tempSignUpPhoto = "";
        document.getElementById('file-name-fallback').textContent = "Nenhuma imagem selecionada";
        
        alert("Inscrição criada com sucesso! Seus dados foram encaminhados para a fila de homologação.");
        updateProfileTab();
      })
      .catch((error) => {
        alert("Falha crítica ao salvar dados: " + error.message);
      })
      .finally(() => {
        btnSubmit.disabled = false;
        btnSubmit.innerHTML = `<i class="fa-solid fa-check"></i> Enviar Inscrição`;
      });
  });

  // Login do Motorista
  document.getElementById('loginForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const cpf = document.getElementById('login-cpf').value;
    const pass = document.getElementById('login-password').value;

    const user = drivers.find(d => d.cpf === cpf && d.password === pass);
    if(user) {
      loggedInUser = { id: user.id, name: user.name };
      localStorage.setItem('pulse_local_session', JSON.stringify(loggedInUser));
      updateProfileTab();
      document.getElementById('loginForm').reset();
    } else {
      alert("Credenciais incorretas.");
    }
  });

  document.getElementById('btn-logout').addEventListener('click', () => {
    loggedInUser = null;
    localStorage.removeItem('pulse_local_session');
    updateProfileTab();
  });

  document.getElementById('btn-delete-own-account').addEventListener('click', () => {
    if (confirm("Deletar conta permanentemente?")) {
      database.ref('drivers/' + loggedInUser.id).remove().then(() => {
        loggedInUser = null;
        localStorage.removeItem('pulse_local_session');
        updateProfileTab();
      });
    }
  });

  // Atualizar dados de perfil
  document.getElementById('updateProfileForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const target = drivers.find(d => d.id === loggedInUser.id);
    
    const updatedData = {
      category: document.getElementById('update-category').value,
      location: document.getElementById('update-location').value,
      vehicle: document.getElementById('update-vehicle').value,
      color: document.getElementById('update-color').value,
      plate: document.getElementById('update-plate').value.toUpperCase(),
      photo: tempUpdatePhoto ? tempUpdatePhoto : target.photo
    };

    database.ref('drivers/' + loggedInUser.id).update(updatedData).then(() => {
      tempUpdatePhoto = "";
      alert("Modificações salvas na nuvem.");
    });
  });

  // Login Admin Master
  document.getElementById('adminLoginForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const adminCpf = document.getElementById('admin-cpf').value;
    const adminPass = document.getElementById('admin-password').value;

    if (adminCpf === "118.853.089-57" && adminPass === "A123B") {
      document.getElementById('admin-auth').classList.add('hidden-view');
      document.getElementById('admin-panel').classList.remove('hidden-view');
    } else {
      alert("Acesso Negado.");
    }
  });

  document.getElementById('btn-admin-logout').addEventListener('click', () => {
    document.getElementById('admin-panel').classList.add('hidden-view');
    document.getElementById('admin-auth').classList.remove('hidden-view');
    document.getElementById('adminLoginForm').reset();
  });

  // Sistema Dinâmico de Navegação (Roteamento de Telas)
  const navTargets = document.querySelectorAll('.tab-bar-item, .drawer-item');
  navTargets.forEach(tab => {
    tab.addEventListener('click', () => {
      const target = tab.getAttribute('data-target');

      document.querySelectorAll('.tab-bar-item').forEach(b => {
        if(b.getAttribute('data-target') === target) b.classList.add('active');
        else b.classList.remove('active');
      });

      document.querySelectorAll('.app-view').forEach(v => {
        if(v.id === `view-${target}`) {
          v.classList.remove('hidden-view');
        } else {
          v.classList.add('hidden-view');
        }
      });
      
      closeMenu();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  document.querySelectorAll('.searchInput').forEach(i => i.addEventListener('input', renderGrids));
});