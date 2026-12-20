#!/bin/sh
set -eu

if [ -z "${CROSSANDSELL_API_KEY:-}" ]; then
  printf '%s\n' 'Set CROSSANDSELL_API_KEY to a key from a test-mode store.' >&2
  exit 1
fi

base_url='https://api.crossandsell.com/v1'
bag_id='example-linen-bag'
pouch_id='example-canvas-pouch'
newline='
'

request() {
  method=$1
  path=$2
  shift 2

  # Read the Authorization header from stdin to keep the key out of curl's arguments.
  response=$(printf 'Authorization: Bearer %s\n' "$CROSSANDSELL_API_KEY" |
    curl -q --silent --max-time 15 --request "$method" --header @- \
      --header 'Accept: application/json' --write-out '\n%{http_code}' "$@" "$base_url$path") || {
    printf 'Could not complete %s %s.\n' "$method" "$path" >&2
    return 1
  }

  status=${response##*"$newline"}
  body=${response%"$newline"*}
  case "$status" in
    2??) printf '%s\n' "$body" ;;
    *)
      error=$(printf '%s' "$body" | jq -er '
        "\(.error.code // "unknown_error"): \(.error.message // "Request failed.")"
        | split(env.CROSSANDSELL_API_KEY) | join("[redacted]")
      ' 2>/dev/null) || error='unknown_error: Request failed.'
      printf 'HTTP %s %s\n' "$status" "$error" >&2
      return 1
      ;;
  esac
}

store=$(request GET /store)
printf 'Store: %s\n' "$(printf '%s' "$store" | jq -r '.data.storeName // "(unnamed)"')"
if [ "$(printf '%s' "$store" | jq -r '.data.mode')" != 'test' ]; then
  printf '%s\n' 'This example requires a test-mode store.' >&2
  exit 1
fi
if ! domain=$(printf '%s' "$store" | jq -er '.data.domain | select(type == "string" and length > 0)'); then
  printf '%s\n' 'Set a store domain in the dashboard first.' >&2
  exit 1
fi

products=$(jq -n --arg domain "$domain" --arg bag "$bag_id" --arg pouch "$pouch_id" '{
  products: [
    {id: $bag, title: "Linen bag", url: "https://\($domain)/products/\($bag)", price: 450, currency: "TRY"},
    {id: $pouch, title: "Canvas pouch", url: "https://\($domain)/products/\($pouch)", price: 250, currency: "TRY"}
  ]
}')
result=$(request PUT /products --header 'Content-Type: application/json' --data "$products")
printf '%s' "$result" | jq -r '"Products upserted: \(.data.upserted)"'

selection=$(jq -n --arg bag "$bag_id" --arg pouch "$pouch_id" '{
  selected_ids: [$bag, $pouch], offer_ids: [$bag]
}')
result=$(request PUT /products/selection --header 'Content-Type: application/json' --data "$selection")
printf '%s' "$result" | jq -r '"Products selected: \(.data.selected) (offers enabled: \(.data.offers))"'

result=$(request GET /offers --get --data-urlencode "product_id=$bag_id" --data-urlencode 'visitor=example-visitor')
printf '%s' "$result" | jq -r '"Offers found: \(.data | length)"'

order=$(jq -n --arg created_at "$(date -u '+%Y-%m-%dT%H:%M:%SZ')" --arg bag "$bag_id" '{
  id: "example-order-1", createdAt: $created_at, currency: "TRY",
  lines: [{productId: $bag, quantity: 1, unitPrice: 450}]
}')
result=$(request POST /orders --header 'Content-Type: application/json' --data "$order")
printf '%s' "$result" | jq -r '"Order accepted (attributed: \(.data.attributed))"'
