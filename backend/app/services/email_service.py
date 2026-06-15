from typing import Optional

import resend

from app.config import settings

_STYLES = """
body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;margin:0;padding:0;background:#f4f4f5;color:#18181b}
.container{max-width:600px;margin:40px auto;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,.1)}
.header{background:#1e293b;padding:24px 32px}
.header h1{color:#fff;margin:0;font-size:20px;font-weight:600}
.header span{color:#94a3b8;font-size:13px}
.body{padding:32px}
.body p{margin:0 0 16px;line-height:1.6;color:#3f3f46}
.request-card{background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:16px 20px;margin:20px 0}
.request-card .title{font-weight:600;font-size:16px;color:#0f172a}
.comment-box{background:#fef9c3;border-left:3px solid #eab308;padding:12px 16px;border-radius:0 6px 6px 0;margin:16px 0;color:#3f3f46;line-height:1.6}
.btn{display:inline-block;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;font-size:14px;margin-top:8px}
.btn-primary{background:#2563eb;color:#fff}
.btn-success{background:#16a34a;color:#fff}
.btn-danger{background:#dc2626;color:#fff}
.btn-warning{background:#d97706;color:#fff}
.footer{background:#f8fafc;padding:20px 32px;border-top:1px solid #e2e8f0}
.footer p{margin:0;font-size:12px;color:#94a3b8}
"""


def _wrap(body_html: str) -> str:
    return (
        '<!DOCTYPE html><html><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width">'
        f"<style>{_STYLES}</style></head><body>"
        '<div class="container">'
        '<div class="header"><h1>FlowLite</h1>'
        "<span>Gestión de flujos de aprobación</span></div>"
        f'<div class="body">{body_html}</div>'
        '<div class="footer"><p>Este correo fue enviado automáticamente por FlowLite. No responder.</p></div>'
        "</div></body></html>"
    )


def send_email(to: str, subject: str, html: str) -> bool:
    """Envía un email. Retorna True si exitoso, False si falla.
    Nunca lanza excepción — los correos no interrumpen el flujo principal."""
    if not settings.RESEND_API_KEY:
        print(f"[EMAIL DEBUG] To: {to} | Subject: {subject}")
        return True
    try:
        resend.api_key = settings.RESEND_API_KEY
        resend.Emails.send({
            "from": settings.RESEND_FROM_EMAIL,
            "to": to,
            "subject": subject,
            "html": html,
        })
        return True
    except Exception as exc:
        print(f"[EMAIL ERROR] {exc}")
        return False


def notify_new_request_to_approver(
    approver_email: str,
    approver_name: str,
    requester_name: str,
    request_title: str,
    request_id: str,
    frontend_url: str,
) -> bool:
    url = f"{frontend_url}/requests/{request_id}"
    body = (
        f"<p>Hola {approver_name},</p>"
        f"<p><strong>{requester_name}</strong> ha creado una nueva solicitud que requiere tu aprobación:</p>"
        f'<div class="request-card"><div class="title">{request_title}</div></div>'
        f'<a href="{url}" class="btn btn-primary">Revisar solicitud</a>'
    )
    return send_email(
        to=approver_email,
        subject=f"Nueva solicitud pendiente de aprobación — {request_title}",
        html=_wrap(body),
    )


def notify_request_approved(
    requester_email: str,
    requester_name: str,
    approver_name: str,
    request_title: str,
    request_id: str,
    comment: Optional[str],
    frontend_url: str,
) -> bool:
    url = f"{frontend_url}/requests/{request_id}"
    comment_block = (
        f'<div class="comment-box">{comment}</div>' if comment else ""
    )
    body = (
        f"<p>Hola {requester_name},</p>"
        f"<p><strong>{approver_name}</strong> ha aprobado tu solicitud:</p>"
        f'<div class="request-card"><div class="title">{request_title}</div></div>'
        f"{comment_block}"
        f'<a href="{url}" class="btn btn-success">Ver solicitud</a>'
    )
    return send_email(
        to=requester_email,
        subject=f"✓ Tu solicitud fue aprobada — {request_title}",
        html=_wrap(body),
    )


