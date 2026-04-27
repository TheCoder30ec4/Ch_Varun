from google.adk.agents.llm_agent import Agent
from .utils.read_file import read_file



root_agent = Agent(
    model='gemini-2.5-flash',
    name='root_agent',
    description=read_file('prompts/root_agent_prompts/description.md'),
    instruction=read_file('prompts/root_agent_prompts/instruction.md'),
)
