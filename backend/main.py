import os
import uuid
import shutil
import traceback
from fastapi import FastAPI, UploadFile, File, HTTPException, BackgroundTasks, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from dotenv import load_dotenv

from ingestion import ingest_pdf
from vector_store import build_vectorstore
from runner import run_evaluation

load_dotenv()

app = FastAPI(title="RAG Eval Framework", version="1.0.0")

# CORS — must be added before any routes
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# In-memory stores
corpus_store: dict = {}
job_store: dict = {}


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    traceback.print_exc()
    return JSONResponse(
        status_code=500,
        content={"detail": str(exc)},
        headers={"Access-Control-Allow-Origin": "*"}
    )


@app.get("/")
def root():
    return {"status": "RAG Eval Framework running"}


@app.post("/upload")
async def upload_pdf(file: UploadFile = File(...)):
    try:
        print(f"[upload] Received file: {file.filename}, type: {file.content_type}")

        if not file.filename.endswith(".pdf"):
            raise HTTPException(status_code=400, detail="Only PDF files accepted")

        corpus_id = str(uuid.uuid4())
        save_path = f"/tmp/{corpus_id}.pdf"

        # Save to disk
        with open(save_path, "wb") as f:
            shutil.copyfileobj(file.file, f)
        print(f"[upload] Saved to {save_path}")

        # Ingest + chunk
        docs = ingest_pdf(save_path)
        print(f"[upload] Ingested {len(docs)} chunks")

        # Embed + store
        build_vectorstore(corpus_id, docs)
        print(f"[upload] Vector store built for {corpus_id}")

        # Cache docs
        corpus_store[corpus_id] = docs

        return {
            "corpus_id": corpus_id,
            "filename": file.filename,
            "chunks": len(docs)
        }

    except HTTPException:
        raise
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Upload failed: {str(e)}")


def _run_eval_job(job_id: str, corpus_id: str, docs: list):
    try:
        job_store[job_id] = {"status": "running"}
        result = run_evaluation(corpus_id, docs)

        # For empty results, still mark as complete but with appropriate messaging
        # This allows the frontend to show a proper message instead of failing
        job_store[job_id] = {"status": "complete", "result": result}
        print(f"[job] {job_id} complete")
    except Exception as e:
        traceback.print_exc()
        job_store[job_id] = {"status": "failed", "error": str(e)}
        print(f"[job] {job_id} failed: {e}")


@app.post("/run-eval")
async def run_eval(corpus_id: str, background_tasks: BackgroundTasks, quick: bool = False):
    if corpus_id not in corpus_store:
        raise HTTPException(status_code=404, detail="corpus_id not found. Upload a PDF first.")

    job_id = str(uuid.uuid4())
    docs = corpus_store[corpus_id]
    
    # Set environment variable for quick mode
    if quick:
        os.environ["EVAL_NUM_QUESTIONS"] = "2"
        print(f"[run-eval] Quick mode: using 2 questions")
    else:
        # Reset to default
        os.environ.pop("EVAL_NUM_QUESTIONS", None)
    
    background_tasks.add_task(_run_eval_job, job_id, corpus_id, docs)

    return {"job_id": job_id, "status": "started", "quick_mode": quick}


@app.get("/results/{job_id}")
def get_results(job_id: str):
    if job_id not in job_store:
        raise HTTPException(status_code=404, detail="job_id not found")
    return job_store[job_id]