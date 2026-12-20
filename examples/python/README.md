# Python example

Requires Python 3.9 or later. Uses the standard library. Run from this folder.

Use an API key from a dedicated test-mode store with a registered domain. Test-mode orders incur no commission. The example replaces that store's product selection with the two sample products.

```sh
export CROSSANDSELL_API_KEY=cs_store_test_xxx
python3 main.py
```

## Example output

```text
Store: Example Store
Products upserted: 2
Products selected: 2 (offers enabled: 1)
Offers found: 0
Order accepted (attributed: 0)
```

An empty offer list is normal when no test partner offer is available. The sample order omits `clickId`, so it is accepted without attribution.
