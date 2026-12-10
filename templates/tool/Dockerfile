FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY src ./src
COPY db ./db
COPY platform ./platform
USER node
EXPOSE 3000
# 앞단 접근 게이트(platform/gate.mjs)가 3000을 받고, 앱은 3001에서 따로 뜬다.
CMD ["node", "platform/gate.mjs"]
