#!/bin/bash
# LifeSuite Launcher Script
# Automatically resolves directory, activates virtual environment, and runs the app.

DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
cd "$DIR"

if [ ! -x "./venv/bin/python" ]; then
    echo "LifeSuite virtual environment is missing." >&2
    exit 1
fi

if ! ./venv/bin/python -c "import PyQt6" 2>/dev/null; then
    echo "LifeSuite dependencies are missing or incompatible with the current Python version." >&2
    exit 1
fi

exec ./venv/bin/python app.py
