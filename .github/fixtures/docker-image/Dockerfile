# Built by the `docker-image` job in ci.yml, which tests the reusable docker-image.yml. The
# `check` stage stands in for a smoke test such as `bunx underpin-checks imports`: a failing
# RUN step fails the build.
FROM alpine:3.22 AS base
ARG GREETING
RUN echo "$GREETING" > /greeting

FROM base AS check
RUN test "$(cat /greeting)" = hello

FROM base AS unused
RUN false
