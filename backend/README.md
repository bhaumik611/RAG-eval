# RAG Evaluation Framework - Backend

A framework for evaluating RAG (Retrieval-Augmented Generation) systems with multiple retrieval strategies.

## Recent Fixes for Timeout Issues

### Timeout Configuration
All LLM calls now have timeouts to prevent hanging:
- Question generation: 60 seconds
- Answer generation: 30 seconds
- Scoring calls: 15 seconds
- Strategy-specific calls (HyDE, Multi-query): 20 seconds

### Performance Optimizations
- Default questions reduced from 15 to 5
- Added progress tracking with completion counters
- Error handling for individual strategy failures
- Quick evaluation mode for testing

## Configuration

### Environment Variables (.env)
```bash
CHROMA_PERSIST_DIR=./chroma_db
EMBEDDING_MODEL=all-MiniLM-L6-v2
LLM_MODEL=llama3.2
OLLAMA_BASE_URL=http://localhost:11434
EVAL_NUM_QUESTIONS=5  # Number of evaluation questions (default: 5)
```

### Quick Evaluation Mode
Use the `quick` parameter in the `/run-eval` endpoint to run with only 2 questions:
```bash
POST /run-eval?quick=true
```

## API Endpoints

- `POST /upload` - Upload a PDF document
- `POST /run-eval` - Start evaluation (add `?quick=true` for fast testing)
- `GET /results/{job_id}` - Get evaluation results

## Strategies

1. **naive_rag** - Simple similarity search
2. **hyde** - Hypothetical Document Embeddings
3. **reranking** - Cross-encoder re-ranking
4. **multi_query** - Multiple query variations

## Troubleshooting

If evaluations still timeout:
1. Check Ollama is running: `ollama list`
2. Reduce `EVAL_NUM_QUESTIONS` in .env
3. Use quick mode for testing
4. Check network connectivity to Ollama