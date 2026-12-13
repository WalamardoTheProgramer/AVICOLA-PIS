FROM python:3.11-slim

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    JARVIS_BRIDGE_HOST=0.0.0.0 \
    JARVIS_BRIDGE_PORT=8766

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

EXPOSE 8766

CMD ["python", "jarvis_web_bridge.py"]
