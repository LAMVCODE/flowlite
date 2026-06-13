# FlowLite

Plataforma SaaS de flujos de aprobación para empresas.

**Stack:** React + Vite (Vercel) / FastAPI (Render) / Supabase PostgreSQL + Storage

---

## 1. Crear proyecto en Supabase

1. Ve a [supabase.com](https://supabase.com) y crea un nuevo proyecto.
2. En **Settings → Database** copia la connection string (modo `Transaction` o `Session`).
3. En **Settings → API** copia:
   - `Project URL` → `SUPABASE_URL`
   - `anon` key → `SUPABASE_ANON_KEY`
   - `service_role` key → `SUPABASE_SERVICE_KEY`

## 2. Ejecutar la migración SQL

1. En el dashboard de Supabase abre **SQL Editor**.
2. Abre el archivo `backend/migrations/001_initial_schema.sql`.
3. Pega el contenido completo y haz clic en **Run**.

## 3. Configurar variables de entorno

### Backend

```bash
cd backend
cp .env.example .env
# Edita .env con tus credenciales reales
```

### Frontend

```bash
cd frontend
cp .env.example .env
# Edita VITE_API_URL si el backend no corre en localhost:8000
```

## 4. Correr el backend

```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload
```

El API estará disponible en `http://localhost:8000`.  
Documentación interactiva: `http://localhost:8000/docs`

## 5. Correr el frontend

```bash
cd frontend
npm install
npm run dev
```

El frontend estará disponible en `http://localhost:5173`.

## 6. Crear el primer usuario admin

Ejecuta el siguiente SQL en el **SQL Editor** de Supabase, reemplazando los valores:

```sql
-- 1. Crear empresa
INSERT INTO companies (name, slug)
VALUES ('Mi Empresa', 'mi-empresa');

-- 2. Crear usuario admin (el password_hash corresponde a tu contraseña con bcrypt)
-- Genera el hash en Python: from passlib.context import CryptContext; CryptContext(schemes=["bcrypt"]).hash("tu_password")
INSERT INTO users (company_id, name, email, password_hash, role)
SELECT id, 'Admin', 'admin@mi-empresa.com', '$2b$12$HASH_AQUI', 'admin'
FROM companies WHERE slug = 'mi-empresa';
```

Para generar el hash de contraseña desde Python:

```python
from passlib.context import CryptContext
print(CryptContext(schemes=["bcrypt"]).hash("tu_contraseña_aqui"))
```

---

## Criterios de aceptación

- `GET /health` → `{"status": "ok"}`
- `POST /auth/login` con credenciales válidas → tokens JWT
- `GET /auth/me` con token válido → datos del usuario
- Login exitoso redirige a `/dashboard`
- `/dashboard` sin token redirige a `/login`
- Token expirado ejecuta refresh automático
