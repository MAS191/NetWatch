import os
import gzip
import shutil
import tarfile
from pathlib import Path

DATA_DIR = Path(__file__).parent / "data"
TARGET_FILE = DATA_DIR / "GeoLite2-Country.mmdb"

def setup_geoip():
    if TARGET_FILE.exists():
        print(f"✅ GeoIP database already exists at: {TARGET_FILE}")
        return

    print(f"🔍 Looking for GeoIP archives in {DATA_DIR}...")
    
    # Check for .tar.gz
    for archive in DATA_DIR.glob("*.tar.gz"):
        print(f"📦 Found archive: {archive.name}")
        print("   Extracting...")
        try:
            with tarfile.open(archive, "r:gz") as tar:
                # Find the mmdb file inside
                mmdb_member = next((m for m in tar.getmembers() if m.name.endswith("GeoLite2-Country.mmdb")), None)
                if mmdb_member:
                    source = tar.extractfile(mmdb_member)
                    with open(TARGET_FILE, "wb") as target:
                        shutil.copyfileobj(source, target)
                    print(f"✅ Successfully extracted to {TARGET_FILE}")
                    return
        except Exception as e:
            print(f"❌ Error extracting tar.gz: {e}")

    # Check for .mmdb.gz
    for archive in DATA_DIR.glob("*.mmdb.gz"):
        print(f"📦 Found archive: {archive.name}")
        print("   Extracting...")
        try:
            with gzip.open(archive, 'rb') as f_in:
                with open(TARGET_FILE, 'wb') as f_out:
                    shutil.copyfileobj(f_in, f_out)
            print(f"✅ Successfully extracted to {TARGET_FILE}")
            return
        except Exception as e:
            print(f"❌ Error extracting gz: {e}")

    print("⚠️  No suitable archive found. Please place 'GeoLite2-Country.mmdb' or its compressed archive in the data folder.")

if __name__ == "__main__":
    setup_geoip()
