FROM node:22-bookworm-slim

ENV NODE_ENV=production \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends python3 python3-venv ca-certificates \
    && rm -rf /var/lib/apt/lists/*

COPY Backend/package.json Backend/package-lock.json ./Backend/
RUN npm ci --omit=dev --prefix Backend

RUN python3 -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"

COPY Backend/requirements.txt ./Backend/requirements.txt
RUN python -m pip install --no-cache-dir -r Backend/requirements.txt

COPY . .

EXPOSE 3000
CMD ["npm", "--prefix", "Backend", "start"]
