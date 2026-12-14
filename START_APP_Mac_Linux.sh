#!/bin/sh
# Starts a small local web server for the built app and opens it in the browser.
# Requirement: Python 3.
cd "$(dirname "$0")/web/dist" || exit 1
echo "The mammal survival guide - open http://localhost:8000 (Ctrl+C to stop)"
( sleep 1; (open http://localhost:8000 2>/dev/null || xdg-open http://localhost:8000 2>/dev/null) ) &
python3 -m http.server 8000 || python -m http.server 8000
