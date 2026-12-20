# Go Store API example

Requires Go 1.18 or later. The example uses only the standard library.

Run from this directory with a key from a dedicated test store.

```sh
export CROSSANDSELL_API_KEY=cs_store_test_xxx
go run .
```

A test-mode key lets you run the flow without commission. The example uses your registered store domain for the sample product URLs and replaces the store's entire product selection.

## Example output

```text
Store: Example Store
Products upserted: 2
Products selected: 2 (offers enabled: 1)
Offers found: 0
Order accepted (attributed: 0)
```

An empty offer list is normal when no partner offers are available. The sample order omits `clickId`, so the API accepts it without attributing a sale.
