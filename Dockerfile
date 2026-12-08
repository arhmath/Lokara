FROM python:3.12-slim

WORKDIR /app
COPY requirements.txt requirements-ai.txt ./
RUN pip install --no-cache-dir -r requirements-ai.txt

COPY lokara ./lokara
COPY ai_service ./ai_service

EXPOSE 8000 8001
CMD ["python3", "-m", "lokara.server"]
