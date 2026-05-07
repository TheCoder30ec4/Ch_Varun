from langgraph.types import interrupt
from ...Schemas.State import AgentState

def ask_question(state: AgentState)->AgentState:
    value = interrupt(state['question'])
    
    return {"messages":[{"role":"assistant","Content":value}]}

