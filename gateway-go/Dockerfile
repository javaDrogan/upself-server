FROM golang:1.23-alpine AS build
WORKDIR /src
COPY go.mod .
COPY cmd cmd
COPY internal internal
RUN go test ./... && CGO_ENABLED=0 GOOS=linux go build -o /out/upself-gateway ./cmd/gateway
FROM alpine:3.20
RUN apk add --no-cache ca-certificates tzdata wget && adduser -D upself
ENV TZ=Asia/Shanghai
COPY --from=build /out/upself-gateway /app/upself-gateway
USER upself
EXPOSE 8080
HEALTHCHECK CMD wget -qO- http://127.0.0.1:${PORT:-8080}/healthz || exit 1
ENTRYPOINT ["/app/upself-gateway"]
