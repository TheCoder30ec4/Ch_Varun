from pydantic import BaseModel, Field, model_validator
from typing import List, Optional, Literal
from .Clarify_tool_Schema import Question



class RootAgentOutput(BaseModel):
    status: Literal["refined", "clarification_needed"] = Field(
        ...,
        description="Indicates whether the prompt is refined or clarification is required."
    )

    refined_prompt: Optional[str] = Field(
        None,
        description="Final refined prompt ready for downstream agent. Must be present only when status='refined'."
    )

    questions: Optional[List[Question]] = Field(
        None,
        description="Clarification questions. Must be present only when status='clarification_needed'."
    )

    @model_validator(mode="after")
    def validate_logic(self):
        # Case 1: refined
        if self.status == "refined":
            if not self.refined_prompt:
                raise ValueError("refined_prompt must be provided when status='refined'")
            if self.questions is not None:
                raise ValueError("questions must be None when status='refined'")

        # Case 2: clarification
        if self.status == "clarification_needed":
            if not self.questions:
                raise ValueError("questions must be provided when status='clarification_needed'")
            if len(self.questions) != 1:
                raise ValueError("Exactly 1 question is allowed")
            if self.refined_prompt is not None:
                raise ValueError("refined_prompt must be None when clarification is needed")

        return self