from google.adk.agents import LlmAgent
from ...utils.LLM import get_model
from ...Prompts.Root import instructions, description
from google.adk.tools import skill_toolset
from google.adk.skills import load_skill_from_dir
from ...tools.Clarify_tool import ask_questions
import pathlib

prompt_refinement_skill = load_skill_from_dir(
    pathlib.Path(__file__).parent.parent.parent / "skills" / "prompt-refinement"
)

skillset = skill_toolset.SkillToolset(
    skills=[prompt_refinement_skill]
)

RootAgent = LlmAgent(
    name="Root_Agent",
    model=get_model(),
    instruction=instructions,
    description=description,
    tools=[skillset, ask_questions],
)