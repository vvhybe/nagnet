# A line whose faults are known: a relay, a tiny file and big ones, behind a network card that `tc` can spoil (lab.ts).
FROM node:24-slim
RUN apt-get update \
  && apt-get install -y --no-install-recommends coturn iproute2 \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /lab
# random bytes, so nothing on the way can compress them
RUN for i in 1 2 3 4; do head -c 26214400 /dev/urandom > load-$i.bin; done
COPY serve.mjs .
CMD ["node", "serve.mjs"]
