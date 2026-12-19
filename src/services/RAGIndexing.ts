import { PDFLoader } from "@langchain/community/document_loaders/fs/pdf";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { Pinecone } from "@pinecone-database/pinecone";
import { PineconeStore } from "@langchain/pinecone";
import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";
import os from "os";

const pinecone = new Pinecone({
    apiKey: process.env.PINECONE_API_KEY!,
});

// export const pineconeIndex = pinecone.Index(process.env.PINECONE_INDEX!);
export const pineconeIndex = pinecone.index(
    process.env.PINECONE_INDEX!
);

export const Embeddings = new GoogleGenerativeAIEmbeddings({
    apiKey:process.env.GOOGLE_API_KEY,
    model:"gemini-embedding-001"
})

export const RAGIndexing = async (storeName: string) => {
    try {
        // 1. Data Loading
        const loader = new PDFLoader(`${os.tmpdir()}/uploads/${storeName}.pdf`);
        const loaded_raw_data = await loader.load();

        // 2. Text Splitting
        const splitter = new RecursiveCharacterTextSplitter({
        chunkSize: 850,
        chunkOverlap: 20,
        });
        const splitted_data = await splitter.splitDocuments(loaded_raw_data);

        // 3. Store Data in Pinecone (using storeName as the namespace)
        await PineconeStore.fromDocuments(splitted_data, Embeddings, {
            pineconeIndex,
            namespace: storeName,
            maxConcurrency: 5,
        });
    } catch (error: any) {
        console.log("RAG Indexing :: Error :: ", error.message);
    }
};