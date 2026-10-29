#!/usr/bin/env python3
"""
clean_all_cbse_datasets.py
Comprehensively scrubs all CBSE Class 12 Biology JSON datasets:
1. Strips all 39 margin barcode/spine artifact image files.
2. Strips OCR artifacts:
   - Stray { } and lone braces
   - Horizontal rule underlines (_________)
   - Margin fractional marks tallies (1½+½, 1½, ½+½)
   - Garbled Kruti Dev font residue from bilingual papers
   - Broken hyphens across lines
   - Orphaned [IMAGE_1] tags on text-only questions
3. Syncs across:
   - prep_platform/data/cbse_class12_biology/
   - cbse-class-12-biology-pyq/
   - auto-scraper-app/pyq_exports/
"""

import os
import glob
import json
import re

JUNK_IMAGES = {
  "cbse_bio_2026_57_1_1_q21_diag_3.png", "cbse_bio_2026_57_1_1_q22_diag_3.png",
  "cbse_bio_2026_57_1_1_q25_diag_3.png", "cbse_bio_2026_57_1_1_q28_diag_4.png",
  "cbse_bio_2026_57_1_1_q29_diag_4.png", "cbse_bio_2026_57_1_1_q32_diag_2.png",
  "cbse_bio_2026_57_1_1_q8_diag_3.png", "cbse_bio_2026_57_1_2_q12_diag_3.png",
  "cbse_bio_2026_57_1_2_q20_diag_3.png", "cbse_bio_2026_57_1_2_q23_diag_3.png",
  "cbse_bio_2026_57_1_2_q25_diag_3.png", "cbse_bio_2026_57_1_2_q26_diag_3.png",
  "cbse_bio_2026_57_1_2_q30_diag_3.png", "cbse_bio_2026_57_1_2_q31_diag_3.png",
  "cbse_bio_2026_57_1_2_q33_diag_2.png", "cbse_bio_2026_57_1_2_q3_diag_2.png",
  "cbse_bio_2026_57_1_3_q22_diag_4.png", "cbse_bio_2026_57_1_3_q24_diag_3.png",
  "cbse_bio_2026_57_1_3_q28_diag_3.png", "cbse_bio_2026_57_1_3_q29_diag_3.png",
  "cbse_bio_2026_57_1_3_q9_diag_2.png", "cbse_bio_2026_57_2_1_q17_diag_3.png",
  "cbse_bio_2026_57_2_1_q20_diag_2.png", "cbse_bio_2026_57_2_1_q24_diag_2.png",
  "cbse_bio_2026_57_2_1_q25_diag_3.png", "cbse_bio_2026_57_2_1_q30_diag_3.png",
  "cbse_bio_2026_57_2_1_q5_diag_2.png", "cbse_bio_2026_57_2_2_q10_diag_3.png",
  "cbse_bio_2026_57_2_2_q17_diag_2.png", "cbse_bio_2026_57_2_2_q21_diag_3.png",
  "cbse_bio_2026_57_2_2_q23_diag_3.png", "cbse_bio_2026_57_2_2_q29_diag_3.png",
  "cbse_bio_2026_57_2_2_q32_diag_3.png", "cbse_bio_2026_57_2_3_q10_diag_2.png",
  "cbse_bio_2026_57_2_3_q21_diag_3.png", "cbse_bio_2026_57_2_3_q27_diag_3.png",
  "cbse_bio_2026_57_2_3_q28_diag_3.png", "cbse_bio_2026_57_2_3_q30_diag_3.png",
  "cbse_bio_2026_57_2_3_q31_diag_3.png"
}

KRUTI_PATTERNS = re.compile(r"(Ho\$|H\$s|H\$m|~VmBE|à\{|\\y\$b|ì`|nm`r|Jw„r|\\w§\$XZo|H\$aVo|IÊS>)")

def is_junk_image(url_or_path):
    if not url_or_path:
        return False
    base = os.path.basename(str(url_or_path))
    return base in JUNK_IMAGES

