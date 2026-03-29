FROM node:24-alpine
WORKDIR /app
COPY package.json .
RUN npm install
COPY index.js .
EXPOSE 8082
CMD ["node", "index.js"]


