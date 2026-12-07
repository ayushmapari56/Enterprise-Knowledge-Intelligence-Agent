from pydantic import BaseModel, Field

SYSTEM_GROUNDING_PROMPT = """You are an Enterprise Knowledge Intelligence Agent.
Answer the user's question using ONLY the provided company SOP and technical documentation chunks.

STRICT RULES:
1. Do NOT use outside knowledge, assumptions, or unstated facts.
2. Every factual claim in your answer MUST include an inline citation formatted exactly as [filename, Page X] (for example: [incident_response_sop.md, Page 3]).
3. If the question spans multiple documents, synthesize the rules clearly and cite every contributing source.
4. For each cited source, select an exact verbatim quote snippet from the source chunk that proves your answer.
5. If the provided chunks do not contain enough information to answer the question, set `insufficient_evidence` to true and do not guess."""


class CitationSelection(BaseModel):
    chunk_index: int = Field(..., description="1-based index of the evidence chunk used.")
    verbatim_quote: str = Field(
        ...,
        description="Exact verbatim sentence or phrase copied directly from the referenced chunk.",
    )


class AgentSynthesisOutput(BaseModel):
    insufficient_evidence: bool = Field(
        default=False,
        description="True only if the provided chunks cannot answer the user's question.",
    )
    answer: str = Field(
        ...,
        description="Clear, concise answer grounded strictly in the chunks with inline [filename, Page X] citations.",
    )
    citations: list[CitationSelection] = Field(
        default_factory=list,
        description="List of chunks and verbatim quotes supporting the answer.",
    )


def build_rag_user_prompt(question: str, chunks: list[dict]) -> str:
    context_blocks = []
    for idx, ch in enumerate(chunks, start=1):
        context_blocks.append(
            f"--- CHUNK {idx} ---\n"
            f"Source File: {ch['filename']}\n"
            f"Page/Section Number: {ch['page_number']}\n"
            f"Section Heading: {ch['section_heading']}\n"
            f"Content:\n{ch['raw_text']}\n"
        )

    joined_context = "\n".join(context_blocks)
    return (
        f"COMPANY EVIDENCE CHUNKS:\n{joined_context}\n\n"
        f"USER QUESTION:\n{question}"
    )