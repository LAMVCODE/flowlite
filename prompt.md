# FlowLite — Fix: cerrar solicitud también disponible para el solicitante

## Backend — app/routers/requests.py

Endpoint POST /requests/{id}/close:
Actualmente solo admin puede cerrar.

Cambiar lógica de permisos:
- Admin puede cerrar cualquier solicitud aprobada de su company
- Requester puede cerrar sus propias solicitudes si status='approved'

Código:
```python
if current_user.role not in ['admin', 'requester']:
    raise HTTPException(status_code=403, detail="Sin permisos para cerrar")

if current_user.role == 'requester' and request.requester_id != current_user.id:
    raise HTTPException(status_code=403, detail="Solo puedes cerrar tus propias solicitudes")
```

## Frontend — pages/requests/RequestDetailPage.jsx

El botón "Cerrar solicitud" actualmente aparece solo si rol=admin.
Cambiar condición para mostrarlo también al requester dueño:

```javascript
// Antes:
{user.role === 'admin' && request.status === 'approved' && (...)}

// Después:
{(user.role === 'admin' || 
  (user.role === 'requester' && request.requester?.id === user.id)) && 
  request.status === 'approved' && (...)}
```

## Criterios de aceptación
- [ ] Admin puede cerrar cualquier solicitud aprobada
- [ ] Requester ve botón "Cerrar solicitud" en sus propias solicitudes aprobadas
- [ ] Requester NO puede cerrar solicitudes de otros usuarios