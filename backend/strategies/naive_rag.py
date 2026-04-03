def naive_rag_retrieve(question: str, vectorstore, k: int = 5) -> tuple[list, str]:
    """
    Baseline strategy — simple cosine similarity top-k search.
    Returns (docs, context_string)
    """
    docs = vectorstore.similarity_search(question, k=k)
    context = "\n\n".join([d.page_content for d in docs])
    return docs, context