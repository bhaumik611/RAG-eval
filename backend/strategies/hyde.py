import os
from langchain_ollama import ChatOllama
from langchain_core.messages import HumanMessage
from dotenv import load_dotenv

load_dotenv()

def hyde_retrieve(question: str, vectorstore, k: int = 5) -> tuple[list, str]:
    llm = ChatOllama(
        model=os.getenv("LLM_MODEL", "llama3.2"),
        base_url=os.getenv("OLLAMA_BASE_URL", "http://localhost:11434"),
        temperature=0.5,
        timeout=20,  # Timeout for hypothetical answer generation
        request_timeout=20
    )

    hyde_prompt = f"""Write a short, factual 2-3 sentence answer to this question.
It doesn't need to be correct — just realistic and specific.
Question: {question}"""

    hypothetical_answer = llm.invoke([HumanMessage(content=hyde_prompt)]).content
    docs = vectorstore.similarity_search(hypothetical_answer, k=k)
    context = "\n\n".join([d.page_content for d in docs])
    return docs, context