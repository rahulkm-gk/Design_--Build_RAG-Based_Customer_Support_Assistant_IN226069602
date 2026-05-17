# High-Level Design (HLD): RAG Assistant Pro

## 1. System Overview
**Problem Definition:** Traditional customer support systems often rely on hardcoded rules or keyword matching, leading to poor user satisfaction and high human workload.
**Scope:** RAG Assistant Pro is a Retrieval-Augmented Generation (RAG) system with a graph-based workflow. It automates response generation using a private PDF knowledge base and includes a Human-in-the-Loop (HITL) escalation mechanism for complex queries.

## 2. Architecture Diagram
```mermaid
graph TD
    User((User Interface)) -->|Query| API[Express API Server]
    Admin((Support Agent)) -->|Review| HITL[Escalation Queue]
    
    subgraph RAG Pipeline
        API -->|Embed Query| EMB[Gemini Embedding Model]
        EMB -->|Search| VDB[(In-Memory Vector Index)]
        KB[PDF Docs] -->|Parse| PDB[pdf-parse]
        PDB -->|Chunk| CHK[Atomic Chunker]
        CHK -->|Embed| GEM_EMB[Gemini Embedding]
        GEM_EMB --> VDB
    end
    
    subgraph Workflow Orchestration
        API -->|Invoke| LG[LangGraph Workflow]
        LG -->|Analyze Intent| AN[Intent Analyst Node]
        AN -->|Route| RT{Decision Logic}
        RT -->|support| GEN[Response Generator Node]
        RT -->|escalate| ES[Escalation Signal]
        RT -->|noise| NT[Noise Handler]
        GEN -->|Answer| API
        ES -->|Queue| HITL
    end
```

## 3. Component Description
- **Document Loader:** Uses `pdf-parse` to extract text from binary PDF uploads on the server.
- **Chunking Strategy:** Implements a recursive character splitter seeking sentence boundaries to maintain semantic integrity within 1000-character segments.
- **Embedding Model:** Utilizes Google's `text-embedding-004` via Gemini API for high-dimensional semantic representation (768-dim).
- **Vector Store:** Custom in-memory vector index with Cosine Similarity search, designed for speed and simplicity in small-to-medium datasets.
- **Retrieval Layer:** Retrieves Top-K (3) most relevant chunks based on vector distance.
- **Workflow Engine:** Powered by LangGraph, implementing a state-machine approach to process-control.
- **HITL Module:** A tracking system that captures "escaped" queries for human review when AI confidence is low.

## 4. Data Flow
1. **Ingestion:** User uploads PDF $\rightarrow$ Server parses $\rightarrow$ Chunker splits $\rightarrow$ Gemini embeds $\rightarrow$ Index stores.
2. **Query:** User sends message $\rightarrow$ Messenger retrieves context $\rightarrow$ Graph analyzes intent $\rightarrow$ Generator constructs answer $\rightarrow$ UI displays.

## 5. Technology Choices
- **LangGraph:** Chosen for control-flow predictability compared to pure autonomous agents.
- **Gemini API:** Superior performance on long-context and multi-modal tasks.
- **Express + Vite:** Standard full-stack React stack for fast development and portability.

## 6. Scalability Considerations
- **Vector Storage:** For larger documents, the current in-memory store should be replaced with ChromaDB or Pinecone.
- **Latency:** Parallel embedding generation for large document ingestion is implemented as a roadmap enhancement.
