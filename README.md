# Sistema de Unificación de Información

Sistema full‑stack (Node.js + MongoDB + Vanilla JS) para unificar información de diferentes áreas de trabajo mediante carga de Excel, con acceso por roles y dashboards por área.

## Áreas

Actualmente configuradas:
- **Administración**
- **Gastos**
- **Jurídico**
- **Rentas**

## Requisitos

- Node.js (>=18)
- MongoDB (local o Atlas)

## Instalación

```bash
npm install
```

Configurar variables de entorno en `.env`:
```
MONGO_URI=mongodb+srv://...
JWT_SECRET=...
PORT=5000
```

## Poblar datos iniciales

```bash
node seed.js
```

Crea los siguientes usuarios:
| Usuario | Contraseña | Rol | Área |
|---|---|---|---|
| admin | admin123 | super_admin | — |
| user_administración | user123 | area_user | Administración |
| user_gastos | user123 | area_user | Gastos |
| user_jurídico | user123 | area_user | Jurídico |
| user_rentas | user123 | area_user | Rentas |

## Uso

```bash
node server.js
```

Abrir `http://localhost:5000`

### Funcionalidades

- **Login** con JWT (rol super_admin o area_user)
- **Dashboard** con total de registros y conteo por área
- **Pestañas por área** — cada área tiene su propia pestaña con carga de Excel y tabla de registros
  - Super admin ve todas las pestañas
  - Usuario de área solo ve su área
- **Carga de Excel** — cada archivo va a un área específica; el área se asigna por pestaña (super admin elige, area_user tiene la suya fija)
- **Tabla paginada** con búsqueda por `inmueble_id`
- **Edición por campos** (no JSON) y eliminación de registros
- **Administración de usuarios** (super admin): crear, editar, activar/desactivar, eliminar
- **Administración de áreas** (super admin): crear y eliminar áreas (al crear una nueva área aparece su pestaña automáticamente)

## API Endpoints

### Autenticación
- `POST /register` — registrar usuario
- `POST /login` — iniciar sesión (devuelve JWT)
- `GET /me` — datos del usuario actual

### Inmuebles
- `POST /upload` — subir Excel (multipart, requiere `file` y `area`)
- `GET /inmuebles` — listar (query: `page`, `limit`, `search`, `area`)
- `GET /inmuebles/:id` — obtener por `_id`
- `PUT /inmuebles/:id` — actualizar por `_id`
- `DELETE /inmuebles/:id` — eliminar por `_id`

### Dashboard
- `GET /dashboard/summary` — totales por área

### Áreas
- `GET /areas` — listar áreas
- `POST /areas` — crear área (super_admin)
- `DELETE /areas/:id` — eliminar área (super_admin)

### Admin (super_admin)
- `GET /admin/users` — listar usuarios
- `POST /admin/users` — crear usuario
- `PUT /admin/users/:id` — actualizar usuario
- `DELETE /admin/users/:id` — eliminar usuario
- `PATCH /admin/users/:id/toggle-active` — activar/desactivar

## Estructura del Proyecto

```
├── server.js          Servidor Express (rutas, middleware)
├── seed.js            Poblado inicial de datos
├── models/
│   ├── User.js        Esquema de usuario
│   ├── Inmueble.js    Esquema de inmueble (inmueble_id, area, data)
│   └── Area.js        Esquema de área
├── public/
│   ├── index.html     Interfaz de usuario
│   ├── style.css      Estilos
│   ├── script.js      Lógica del frontend
│   └── auth.js        Manejo de JWT (login/logout/token)
└── .env               Variables de entorno
```

## Reglas de Negocio

- Cada fila del Excel se inserta como un nuevo documento (se permiten `inmueble_id` duplicados)
- El identificador único de cada registro es el `_id` de MongoDB
- El área se asigna por archivo, no por fila
- Un usuario de área solo puede ver/editar/eliminar registros de su propia área
- Los usuarios desactivados no pueden iniciar sesión
