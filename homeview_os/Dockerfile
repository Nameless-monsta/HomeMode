ARG BUILD_FROM=ghcr.io/home-assistant/base:3.24
FROM ${BUILD_FROM}
RUN apk add --no-cache python3 py3-aiohttp py3-pillow
WORKDIR /opt/homeview-os
COPY server.py photo_store.py profile_store.py /opt/homeview-os/
COPY www /opt/homeview-os/www
COPY run.sh /run.sh
RUN chmod a+x /run.sh
CMD ["/run.sh"]
