from typing import TypedDict, List, Optional
from .Clarify_tool_Schema import Question


class AgentState(TypedDict):
    session_id: str
    user_input: str
    refined_prompt: Optional[str]
    questions: Optional[List[Question]]
    question: Optional[Question]
    question_ans: Optional[str]
    clarification_count: int
    final_response: Optional[str]
