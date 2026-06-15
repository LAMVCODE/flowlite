# FlowLite — Sprint 9: Doble aprobador secuencial + Preview de archivos

## Contexto del proyecto
FlowLite es una plataforma SaaS de flujos de aprobación para empresas.
Stack: React + Vite + Tailwind + shadcn/ui (frontend) / FastAPI + psycopg2 síncrono (backend) / Supabase PostgreSQL.

Sprints anteriores completos 1-8. MVP funcional en producción.

Patrones establecidos a mantener:
- Backend: def síncronos (NO async), psycopg2, SQLAlchemy síncrono
- Frontend: shadcn/ui + Tailwind + React Query + sonner para toasts
- company_id siempre viene del current_user, nunca del frontend
- Errores en español

---

## Feature 1: Doble aprobador secuencial

### Lógica del flujo
Aprobador A → (aprueba) → Aprobador B → Aprobado final
Aprobador A → (rechaza) → Rechazado (no pasa a B)
Aprobador A → (corrección) → Solicitante corrige → vuelve a Aprobador A

Si el tipo de solicitud no tiene second_approver_id, el flujo es simple (igual que antes).
Si tiene second_approver_id, el flujo es doble secuencial.

### BACKEND

#### 1. Migración SQL
Ejecutar en Supabase SQL Editor:
```sql
ALTER TABLE request_types 
ADD COLUMN second_approver_id UUID REFERENCES users(id) NULL;
```

#### 2. app/models/request_type.py
Agregar campo:
- second_approver_id (UUID, ForeignKey users.id, nullable)
- Relationship: second_approver → User

#### 3. app/schemas/request_type.py
- RequestTypeCreate: agregar second_approver_id (optional UUID)
- RequestTypeUpdate: agregar second_approver_id (optional UUID)
- RequestTypeResponse: agregar second_approver: objeto con id, name, email (nullable)

#### 4. app/routers/request_types.py
- Validar que second_approver_id pertenezca a la misma company
- Validar que tenga rol approver o admin
- Incluir second_approver en todas las respuestas con selectinload
- No permitir que default_approver_id y second_approver_id sean el mismo usuario

#### 5. app/routers/requests.py

##### POST /requests (modificar)
Al crear solicitud, si el tipo tiene aprobadores:
1. Si tiene solo default_approver_id:
   - Crear 1 approval_step: step_order=1, approver=default_approver, status='pending'
2. Si tiene default_approver_id Y second_approver_id:
   - Crear 2 approval_steps:
     step_order=1, approver=default_approver, status='pending'
     step_order=2, approver=second_approver, status='waiting'
     (el segundo empieza en 'waiting', no en 'pending')

Agregar 'waiting' como estado válido para approval_steps.

##### POST /requests/{id}/approve (modificar)
Lógica actual: aprueba y cierra el flujo.
Nueva lógica:
1. Aprobar el step actual (status='approved', decided_at=now())
2. Buscar si existe un step con step_order = step_actual.step_order + 1
3. Si existe step siguiente (status='waiting'):
   - Cambiar ese step a status='pending'
   - Mantener la solicitud en status='pending' (no cambiar a 'approved' aún)
   - Registrar en audit_log: action='approved_step1', 
     detail=f'Aprobado por {actor_name}. Pendiente segunda aprobación.'
   - Enviar correo al segundo aprobador: notify_new_request_to_approver
4. Si NO existe step siguiente (era el último):
   - Cambiar solicitud a status='approved'
   - Registrar en audit_log: action='approved'
   - Enviar correo al solicitante: notify_request_approved

##### POST /requests/{id}/reject (sin cambios en lógica)
Rechazar siempre termina el flujo independiente del step.
Cambiar todos los steps 'waiting' a 'cancelled' también.
Registrar en audit_log: action='rejected'

##### POST /requests/{id}/request-correction (sin cambios en lógica)
Solicitar corrección siempre vuelve al step 1.
Al reenviar (submit), resetear:
- Step actual → status='pending'  
- Steps waiting → mantener en 'waiting'
- Steps de steps anteriores aprobados → resetear a 'pending' si step_order=1

#### 6. Agregar función en email_service.py
```python
def notify_second_approver(approver_email, approver_name,
    first_approver_name, requester_name, request_title, 
    request_id, frontend_url) -> bool:
```
Asunto: "Solicitud lista para tu revisión — {request_title}"
Cuerpo: "{first_approver_name} ya aprobó esta solicitud. Ahora requiere tu revisión."

---

### FRONTEND

#### pages/admin/RequestTypesPage.jsx (modificar)
Modal crear/editar tipo de solicitud:
Agregar campo "Segundo aprobador (opcional)" después del campo "Aprobador por defecto":
- Select con usuarios de la company con rol approver o admin
- Opción vacía "Sin segundo aprobador"
- Si se selecciona el mismo usuario que el primer aprobador, mostrar error
  "El segundo aprobador debe ser diferente al primero"

