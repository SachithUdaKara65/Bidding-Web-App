import os
from pathlib import Path

import psycopg
from dotenv import load_dotenv

# Load environment variables from apps/ai-service/.env or monorepo root .env
load_dotenv()
root_env = Path(__file__).resolve().parents[3] / ".env"
if root_env.exists():
    load_dotenv(dotenv_path=root_env, override=False)

DATABASE_URL = os.getenv("DATABASE_URL")


def get_connection():
    if not DATABASE_URL:
        raise ValueError("DATABASE_URL is missing from .env")

    return psycopg.connect(DATABASE_URL)
