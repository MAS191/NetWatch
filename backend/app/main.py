import asyncio
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .api.routes import router, background_monitor
from .storage.db import init_db
import uvicorn
from contextlib import asynccontextmanager

@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    asyncio.create_task(background_monitor())
    yield

app = FastAPI(title="NetWatch Backend", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router)

# @app.on_event("startup")
# async def startup_event():
#     await init_db()
#     asyncio.create_task(background_monitor())

if __name__ == "__main__":
    import sys
    import argparse
    from .collector.network import collector
    
    parser = argparse.ArgumentParser()
    parser.add_argument("--self-test", action="store_true", help="Run self-test and exit")
    args = parser.parse_args()

    if args.self_test:
        print("Running self-test...")
        try:
            # Test DB Init
            asyncio.run(init_db())
            print("[PASS] DB Init")
            
            # Test Collector
            cons, procs, stats = asyncio.run(collector.collect_snapshot())
            print(f"[PASS] Collector: {len(cons)} connections, {len(procs)} processes")
            
            # Test Schema
            from .models.schemas import SnapshotPayload
            from datetime import datetime
            payload = SnapshotPayload(
                timestamp=datetime.now(),
                connections=cons,
                processes=procs,
                stats=stats,
                alerts=[]
            )
            print("[PASS] Schema Validation")
            
            print("Self-test completed successfully.")
            sys.exit(0)
        except Exception as e:
            print(f"[FAIL] Self-test failed: {e}")
            sys.exit(1)

    uvicorn.run("app.main:app", host="127.0.0.1", port=8000, reload=True)
