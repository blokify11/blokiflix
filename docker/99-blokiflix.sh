#!/bin/sh
# For linuxserver/jellyfin: mounted into /custom-cont-init.d/, runs on every start of the container
sh /blokiflix/install.sh /usr/share/jellyfin/web
