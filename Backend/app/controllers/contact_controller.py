from fastapi import APIRouter, HTTPException, status

from app.schemas.contact import ContactRequest, ContactResponse
from app.services.contact_service import ContactEmailError, send_contact_emails

router = APIRouter(prefix="/contact", tags=["contact"])


@router.post("", response_model=ContactResponse)
def submit_contact(body: ContactRequest) -> ContactResponse:
    try:
        send_contact_emails(body)
    except ContactEmailError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc

    return ContactResponse(ok=True, message="Message sent.")
