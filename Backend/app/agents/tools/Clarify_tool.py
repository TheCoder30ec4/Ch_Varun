def ask_questions(
    question: str,
    option_1: str,
    option_2: str,
    option_3: str,
    option_4: str,
) -> dict:
    """
    Ask a single clarification question with exactly 4 options.
    Use this when the user's intent is ambiguous and one key decision
    must be resolved before proceeding.

    Args:
        question: The clarification question to ask.
        option_1: First choice (max 6 words).
        option_2: Second choice (max 6 words).
        option_3: Third choice (max 6 words).
        option_4: Fourth choice (max 6 words).
    """
    return {
        "status": "clarification_needed",
        "questions": [
            {
                "question": question,
                "options": [option_1, option_2, option_3, option_4],
            }
        ],
    }