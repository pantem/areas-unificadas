let currentUser = null;
let areas = [];
let activeTab = 'tab-dashboard';
const areaState = {};

document.addEventListener('DOMContentLoaded', () => {
    const loginSection = document.getElementById('loginSection');
    const appSection = document.getElementById('appSection');
    const loginForm = document.getElementById('loginForm');
    const loginResult = document.getElementById('loginResult');
    const logoutButton = document.getElementById('logoutButton');
    const userInfoDiv = document.getElementById('userInfo');
    const navTabs = document.getElementById('navTabs');
    const dashboardDiv = document.getElementById('dashboard');
    const tabDashboard = document.getElementById('tab-dashboard');
    const tabAreaContent = document.getElementById('tab-area-content');
    const tabAdmin = document.getElementById('tab-admin');

    // Admin Users
    const adminSearchInput = document.getElementById('adminSearchInput');
    const adminSearchBtn = document.getElementById('adminSearchBtn');
    const addUserBtn = document.getElementById('addUserBtn');
    const adminUsersTableBody = document.querySelector('#adminUsersTable tbody');
    const adminPagination = document.getElementById('adminPagination');

    // Admin Areas
    const newAreaInput = document.getElementById('newAreaInput');
    const addAreaBtn = document.getElementById('addAreaBtn');
    const areaFormResult = document.getElementById('areaFormResult');
    const areasTableBody = document.querySelector('#areasTable tbody');

    // User Modal
    const userModal = document.getElementById('userModal');
    const userModalTitle = document.getElementById('userModalTitle');
    const userForm = document.getElementById('userForm');
    const editUserId = document.getElementById('editUserId');
    const formUsername = document.getElementById('formUsername');
    const formPassword = document.getElementById('formPassword');
    const formRole = document.getElementById('formRole');
    const formAreaSelect = document.getElementById('formAreaSelect');
    const passwordFieldGroup = document.getElementById('passwordFieldGroup');
    const formAreaGroup = document.getElementById('formAreaGroup');
    const cancelUserBtn = document.getElementById('cancelUserBtn');
    const saveUserBtn = document.getElementById('saveUserBtn');
    const userFormResult = document.getElementById('userFormResult');

    // Inmueble Modal
    const inmuebleModal = document.getElementById('inmuebleModal');
    const editInmuebleId = document.getElementById('editInmuebleId');
    const editInmuebleIdDisplay = document.getElementById('editInmuebleIdDisplay');
    const editInmuebleFieldsContainer = document.getElementById('editInmuebleFieldsContainer');
    const editInmuebleArea = document.getElementById('editInmuebleArea');
    const editInmuebleAreaGroup = document.getElementById('editInmuebleAreaGroup');
    const cancelInmuebleBtn = document.getElementById('cancelInmuebleBtn');
    const saveInmuebleBtn = document.getElementById('saveInmuebleBtn');
    const inmuebleForm = document.getElementById('inmuebleForm');
    const inmuebleFormResult = document.getElementById('inmuebleFormResult');

    // State
    let adminCurrentPage = 1;
    let adminCurrentSearch = '';

    // ============ Helper ============
    function getToken() { return window.auth.getToken(); }

    async function apiFetch(url, options = {}) {
        const token = getToken();
        if (!options.headers) options.headers = {};
        options.headers['Authorization'] = `Bearer ${token}`;
        const res = await fetch(url, options);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Request failed');
        return data;
    }

    // ============ Auth ============
    const checkAuthAndInit = async () => {
        const token = getToken();
        if (token) {
            try {
                const user = await apiFetch('/me');
                currentUser = user;
                await showAppSection(user);
                switchTab('tab-dashboard');
                return;
            } catch (_) {
                window.auth.removeToken();
            }
        }
        showLoginSection();
    };

    const showLoginSection = () => {
        loginSection.style.display = 'block';
        appSection.style.display = 'none';
        userInfoDiv.innerHTML = '';
        logoutButton.style.display = 'none';
        loginForm.reset();
        loginResult.textContent = '';
    };

    const showAppSection = async (user) => {
        currentUser = user;
        loginSection.style.display = 'none';
        appSection.style.display = 'block';
        userInfoDiv.innerHTML = `<span>Usuario: ${user.username} (${user.role})${user.area ? ` - Área: ${user.area}` : ''}</span>`;
        logoutButton.style.display = 'inline-block';
        // Fetch areas
        areas = await apiFetch('/areas');
        buildTabs(areas);
    };

    // ============ Tabs ============
    function buildTabs(areaList) {
        navTabs.innerHTML = '';
        // Dashboard tab
        addTabButton('tab-dashboard', 'Dashboard');
        // Area tabs
        const areaNames = areaList.map(a => a.name);
        areaList.forEach(a => {
            if (currentUser.role === 'area_user' && a.name !== currentUser.area) return;
            addTabButton('tab-area-' + a.name, a.name);
        });
        // If area user's area is not in the collection, add a tab for it anyway
        if (currentUser.role === 'area_user' && currentUser.area && !areaNames.includes(currentUser.area)) {
            addTabButton('tab-area-' + currentUser.area, currentUser.area);
        }
        // Admin tab (super_admin only)
        if (currentUser.role === 'super_admin') {
            addTabButton('tab-admin', 'Admin');
        }
        // Click handler on all tab buttons
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                switchTab(btn.dataset.tab);
            });
        });
    }

    function addTabButton(tabId, label) {
        const btn = document.createElement('button');
        btn.className = 'tab-btn';
        btn.dataset.tab = tabId;
        btn.textContent = label;
        navTabs.appendChild(btn);
    }

    function switchTab(tabId) {
        activeTab = tabId;
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        const activeBtn = document.querySelector(`.tab-btn[data-tab="${tabId}"]`);
        if (activeBtn) activeBtn.classList.add('active');
        tabDashboard.style.display = 'none';
        tabAreaContent.style.display = 'none';
        tabAdmin.style.display = 'none';
        if (tabId === 'tab-dashboard') {
            tabDashboard.style.display = 'block';
            loadDashboard();
        } else if (tabId.startsWith('tab-area-')) {
            const areaName = tabId.replace('tab-area-', '');
            tabAreaContent.style.display = 'block';
            populateAreaTab(areaName);
        } else if (tabId === 'tab-admin') {
            tabAdmin.style.display = 'block';
            loadAdminUsers();
            loadAreas();
        }
    }

    // ============ Dashboard ============
    async function loadDashboard() {
        try {
            const data = await apiFetch('/dashboard/summary');
            let html = `<div class="metric-card" style="flex:1 1 100%;">
                <h3>Total Registros</h3>
                <p>${data.totalInmuebles || 0}</p>
            </div>`;
            if (data.perArea) {
                data.perArea.forEach(pa => {
                    html += `<div class="metric-card">
                        <h3>${pa.area}</h3>
                        <p>${pa.count}</p>
                    </div>`;
                });
            }
            dashboardDiv.innerHTML = html;
        } catch (_) {
            dashboardDiv.innerHTML = '<p>Error cargando dashboard.</p>';
        }
    }

    // ============ Area Tab Content ============
    function populateAreaTab(areaName) {
        const key = areaName;
        if (!areaState[key]) {
            areaState[key] = { page: 1, limit: 10, search: '' };
        }
        tabAreaContent.innerHTML = `
            <section class="inmuebles-section">
                <h2>Área: ${areaName}</h2>
                <form id="areaUploadForm">
                    <div class="form-group">
                        <label for="areaExcelFile">Archivo Excel:</label>
                        <input type="file" id="areaExcelFile" accept=".xlsx,.xls" required>
                    </div>
                    <button type="submit">Cargar y Procesar</button>
                </form>
                <div id="areaUploadResult"></div>

                <h2>Lista de Registros</h2>
                <div id="areaTableContainer">
                    <input type="text" id="areaSearchInput" placeholder="Buscar por inmueble_id...">
                    <button id="areaSearchBtn">Buscar</button>
                    <table id="areaTable">
                        <thead><tr>
                            <th>Inmueble ID</th>
                            ${currentUser?.role === 'super_admin' ? '<th>Área</th>' : ''}
                            <th>Datos</th>
                            <th>Acciones</th>
                        </tr></thead>
                        <tbody id="areaTableBody"></tbody>
                    </table>
                    <div id="areaPagination" class="pagination-controls"></div>
                </div>
            </section>
        `;

        // Upload handler
        document.getElementById('areaUploadForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            const resultDiv = document.getElementById('areaUploadResult');
            resultDiv.textContent = 'Procesando...';
            resultDiv.style.color = 'orange';
            const file = document.getElementById('areaExcelFile').files[0];
            if (!file) { resultDiv.textContent = 'Seleccione un archivo.'; resultDiv.style.color = 'red'; return; }
            const token = getToken();
            const fd = new FormData();
            fd.append('file', file);
            fd.append('area', areaName);
            try {
                const res = await fetch('/upload', {
                    method: 'POST',
                    headers: { 'Authorization': `Bearer ${token}` },
                    body: fd
                });
                const r = await res.json();
                if (res.ok) {
                    resultDiv.textContent = `Éxito: ${r.message} (Filas: ${r.rowsProcessed})`;
                    resultDiv.style.color = 'green';
                    document.getElementById('areaExcelFile').value = '';
                    loadAreaInmuebles(areaName);
                    loadDashboard();
                } else {
                    resultDiv.textContent = `Error: ${r.error}`;
                    resultDiv.style.color = 'red';
                }
            } catch (_) {
                resultDiv.textContent = 'Error de red.';
                resultDiv.style.color = 'red';
            }
        });

        // Search handler
        document.getElementById('areaSearchBtn').addEventListener('click', () => {
            const s = document.getElementById('areaSearchInput').value.trim();
            areaState[key].search = s;
            areaState[key].page = 1;
            loadAreaInmuebles(areaName);
        });
        document.getElementById('areaSearchInput').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') document.getElementById('areaSearchBtn').click();
        });

        loadAreaInmuebles(areaName);
    }

    async function loadAreaInmuebles(areaName) {
        const key = areaName;
        const st = areaState[key];
        if (!st) return;
        const tbody = document.getElementById('areaTableBody');
        const pagination = document.getElementById('areaPagination');
        if (!tbody) return;
        try {
            let url = `/inmuebles?page=${st.page}&limit=${st.limit}&area=${encodeURIComponent(areaName)}`;
            if (st.search) url += `&search=${encodeURIComponent(st.search)}`;
            const data = await apiFetch(url);
            renderAreaInmuebles(areaName, data.data || []);
            renderAreaPagination(areaName, data.pagination);
        } catch (_) {
            tbody.innerHTML = '<tr><td colspan="4">Error cargando datos.</td></tr>';
        }
    }

    function renderAreaInmuebles(areaName, list) {
        const tbody = document.getElementById('areaTableBody');
        if (!tbody) return;
        const isSuper = currentUser?.role === 'super_admin';
        const colCount = isSuper ? 4 : 3;
        tbody.innerHTML = '';
        if (!list.length) {
            tbody.innerHTML = `<tr><td colspan="${colCount}">No se encontraron registros.</td></tr>`;
            return;
        }
        list.forEach(item => {
            const row = document.createElement('tr');
            const idCell = document.createElement('td');
            idCell.textContent = item.inmueble_id;
            row.appendChild(idCell);
            if (isSuper) {
                const ac = document.createElement('td');
                ac.textContent = item.area || '-';
                ac.style.textAlign = 'center';
                row.appendChild(ac);
            }
            const dataCell = document.createElement('td');
            dataCell.style.maxWidth = '500px';
            dataCell.style.overflowX = 'auto';
            const data = item.data || {};
            const keys = Object.keys(data);
            if (!keys.length) {
                dataCell.textContent = '(sin datos)';
            } else {
                const t = document.createElement('table');
                t.style.width = '100%'; t.style.borderCollapse = 'collapse'; t.style.fontSize = '0.85rem';
                keys.forEach(k => {
                    const tr = document.createElement('tr');
                    const th = document.createElement('td');
                    th.style.fontWeight = 'bold'; th.style.padding = '2px 6px'; th.style.border = 'none';
                    th.style.verticalAlign = 'top'; th.style.whiteSpace = 'nowrap';
                    th.textContent = k;
                    tr.appendChild(th);
                    const td = document.createElement('td');
                    td.style.padding = '2px 6px'; td.style.border = 'none'; td.style.wordBreak = 'break-word';
                    const v = data[k];
                    if (v === null || v === undefined) { td.textContent = '-'; td.style.color = '#999'; }
                    else if (typeof v === 'object') { td.textContent = JSON.stringify(v); td.style.fontSize = '0.8rem'; td.style.fontFamily = 'monospace'; }
                    else { td.textContent = String(v); }
                    tr.appendChild(td);
                    t.appendChild(tr);
                });
                dataCell.appendChild(t);
            }
            row.appendChild(dataCell);
            const actionsCell = document.createElement('td');
            actionsCell.className = 'admin-actions';
            actionsCell.style.whiteSpace = 'nowrap';
            actionsCell.innerHTML = `
                <button class="btn-edit" onclick="editInmueble('${item._id}','${areaName}')">Editar</button>
                <button class="btn-delete" onclick="deleteInmueble('${item._id}','${item.inmueble_id}','${areaName}')">Eliminar</button>`;
            row.appendChild(actionsCell);
            tbody.appendChild(row);
        });
    }

    function renderAreaPagination(areaName, pg) {
        const pagination = document.getElementById('areaPagination');
        if (!pagination) return;
        if (!pg || pg.total === 0) {
            pagination.innerHTML = '<p>No se encontraron registros.</p>';
            return;
        }
        const start = (pg.page - 1) * pg.limit + 1;
        const end = Math.min(pg.page * pg.limit, pg.total);
        pagination.innerHTML = `
            <button ${pg.page <= 1 ? 'disabled' : ''} onclick="changeAreaPage('${areaName}', ${pg.page - 1})">« Anterior</button>
            <span>Página ${pg.page} de ${pg.totalPages}</span>
            <span style="margin:0 1rem;color:#666;">Mostrando ${start}-${end} de ${pg.total}</span>
            <button ${pg.page >= pg.totalPages ? 'disabled' : ''} onclick="changeAreaPage('${areaName}', ${pg.page + 1})">Siguiente »</button>`;
        const si = document.getElementById('areaSearchInput');
        if (si) si.value = pg.search || '';
    }

    // ============ Tab Navigation Helpers ============
    window.changeAreaPage = function (areaName, page) {
        const key = areaName;
        if (areaState[key]) { areaState[key].page = page; }
        loadAreaInmuebles(areaName);
    };

    // ============ Inmueble Edit / Delete ============
    window.editInmueble = async function (id, areaName) {
        try {
            const item = await apiFetch(`/inmuebles/${id}`);
            editInmuebleId.value = item._id;
            editInmuebleIdDisplay.value = `#${item.inmueble_id} (${item._id?.substring(0, 8)}...)`;
            editInmuebleFieldsContainer.innerHTML = '';
            const data = item.data || {};
            Object.keys(data).forEach(key => {
                const fr = document.createElement('div');
                fr.style.cssText = 'display:flex;gap:0.5rem;align-items:center;margin-bottom:0.4rem;';
                const lb = document.createElement('label');
                lb.textContent = key;
                lb.style.cssText = 'font-weight:bold;min-width:120px;font-size:0.9rem;';
                fr.appendChild(lb);
                const inp = document.createElement('input');
                inp.type = 'text'; inp.name = key; inp.dataset.fieldKey = key;
                inp.style.cssText = 'flex:1;padding:0.4rem;border:1px solid #ccc;border-radius:3px;font-size:0.9rem;';
                inp.value = data[key] !== null && data[key] !== undefined ? String(data[key]) : '';
                fr.appendChild(inp);
                editInmuebleFieldsContainer.appendChild(fr);
            });
            if (currentUser?.role === 'super_admin') {
                editInmuebleAreaGroup.style.display = 'block';
                editInmuebleArea.value = item.area || '';
            } else {
                editInmuebleAreaGroup.style.display = 'none';
            }
            inmuebleFormResult.textContent = '';
            inmuebleModal.style.display = 'flex';
        } catch (err) {
            alert('Error al cargar inmueble: ' + err.message);
        }
    };

    window.deleteInmueble = async function (id, inmuebleId, areaName) {
        if (!confirm(`¿Eliminar el inmueble "${inmuebleId}"? Esta acción no se puede deshacer.`)) return;
        try {
            await apiFetch(`/inmuebles/${id}`, { method: 'DELETE' });
            loadAreaInmuebles(areaName);
            loadDashboard();
        } catch (err) {
            alert('Error al eliminar: ' + err.message);
        }
    };

    function closeInmuebleModal() {
        inmuebleModal.style.display = 'none';
        inmuebleForm.reset();
        inmuebleFormResult.textContent = '';
    }

    cancelInmuebleBtn.addEventListener('click', closeInmuebleModal);
    window.addEventListener('click', e => {
        if (e.target === inmuebleModal) closeInmuebleModal();
    });

    inmuebleForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        inmuebleFormResult.textContent = 'Guardando...';
        inmuebleFormResult.style.color = 'orange';
        try {
            const id = editInmuebleId.value;
            const data = {};
            editInmuebleFieldsContainer.querySelectorAll('input[name]').forEach(inp => {
                const key = inp.dataset.fieldKey;
                if (key) {
                    let val = inp.value.trim();
                    if (val !== '' && !isNaN(val) && !val.includes('.') && val.length < 15) { const n = Number(val); if (Number.isInteger(n)) val = n; }
                    else if (val !== '' && !isNaN(parseFloat(val)) && val.includes('.')) { const n = parseFloat(val); if (!isNaN(n) && String(n) === val) val = n; }
                    data[key] = val;
                }
            });
            const body = { data };
            if (currentUser?.role === 'super_admin') {
                const area = editInmuebleArea.value.trim();
                if (area) body.area = area;
            }
            await apiFetch(`/inmuebles/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            });
            inmuebleFormResult.textContent = 'Inmueble actualizado correctamente.';
            inmuebleFormResult.style.color = 'green';
            closeInmuebleModal();
            // Reload the current tab
            const tab = activeTab;
            if (tab.startsWith('tab-area-')) {
                const areaName = tab.replace('tab-area-', '');
                loadAreaInmuebles(areaName);
            }
            loadDashboard();
        } catch (err) {
            inmuebleFormResult.textContent = err.message || 'Error al actualizar';
            inmuebleFormResult.style.color = 'red';
        }
    });

    // ============ Admin Users ============
    async function loadAdminUsers(page = 1, search = '') {
        try {
            adminCurrentPage = page;
            adminCurrentSearch = search;
            let url = `/admin/users?page=${page}&limit=20`;
            if (search) url += `&search=${encodeURIComponent(search)}`;
            const data = await apiFetch(url);
            renderAdminUsers(data.data || []);
            renderAdminPagination(data.pagination);
        } catch (_) {
            adminUsersTableBody.innerHTML = '<tr><td colspan="6">Error cargando usuarios.</td></tr>';
        }
    }

    function renderAdminUsers(users) {
        adminUsersTableBody.innerHTML = '';
        if (!users.length) {
            adminUsersTableBody.innerHTML = '<tr><td colspan="6">No se encontraron usuarios.</td></tr>';
            return;
        }
        users.forEach(u => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${u.username}</td>
                <td>${u.role === 'super_admin' ? 'Super Admin' : 'Usuario Área'}</td>
                <td>${u.area || '-'}</td>
                <td>${u.active !== false ? '✓ Activo' : '✗ Inactivo'}</td>
                <td>${new Date(u.createdAt).toLocaleDateString()}</td>
                <td class="admin-actions">
                    <button class="btn-edit" onclick="editUser('${u._id}')">Editar</button>
                    <button class="btn-toggle" onclick="toggleUser('${u._id}')">${u.active !== false ? 'Desactivar' : 'Activar'}</button>
                    <button class="btn-delete" onclick="deleteUser('${u._id}')">Eliminar</button>
                </td>`;
            adminUsersTableBody.appendChild(row);
        });
    }

    function renderAdminPagination(pg) {
        if (!pg || pg.total === 0) { adminPagination.innerHTML = ''; return; }
        adminPagination.innerHTML = `
            <button ${pg.page <= 1 ? 'disabled' : ''} onclick="loadAdminUsers(${pg.page - 1}, '${pg.search || ''}')">« Anterior</button>
            <span>Página ${pg.page} de ${pg.totalPages}</span>
            <button ${pg.page >= pg.totalPages ? 'disabled' : ''} onclick="loadAdminUsers(${pg.page + 1}, '${pg.search || ''}')">Siguiente »</button>`;
    }

    adminSearchBtn.addEventListener('click', () => { loadAdminUsers(1, adminSearchInput.value.trim()); });
    adminSearchInput.addEventListener('keypress', e => { if (e.key === 'Enter') adminSearchBtn.click(); });
    addUserBtn.addEventListener('click', () => { openUserModal(); });

    function openUserModal(user = null) {
        populateAreaSelect();
        userFormResult.textContent = '';
        if (user) {
            userModalTitle.textContent = 'Editar Usuario';
            editUserId.value = user._id;
            formUsername.value = user.username;
            formUsername.readOnly = true;
            formPassword.value = '';
            formPassword.required = false;
            formPassword.placeholder = 'Dejar vacío para no cambiar';
            passwordFieldGroup.style.display = 'block';
            formRole.value = user.role;
            formAreaSelect.value = user.area || '';
            saveUserBtn.textContent = 'Actualizar';
        } else {
            userModalTitle.textContent = 'Nuevo Usuario';
            editUserId.value = '';
            formUsername.value = '';
            formUsername.readOnly = false;
            formPassword.value = '';
            formPassword.required = true;
            formPassword.placeholder = 'Mínimo 6 caracteres';
            passwordFieldGroup.style.display = 'block';
            formRole.value = 'area_user';
            formAreaSelect.value = '';
            saveUserBtn.textContent = 'Crear';
        }
        userModal.style.display = 'flex';
    }

    function closeUserModal() {
        userModal.style.display = 'none';
        userForm.reset();
        userFormResult.textContent = '';
    }

    cancelUserBtn.addEventListener('click', closeUserModal);
    window.addEventListener('click', e => { if (e.target === userModal) closeUserModal(); });

    userForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        userFormResult.textContent = 'Guardando...';
        userFormResult.style.color = 'orange';
        const isEdit = !!editUserId.value;
        try {
            if (isEdit) {
                const body = { username: formUsername.value, role: formRole.value };
                if (formPassword.value) body.password = formPassword.value;
                if (formRole.value === 'area_user') body.area = formAreaSelect.value;
                await apiFetch(`/admin/users/${editUserId.value}`, {
                    method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
                });
                userFormResult.textContent = 'Usuario actualizado.';
                userFormResult.style.color = 'green';
            } else {
                const body = { username: formUsername.value, password: formPassword.value, role: formRole.value };
                if (formRole.value === 'area_user') {
                    body.area = formAreaSelect.value;
                    if (!body.area) throw new Error('Área requerida');
                }
                await apiFetch('/admin/users', {
                    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
                });
                userFormResult.textContent = 'Usuario creado.';
                userFormResult.style.color = 'green';
            }
            closeUserModal();
            loadAdminUsers(adminCurrentPage, adminCurrentSearch);
        } catch (err) {
            userFormResult.textContent = err.message || 'Error al guardar';
            userFormResult.style.color = 'red';
        }
    });

    formRole.addEventListener('change', () => {
        formAreaGroup.style.display = formRole.value === 'super_admin' ? 'none' : 'block';
    });
    if (formRole.value === 'super_admin') formAreaGroup.style.display = 'none';

    window.toggleUser = async function (id) {
        if (!confirm('¿Cambiar estado del usuario?')) return;
        try { await apiFetch(`/admin/users/${id}/toggle-active`, { method: 'PATCH' }); loadAdminUsers(adminCurrentPage, adminCurrentSearch); }
        catch (err) { alert(err.message); }
    };
    window.editUser = async function (id) {
        try { const user = await apiFetch(`/admin/users/${id}`); openUserModal(user); }
        catch (err) { alert(err.message); }
    };
    window.deleteUser = async function (id) {
        if (!confirm('¿Eliminar usuario?')) return;
        try { await apiFetch(`/admin/users/${id}`, { method: 'DELETE' }); loadAdminUsers(adminCurrentPage, adminCurrentSearch); }
        catch (err) { alert(err.message); }
    };

    function populateAreaSelect() {
        formAreaSelect.innerHTML = '<option value="">Seleccionar área...</option>';
        areas.forEach(a => {
            const opt = document.createElement('option');
            opt.value = a.name;
            opt.textContent = a.name;
            formAreaSelect.appendChild(opt);
        });
    }

    // ============ Admin Areas ============
    async function loadAreas() {
        try {
            const list = await apiFetch('/areas');
            renderAreas(list);
        } catch (_) {
            areasTableBody.innerHTML = '<tr><td colspan="3">Error cargando áreas.</td></tr>';
        }
    }

    function renderAreas(list) {
        areasTableBody.innerHTML = '';
        if (!list.length) {
            areasTableBody.innerHTML = '<tr><td colspan="3">No hay áreas registradas.</td></tr>';
            return;
        }
        list.forEach(a => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td><strong>${a.name}</strong></td>
                <td>${new Date(a.createdAt).toLocaleDateString()}</td>
                <td class="admin-actions">
                    <button class="btn-delete" onclick="deleteArea('${a._id}','${a.name}')">Eliminar</button>
                </td>`;
            areasTableBody.appendChild(row);
        });
    }

    window.deleteArea = async function (id, name) {
        if (!confirm(`¿Eliminar el área "${name}"?`)) return;
        try {
            await apiFetch(`/areas/${id}`, { method: 'DELETE' });
            areas = await apiFetch('/areas');
            buildTabs(areas);
            loadAreas();
            loadDashboard();
        } catch (err) {
            alert(err.message);
        }
    };

    addAreaBtn.addEventListener('click', async () => {
        const name = newAreaInput.value.trim();
        if (!name) { areaFormResult.textContent = 'Ingrese un nombre.'; areaFormResult.style.color = 'red'; return; }
        areaFormResult.textContent = 'Creando...';
        areaFormResult.style.color = 'orange';
        try {
            await apiFetch('/areas', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name })
            });
            areaFormResult.textContent = `Área "${name}" creada.`;
            areaFormResult.style.color = 'green';
            newAreaInput.value = '';
            areas = await apiFetch('/areas');
            buildTabs(areas);
            loadAreas();
            loadDashboard();
        } catch (err) {
            areaFormResult.textContent = err.message;
            areaFormResult.style.color = 'red';
        }
    });

    // ============ Login ============
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        loginResult.textContent = 'Iniciando sesión...';
        loginResult.style.color = 'orange';
        try {
            await window.auth.login(
                document.getElementById('loginUsername').value.trim(),
                document.getElementById('loginPassword').value,
                document.getElementById('loginArea').value.trim() || undefined
            );
            const user = await apiFetch('/me');
            currentUser = user;
            await showAppSection(user);
            switchTab('tab-dashboard');
        } catch (err) {
            loginResult.textContent = err.message || 'Error al iniciar sesión';
            loginResult.style.color = 'red';
        }
    });

    logoutButton.addEventListener('click', () => {
        window.auth.logout();
        currentUser = null;
        showLoginSection();
    });

    // ============ Init ============
    checkAuthAndInit();
    setInterval(loadDashboard, 30000);

    window.loadAdminUsers = loadAdminUsers;
});
