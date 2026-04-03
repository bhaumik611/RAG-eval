import os
from langchain_ollama import ChatOllama
from langchain_core.messages import HumanMessage
from dotenv import load_dotenv

from vector_store import load_vectorstore
from eval.question_gen import generate_eval_set
from eval.scorer import score_answer
from strategies import (
    naive_rag_retrieve,
    hyde_retrieve,
    reranking_retrieve,
    multi_query_retrieve
)

load_dotenv()

# All strategies in one place — easy to add/remove
STRATEGIES = {
    "naive_rag": naive_rag_retrieve,
    "hyde": hyde_retrieve,
    "reranking": reranking_retrieve,
    "multi_query": multi_query_retrieve,
}


def _get_llm():
    return ChatOllama(
        model=os.getenv("LLM_MODEL", "llama3.2"),
        base_url=os.getenv("OLLAMA_BASE_URL", "http://localhost:11434"),
        temperature=0.2,
        timeout=30,  # 30 second timeout per call
        request_timeout=30
    )


def _generate_answer(question: str, context: str, llm) -> str:
    """Given retrieved context, generate a final answer."""
    prompt = f"""Answer the question using only the context below.
Be concise and factual. If the answer is not in the context, say 'Not found in document.'

Context:
{context}

Question: {question}"""

    return llm.invoke([HumanMessage(content=prompt)]).content.strip()


def run_evaluation(corpus_id: str, docs: list) -> dict:
    """
    Full eval pipeline:
    1. Generate eval questions from docs
    2. For each strategy × each question: retrieve → answer → score
    3. Aggregate scores per strategy
    4. Return leaderboard + per-question breakdown
    """
    print(f"\n[runner] Starting evaluation for corpus: {corpus_id}")

    # Load vectorstore
    vectorstore = load_vectorstore(corpus_id)
    llm = _get_llm()

    # Step 1 — generate eval questions
    num_questions = int(os.getenv("EVAL_NUM_QUESTIONS", "5"))  # Reduced default from 15 to 5
    print(f"[runner] Generating {num_questions} eval questions...")
    qa_pairs = generate_eval_set(docs, num_questions=num_questions)
    print(f"[runner] Generated {len(qa_pairs)} questions")

    results = {strategy: [] for strategy in STRATEGIES}
    if not qa_pairs:
        print("[runner] No questions generated; skipping evaluation.")
        return {
            "corpus_id": corpus_id,
            "total_questions": 0,
            "leaderboard": [],
            "details": results
        }

    # Step 2 — run all strategies on all questions
    total_operations = len(qa_pairs) * len(STRATEGIES)
    completed_operations = 0

    for i, qa in enumerate(qa_pairs):
        question = qa["question"]
        expected = qa["expected_answer"]
        print(f"[runner] Q{i+1}/{len(qa_pairs)}: {question[:60]}...")

        for strategy_name, retrieve_fn in STRATEGIES.items():
            try:
                # Retrieve context using this strategy
                _, context = retrieve_fn(question, vectorstore)

                # Generate answer from retrieved context
                answer = _generate_answer(question, context, llm)

                # Score the answer
                scores = score_answer(
                    question=question,
                    context=context,
                    answer=answer,
                    expected_answer=expected
                )

                results[strategy_name].append({
                    "question": question,
                    "expected_answer": expected,
                    "answer": answer,
                    "scores": scores
                })
                
                completed_operations += 1
                print(f"[runner] ✓ {strategy_name} completed ({completed_operations}/{total_operations})")
                
            except Exception as e:
                print(f"[runner] ✗ {strategy_name} failed: {e}")
                # Add failed result with zero scores
                results[strategy_name].append({
                    "question": question,
                    "expected_answer": expected,
                    "answer": f"Error: {e}",
                    "scores": {"faithfulness": 0.0, "relevance": 0.0, "correctness": 0.0, "overall": 0.0}
                })
                completed_operations += 1

    # Step 3 — aggregate scores per strategy
    leaderboard = []

    for strategy_name, question_results in results.items():
        if not question_results:
            # If no questions were scored for this strategy, set all metrics to 0.0
            leaderboard.append({
                "strategy": strategy_name,
                "faithfulness": 0.0,
                "relevance": 0.0,
                "correctness": 0.0,
                "overall": 0.0
            })
            continue

        avg_faithfulness = round(
            sum(r["scores"]["faithfulness"] for r in question_results) / len(question_results), 4
        )
        avg_relevance = round(
            sum(r["scores"]["relevance"] for r in question_results) / len(question_results), 4
        )
        avg_correctness = round(
            sum(r["scores"]["correctness"] for r in question_results) / len(question_results), 4
        )
        avg_overall = round(
            (avg_faithfulness + avg_relevance + avg_correctness) / 3, 4
        )

        leaderboard.append({
            "strategy": strategy_name,
            "faithfulness": avg_faithfulness,
            "relevance": avg_relevance,
            "correctness": avg_correctness,
            "overall": avg_overall
        })

    # Sort leaderboard by overall score
    leaderboard.sort(key=lambda x: x["overall"], reverse=True)

    print(f"\n[runner] Evaluation complete. Winner: {leaderboard[0]['strategy']}")

    return {
        "corpus_id": corpus_id,
        "total_questions": len(qa_pairs),
        "leaderboard": leaderboard,
        "details": results
    }