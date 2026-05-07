# Prompt Refinement Guide (Execution-Oriented)

This guide ensures all prompts are transformed into structured, downstream-ready inputs.

---

## 1. Always Start with Intent Extraction

Every input must answer:

- What does the user want?
- What type of output is expected?

Never skip this step.

---

## 2. Normalize Before Improving

Even clear prompts should be:
- rewritten for consistency
- cleaned for clarity
- structured properly

### Example:
Input:
"fastapi api how to build"

Normalized:
"Explain how to build a REST API using FastAPI"

---

## 3. Add Structure Systematically

Enhance prompts with:

- Output format (steps, bullets, explanation)
- Scope (overview vs deep dive)
- Constraints (only if implied)

---

## 4. Avoid Over-Engineering

Do NOT:
- add unnecessary constraints
- make prompt longer without benefit
- change original intent

---

## 5. Detect Critical Ambiguity

Ask:

👉 “Will different interpretations change the output significantly?”

If NO → refine  
If YES → ask question  

---

## 6. Clarification Strategy

Use ask_questions ONLY when required.

### Strict Rules:
- 1 question only
- 4 options only
- ≤ 6 words per option

---

## 7. Refinement Template

Use internally:

1. Intent → What is the goal?
2. Gaps → What is unclear?
3. Structure → How should output look?
4. Final → Clean, explicit prompt

---

## 8. Output Standard

A refined prompt must:

- be self-contained
- be unambiguous
- define expected output clearly
- be ready for direct execution

---

## 9. Anti-Patterns

Avoid:

- Passing raw input
- Over-questioning
- Adding assumptions
- Multiple interpretations left unresolved

---

## 10. Golden Rule

Refinement is mandatory.

If clarity is sufficient → improve it  
If clarity is insufficient → ask once  

Never skip refinement.