import os
from langchain_ollama import ChatOllama
from langchain_core.messages import HumanMessage
from dotenv import load_dotenv

load_dotenv()

def multi_query_retrieve(question: str, vectorstore, k: int = 5) -> tuple[list, str]:
    llm = ChatOllama(
        model=os.getenv("LLM_MODEL", "llama3.2"),
        base_url=os.getenv("OLLAMA_BASE_URL", "http://localhost:11434"),
        temperature=0.4,
        timeout=20,  # Timeout for query rephrasing
        request_timeout=20
    )

    rephrase_prompt = f"""Generate 3 different ways to ask this question.
Return ONLY the 3 questions, one per line. No numbering, no explanation.
Question: {question}"""

    response = llm.invoke([HumanMessage(content=rephrase_prompt)]).content
    variants = [q.strip() for q in response.strip().split("\n") if q.strip()]

    all_docs = []
    seen_content = set()

    for query in [question] + variants[:3]:
        results = vectorstore.similarity_search(query, k=k)
        for doc in results:
            if doc.page_content not in seen_content:
                seen_content.add(doc.page_content)
                all_docs.append(doc)

    top_docs = all_docs[:10]
    context = "\n\n".join([d.page_content for d in top_docs])
    return top_docs, context