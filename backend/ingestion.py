import os
from langchain_community.document_loaders import PyMuPDFLoader
from langchain_text_splitters import RecursiveCharacterTextSplitter


def ingest_pdf(file_path: str) -> list:
    """
    Load a PDF and split into overlapping chunks.
    Returns a list of LangChain Document objects.
    """
    if not os.path.exists(file_path):
        raise FileNotFoundError(f"PDF not found at {file_path}")

    # Load PDF — PyMuPDF handles scanned + digital PDFs well
    loader = PyMuPDFLoader(file_path)
    raw_docs = loader.load()

    # 512 tokens per chunk, 64 overlap — sweet spot for factual docs
    splitter = RecursiveCharacterTextSplitter(
        chunk_size=512,
        chunk_overlap=64,
        length_function=len,
        separators=["\n\n", "\n", ".", " ", ""]
    )

    docs = splitter.split_documents(raw_docs)

    # Attach corpus metadata to every chunk
    for doc in docs:
        doc.metadata["file_path"] = file_path

    print(f"[ingestion] Loaded {len(raw_docs)} pages → {len(docs)} chunks")
    return docs