# Multi-stage production Dockerfile for Strapi v5
# Stage 1: Build stage
FROM node:22-alpine AS build
RUN apk update && apk add --no-cache \
    build-base \
    gcc \
    autoconf \
    automake \
    zlib-dev \
    libpng-dev \
    vips-dev \
    git

WORKDIR /opt/app

COPY package.json yarn.lock ./
RUN yarn config set network-timeout 600000 -g && \
    yarn install --frozen-lockfile

COPY . .
ENV NODE_ENV=production
RUN yarn build

# Stage 2: Production runtime stage
FROM node:22-alpine AS runner
RUN apk update && apk add --no-cache \
    vips-dev \
    bash \
    tzdata

WORKDIR /opt/app

ENV NODE_ENV=production
ENV PORT=1337

COPY package.json yarn.lock ./
RUN yarn config set network-timeout 600000 -g && \
    yarn install --production --frozen-lockfile && \
    yarn cache clean

COPY --from=build /opt/app/dist ./dist
# tsconfig.json lets `strapi start` detect a TS project and load config from dist/
COPY --from=build /opt/app/tsconfig.json ./tsconfig.json
COPY --from=build /opt/app/public ./public
COPY --from=build /opt/app/config ./config
COPY --from=build /opt/app/src ./src
COPY --from=build /opt/app/favicon.png ./favicon.png

RUN chown -R node:node /opt/app
USER node

EXPOSE 1337

CMD ["yarn", "start"]