Tabla de tipos de solicitud:
Agregar columna "2° Aprobador" después de "Aprobador":
- Mostrar nombre si existe, "—" si no tiene

#### pages/requests/RequestDetailPage.jsx (modificar)

Card "Aprobación" en columna derecha:
Mostrar todos los approval_steps ordenados por step_order:

Para cada step mostrar:
- Número de paso: "Paso 1" / "Paso 2"
- Avatar + nombre del aprobador
- Badge de estado:
  pending → "Pendiente" (amarillo)
  waiting → "En espera" (gris)
  approved → "Aprobado" (verde)
  rejected → "Rechazado" (rojo)
  correction_requested → "Corrección solicitada" (naranja)
  cancelled → "Cancelado" (gris oscuro)
- Comentario si existe
- Fecha de decisión si existe

Timeline (audit_log):
Agregar traducción para action='approved_step1':
"aprobó el primer paso — pendiente segunda aprobación"

Botones de acción:
La lógica de mostrar botones aprobar/rechazar/corrección debe verificar
que el approval_step del usuario actual esté en status='pending' 
(no 'waiting'). Esto ya debería funcionar si el backend solo cambia
a pending el step correcto.

---

## Feature 2: Preview de archivos

### BACKEND

#### app/routers/files.py
Agregar endpoint:
##### GET /requests/{request_id}/files/{file_id}/preview
Genera URL firmada igual que /download pero con disposition 'inline'
para que el navegador muestre el archivo en vez de descargarlo.

Solo funciona bien para: PDF, imágenes (jpg, png, gif).
Para otros tipos (Word, Excel, ZIP) retornar la URL de download normal.

```python
PREVIEWABLE_TYPES = [
    'application/pdf',
    'image/jpeg', 
    'image/png',
    'image/gif'
]

def get_preview_url(storage_path: str, mime_type: str) -> str:
    if mime_type in PREVIEWABLE_TYPES:
        # URL firmada con disposition inline
        return supabase_client.storage.from_(BUCKET_NAME).create_signed_url(
            storage_path, 
            SIGNED_URL_EXPIRY,
            options={"download": False}
        )['signedURL']
    else:
        return get_signed_url(storage_path)
```

Agregar preview_url en FileResponse schema junto a download_url.
Generar ambas URLs al consultar archivos.

### FRONTEND

#### components/requests/FileAttachments.jsx (modificar)

Para cada archivo agregar botón "Ver" (ícono ojo) antes del botón descargar.
Solo mostrar botón "Ver" para PDF e imágenes.
Para otros tipos solo mostrar "Descargar".

Al hacer click en "Ver":
- Abrir modal/dialog con el preview del archivo
- Para PDF e imágenes: mostrar en un <iframe> o <img> dentro del modal
- El modal debe tener:
  - Header con nombre del archivo
  - Botón X para cerrar
  - Botón "Descargar" en el header
  - Área de preview (height: 70vh)

```jsx
// Para imágenes:
<img src={file.preview_url} alt={file.original_filename} 
     className="max-w-full max-h-full object-contain" />

// Para PDF:
<iframe src={file.preview_url} className="w-full h-full" 
        title={file.original_filename} />
```

El modal debe usar Dialog de shadcn/ui con className="max-w-4xl".

---

## Migración SQL requerida( realizada por Luis OK)
Ejecutar en Supabase antes de desplegar:
```sql
ALTER TABLE request_types 
ADD COLUMN second_approver_id UUID REFERENCES users(id) NULL;
```

---

## Criterios de aceptación

### Doble aprobador:
- [ ] Tipos de solicitud pueden configurar segundo aprobador
- [ ] Al crear solicitud con doble aprobador se crean 2 approval_steps
- [ ] Step 2 empieza en status='waiting'
- [ ] Al aprobar step 1, step 2 cambia a 'pending'
- [ ] Solicitud no se aprueba hasta que ambos aprueben
- [ ] Al rechazar en cualquier step, flujo termina
- [ ] Segundo aprobador recibe correo cuando le toca revisar
- [ ] Card de aprobación muestra "Paso 1" y "Paso 2" con estados
- [ ] Badge "En espera" visible para step 2 mientras step 1 no aprueba

### Preview de archivos:
- [ ] Botón "Ver" aparece para PDF e imágenes
- [ ] Modal abre con preview del archivo
- [ ] PDF se muestra en iframe dentro del modal
- [ ] Imágenes se muestran con img tag
- [ ] Botón descargar disponible dentro del modal
- [ ] Para Word/Excel/ZIP solo aparece botón descargar