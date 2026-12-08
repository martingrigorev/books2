#!/bin/sh
set -e

DATA_DIR="${BOOKS_DATA_DIR:-/book}"
PUID="${PUID:-1026}"
PGID="${PGID:-100}"

# Ensure data directory and files storage exist
mkdir -p "${DATA_DIR}/files"

# Configure timezone in container if TZ is set
if [ -n "${TZ:-}" ] && [ -f "/usr/share/zoneinfo/${TZ}" ]; then
  if [ "$(id -u)" -eq 0 ]; then
    ln -snf "/usr/share/zoneinfo/${TZ}" /etc/localtime
    echo "${TZ}" > /etc/timezone
  fi
fi

# Persist a stable SESSION_SECRET in /book/.session_secret so user logins
# are preserved across Synology container updates and NAS restarts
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

# Drop root privileges to Synology NAS user (PUID:PGID)
if [ "$(id -u)" -eq 0 ]; then
  if [ "${PUID}" != "0" ] || [ "${PGID}" != "0" ]; then
    # Adjust ownership only if user cannot write to mounted folder
    if ! setpriv --reuid "${PUID}" --regid "${PGID}" --clear-groups test -w "${DATA_DIR}" 2>/dev/null || \
       ! setpriv --reuid "${PUID}" --regid "${PGID}" --clear-groups test -w "${DATA_DIR}/files" 2>/dev/null; then
      chown -R "${PUID}:${PGID}" "${DATA_DIR}" 2>/dev/null || true
    elif [ -f "${DATA_DIR}/.session_secret" ]; then
      chown "${PUID}:${PGID}" "${DATA_DIR}/.session_secret" 2>/dev/null || true
    fi

    export HOME=/tmp
    exec setpriv --reuid "${PUID}" --regid "${PGID}" --clear-groups "$@"
  fi
fi

export HOME="${HOME:-/tmp}"
exec "$@"
