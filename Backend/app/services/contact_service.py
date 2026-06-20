from __future__ import annotations

import smtplib
import ssl
from email.message import EmailMessage
from email.utils import formataddr

from app.config import settings
from app.schemas.contact import ContactRequest


class ContactEmailError(RuntimeError):
    """Raised when contact email delivery is unavailable or fails."""


def _sender() -> str:
    return settings.smtp_from_email or settings.smtp_username


def _recipient() -> str:
    return settings.contact_recipient_email or settings.admin_email


def _header_text(value: str) -> str:
    return " ".join(value.splitlines()).strip()


def _require_email_config() -> tuple[str, str]:
    sender = _sender()
    recipient = _recipient()
    if not settings.smtp_host or not sender:
        raise ContactEmailError("Contact email is not configured.")
    return sender, recipient


def _deliver(message: EmailMessage) -> None:
    try:
        if settings.smtp_use_ssl:
            context = ssl.create_default_context()
            with smtplib.SMTP_SSL(settings.smtp_host, settings.smtp_port, context=context, timeout=20) as smtp:
                if settings.smtp_username:
                    smtp.login(settings.smtp_username, settings.smtp_password)
                smtp.send_message(message)
            return

        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=20) as smtp:
            if settings.smtp_use_tls:
                smtp.starttls(context=ssl.create_default_context())
            if settings.smtp_username:
                smtp.login(settings.smtp_username, settings.smtp_password)
            smtp.send_message(message)
    except (OSError, smtplib.SMTPException) as exc:
        raise ContactEmailError("Could not send contact email.") from exc


def _admin_email(body: ContactRequest, sender: str, recipient: str) -> EmailMessage:
    name = _header_text(body.name)
    msg = EmailMessage()
    msg["Subject"] = f"New portfolio message from {name}"
    msg["From"] = formataddr((settings.smtp_from_name, sender))
    msg["To"] = recipient
    msg["Reply-To"] = formataddr((name, str(body.email)))
    msg.set_content(
        "\n".join(
            [
                "New message from your portfolio contact form.",
                "",
                f"Name: {name}",
                f"Email: {body.email}",
                "",
                "Message:",
                body.message,
            ]
        )
    )
    return msg


def _thank_you_email(body: ContactRequest, sender: str) -> EmailMessage:
    name = _header_text(body.name)
    msg = EmailMessage()
    msg["Subject"] = "Thanks for reaching out"
    msg["From"] = formataddr((settings.smtp_from_name, sender))
    msg["To"] = formataddr((name, str(body.email)))
    msg.set_content(
        "\n".join(
            [
                f"Hi {name},",
                "",
                "Thanks for reaching out. I received your message and will get back to you soon.",
                "",
                "Best,",
                "Varun",
            ]
        )
    )
    return msg


def send_contact_emails(body: ContactRequest) -> None:
    sender, recipient = _require_email_config()
    _deliver(_admin_email(body, sender, recipient))
    _deliver(_thank_you_email(body, sender))
