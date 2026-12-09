from typing import List

from pydantic import BaseModel


class TextBlock(BaseModel):
    text: str
    confidence: float


class OCRResponse(BaseModel):
    blocks: List[TextBlock]  # ranked candidates for the catalog number, best first
    raw_text: str  # the best candidate ("" when nothing was read)
