FROM node:20-alpine

WORKDIR /app

# Install build dependencies for native modules (bcrypt, sharp, etc)
RUN apk add --no-cache python3 make g++

# Copy package files
COPY package.json package-lock.json ./

# Install ALL dependencies (including drizzle-kit for schema sync)
RUN npm ci

# Copy everything
COPY . .

# Build the app
RUN npm run build

# Create storage
RUN mkdir -p /app/storage/photos

ENV PORT=3000
ENV NODE_ENV=production

EXPOSE 3000

# Setup extensions, push schema changes, then start
CMD ["sh", "-c", "node scripts/setup-db.js && echo '+ api_cache' | npx drizzle-kit push --force --strict=false || true && node build"]