def notify_request_rejected(
    requester_email: str,
    requester_name: str,
    approver_name: str,
    request_title: str,
    request_id: str,
    comment: str,
    frontend_url: str,
) -> bool:
    url = f"{frontend_url}/requests/{request_id}"
    body = (
        f"<p>Hola {requester_name},</p>"
        f"<p><strong>{approver_name}</strong> ha rechazado tu solicitud:</p>"
        f'<div class="request-card"><div class="title">{request_title}</div></div>'
        f'<div class="comment-box">{comment}</div>'
        f'<a href="{url}" class="btn btn-danger">Ver solicitud</a>'
    )
    return send_email(
        to=requester_email,
        subject=f"✗ Tu solicitud fue rechazada — {request_title}",
        html=_wrap(body),
    )


def notify_correction_requested(
    requester_email: str,
    requester_name: str,
    approver_name: str,
    request_title: str,
    request_id: str,
    comment: str,
    frontend_url: str,
) -> bool:
    url = f"{frontend_url}/requests/{request_id}"
    body = (
        f"<p>Hola {requester_name},</p>"
        f"<p><strong>{approver_name}</strong> ha revisado tu solicitud y solicita correcciones:</p>"
        f'<div class="request-card"><div class="title">{request_title}</div></div>'
        f'<div class="comment-box">{comment}</div>'
        f'<a href="{url}" class="btn btn-warning">Corregir solicitud</a>'
    )
    return send_email(
        to=requester_email,
        subject=f"↩ Se solicitaron correcciones — {request_title}",
        html=_wrap(body),
    )


def notify_request_closed(
    requester_email: str,
    requester_name: str,
    request_title: str,
    request_id: str,
    frontend_url: str,
) -> bool:
    url = f"{frontend_url}/requests/{request_id}"
    body = (
        f"<p>Hola {requester_name},</p>"
        "<p>Tu solicitud ha sido cerrada exitosamente:</p>"
        f'<div class="request-card"><div class="title">{request_title}</div></div>'
        f'<a href="{url}" class="btn btn-primary">Ver solicitud</a>'
    )
    return send_email(
        to=requester_email,
        subject=f"Solicitud cerrada — {request_title}",
        html=_wrap(body),
    )


def notify_second_approver(
    approver_email: str,
    approver_name: str,
    first_approver_name: str,
    requester_name: str,
    request_title: str,
    request_id: str,
    frontend_url: str,
) -> bool:
    url = f"{frontend_url}/requests/{request_id}"
    body = (
        f"<p>Hola {approver_name},</p>"
        f"<p><strong>{first_approver_name}</strong> ya aprobó la siguiente solicitud de "
        f"<strong>{requester_name}</strong>. Ahora requiere tu revisión:</p>"
        f'<div class="request-card"><div class="title">{request_title}</div></div>'
        f'<a href="{url}" class="btn btn-primary">Revisar solicitud</a>'
    )
    return send_email(
        to=approver_email,
        subject=f"Solicitud lista para tu revisión — {request_title}",
        html=_wrap(body),
    )


def notify_request_cancelled(
    approver_email: str,
    approver_name: str,
    requester_name: str,
    request_title: str,
    frontend_url: str,
) -> bool:
    body = (
        f"<p>Hola {approver_name},</p>"
        f"<p><strong>{requester_name}</strong> ha cancelado la siguiente solicitud:</p>"
        f'<div class="request-card"><div class="title">{request_title}</div></div>'
        "<p>No se requiere ninguna acción de tu parte.</p>"
    )
    return send_email(
        to=approver_email,
        subject=f"Solicitud cancelada — {request_title}",
        html=_wrap(body),
    )
