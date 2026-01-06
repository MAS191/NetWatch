import uvicorn
import sys
import os
import multiprocessing

# Add the current directory to sys.path so we can import app
sys.path.insert(0, os.path.abspath(os.path.dirname(__file__)))

from app.main import app

if __name__ == "__main__":
    multiprocessing.freeze_support() # Needed for PyInstaller
    # Run uvicorn directly with the app instance, not a string
    uvicorn.run(app, host="127.0.0.1", port=8000, log_level="info")
