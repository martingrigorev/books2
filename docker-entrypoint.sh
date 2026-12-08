#!/bin/sh
set -eu

DATA_DIR="${BOOKS_DATA_DIR:-/book}"
PUID="${PUID:-1000}"
PGID="${PGID:-1000}"

# Ensure storage directories exist
mkdir -p "${DATA_DIR}/files"

# Configure timezone inside Alpine container if TZ is provided
if [ -n "${TZ:-}" ] && [ -f "/usr/share/zoneinfo/${TZ}" ]; then
  if [ "$(id -u)" -eq 0 ]; then
    ln -snf "/usr/share/zoneinfo/${TZ}" /etc/localtime
    echo "${TZ}" > /etc/timezone
  fi
fi

# Persist a stable session secret on the mounted volume if SESSION_SECRET is not set,
# so Synology restarts / NAS reboots do not log users out.
if [ -z "${SESSION_SECRET:-}" ]; then
  SECRET_FILE="${DATA_DIR}/.session_secret"
  if [ -s "${SECRET_FILE}" ]; then
    SESSION_SECRET="$(tr -d '\r\n' < "${SECRET_FILE}")"
  else
    SESSION_SECRET="$(node -e "process.stdout.write(require('crypto').randomBytes(32).toString('hex'))")"
    if printf '%s' "${SESSION_SECRET}" > "${SECRET_FILE}" 2>/dev/null; then
      chmod 600 "${SECRET_FILE}" 2>/dev/null || true
    fi
  fi
  export SESSION_SECRET
fi

# Drop privileges to PUID:PGID when started as root (standard Synology NAS behavior)
if [ "$(id -u)" -eq 0 ]; then
  if [ "${PUID}" = "0" ] && [ "${PGID}" = "0" ]; then
    exec "$@"
  fi

  # Only adjust ownership if the target UID:GID cannot write to the mounted Synology volume.
  # Avoids slow recursive chown on large libraries and respects Synology ACL mounts.
  if ! su-exec "${PUID}:${PGID}" test -w "${DATA_DIR}" 2>/dev/null || \
     ! su-exec "${PUID}:${PGID}" test -w "${DATA_DIR}/files" 2>/dev/null; then
    chown -R "${PUID}:${PGID}" "${DATA_DIR}" 2>/dev/null || true
  elif [ -f "${DATA_DIR}/.session_secret" ]; then
    chown "${PUID}:${PGID}" "${DATA_DIR}/.session_secret" 2>/dev/null || true
  fi

  export HOME=/tmp
  exec su-exec "${PUID}:${PGID}" "$@"
fi

export HOME="${HOME:-/tmp}"
exec "$@"
