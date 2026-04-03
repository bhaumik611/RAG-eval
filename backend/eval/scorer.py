import os
from langchain_ollama import ChatOllama
from langchain_core.messages import HumanMessage
from dotenv import load_dotenv

load_dotenv()

def _get_llm():
    return ChatOllama(
        model=os.getenv("LLM_MODEL", "llama3.2"),
        base_url=os.getenv("OLLAMA_BASE_URL", "http://localhost:11434"),
        temperature=0,
        timeout=15,  # Shorter timeout for scoring calls
        request_timeout=15
    )

def _parse_score(response: str) -> float:
    try:
        # Extract first float found in response
        import re
        matches = re.findall(r"0?\.\d+|1\.0|0|1", response.strip())
        if matches:
            return max(0.0, min(1.0, float(matches[0])))
        return 0.5
    except:
        return 0.5


def score_faithfulness(context: str, answer: str) -> float:
    llm = _get_llm()
    prompt = f"""Score the faithfulness of this answer from 0.0 to 1.0.
1.0 = every claim is supported by the context.
0.0 = answer contains facts not in the context.
Return ONLY a float between 0.0 and 1.0. Nothing else.

Context: {context}
Answer: {answer}"""
    response = llm.invoke([HumanMessage(content=prompt)])
    return _parse_score(response.content)


def score_relevance(question: str, context: str) -> float:
    llm = _get_llm()
    prompt = f"""Score how relevant this context is for answering the question from 0.0 to 1.0.
1.0 = context directly contains what's needed.
0.0 = context is completely unrelated.
Return ONLY a float between 0.0 and 1.0. Nothing else.

Question: {question}
Context: {context}"""
    response = llm.invoke([HumanMessage(content=prompt)])
    return _parse_score(response.content)


def score_correctness(expected: str, actual: str) -> float:
    llm = _get_llm()
    prompt = f"""Score how correct this answer is compared to the expected answer from 0.0 to 1.0.
1.0 = same meaning, even if worded differently.
0.0 = completely wrong or contradicts expected.
Return ONLY a float between 0.0 and 1.0. Nothing else.

Expected: {expected}
Actual: {actual}"""
    response = llm.invoke([HumanMessage(content=prompt)])
    return _parse_score(response.content)


def score_answer(question: str, context: str, answer: str, expected_answer: str) -> dict:
    faithfulness = score_faithfulness(context, answer)
    relevance = score_relevance(question, context)
    correctness = score_correctness(expected_answer, answer)
    overall = round((faithfulness + relevance + correctness) / 3, 4)

    return {
        "faithfulness": round(faithfulness, 4),
        "relevance": round(relevance, 4),
        "correctness": round(correctness, 4),
        "overall": overall
    }