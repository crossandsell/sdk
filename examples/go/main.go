package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"net/url"
	"os"
	"strings"
	"time"
)

const (
	baseURL = "https://api.crossandsell.com/v1"
	bagID   = "example-linen-bag"
	pouchID = "example-canvas-pouch"
)

type product struct {
	ID       string `json:"id"`
	Title    string `json:"title"`
	URL      string `json:"url"`
	Price    int    `json:"price"`
	Currency string `json:"currency"`
}

func main() {
	apiKey := os.Getenv("CROSSANDSELL_API_KEY")
	if strings.TrimSpace(apiKey) == "" {
		fmt.Fprintln(os.Stderr, "Set CROSSANDSELL_API_KEY to your test store API key.")
		os.Exit(1)
	}
	if err := run(apiKey); err != nil {
		fmt.Fprintln(os.Stderr, strings.ReplaceAll(err.Error(), apiKey, "[redacted]"))
		os.Exit(1)
	}
}

func run(apiKey string) error {
	client := &http.Client{
		Timeout: 15 * time.Second,
		CheckRedirect: func(_ *http.Request, _ []*http.Request) error {
			return http.ErrUseLastResponse
		},
	}
	var store struct {
		StoreName string `json:"storeName"`
		Mode      string `json:"mode"`
		Domain    string `json:"domain"`
	}
	if err := request(client, apiKey, http.MethodGet, "/store", nil, &store); err != nil {
		return err
	}
	fmt.Println("Store:", store.StoreName)
	if store.Mode != "test" {
		return fmt.Errorf("this example requires a store in test mode")
	}
	if strings.TrimSpace(store.Domain) == "" {
		return fmt.Errorf("set your store domain in the Cross&Sell dashboard first")
	}
	storeURL := url.URL{Scheme: "https", Host: store.Domain}
	products := map[string][]product{"products": {
		{ID: bagID, Title: "Linen bag", URL: storeURL.String() + "/products/" + bagID, Price: 450, Currency: "TRY"},
		{ID: pouchID, Title: "Canvas pouch", URL: storeURL.String() + "/products/" + pouchID, Price: 250, Currency: "TRY"},
	}}
	var upsert struct {
		Upserted int `json:"upserted"`
	}
	if err := request(client, apiKey, http.MethodPut, "/products", products, &upsert); err != nil {
		return err
	}
	fmt.Println("Products upserted:", upsert.Upserted)

	selection := map[string][]string{
		"selected_ids": {bagID, pouchID},
		"offer_ids":    {bagID},
	}
	var selected struct {
		Selected int `json:"selected"`
		Offers   int `json:"offers"`
	}
	if err := request(client, apiKey, http.MethodPut, "/products/selection", selection, &selected); err != nil {
		return err
	}
	fmt.Printf("Products selected: %d (offers enabled: %d)\n", selected.Selected, selected.Offers)

	query := url.Values{"product_id": {bagID}, "visitor": {"example-visitor"}}
	var offers []json.RawMessage
	if err := request(client, apiKey, http.MethodGet, "/offers?"+query.Encode(), nil, &offers); err != nil {
		return err
	}
	fmt.Println("Offers found:", len(offers))

	order := map[string]any{
		"id":        "example-order-1",
		"createdAt": time.Now().UTC().Format(time.RFC3339),
		"currency":  "TRY",
		"lines":     []map[string]any{{"productId": bagID, "quantity": 1, "unitPrice": 450}},
	}
	var accepted struct {
		Attributed int `json:"attributed"`
	}
	if err := request(client, apiKey, http.MethodPost, "/orders", order, &accepted); err != nil {
		return err
	}
	fmt.Printf("Order accepted (attributed: %d)\n", accepted.Attributed)
	return nil
}

func request(client *http.Client, apiKey, method, path string, payload, result any) error {
	var body []byte
	if payload != nil {
		var err error
		body, err = json.Marshal(payload)
		if err != nil {
			return err
		}
	}
	req, err := http.NewRequest(method, baseURL+path, bytes.NewReader(body))
	if err != nil {
		return err
	}
	req.Header.Set("Authorization", "Bearer "+apiKey)
	req.Header.Set("Accept", "application/json")
	if payload != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	response, err := client.Do(req)
	if err != nil {
		return err
	}
	defer response.Body.Close()
	decoder := json.NewDecoder(response.Body)
	if response.StatusCode < 200 || response.StatusCode >= 300 {
		var envelope struct {
			Error struct {
				Code    string `json:"code"`
				Message string `json:"message"`
			} `json:"error"`
		}
		if err := decoder.Decode(&envelope); err != nil || envelope.Error.Message == "" {
			return fmt.Errorf("%s %s: HTTP %d", method, path, response.StatusCode)
		}
		return fmt.Errorf("%s %s: HTTP %d %s: %s", method, path, response.StatusCode, envelope.Error.Code, envelope.Error.Message)
	}
	return decoder.Decode(&struct {
		Data any `json:"data"`
	}{Data: result})
}
