from .agent import ChatAgent
from ...utils.async_agent_runner import log_events
from ...utils.context import ctx
from ...Schemas.State import AgentState


async def ChatNode(state: AgentState) -> AgentState:
    user_input = state.get("refined_prompt") or state["user_input"]

    final_response, _ = await ctx.run(
        agent=ChatAgent,
        user_input=user_input,
        session_id=state["session_id"],
        on_event=log_events(text=True),
        stream=False,
    )

    state["final_response"] = final_response
    return state
