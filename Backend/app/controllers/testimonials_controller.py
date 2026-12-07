"""Testimonials. Public list shows published only; writes require admin JWT."""
from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database.core import get_db
from app.models.tables import Testimonial as TestimonialRow
from app.schemas.testimonials import Testimonial, TestimonialIn
from app.services import content_service
from app.services.auth_service import optional_admin, require_admin

router = APIRouter(prefix="/testimonials", tags=["testimonials"])


@router.get("", response_model=list[Testimonial])
def list_testimonials(
    include_unpublished: bool = False,
    is_admin: bool = Depends(optional_admin),
    db: Session = Depends(get_db),
):
    if include_unpublished and not is_admin:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Admin token required")
    q = select(TestimonialRow).order_by(TestimonialRow.sort_order, TestimonialRow.created_at)
    if not include_unpublished:
        q = q.where(TestimonialRow.published.is_(True))
    return list(db.scalars(q).all())


@router.post("", response_model=Testimonial, status_code=status.HTTP_201_CREATED)
def create_testimonial(body: TestimonialIn, db: Session = Depends(get_db), _: str = Depends(require_admin)):
    return content_service.create(db, TestimonialRow, body.model_dump())


@router.put("/{testimonial_id}", response_model=Testimonial)
def update_testimonial(
    testimonial_id: uuid.UUID, body: TestimonialIn,
    db: Session = Depends(get_db), _: str = Depends(require_admin),
):
    try:
        return content_service.update(db, TestimonialRow, testimonial_id, body.model_dump())
    except content_service.NotFoundError:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Testimonial not found")


@router.delete("/{testimonial_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_testimonial(testimonial_id: uuid.UUID, db: Session = Depends(get_db), _: str = Depends(require_admin)):
    try:
        content_service.delete(db, TestimonialRow, testimonial_id)
    except content_service.NotFoundError:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Testimonial not found")
