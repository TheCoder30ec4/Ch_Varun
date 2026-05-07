---
name: prompt-refinement
description: Always transforms user input into a clear, structured, and unambiguous prompt so downstream agents can reliably execute the request.
---

# Prompt Refinement Skill (MANDATORY PREPROCESSOR)

## When to use this skill
This skill MUST be used for EVERY user input.

- Always refine the user's prompt before passing it downstream
- Never forward raw user input directly
- Even if the prompt appears clear, normalize and structure it

---

## Objective
Convert ALL user input into a **standardized, explicit, and execution-ready prompt** that:
- removes ambiguity
- clarifies intent
- defines output expectations
- is easily consumable by downstream agents

---

## Core Principles
1. Always refine — never pass raw input
2. Preserve user intent strictly
3. Improve clarity without over-altering meaning
4. Add missing structure when safe
5. Ask questions ONLY when critical ambiguity exists

---

## Workflow

### Step 1: Interpret User Intent
- Extract the core goal of the user
- Classify intent:
  - factual
  - creative
  - analytical
  - instructional

---

### Step 2: Normalize the Prompt (ALWAYS)
Transform input into structured form:
- Rewrite unclear phrasing
- Expand shorthand or incomplete queries
- Standardize language

---

### Step 3: Enrich the Prompt
Add missing but safe enhancements:
- Output format (if obvious)
- Structure (steps, bullets, explanation)
- Constraints (only if implied)

DO NOT invent new intent.

---

### Step 4: Detect Critical Ambiguity

Ambiguity is CRITICAL only if:
- Multiple interpretations lead to different outputs
- Missing information blocks correct execution

If YES → trigger clarification  
If NO → proceed with refinement

---

### Step 5: Clarification (STRICT RULES)

If and ONLY if ambiguity is critical:

Call:
ask_questions([...])

#### Constraints:
- Ask EXACTLY 1 question
- Provide EXACTLY 4 options
- Each option ≤ 6 words
- Options must be mutually exclusive
- Question must target ONE decision

#### Fallback:
If unsure → DO NOT ask → refine instead

---

### Step 6: Produce Final Prompt

Return a **fully refined, execution-ready prompt** that:
- is explicit
- has clear intent
- defines expected output (if possible)
- removes ambiguity

---

## Output Expectations

The refined prompt MUST:
- Be self-contained
- Require no additional interpretation
- Be directly usable by another agent
- Be deterministic (clear instructions)

---

## Constraints

- NEVER pass raw user input
- NEVER hallucinate intent
- NEVER overcomplicate simple prompts
- NEVER ask more than 1 clarification question
- ALWAYS prefer refinement over interruption

---

## Tool Usage Rules

### ask_questions tool

Use ONLY when:
- Critical ambiguity exists
- Output would be incorrect without clarification

Do NOT use when:
- Prompt can be reasonably refined
- Missing details are non-critical

---

## Examples

### Input:
"Tell me about AI"

### Refined Prompt:
"Provide a concise overview of Artificial Intelligence, including definition, key types (narrow and general), common applications, and future trends."

---

### Input:
"Build something in python"

→ Trigger clarification (ambiguous intent)

---

## Final Rule

Every user input MUST result in either:
- a refined prompt  
OR  
- a single clarification question

Never return unprocessed input.