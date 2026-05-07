from .agent import RootAgent
from ...utils.async_agent_runner import log_events, AgentEvent, EventType
from ...utils.context import ctx
from ...Schemas.State import AgentState
import json
import re


def _parse_text(text: str) -> dict:
    """Extract JSON from model text, stripping any markdown code fences."""
    clean = re.sub(r'```[a-zA-Z]*\n?', '', text).replace('```', '').strip()
    match = re.search(r'\{.*\}', clean, re.DOTALL)
    if not match:
        raise ValueError(f"No JSON found in RootAgent response: {text!r}")
    return json.loads(match.group())


async def RootNode(state: AgentState) -> AgentState:

    if state.get("questions"):
        user_input = (
            f"Original User Request:\n{state['user_input']}\n\n"
            f"Clarification Question:\n{state['questions']}\n\n"
            f"User Answer:\n{state.get('question_ans')}"
        )
    else:
        user_input = state["user_input"]

    # Capture ask_questions tool result directly — it's already the structured output
    tool_result: dict | None = None
    base_handler = log_events(text=True, thoughts=True)

    def capturing_handler(event: AgentEvent):
        nonlocal tool_result
        if event.type is EventType.TOOL_RESULT and event.data.get("name") == "ask_questions":
            tool_result = event.data.get("response")
        base_handler(event)

    text, _ = await ctx.run(
        agent=RootAgent,
        user_input=user_input,
        session_id=state["session_id"],
        on_event=capturing_handler,
        stream=False,
    )

    # Prefer tool result (already structured), fall back to parsing model text
    output = tool_result if tool_result else _parse_text(text)

    if output.get("status") == "refined":
        state["refined_prompt"] = output["refined_prompt"]
        state["questions"] = None
        state["question"] = None
        state["question_ans"] = None

    elif output.get("status") == "clarification_needed":
        state["questions"] = output.get("questions")
        state["refined_prompt"] = None
        state["clarification_count"] = state.get("clarification_count", 0) + 1

    return state