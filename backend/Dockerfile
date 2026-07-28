FROM node:20-alpine

RUN apk add --no-cache openssl

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .
RUN npx prisma generate
RUN npm run build
RUN test -f dist/main.js || (echo "BUILD FAILED: nest build did not produce dist/main.js — check the npm run build output above." && exit 1)

EXPOSE 4000
CMD ["sh", "-c", "until npx prisma db push --skip-generate; do echo 'Database not ready yet, retrying in 3s...'; sleep 3; done && node dist/main"]