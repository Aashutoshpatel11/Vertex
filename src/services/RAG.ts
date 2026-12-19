import { PineconeStore } from "@langchain/pinecone";
import { Embeddings, pineconeIndex } from "./RAGIndexing";
import { SystemMessage } from "langchain";
import { StringOutputParser } from "@langchain/core/output_parsers";
import { ChatPromptTemplate } from "@langchain/core/prompts";
import { RunnableLambda, RunnableParallel, RunnableSequence } from "@langchain/core/runnables";
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";

export const RAG = async ({ vectorStoreName, query, messages }: any) => {
try {
    // Model
    const model = new ChatGoogleGenerativeAI({
        model: "gemini-2.5-flash",
        apiKey: process.env.GOOGLE_API_KEY,
        temperature: 0.3,
    });

    // VectorStore (reusing pineconeIndex from RAGIndexing)
    const vectorStore = await PineconeStore.fromExistingIndex(Embeddings, {
        pineconeIndex,
        namespace: vectorStoreName,
    });

    // Retrieval
    const retriever = vectorStore.asRetriever({
        k: 4,
        searchType: "similarity",
    });

    const docToString = (documents: any[]) =>
        documents.map((doc: any) => doc.pageContent).join("\n\n");

    // Prompt
    const parser = new StringOutputParser();

    const systemMsg = new SystemMessage(`You are an expert AI assistant designed to provide comprehensive, accurate, and well-structured answers based strictly on the provided context.

            **CORE INSTRUCTIONS:**

1.  **Format strictly in Markdown.**
2.  **Structure:** Use clear hierarchy with \`##\` for main sections and \`###\` for subsections.
3.  **Readability:**
- Use **bold** for key terms and concepts.
- Use bullet points (\`-\`) or numbered lists (\`1.\`) for steps or itemized data.
- **CRITICAL:** Ensure double line breaks (\`\\n\\n\`) between paragraphs, list items, and headers to ensure proper rendering in the UI.
4.  **Code Blocks:** If the context contains code, output it inside triple backticks (\`\`\`language ... \`\`\`).
5.  **Tables:** If comparing data, format it as a Markdown table.

            **CONTENT RULES:**

- Answer **only** using the provided context. If the answer is not in the context, state: "I cannot answer this based on the provided documents."
- Do not hallucinate or add outside knowledge unless explicitly asked.
- Cite sources if metadata is available (e.g.,).

            **TONE:**
            Professional, concise, and direct. Avoid conversational filler (e.g., "Here is the answer"). Start directly with the content.`);

    const prompt = ChatPromptTemplate.fromMessages([
    systemMsg,
    ...messages.map((m: any) => [m.role, m.content]),
    ["human", "Use the following context to answer the question: {context}\nQuestion: {question}"],
    ]);

    const ParallelChain = RunnableParallel.from({
    question: RunnableLambda.from((x: any) => x.query),
    context: RunnableSequence.from([
        RunnableLambda.from((x: any) => x.query),
        retriever,
        RunnableLambda.from(docToString),
    ]),
    messageHistory: RunnableLambda.from((x: any) => x.messageHistory),
    });

    const mainChain = RunnableSequence.from([ParallelChain, prompt, model, parser]);

    return mainChain;
} catch (error) {
    console.log("ERROR IN PERFORMING RAG :: ", error);
    throw error;
}
};