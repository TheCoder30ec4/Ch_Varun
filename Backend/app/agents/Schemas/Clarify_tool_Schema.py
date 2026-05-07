from pydantic import BaseModel, Field, model_validator
from typing import List

class Question(BaseModel):
    question: str = Field(
        ...,
        description="A single clarification question targeting one decision."
    )
    options: List[str] = Field(
        ...,
        min_items=4,
        max_items=4,
        description="Exactly 4 mutually exclusive options, each ≤ 6 words."
    )

    @model_validator(mode="after")
    def validate_options(self):
        for opt in self.options:
            if len(opt.split()) > 6:
                raise ValueError(f"Option exceeds 6 words: '{opt}'")
        return self