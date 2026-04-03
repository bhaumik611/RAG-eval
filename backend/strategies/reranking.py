from sentence_transformers import CrossEncoder

# Load once at module level — avoids reloading on every call
_cross_encoder = None

def _get_cross_encoder():
    global _cross_encoder
    if _cross_encoder is None:
        _cross_encoder = CrossEncoder("cross-encoder/ms-marco-MiniLM-L-6-v2")
    return _cross_encoder


def reranking_retrieve(question: str, vectorstore, k: int = 5) -> tuple[list, str]:
    """
    Re-ranking — fetch top-20 candidates via similarity search,
    then re-rank using a cross-encoder to get the best 5.
    More accurate than cosine similarity alone.
    """
    # Step 1: broad retrieval — cast a wide net
    candidates = vectorstore.similarity_search(question, k=20)

    # Step 2: score each (question, chunk) pair with cross-encoder
    encoder = _get_cross_encoder()
    pairs = [(question, doc.page_content) for doc in candidates]
    scores = encoder.predict(pairs)

    # Step 3: sort by score, keep top k
    ranked = sorted(zip(scores, candidates), key=lambda x: x[0], reverse=True)
    top_docs = [doc for _, doc in ranked[:k]]

    context = "\n\n".join([d.page_content for d in top_docs])
    return top_docs, context