import os
import shutil
import subprocess

DESKTOP_DIR = "/Users/deepanshugupta/Desktop"
HUB_DIR = os.path.join(DESKTOP_DIR, "PrepPlatform")
HOME_HUB_LINK = "/Users/deepanshugupta/PrepPlatform"

DOWNLOADS_DIR = "/Users/deepanshugupta/Downloads"
OLD_PYQS_DIR = os.path.join(DOWNLOADS_DIR, "pyqs ")
APP_DIR = "/Users/deepanshugupta/.gemini/antigravity/scratch/prep_platform"
SCRAPER_DIR = "/Users/deepanshugupta/.gemini/antigravity/scratch/auto-scraper-app"

def safe_symlink(src, dst):
    if os.path.islink(dst) or os.path.exists(dst):
        if os.path.islink(dst):
            os.unlink(dst)
        else:
            return
    os.symlink(src, dst)
    print(f"🔗 Linked: {dst} -> {src}")

def main():
    print("==================================================")
    print("🗂️  ORGANIZING PREP_PLATFORM WORKSPACE FOR FINDER")
    print("==================================================")

    os.makedirs(HUB_DIR, exist_ok=True)

    # 1. Symlink 01_WebApp_NextJS
    link_webapp = os.path.join(HUB_DIR, "01_WebApp_NextJS")
    safe_symlink(APP_DIR, link_webapp)

    # 2. Symlink 02_Scraper_Engine
    link_scraper = os.path.join(HUB_DIR, "02_Scraper_Engine")
    safe_symlink(SCRAPER_DIR, link_scraper)

    # 3. Create 03_Official_PYQ_Archive
    archive_dir = os.path.join(HUB_DIR, "03_Official_PYQ_Archive")
    os.makedirs(archive_dir, exist_ok=True)

    ssc_dir = os.path.join(archive_dir, "SSC")
    jee_dir = os.path.join(archive_dir, "JEE_Main")
    neet_dir = os.path.join(archive_dir, "NEET_UG")
    datasets_dir = os.path.join(archive_dir, "Raw_Datasets")

    os.makedirs(ssc_dir, exist_ok=True)
    os.makedirs(jee_dir, exist_ok=True)
    os.makedirs(neet_dir, exist_ok=True)
    os.makedirs(datasets_dir, exist_ok=True)

    # Move / Cleanly Map PYQ files from Downloads/pyqs
    if os.path.exists(OLD_PYQS_DIR):
        print("\n📁 Processing PYQ Archive folders...")

        # SSC CGL Tier 1
        src_cgl1 = os.path.join(OLD_PYQS_DIR, "ssc cgl tier 1 ")
        dst_cgl1 = os.path.join(ssc_dir, "SSC_CGL_Tier_1")
        os.makedirs(dst_cgl1, exist_ok=True)
        if os.path.exists(src_cgl1):
            for year_folder in os.listdir(src_cgl1):
                ypath = os.path.join(src_cgl1, year_folder)
                if os.path.isdir(ypath):
                    clean_year = year_folder.strip().replace(" paper", "_Papers").replace(" ", "_")
                    target = os.path.join(dst_cgl1, clean_year)
                    if not os.path.exists(target):
                        shutil.copytree(ypath, target)
                        print(f"  ✅ SSC CGL Tier 1 -> {clean_year}")

        # SSC CGL Tier 2
        src_cgl2 = os.path.join(OLD_PYQS_DIR, "ssc cgl tier 2\\")
        dst_cgl2 = os.path.join(ssc_dir, "SSC_CGL_Tier_2")
        os.makedirs(dst_cgl2, exist_ok=True)
        if os.path.exists(src_cgl2):
            for f in os.listdir(src_cgl2):
                if f.endswith(".json"):
                    shutil.copy2(os.path.join(src_cgl2, f), os.path.join(dst_cgl2, f))
            print(f"  ✅ SSC CGL Tier 2 -> ({len(os.listdir(dst_cgl2))} files)")

        # SSC CHSL Tier 1
        src_chsl1 = os.path.join(OLD_PYQS_DIR, "ssc chsl tier 1 ")
        dst_chsl1 = os.path.join(ssc_dir, "SSC_CHSL_Tier_1")
        os.makedirs(dst_chsl1, exist_ok=True)
        if os.path.exists(src_chsl1):
            for year_folder in os.listdir(src_chsl1):
                ypath = os.path.join(src_chsl1, year_folder)
                if os.path.isdir(ypath):
                    clean_year = year_folder.strip().replace(" paper", "_Papers").replace(" ", "_")
                    target = os.path.join(dst_chsl1, clean_year)
                    if not os.path.exists(target):
                        shutil.copytree(ypath, target)
                        print(f"  ✅ SSC CHSL Tier 1 -> {clean_year}")

        # SSC CPO Paper 1
        src_cpo1 = os.path.join(OLD_PYQS_DIR, "ssc cpo paper 1 ")
        dst_cpo1 = os.path.join(ssc_dir, "SSC_CPO_Paper_1")
        os.makedirs(dst_cpo1, exist_ok=True)
        if os.path.exists(src_cpo1):
            for year_folder in os.listdir(src_cpo1):
                ypath = os.path.join(src_cpo1, year_folder)
                if os.path.isdir(ypath):
                    clean_year = year_folder.strip().replace(" paper", "_Papers").replace(" ", "_")
                    target = os.path.join(dst_cpo1, clean_year)
                    if not os.path.exists(target):
                        shutil.copytree(ypath, target)
                        print(f"  ✅ SSC CPO Paper 1 -> {clean_year}")

        # SSC CPO Paper 2
        dst_cpo2 = os.path.join(ssc_dir, "SSC_CPO_Paper_2")
        os.makedirs(dst_cpo2, exist_ok=True)

        # JEE Main
        src_jee = os.path.join(OLD_PYQS_DIR, "jee ")
        dst_jee_full = os.path.join(jee_dir, "Yearwise_Full_Papers")
        dst_jee_chap = os.path.join(jee_dir, "Chapterwise")
        if os.path.exists(src_jee):
            s_full = os.path.join(src_jee, "yearwisefullpaper")
            if os.path.exists(s_full) and not os.path.exists(dst_jee_full):
                shutil.copytree(s_full, dst_jee_full)
                print(f"  ✅ JEE Main -> Yearwise_Full_Papers ({len(os.listdir(dst_jee_full))} files)")
            
            s_chap = os.path.join(src_jee, "chapterwise")
            if os.path.exists(s_chap):
                for subj in ["physics ", "chemistry ", "maths"]:
                    s_subj = os.path.join(s_chap, subj)
                    clean_subj = subj.strip().capitalize()
                    if clean_subj == "Maths": clean_subj = "Mathematics"
                    t_subj = os.path.join(dst_jee_chap, clean_subj)
                    if os.path.exists(s_subj) and not os.path.exists(t_subj):
                        shutil.copytree(s_subj, t_subj)
                        print(f"  ✅ JEE Main Chapterwise -> {clean_subj} ({len(os.listdir(t_subj))} files)")

        # NEET UG
        src_neet = os.path.join(OLD_PYQS_DIR, "neet")
        dst_neet_full = os.path.join(neet_dir, "Yearwise_Full_Papers")
        dst_neet_chap = os.path.join(neet_dir, "Chapterwise")
        if os.path.exists(src_neet):
            s_full = os.path.join(src_neet, "yearwise")
            if os.path.exists(s_full) and not os.path.exists(dst_neet_full):
                shutil.copytree(s_full, dst_neet_full)
                print(f"  ✅ NEET UG -> Yearwise_Full_Papers ({len(os.listdir(dst_neet_full))} files)")
            
            s_chap = os.path.join(src_neet, "chapterwse\\")
            if os.path.exists(s_chap):
                for subj in ["physics", "chemistry ", "botony", "zoology"]:
                    s_subj = os.path.join(s_chap, subj)
                    clean_subj = subj.strip().capitalize()
                    if clean_subj == "Botony": clean_subj = "Botany"
                    t_subj = os.path.join(dst_neet_chap, clean_subj)
                    if os.path.exists(s_subj) and not os.path.exists(t_subj):
                        shutil.copytree(s_subj, t_subj)
                        print(f"  ✅ NEET UG Chapterwise -> {clean_subj} ({len(os.listdir(t_subj))} files)")

    # Large dataset link
    alpie_file = "/Users/deepanshugupta/Downloads/dataset of pyq/Alpie-core_competitive_exams_dataset.json"
    if os.path.exists(alpie_file):
        safe_symlink(alpie_file, os.path.join(datasets_dir, "Alpie_Competitive_Exams_Dataset.json"))

    # 4. Credentials & Secrets
    creds_dir = os.path.join(HUB_DIR, "04_Credentials_and_Secrets")
    os.makedirs(creds_dir, exist_ok=True)
    c_sec = os.path.join(DOWNLOADS_DIR, "client secret prepplatform.json")
    if os.path.exists(c_sec):
        shutil.copy2(c_sec, os.path.join(creds_dir, "client_secret_prepplatform.json"))
        print(f"  ✅ Copied client secret to 04_Credentials_and_Secrets")

    # 5. Documentation & Blueprints
    docs_dir = os.path.join(HUB_DIR, "05_Documentation_and_Blueprints")
    os.makedirs(docs_dir, exist_ok=True)
    pdf1 = os.path.join(DOWNLOADS_DIR, "Building Exam Practice We....pdf")
    if os.path.exists(pdf1):
        shutil.copy2(pdf1, os.path.join(docs_dir, "Building_Exam_Practice_Webapp_Architecture.pdf"))

    pdf2 = os.path.join(DOWNLOADS_DIR, "SSC_CHSL_Tier_1_Official_Paper_Held_On_12_Nov_2025_Shift_2__33acb040af2149958137be2d404e61fc.pdf")
    if os.path.exists(pdf2):
        chsl_pdf_dir = os.path.join(ssc_dir, "SSC_CHSL_Tier_1", "Official_Sample_PDFs")
        os.makedirs(chsl_pdf_dir, exist_ok=True)
        shutil.copy2(pdf2, os.path.join(chsl_pdf_dir, "SSC_CHSL_Tier1_12Nov2025_Shift2.pdf"))

    # Create README in Hub
    readme_path = os.path.join(HUB_DIR, "README.md")
    with open(readme_path, "w") as fp:
        fp.write("""# 🎓 PrepPlatform Master Workspace

Welcome to your central project hub! This folder organizes all assets, code, datasets, and crawlers in one place.

## 📁 Workspace Map:

### `01_WebApp_NextJS/`
- Full Next.js 15 Web Application
- **Live Local Server:** `http://localhost:3000`
- **Diagrams / Figures:** `public/diagrams/` (10,489 images, 114 MB)
- **Database Schema:** `prisma/schema.prisma` (PostgreSQL Supabase, 90,992 questions)
- **Main Code:** `src/app/`, `src/components/`, `src/lib/`

### `02_Scraper_Engine/`
- Automated Testbook Scraper & Exporter
- **Exported JSONs:** `pyq_exports/` (418 official CBT test papers)
- **Diagram Mirroring Pipeline:** `restore_all_diagrams.py`
- **Crawlers:** `crawl_cpo_*.py`, `crawl_cgl_*.py`, `crawl_chsl_*.py`

### `03_Official_PYQ_Archive/`
- **`SSC/`**
  - `SSC_CGL_Tier_1/`: 2020–2025 official papers (202 shifts, 20,200 questions)
  - `SSC_CGL_Tier_2/`: 2016–2025 official papers (7,700 questions)
  - `SSC_CHSL_Tier_1/`: 2020–2026 official papers (240 shifts, 24,000 questions)
  - `SSC_CPO_Paper_1/`: 2017–2025 official papers (74 shifts, 14,800 questions)
- **`JEE_Main/`**
  - `Yearwise_Full_Papers/`: 201 official papers (2002–2026)
  - `Chapterwise/`: Physics, Chemistry, Mathematics
- **`NEET_UG/`**
  - `Yearwise_Full_Papers/`: 39 official papers
  - `Chapterwise/`: Physics, Chemistry, Botany, Zoology
- **`Raw_Datasets/`**: Link to Alpie core competitive exams dataset (2.76 GB)

### `04_Credentials_and_Secrets/`
- OAuth and API credentials (`client_secret_prepplatform.json`)

### `05_Documentation_and_Blueprints/`
- Technical architecture blueprints & system specifications

---
*Created automatically for Deepanshu Gupta • PrepPlatform Hub*
""")
    print("  ✅ Created README.md in PrepPlatform Hub")

    # Also link in Home folder: /Users/deepanshugupta/PrepPlatform
    safe_symlink(HUB_DIR, HOME_HUB_LINK)

    print("\n🎉 WORKSPACE ORGANIZATION COMPLETE!")
    print(f"👉 Direct Finder Location: {HUB_DIR}")

if __name__ == "__main__":
    main()
