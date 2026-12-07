import logging

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status

from app.schemas.contact import ContactRequest, ContactResponse
from app.services.rate_limit import rate_limit
from app.services.contact_service import (
    ContactEmailError,
    require_email_config,
    send_contact_emails,
)

log = logging.getLogger(__name__)

router = APIRouter(prefix="/contact", tags=["contact"])


def _send(body: ContactRequest) -> None:
    """Deliver in the background; the visitor has already been told 'sent'."""
    try:
        send_contact_emails(body)
    except ContactEmailError:
        # Nothing to show the visitor at this point -- log it so a delivery
        # failure is at least visible in the server logs.
        log.exception("contact email delivery failed for %s", body.email)


@router.post(
    "",
    response_model=ContactResponse,
    dependencies=[Depends(rate_limit("contact", 3, 600))],
)
def submit_contact(body: ContactRequest, background: BackgroundTasks) -> ContactResponse:
    # Fail loudly *before* accepting if email isn't configured at all -- a
    # misconfigured server should not silently swallow messages.
    try:
        require_email_config()
    except ContactEmailError as exc:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, str(exc)) from exc
    # ponytail: BackgroundTasks, not Redis/Celery -- same instant response for
    # two emails, no broker or worker to run. Move to a real queue if delivery
    # needs retries or must survive a restart mid-send.
    background.add_task(_send, body)
    return ContactResponse(ok=True, message="Message sent.")
