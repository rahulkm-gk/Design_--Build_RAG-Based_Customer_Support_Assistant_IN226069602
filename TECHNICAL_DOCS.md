# Technical Documentation: RAG Assistant Pro

## 1. Introduction
RAG (Retrieval-Augmented Generation) optimizes the output of a Large Language Model (LLM) by referencing an authoritative knowledge base outside of its training data. This system implements a full RAG stack designed for Customer Support, ensuring that responses are grounded in company documentation.

## 2. System Architecture
The application follows a full-stack TypeScript architecture:
- **Express Backend:** Orchestrates the heavy lifting—PDF parsing, embedding generation, and graph execution.
- **Vite & React Frontend:** Provides a professional administrative and customer-facing interface.
- **Workflow-as-Code:** Unlike linear RAG, this system uses **LangGraph** to ensure logical state transitions and intent detection before generating responses.

## 3. Design Decisions
- **Chunk Size (1000):** Selected to fit approximately 15-20 sentences, balancing context richness with retrieval precision.
- **Intent Analysis (Pre-generation):** We chose to analyze intent *before* generation. This prevents "I don't know" loops and directly triggers escalation when needed.
- **Pure-JS Vector Search:** Avoiding native C++ vector DB bindings (like FAISS) ensures maximum portability in restricted server environments (e.g., Cloud Run).

## 4. Workflow Explanation
Using LangGraph allows us to define nodes as functions and edges as connections. 
- **The State:** The `AgentState` object acts as the "Blackboard" where nodes read and write information.
- **The Analyzer Node:** Acts as the "Traffic Controller," deciding whether to answer, ignore, or escalate.

## 5. HITL Implementation
Human-in-the-Loop is not just an emergency backup—it's a data collection tool. By tracking escalations, stakeholders can identify gaps in the documentation (Low Context scenarios).

## 6. Challenges & Trade-offs
- **Precision vs. Recall:** Smaller chunks provide higher precision but may lose context. We use 1000ch chunks with overlap to mitigate this.
- **Latency:** Generating embeddings during file upload can be slow for very large PDFs. We handle this asynchronously on the frontend with loading states.

## 7. Testing Strategy
Internal testing used several company policy PDFs.
- **Query:** "What is the return policy?"
- **Expectation:** If policy found $\rightarrow$ Answer. If missing $\rightarrow$ Escalate.

## 8. Future Enhancements
- **Multi-Document Support:** Aggregating data across multiple uploaded files.
- **Feedback Loop:** Allowing humans to "Correct" the AI answer and save it as a new chunk.
- **Memory Integration:** Using Redis to store multi-turn chat history for long-term sessions.