def clean_text(raw_text, has_valid_diagram=False):
    if not raw_text or not isinstance(raw_text, str):
        return ""
    
    s = raw_text.replace("\xa0", " ").replace("\u200b", "").replace("\uf020", " ").replace("\r", "")

    # 1. Clean Kruti Dev font gibberish from older bilingual papers if English block exists
    if KRUTI_PATTERNS.search(s):
        blocks = [b.strip() for b in s.split("\n\n") if b.strip()]
        eng_blocks = [b for b in blocks if not KRUTI_PATTERNS.search(b) and re.search(r"[a-zA-Z]{3,}", b)]
        if eng_blocks:
            s = "\n\n".join(eng_blocks)

    # 2. De-hyphenate words broken by OCR across lines (e.g. "off-\nsprings" -> "offsprings")
    s = re.sub(r"([a-zA-Z]{2,})-\s*\n\s*([a-zA-Z]{2,})", r"\1\2", s)

    # 3. Remove horizontal rule lines / underlines
    s = re.sub(r"_{3,}", "", s)
    s = re.sub(r"[-–—]{4,}", "", s)

    # 4. Remove empty braces or standalone braces
    s = re.sub(r"\{\s*\}", "", s)
    s = re.sub(r"^\s*[\{\}]\s*$", "", s, flags=re.MULTILINE)
    s = re.sub(r"\n\s*[\{\}]\s*\n", "\n\n", s)

    # 5. Remove margin marks tallies:
    # e.g. "1½+½", "1½", "½+½", "2½" at end of sentences or lines
    s = re.sub(r"(\?|\.|\b)\s*\d*[½¼¾](\s*\+\s*\d*[½¼¾])*\s*(?=\n|$|\bOR\b)", r"\1 ", s)
    s = re.sub(r"\s+\d*[½¼¾](\s*\+\s*\d*[½¼¾])*\s+OR\b", "\n\nOR", s)
    s = re.sub(r"\b\d*[½¼¾](\s*\+\s*\d*[½¼¾])*\b", "", s)

    # 6. If no valid diagram, remove [IMAGE_1] tags
    if not has_valid_diagram:
        s = re.sub(r"\[IMAGE_\d+\]", "", s)
        s = re.sub(r"!\[Diagram\s*\d*\]\([^)]+\)", "", s)

    # 7. Normalize colons and punctuation spacing
    s = re.sub(r"\n+\s*:\s*", " : ", s)
    s = re.sub(r"\s+([,.:;?!])", r"\1", s)

    # 8. Collapse whitespace
    s = re.sub(r"[ \t]+", " ", s)
    s = re.sub(r"\n{3,}", "\n\n", s)

    return s.strip()

def sanitize_question_dict(q):
    # Detect junk image
    img = q.get("image") or q.get("diagram_url") or ""
    urls = q.get("diagram_urls") or []
    
    cleaned_urls = []
    for u in urls:
        if not is_junk_image(u):
            cleaned_urls.append(u)
            
    is_junk_main = is_junk_image(img)
    valid_img = "" if is_junk_main else img
    has_valid_diagram = bool(valid_img or (len(cleaned_urls) > 0))

    # Update question fields
    q["image"] = valid_img
    q["diagram_url"] = valid_img if valid_img else None
    q["diagram_urls"] = cleaned_urls
    q["has_diagram"] = has_valid_diagram

    # Clean question text
    orig_text = q.get("question") or q.get("question_text") or ""
    cleaned_txt = clean_text(orig_text, has_valid_diagram)
    
    if "question" in q:
        q["question"] = cleaned_txt
    if "question_text" in q:
        q["question_text"] = cleaned_txt

    return q

def process_file(filepath):
    try:
        with open(filepath, "r", encoding="utf-8") as f:
            data = json.load(f)
            
        modified = False
        if isinstance(data, list):
            for item in data:
                sanitize_question_dict(item)
            modified = True
        elif isinstance(data, dict):
            if "questions" in data and isinstance(data["questions"], list):
                for item in data["questions"]:
                    sanitize_question_dict(item)
                modified = True
                
        if modified:
            with open(filepath, "w", encoding="utf-8") as f:
                json.dump(data, f, ensure_ascii=False, indent=2)
            return True
    except Exception as e:
        print(f"Error processing {filepath}: {e}")
    return False

def main():
    print("================================================================")
    print("🧹 STARTING MASTER CBSE DATASET SCRUBBING & SYNCHRONIZATION")
    print("================================================================")

    # 1. Master JSONs
    master_paths = [
        "/Users/deepanshugupta/.gemini/antigravity/scratch/prep_platform/data/cbse_class12_biology/cbse_class12_biology_master_4590q.json",
        "/Users/deepanshugupta/.gemini/antigravity/scratch/cbse-class-12-biology-pyq/cbse_class12_biology_master_4590q.json"
    ]
    for p in master_paths:
        if os.path.exists(p):
            print(f"Processing Master JSON: {p}")
            process_file(p)

    # 2. prep_platform/data/cbse_class12_biology/ subfolders
    base_cbse = "/Users/deepanshugupta/.gemini/antigravity/scratch/prep_platform/data/cbse_class12_biology"
    subdirs = ["All_164_Papers_JSON", "By_Chapter", "By_Year"]
    for sub in subdirs:
        subpath = os.path.join(base_cbse, sub)
        if os.path.exists(subpath):
            files = glob.glob(os.path.join(subpath, "**/*.json"), recursive=True)
            print(f"Processing {len(files)} JSON files in {sub}/...")
            for f in files:
                process_file(f)

    # 3. auto-scraper-app/pyq_exports/
    exports_dir = "/Users/deepanshugupta/.gemini/antigravity/scratch/auto-scraper-app/pyq_exports"
    if os.path.exists(exports_dir):
        files = glob.glob(os.path.join(exports_dir, "testbook_CBSE_Class_12_Biology_*.json"))
        print(f"Processing {len(files)} export JSON files in {exports_dir}...")
        for f in files:
            process_file(f)

    print("================================================================")
    print("✅ COMPLETED MASTER CBSE DATASET SCRUBBING!")
    print("================================================================")

if __name__ == "__main__":
    main()
