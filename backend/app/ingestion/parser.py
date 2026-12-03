import io
import re
from pathlib import Path
from pypdf import PdfReader

SUPPORTED_EXTENSIONS = {".pdf", ".md", ".txt"}


def clean_text(raw_text: str) -> str:
    """Normalize whitespace and remove null characters while preserving paragraph breaks."""
    text = raw_text.replace("\x00", "")
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def extract_heading(text: str, default_heading: str) -> str:
    """Detect the first Markdown heading or numbered SOP section title in a block."""
    for line in text.splitlines():
        stripped = line.strip()
        if not stripped:
            continue
        # Match Markdown headings (e.g., "# Title" or "## 2. Severity")
        if stripped.startswith("#"):
            return stripped.lstrip("#").strip()[:120]
        # Match numbered or uppercase SOP headings (e.g., "1. Purpose" or "SECTION 2: ESCALATION")
        if re.match(r"^(\d+\.\s+[A-Z][\w\s&()-]{2,80}|[A-Z][A-Z\s:&-]{4,80})$", stripped):
            return stripped[:120]
    return default_heading


def parse_pdf(file_bytes: bytes, filename: str) -> list[dict]:
    """Extract text page-by-page from a PDF while preserving exact page numbers."""
    reader = PdfReader(io.BytesIO(file_bytes))
    sections: list[dict] = []

    for page_num, page in enumerate(reader.pages, start=1):
        raw_text = page.extract_text() or ""
        cleaned = clean_text(raw_text)
        if not cleaned:
            continue

        heading = extract_heading(cleaned, default_heading=f"Page {page_num}")
        sections.append(
            {
                "filename": filename,
                "page_number": page_num,
                "section_heading": heading,
                "text": cleaned,
            }
        )

    return sections


def parse_markdown_or_text(file_bytes: bytes, filename: str) -> list[dict]:
    """Split Markdown or plain text files by major headings and assign sequential section numbers."""
    content = file_bytes.decode("utf-8", errors="replace")
    # Split on top-level or second-level Markdown headings
    raw_blocks = re.split(r"(?m)(?=^#{1,2}\s+)", content)
    sections: list[dict] = []

    section_num = 1
    for block in raw_blocks:
        cleaned = clean_text(block)
        if not cleaned:
            continue

        heading = extract_heading(cleaned, default_heading=f"Section {section_num}")
        sections.append(
            {
                "filename": filename,
                "page_number": section_num,
                "section_heading": heading,
                "text": cleaned,
            }
        )
        section_num += 1

    return sections


def parse_document(file_bytes: bytes, filename: str) -> list[dict]:
    """Validate file extension and dispatch to the appropriate parser."""
    ext = Path(filename).suffix.lower()
    if ext not in SUPPORTED_EXTENSIONS:
        raise ValueError(
            f"Unsupported file format '{ext}'. Allowed formats: {', '.join(sorted(SUPPORTED_EXTENSIONS))}"
        )

    if ext == ".pdf":
        return parse_pdf(file_bytes, filename)
    return parse_markdown_or_text(file_bytes, filename)


if __name__ == "__main__":
    sample_path = Path(__file__).resolve().parents[3] / "sample_docs" / "incident_response_sop.md"
    if sample_path.exists():
        extracted = parse_document(sample_path.read_bytes(), sample_path.name)
        print(f"Parsed {len(extracted)} sections from '{sample_path.name}':\n")
        for item in extracted:
            print(f"  [Page/Section {item['page_number']}] Heading: {item['section_heading']}")
            print(f"  Preview: {item['text'][:95]}...\n")
    else:
        print(f"Sample file not found at: {sample_path}")