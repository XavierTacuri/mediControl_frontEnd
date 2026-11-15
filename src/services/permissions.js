// Espejo de la matriz RBAC real del backend
// (src/middlewares/requirePermission.js, ROLE_PERMISSIONS/computePermissions).
// Se copia aquí SOLO para decidir qué botones/acciones mostrar en la UI
// (evitar ofrecer una acción que el servidor va a rechazar con 403); el
// backend sigue siendo la autoridad final — cualquier intento no
// autorizado que llegue a la API de todas formas se rechaza allí, sin
// importar lo que este archivo calcule. Si la matriz real cambia, esta
// copia debe actualizarse (está documentada en el propio código del
// backend, no es un secreto).
const ROLE_PERMISSIONS = Object.freeze({
  doctor: Object.freeze([
    'patients:create',
    'patients:read',
    'patients:update',
    'appointments:create',
    'appointments:read',
    'appointments:update',
    'appointments:cancel',
  ]),
  secretary: Object.freeze([
    'patients:create',
    'patients:read',
    'patients:update',
    'patients:delete',
    'appointments:create',
    'appointments:read',
    'appointments:update',
    'appointments:cancel',
  ]),
  nurse: Object.freeze([]),
  admin: Object.freeze(['users:manage', 'clinic:configure']),
});

export function computePermissions(roles = []) {
  const permissions = new Set();
  for (const role of roles) {
    for (const permission of ROLE_PERMISSIONS[role] || []) {
      permissions.add(permission);
    }
  }
  return permissions;
}
