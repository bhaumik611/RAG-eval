import os
from langchain_community.vectorstores import Chroma
from langchain_community.embeddings import HuggingFaceEmbeddings
from dotenv import load_dotenv

load_dotenv()

_store_cache: dict = {}


def _get_embeddings():
    return HuggingFaceEmbeddings(
        model_name=os.getenv("EMBEDDING_MODEL", "all-MiniLM-L6-v2"),
        model_kwargs={"device": "cpu"},
        encode_kwargs={"normalize_embeddings": True}
    )


def build_vectorstore(corpus_id: str, docs: list):
    persist_dir = os.path.join(
        os.getenv("CHROMA_PERSIST_DIR", "./chroma_db"),
        corpus_id
    )

    vectorstore = Chroma.from_documents(
        documents=docs,
        embedding=_get_embeddings(),
        persist_directory=persist_dir,
        collection_name=corpus_id
    )

    _store_cache[corpus_id] = vectorstore
    print(f"[vector_store] Built store for corpus: {corpus_id}")
    return vectorstore


def load_vectorstore(corpus_id: str):
    if corpus_id in _store_cache:
        return _store_cache[corpus_id]

    persist_dir = os.path.join(
        os.getenv("CHROMA_PERSIST_DIR", "./chroma_db"),
        corpus_id
    )

    if not os.path.exists(persist_dir):
        raise ValueError(f"No vectorstore found for corpus_id: {corpus_id}")

    vectorstore = Chroma(
        persist_directory=persist_dir,
        embedding_function=_get_embeddings(),
        collection_name=corpus_id
    )

    _store_cache[corpus_id] = vectorstore
    print(f"[vector_store] Loaded store for corpus: {corpus_id}")
    return vectorstore