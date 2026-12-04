"""Self-check for the deterministic half of the spike. Run: python3 test_spike.py

Asserts against the real BlackRock Balanced Fund prospectus, not fixtures.
Ground truth, read by hand from the document:
  p32  purchase orders before close of business on the NYSE (generally 4:00 p.m. Eastern)
  p33  redemption requests, same deadline
  p40  NAV determined as of the close of regular NYSE trading
"""
from pathlib import Path

from pypdf import PdfReader

from spike import normalize, page_texts, shortlist, trim_pdf, verify_on_page, FIELD

import os
import pytest

PDF = Path(os.environ.get("PROSPECTUS_PDFS", Path(__file__).parent.parent / "test-fixtures" / "pdfs")) / "pro-bf-k-us.pdf"
if not PDF.exists():
    pytest.skip(f"fixture PDF not found: {PDF} (see test-fixtures/README.md)", allow_module_level=True)
TRUTH_PAGES = {32, 33, 40}


def test_shortlist_finds_the_cut_off_pages():
    pages = page_texts(PDF)
    got = shortlist(pages, FIELD["patterns"])
    hits = TRUTH_PAGES & set(got)
    assert hits, f"shortlist missed every known page; got {got}"
    assert 32 in got or 33 in got, f"missed the cut-off pages; got {got}"
    print(f"  shortlist -> {got}  (hits {sorted(hits)} of {sorted(TRUTH_PAGES)})")


def test_shortlist_is_a_real_filter():
    pages = page_texts(PDF)
    got = shortlist(pages, FIELD["patterns"])
    assert len(got) < len(pages) / 4, "shortlist is not narrowing the document"
    print(f"  narrowed {len(pages)} pages -> {len(got)}")


def test_trim_mapping_round_trips():
    """The whole citation model rests on this: trimmed page N is original page M."""
    pages = page_texts(PDF)
    candidates = shortlist(pages, FIELD["patterns"])
    data, mapping = trim_pdf(PDF, candidates)

    trimmed = PdfReader(__import__("io").BytesIO(data))
    assert len(trimmed.pages) == len(candidates)

    for trim_page, original in mapping.items():
        a = normalize(trimmed.pages[trim_page - 1].extract_text() or "")
        b = normalize(pages[original - 1])
        assert a == b, f"trim page {trim_page} is not original page {original}"
    print(f"  mapping {mapping} verified page-by-page")


def test_verifier_accepts_a_real_quote():
    pages = page_texts(PDF)
    real = "will be priced at the net asset value determined that day"
    assert verify_on_page(real, pages[31]), "verifier rejected a genuine quote from p32"
    print("  real quote accepted")


def test_verifier_survives_extraction_noise():
    """pypdf emits 'Y our' and splits '4:00 p.m.'; a correct citation must still pass."""
    pages = page_texts(PDF)
    assert verify_on_page("Your Choices", pages[32]), "spacing noise broke the verifier"
    print("  noisy-but-correct quote accepted")


def test_verifier_rejects_a_fabricated_quote():
    pages = page_texts(PDF)
    fake = "orders must be received by 2:30 p.m. Pacific time on the preceding day"
    assert not verify_on_page(fake, pages[31]), "verifier accepted an invented quote"
    assert not verify_on_page("", pages[31])
    print("  fabricated quote rejected")


def test_verifier_rejects_right_words_wrong_page():
    pages = page_texts(PDF)
    real = "will be priced at the net asset value determined that day"
    assert not verify_on_page(real, pages[0]), "verifier accepted a quote on the wrong page"
    print("  wrong-page citation rejected")


if __name__ == "__main__":
    assert PDF.exists(), f"missing {PDF}"
    failures = 0
    for name, fn in sorted(globals().items()):
        if name.startswith("test_") and callable(fn):
            try:
                print(f"{name}")
                fn()
            except AssertionError as e:
                failures += 1
                print(f"  FAIL: {e}")
    print("\n" + ("all checks passed" if not failures else f"{failures} FAILED"))
    raise SystemExit(1 if failures else 0)
