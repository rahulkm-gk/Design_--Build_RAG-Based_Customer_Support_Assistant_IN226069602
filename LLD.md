# Low-Level Design (LLD): RAG Assistant Pro

## 1. Module-Level Design
### Document Processing Module
- **Class:** `RAGEngine`
- **Method:** `chunkText(text, source)`
- **Logic:** Sanitizes whitespace, identifies sentence boundaries, and creates overlapping chunks to prevent context fragmentation at boundaries.

### Embedding Module
- **Service:** `Gemini Embedding SDK`
- **Model:** `text-embedding-004`
- **Output:** Array of 768 floating-point numbers per chunk.

### Retrieval Module
- **Logic:** Brute-force Cosine Similarity (Dot product of normalized vectors).
- **Ranking:** `(Σ Ai * Bi) / (√ΣAi² * √ΣBi²)`

## 2. Data Structures
### AgentState (LangGraph)
```typescript
interface AgentState {
  query: string;      // Raw user input
  context: string;    // Retrieved text chunks stringified
  intent: "support" | "escalate" | "noise"; 
  answer: string;     // Final generated output
  confidence: number; // Intent analysis confidence
  history: string[];  // Chat history for context window
}
```

## 3. Workflow Design (LangGraph)
- **Node: 1 (Analyzer):** LLM analyzes if the user query is answerable from context or if it needs escalation.
- **Node: 2 (Generator):** LLM synthesizes the final answer using the retrieved context.
- **Transition:** `START -> Analyzer -> Generator -> END`

## 4. Conditional Routing Logic
- **Escalation Criteria:**
  - Explicit user request: "Let me talk to a human."
  - Low relevance score: If Top-k score is below 0.6.
  - LLM Negative check: If LLM determines context is insufficient in the Analyzer node.

## 5. HITL Design
The HITL system is implemented via an `escalatedQueries` array on the server.
1. When `intent === "escalate"`, JSON metadata is pushed to the queue.
2. The Admin UI polls `/api/escalations` every 5 seconds.
3. Human agents can view the exact context retrieved to understand why the AI failed.

## 6. API Design
- `POST /api/upload`: `multipart/form-data` containing PDF.
- `POST /api/chat`: `{ message: string, history: string[] }`.
- `GET /api/escalations`: Returns list of pending cases.

## 7. Error Handling
- **Missing Data:** Returns a polite "No context found" message instead of hallucinating.
- **API Failure:** Graceful try-catch blocks return a standard error UI to the user.
