// API muloqot qatlami
async function req(path, method = 'GET', body) {
  const r = await fetch('/api' + path, {
    method,
    credentials: 'include',
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : {},
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  if (r.status === 401) {
    // Token muddati tugagan bo'lishi mumkin — App'ni login'ga qaytaramiz
    // (auth endpointlaridan tashqarida; login'ning o'z 40'i — parol xato)
    if (!path.startsWith('/auth')) {
      window.dispatchEvent(new Event('sysmap-logout'))
    }
    const e = new Error('Avval tizimga kiring')
    e.code = 401
    throw e
  }
  if (!r.ok) {
    let msg = 'Xato: ' + r.status
    try { const j = await r.json(); if (j.error) msg = j.error } catch {}
    throw new Error(msg)
  }
  const text = await r.text()
  return text ? JSON.parse(text) : null
}

export const api = {
  me: () => req('/me'),
  login: (username, password) => req('/auth/login', 'POST', { username, password }),
  logout: () => req('/auth/logout', 'POST'),
  changePassword: (old_password, new_password) => req('/auth/change-password', 'POST', { old_password, new_password }),
  backup: () => req('/backup', 'POST'),
  layoutReset: () => req('/layout/reset', 'POST'),

  systems: (q) => req('/systems' + (q ? '?q=' + encodeURIComponent(q) : '')),
  createStore: (b) => req('/systems', 'POST', b),
  updateSystem: (id, b) => req('/systems/' + id, 'PUT', b),
  deleteSystem: (id) => req('/systems/' + id, 'DELETE'),

  stores: (params = '') => req('/stores' + params),
  createStore2: (b) => req('/stores', 'POST', b),
  updateStore: (id, b) => req('/stores/' + id, 'PUT', b),
  deleteStore: (id) => req('/stores/' + id, 'DELETE'),

  connections: (q) => req('/connections' + (q ? '?q=' + encodeURIComponent(q) : '')),
  createConnection: (b) => req('/connections', 'POST', b),
  updateConnection: (id, b) => req('/connections/' + id, 'PUT', b),
  deleteConnection: (id) => req('/connections/' + id, 'DELETE'),

  graph: () => req('/graph'),
  audit: () => req('/audit'),
  revisions: (params) => req('/revisions' + params),
  restore: (id) => req('/revisions/' + id + '/restore', 'POST'),

  users: () => req('/users'),
  createUser: (b) => req('/users', 'POST', b),
  updateUser: (id, b) => req('/users/' + id, 'PUT', b),
  deleteUser: (id) => req('/users/' + id, 'DELETE'),

  odooCheck: (b) => req('/odoo/check', 'POST', b),
  odooImport: (b) => req('/odoo/import', 'POST', b),

  introspectMySQL: (b) => req('/introspect/mysql', 'POST', b),
  introspectPostgres: (b) => req('/introspect/postgres', 'POST', b),
  introspectOData: (b) => req('/introspect/odata', 'POST', b),
  introspectImport: (b) => req('/introspect/import', 'POST', b),

  annotations: () => req('/annotations'),
  createAnnotation: (b) => req('/annotations', 'POST', b),
  updateAnnotation: (id, b) => req('/annotations/' + id, 'PUT', b),
  deleteAnnotation: (id) => req('/annotations/' + id, 'DELETE'),
}

export function exportCSV(name) {
  window.open('/api/export/' + name + '.csv', '_blank')
}

export function exportXLSX() {
  window.open('/api/export/all.xlsx', '_blank')
}