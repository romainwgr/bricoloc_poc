FROM node:24-alpine
WORKDIR /app
COPY package.json .
RUN npm install
COPY index.js .
EXPOSE 8081
CMD ["node", "index.js"]
