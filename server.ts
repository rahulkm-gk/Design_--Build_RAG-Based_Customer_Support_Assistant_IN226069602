/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express, { Request, Response } from "express";
import path from "path";
import multer from "multer";
import fs from "fs/promises";
import * as pdfParseImport from "pdf-parse";

// pdf-parse is CommonJS; it exports { parse: fn } in newer builds.
// Normalize so pdfParse(buffer) works.
const pdfParseFn: any = (pdfParseImport as any);
const pdfParse: any = pdfParseFn?.default ?? pdfParseFn?.parse ?? pdfParseFn;



import { createServer as createViteServer } from "vite";
import { RAGEngine } from "./src/lib/rag/engine.js";
import { SupportWorkflow } from "./src/lib/graph/workflow.js";
import { KnowledgeBase } from "./src/lib/rag/types.js";
import dotenv from "dotenv";

dotenv.config({ path: ".env.local" });

const app = express();
const PORT = 3000;
const upload = multer({ storage: multer.memoryStorage() });

// In-memory (simulated DB)
let kb: KnowledgeBase = { chunks: [] };
let escalatedQueries: any[] = [];

// Persistence helper
async function loadKB() {
  try {
    const data = await fs.readFile("kb.json", "utf-8");
    kb = JSON.parse(data);
  } catch {}
}

async function saveKB() {
  await fs.writeFile("kb.json", JSON.stringify(kb, null, 2));
}

// Ensure env vars are available for RAGEngine (tsx/ESM can be tricky)
console.log("DEBUG GEMINI_API_KEY=", process.env.GEMINI_API_KEY);

const rag = new RAGEngine();
const workflow = new SupportWorkflow();
const graph = workflow.createGraph();

// Fallback when GEMINI_API_KEY isn't available (RAGEngine intentionally sets null internals)
function ensureRagReady() {
  // @ts-ignore
  if (!rag || !rag.getEmbedding || !rag.search) return false;
  // @ts-ignore
  if (!rag.model || !rag.embeddingModel) return false;
  return true;
}

app.use(express.json());

// API Routes
app.post("/api/upload", upload.single("file"), async (req: any, res: Response) => {
  try {
    if (!req.file) throw new Error("No file uploaded");

    const data = await pdfParse(req.file.buffer);
    const text = data.text;

    const chunks = await rag.chunkText(text, req.file.originalname);

    // Generate embeddings for each chunk
    for (const chunk of chunks) {
      chunk.embedding = await rag.getEmbedding(chunk.text);
    }

    kb.chunks.push(...chunks);
    await saveKB();

    res.json({ message: "File indexed successfully", chunks: chunks.length });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.post("/api/chat", async (req: Request, res: Response) => {
  const { message, history } = req.body;
  try {
    // If RAGEngine internals aren't ready (e.g., missing GEMINI_API_KEY), avoid calling rag.search/getEmbedding.
    if (!ensureRagReady()) {
      const result = await graph.invoke({
        query: message,
        context: "",
        history: history || [],
      });
      return res.json(result);
    }

    // 1. Retrieve context
    const searchResults = await rag.search(message, kb);
    const context = searchResults.map((r) => r.text).join("\n---\n");

    // 2. Run graph
    const result = await graph.invoke({ query: message, context, history: history || [] });

    if (result.intent === "escalate") {
      escalatedQueries.push({
        id: Date.now(),
        query: message,
        context,
        timestamp: new Date().toISOString(),
      });
    }

    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/escalations", (req, res) => {
  res.json(escalatedQueries);
});

app.delete("/api/kb", async (req, res) => {
  kb = { chunks: [] };
  await saveKB();
  res.json({ message: "Knowledge base cleared" });
});

// Vite middleware
async function startServer() {
  await loadKB();

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();

