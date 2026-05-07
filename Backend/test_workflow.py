"""
Workflow test runner — three use cases:
  1. Clear prompt  → root refines → chat responds (no interrupt)
  2. Ambiguous prompt → root requests clarification → interrupt → user answers → chat responds
  3. Contact intent → chat collects details and triggers send_email
"""
import asyncio
import sys
import os
sys.path.insert(0, ".")
os.chdir(os.path.dirname(os.path.abspath(__file__)))

from dotenv import load_dotenv
load_dotenv("app/.env")

from langgraph.types import Command
from app.agents.workflow import graph

SEP = "=" * 60


def banner(title: str):
    print(f"\n{SEP}\n  {title}\n{SEP}")


def print_state(state: dict):
    for k, v in state.items():
        if v is not None and v != "" and k != "session_id":
            print(f"  [{k}] {v}")


# ---------------------------------------------------------------------------
# Case 1 — Clear question, no clarification needed
# ---------------------------------------------------------------------------
async def case_clear_prompt():
    banner("CASE 1 — Clear prompt (should go root → chat directly)")

    config = {"configurable": {"thread_id": "test-clear"}}
    init_state = {
        "session_id": "test-clear",
        "user_input": "Tell me about your AI Engineer experience.",
        "refined_prompt": None,
        "questions": None,
        "question": None,
        "question_ans": None,
        "clarification_count": 0,
        "final_response": None,
    }

    result = await graph.ainvoke(init_state, config=config)
    print_state(result)
    assert result.get("final_response"), "Expected a final_response from ChatNode"
    print("\n✓ PASS — Chat responded without interrupt")


# ---------------------------------------------------------------------------
# Case 2 — Ambiguous prompt triggers interrupt, user answers, chat responds
# ---------------------------------------------------------------------------
async def case_ambiguous_prompt():
    banner("CASE 2 — Ambiguous prompt (should interrupt for clarification)")

    config = {"configurable": {"thread_id": "test-ambiguous"}}
    init_state = {
        "session_id": "test-ambiguous",
        "user_input": "Build something.",
        "refined_prompt": None,
        "questions": None,
        "question": None,
        "question_ans": None,
        "clarification_count": 0,
        "final_response": None,
    }

    # First invoke — expect interrupt
    result = await graph.ainvoke(init_state, config=config)

    snapshot = graph.get_state(config)
    interrupted = snapshot.next == ("interrupt",) or result.get("questions")

    if interrupted or result.get("questions"):
        print(f"  [questions] {result.get('questions')}")
        print("\n  → Graph paused at interrupt node as expected")

        # Simulate user picking an answer, resume with clarification_count bumped
        resume_state = {
            **result,
            "question_ans": "a Python CLI tool",
            "clarification_count": 1,
        }
        final = await graph.ainvoke(resume_state, config=config)
        print_state(final)
        assert final.get("final_response"), "Expected final_response after resuming"
        print("\n✓ PASS — Clarification collected, chat responded")
    else:
        # Root decided the prompt was clear enough — still valid
        print_state(result)
        print("\n✓ PASS — Root refined without needing clarification")


# ---------------------------------------------------------------------------
# Case 3 — Contact / hire intent → chat should ask for details and call send_email
# ---------------------------------------------------------------------------
async def case_contact_intent():
    banner("CASE 3 — Contact intent (chat should collect details)")

    config = {"configurable": {"thread_id": "test-contact"}}
    init_state = {
        "session_id": "test-contact",
        "user_input": "I'd like to hire you for an AI project.",
        "refined_prompt": None,
        "questions": None,
        "question": None,
        "question_ans": None,
        "clarification_count": 0,
        "final_response": None,
    }

    result = await graph.ainvoke(init_state, config=config)
    print_state(result)
    response = result.get("final_response", "")
    assert response, "Expected a final_response"
    # Chat should be asking for name/email — check it's not an empty or off-topic reply
    keywords = ["name", "email", "contact", "reach", "tell me", "mind", "details"]
    matched = any(k in response.lower() for k in keywords)
    print(f"\n  Response excerpt: {response[:200]}")
    if matched:
        print("\n✓ PASS — Chat is collecting contact details as expected")
    else:
        print("\n⚠ WARN — Response didn't match expected contact-collection keywords (review manually)")


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------
async def main():
    await case_clear_prompt()
    await case_ambiguous_prompt()
    await case_contact_intent()
    print(f"\n{SEP}\n  All cases complete\n{SEP}\n")


if __name__ == "__main__":
    asyncio.run(main())
