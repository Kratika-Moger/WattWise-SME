FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PORT=10000 \
    WATTWISE_DATABASE=/var/data/wattwise.db

WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends gosu tesseract-ocr tesseract-ocr-eng \
    && tesseract --version \
    && tesseract --list-langs | grep -Fxq eng \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY app.py ./
RUN python -c "from PIL import Image; import pytesseract; assert isinstance(pytesseract.image_to_string(Image.new('RGB', (32, 32), 'white')), str)"
RUN useradd --create-home --uid 10001 appuser \
    && mkdir -p /var/data

EXPOSE 10000

CMD ["sh", "-c", "chown -R appuser:appuser /var/data && exec gosu appuser gunicorn app:app --bind 0.0.0.0:$PORT --workers 1 --threads 4 --timeout 120"]
