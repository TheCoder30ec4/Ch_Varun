from google.adk.agents import LlmAgent
from ...utils.LLM import get_chat_model
from ...Prompts.Chat import instructions, description
from ...Prompts.GuideLines import static_instructions
from ...tools.email_tool import send_email

ChatAgent = LlmAgent(
    name="Chat_Agent",
    model=get_chat_model(),
    static_instruction=static_instructions,
    instruction=instructions,
    description=description,
    tools=[send_email],
)