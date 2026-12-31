#!/usr/bin/env bash
set -euo pipefail

NAMESPACE="home-assistant"
POD=$(kubectl get pod -n "${NAMESPACE}" -l app=ha-hud -o jsonpath='{.items[0].metadata.name}' 2>/dev/null || true)

if [ -z "${POD}" ]; then
  echo "No running ha-hud pod found in namespace ${NAMESPACE}. Run ./deploy.sh first."
  exit 1
fi

echo "Copying local dashboard.yaml to ${NAMESPACE}/${POD}:/app/config/dashboard.yaml..."
kubectl cp dashboard.yaml "${NAMESPACE}/${POD}:/app/config/dashboard.yaml"
echo "Done! Refresh your browser to load the updated dashboard.yaml."
