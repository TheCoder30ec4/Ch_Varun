from google.adk.models.lite_llm import LiteLlm
from dotenv import load_dotenv
import os

load_dotenv()

_KEY = os.getenv("GROQ_API_KEY")


def get_model() -> LiteLlm:
    # qwen3-32b supports standard JSON tool calling on Groq.
    # reasoning_effort=none suppresses reasoning_content tokens via Groq URL param.
    return LiteLlm(model="groq/qwen/qwen3-32b", api_key=_KEY, extra_body={"reasoning_effort": "none"})


def get_chat_model() -> LiteLlm:
    return LiteLlm(model="groq/llama-3.3-70b-versatile", api_key=_KEY)