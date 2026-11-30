# Built by the `docker-image` job in ci.yml, which tests the reusable docker-image.yml. The file
# name is not `Dockerfile`, so the build fails unless `file` reaches it. The COPY fails unless
# `context` does. The `check` stage stands in for a smoke test such as `underpin-checks imports`:
# a failing RUN step fails the build.
FROM alpine:3.22 AS base
ARG GREETING
COPY greeting.txt /expected
RUN echo "$GREETING" > /greeting

FROM base AS check
RUN test "$(cat /greeting)" = "$(cat /expected)"

# The last stage always fails, so the build fails unless `target` reaches it.
FROM base AS unused
RUN false
