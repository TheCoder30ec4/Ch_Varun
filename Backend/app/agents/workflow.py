from langgraph.graph import StateGraph, END
from langgraph.checkpoint.memory import MemorySaver

from .Schemas.State import AgentState
from .Node.RootNode.Node import RootNode
from .Node.ChatNode.Node import ChatNode
from .Node.InteruptNode.Node import ask_question


# ---------------------------------------------------------------------------
# Conditional edge: after RootNode decide where to go
# ---------------------------------------------------------------------------

def route_after_root(state: AgentState) -> str:
    """
    → interrupt  if RootNode needs clarification AND we haven't asked yet
    → chat       if prompt is refined (or clarification limit reached)
    """
    needs_clarification = bool(state.get("questions"))
    count = state.get("clarification_count", 0)

    if needs_clarification and count < 1:
        return "interrupt"
    return "chat"


# ---------------------------------------------------------------------------
# Build graph
# ---------------------------------------------------------------------------

def build_graph() -> StateGraph:
    builder = StateGraph(AgentState)

    builder.add_node("root", RootNode)
    builder.add_node("interrupt", ask_question)
    builder.add_node("chat", ChatNode)

    builder.set_entry_point("root")

    builder.add_conditional_edges(
        "root",
        route_after_root,
        {
            "interrupt": "interrupt",
            "chat": "chat",
        },
    )

    # After the user answers the clarification question, loop back to root
    # with the answer baked into state (clarification_count is now 1,
    # so root will be forced straight to chat on the next pass).
    builder.add_edge("interrupt", "root")

    builder.add_edge("chat", END)

    return builder


# ---------------------------------------------------------------------------
# Compiled graph (import this in your API layer)
# ---------------------------------------------------------------------------

checkpointer = MemorySaver()

graph = build_graph().compile(
    checkpointer=checkpointer,
    interrupt_before=["interrupt"],  # LangGraph pauses here for human input
)
