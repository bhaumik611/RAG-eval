import json
import os
from langchain_ollama import ChatOllama
from langchain_core.messages import SystemMessage, HumanMessage
from dotenv import load_dotenv

load_dotenv()

def generate_eval_set(docs: list, num_questions: int = 10) -> list[dict]:
    llm = ChatOllama(
        model=os.getenv("LLM_MODEL", "llama3.2"),
        base_url=os.getenv("OLLAMA_BASE_URL", "http://localhost:11434"),
        temperature=0.1,  # Lower temperature for more consistent JSON output
        timeout=60,  # Longer timeout for question generation
        request_timeout=60
    )

    context = "\n\n".join([d.page_content for d in docs[:8]])

    system_prompt = """You are an expert at creating evaluation datasets for RAG systems.
Given a document, generate factual question-answer pairs with clear, verifiable answers.
Focus on specific facts, numbers, names, and dates.

Return ONLY a valid JSON array in this exact format:
[{"question": "What is the capital of France?", "expected_answer": "Paris"}]

No markdown, no explanation, no backticks, no additional text. Just the JSON array."""

    user_prompt = f"Generate {num_questions} question-answer pairs from this document:\n\n{context}"

    response = llm.invoke([
        SystemMessage(content=system_prompt),
        HumanMessage(content=user_prompt)
    ])

    raw = response.content.strip()
    raw = raw.replace("```json", "").replace("```", "").strip()

    try:
        return json.loads(raw)
    except json.JSONDecodeError as e:
        print(f"[question_gen] JSON decode error: {e}")
        print(f"[question_gen] Raw response: {raw[:200]}...")
        
        # Try to extract JSON array more robustly
        import re
        # Find the JSON array pattern
        json_match = re.search(r'\[.*\]', raw, re.DOTALL)
        if json_match:
            json_str = json_match.group()
            try:
                return json.loads(json_str)
            except json.JSONDecodeError:
                pass
        
        # Fallback: try to find start and end brackets
        start = raw.find("[")
        end = raw.rfind("]") + 1
        if start != -1 and end > start:
            try:
                return json.loads(raw[start:end])
            except json.JSONDecodeError:
                pass
        
        # Last resort: return empty list
        print("[question_gen] Failed to parse JSON, returning empty list")
        print(f"[question_gen] Context length: {len(context)} characters")
        print(f"[question_gen] Raw LLM response preview: {raw[:500]}...")
        return []