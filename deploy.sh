#!/usr/bin/env bash
set -euo pipefail

REGISTRY="192.168.1.105:5000"
IMAGE_NAME="ha-hud"
NAMESPACE="home-assistant"
HA_URL="${HA_URL:-http://homeassistant-service:8123}"
TAG=$(date +%Y%m%d-%H%M%S)

# Create or update the secret if HA_TOKEN is set in the environment
if [ -n "${HA_TOKEN:-}" ]; then
  echo "Updating ha-hud-secret from HA_TOKEN environment variable..."
  kubectl create secret generic ha-hud-secret \
    --namespace "${NAMESPACE}" \
    --from-literal=HA_URL="${HA_URL}" \
    --from-literal=HA_TOKEN="${HA_TOKEN}" \
    --dry-run=client -o yaml | kubectl apply -f -
elif ! kubectl get secret ha-hud-secret -n "${NAMESPACE}" >/dev/null 2>&1; then
  echo "Error: ha-hud-secret does not exist in ${NAMESPACE} and HA_TOKEN is not set."
  echo "Run: export HA_TOKEN='your_token_here' && ./deploy.sh"
  exit 1
fi

# Pull any browser edits from the live PVC back to local dashboard.yaml before building
POD=$(kubectl get pod -n "${NAMESPACE}" -l app=ha-hud -o jsonpath='{.items[0].metadata.name}' 2>/dev/null || true)
if [ -n "${POD}" ]; then
  echo "Syncing live /app/config/dashboard.yaml from ${POD} back to local ./dashboard.yaml..."
  kubectl cp "${NAMESPACE}/${POD}:/app/config/dashboard.yaml" ./dashboard.yaml || true
fi

echo "Building image ${REGISTRY}/${IMAGE_NAME}:${TAG}..."
docker build -t "${REGISTRY}/${IMAGE_NAME}:${TAG}" -t "${REGISTRY}/${IMAGE_NAME}:latest" .

echo "Pushing to local registry ${REGISTRY}..."
docker push "${REGISTRY}/${IMAGE_NAME}:${TAG}"
docker push "${REGISTRY}/${IMAGE_NAME}:latest"

echo "Applying Kubernetes manifests in ${NAMESPACE}..."
kubectl apply -f k8s/

echo "Restarting deployment/ha-hud in ${NAMESPACE}..."
kubectl rollout restart deployment/ha-hud -n "${NAMESPACE}"
kubectl rollout status deployment/ha-hud -n "${NAMESPACE}"
